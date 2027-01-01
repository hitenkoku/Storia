use reqwest::{Client, Url};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{sync::Mutex, time::Duration};
use tokio::sync::oneshot;

type Result<T> = std::result::Result<T, &'static str>;

#[derive(Serialize, Deserialize, PartialEq)]
pub struct Destination {
    endpoint: String,
    model: String,
}

#[derive(Serialize, Deserialize)]
struct Credentials {
    destination: Destination,
    key: String,
}

fn entry() -> Result<keyring::Entry> {
    keyring::Entry::new("com.hitenkoku.storia.ai-review", "chat").map_err(|_| "store")
}

fn read(entry: &keyring::Entry) -> Result<Option<Credentials>> {
    match entry.get_password() {
        Ok(value) => serde_json::from_str(&value).map(Some).map_err(|_| "store"),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(_) => Err("store"),
    }
}

fn chat_url(base: &str) -> Result<Url> {
    let mut url = Url::parse(base.trim()).map_err(|_| "config")?;
    if url.scheme() != "https"
        || url.host_str().is_none()
        || !url.username().is_empty()
        || url.password().is_some()
        || url.query().is_some()
        || url.fragment().is_some()
    {
        return Err("config");
    }
    url.path_segments_mut()
        .map_err(|_| "config")?
        .pop_if_empty()
        .extend(["chat", "completions"]);
    Ok(url)
}

#[tauri::command]
pub fn review_settings() -> Result<Option<Destination>> {
    Ok(read(&entry()?)?.map(|c| c.destination))
}

#[tauri::command]
pub fn save_review_settings(endpoint: String, model: String, key: String) -> Result<Destination> {
    let endpoint = chat_url(&endpoint)?.to_string();
    let model = model.trim().to_owned();
    if model.is_empty() || key.trim().is_empty() || !key.bytes().all(|b| b.is_ascii_graphic()) {
        return Err("config");
    }
    let credentials = Credentials {
        destination: Destination { endpoint, model },
        key,
    };
    let value = serde_json::to_string(&credentials).map_err(|_| "store")?;
    entry()?.set_password(&value).map_err(|_| "store")?;
    Ok(credentials.destination)
}

#[tauri::command]
pub fn forget_review_settings() -> Result<()> {
    match entry()?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(_) => Err("store"),
    }
}

fn payload(model: &str, instruction: &str, text: &str) -> Value {
    json!({"model": model, "messages": [
        {"role": "system", "content": instruction},
        {"role": "user", "content": text}
    ]})
}

fn answer(bytes: &[u8]) -> Result<String> {
    let data: Value = serde_json::from_slice(bytes).map_err(|_| "empty")?;
    data["choices"][0]["message"]["content"]
        .as_str()
        .filter(|s| !s.trim().is_empty())
        .map(str::to_owned)
        .ok_or("empty")
}

async fn send(credentials: Credentials, instruction: String, text: String) -> Result<String> {
    let client = Client::builder()
        .timeout(Duration::from_secs(60))
        .redirect(reqwest::redirect::Policy::none())
        .retry(reqwest::retry::never())
        .build()
        .map_err(|_| "network")?;
    let mut response = client
        .post(credentials.destination.endpoint)
        .bearer_auth(credentials.key)
        .header("Content-Type", "application/json")
        .body(payload(&credentials.destination.model, &instruction, &text).to_string())
        .send()
        .await
        .map_err(network_error)?;
    if !response.status().is_success() {
        return Err("network");
    }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(network_error)? {
        if bytes.len() + chunk.len() > 2 * 1024 * 1024 {
            return Err("large");
        }
        bytes.extend_from_slice(&chunk);
    }
    answer(&bytes)
}

fn network_error(error: reqwest::Error) -> &'static str {
    if error.is_timeout() {
        "timeout"
    } else {
        "network"
    }
}

#[derive(Default)]
pub struct ActiveReview(Mutex<Option<(String, oneshot::Sender<()>)>>);

#[tauri::command]
pub fn cancel_review(id: String, active: tauri::State<'_, ActiveReview>) {
    let mut slot = active.0.lock().unwrap();
    if slot.as_ref().is_some_and(|(current, _)| current == &id) {
        if let Some((_, cancel)) = slot.take() {
            let _ = cancel.send(());
        }
    }
}

#[tauri::command]
pub async fn review_text(
    id: String,
    destination: Destination,
    instruction: String,
    text: String,
    active: tauri::State<'_, ActiveReview>,
) -> Result<String> {
    let (cancel, cancelled) = oneshot::channel();
    {
        let mut slot = active.0.lock().unwrap();
        if slot.is_some() {
            return Err("busy");
        }
        *slot = Some((id.clone(), cancel));
    }
    let request = async {
        let credentials = tauri::async_runtime::spawn_blocking(|| read(&entry()?))
            .await
            .map_err(|_| "store")??
            .ok_or("store")?;
        // A settings change must never silently redirect an already confirmed excerpt.
        if credentials.destination != destination
            || !destination.endpoint.starts_with("https://")
            || text.trim().is_empty()
        {
            return Err("config");
        }
        send(credentials, instruction, text).await
    };
    let result = tokio::select! {
        biased;
        _ = cancelled => Err("cancelled"),
        response = request => response,
    };
    let mut slot = active.0.lock().unwrap();
    if slot.as_ref().is_some_and(|(current, _)| current == &id) {
        *slot = None;
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_the_base_path_and_rejects_ambiguous_destinations() {
        assert_eq!(
            chat_url("https://example.org/api/v1/").unwrap().as_str(),
            "https://example.org/api/v1/chat/completions"
        );
        for bad in [
            "http://example.org",
            "https://user@localhost",
            "https://example.org/?key=x",
            "https://example.org/#frag",
        ] {
            assert!(chat_url(bad).is_err());
        }
    }

    #[test]
    fn sends_only_the_chosen_text_and_instruction() {
        let excerpt = "  雪\n文 🌸 à 한글  ".repeat(200);
        let body = payload("my/model", "校閲", &excerpt);
        assert_eq!(body["messages"][1]["content"], excerpt);
        assert_eq!(body["messages"].as_array().unwrap().len(), 2);
        assert_eq!(body.as_object().unwrap().len(), 2);
        assert_eq!(body["model"], "my/model");
    }

    #[test]
    fn empty_or_unexpected_answers_never_echo_the_body() {
        for bad in [
            "private details",
            r#"{"choices":[]}"#,
            r#"{"choices":[{"message":{"content":" "}}]}"#,
        ] {
            assert_eq!(answer(bad.as_bytes()), Err("empty"));
        }
        assert_eq!(
            answer(br#"{"choices":[{"message":{"content":"OK"}}]}"#).unwrap(),
            "OK"
        );
    }
}
