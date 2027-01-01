import { invoke } from "@tauri-apps/api/core";
import { useEffect, useRef, useState, type RefObject } from "react";
import { reviewSnapshot, suggestions, type Locale, type Mode } from "./review";

type Destination = { endpoint: string; model: string };
type Snapshot = NonNullable<ReturnType<typeof reviewSnapshot>>;
type Props = { editor: RefObject<HTMLTextAreaElement | null>; locale: Locale; close: () => void };

export function AIReview({ editor, locale, close }: Props) {
  const t = (ja: string, en: string) => locale === "ja" ? ja : en;
  const [destination, setDestination] = useState<Destination | null>(null);
  const [mode, setMode] = useState<Mode>("proof");
  const [whole, setWhole] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [reply, setReply] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const active = useRef("");
  const storeError = t("OSの資格情報ストアを確認してください。", "Check the OS credential store.");
  const copyLabel = t("コピー", "Copy");

  function cancel() {
    if (!active.current) return;
    const id = active.current;
    active.current = "";
    void invoke("cancel_review", { id }).catch(() => {});
  }

  useEffect(() => {
    let mounted = true;
    invoke<Destination | null>("review_settings")
      .then(saved => { if (mounted) setDestination(saved); })
      .catch(() => { if (mounted) setMessage(storeError); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; cancel(); };
  }, [storeError]);

  async function configure(form?: HTMLFormElement) {
    setLoading(true);
    setMessage("");
    try {
      if (form) {
        const data = new FormData(form);
        setDestination(await invoke<Destination>("save_review_settings", {
          endpoint: data.get("endpoint"), model: data.get("model"), key: data.get("key"),
        }));
      } else {
        await invoke("forget_review_settings");
        setDestination(null);
      }
    } catch (error) {
      setMessage(error === "config" ? t("接続先、モデル、キーを確認してください。", "Check the URL, model and key.") : storeError);
    } finally {
      setLoading(false);
    }
  }

  function preview() {
    if (!editor.current) return;
    const chosen = reviewSnapshot(editor.current, whole, locale, mode);
    setMessage(chosen ? "" : t("送信する本文を選択してください。", "Select some text in the editor."));
    setSnapshot(chosen);
  }

  async function submit() {
    if (!destination || !snapshot || active.current) return;
    const id = crypto.randomUUID();
    active.current = id;
    setPending(true);
    setMessage("");
    try {
      const response = await invoke<string>("review_text", { id, destination, ...snapshot });
      if (active.current === id) setReply(response);
    } catch (error) {
      if (active.current !== id) return;
      const errors: Record<string, string> = {
        timeout: t("時間切れです。", "Timed out."),
        empty: t("有効な回答がありません。", "No usable answer."),
        large: t("回答が大きすぎます。", "Response too large."),
        store: storeError,
      };
      setMessage(errors[String(error)] || t("送信に失敗しました。設定を確認してください。", "Request failed. Check settings."));
    } finally {
      if (active.current === id) {
        active.current = "";
        setPending(false);
      }
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(t("コピーしました。", "Copied."));
    } catch {
      setMessage(t("選択して手動でコピーしてください。", "Select the answer and copy manually."));
    }
  }

  return <section className="ai-review preview-panel" aria-label="AI Review">
    <button type="button" onClick={close}>{t("閉じる", "Close")}</button>
    {loading ? <span>…</span> : !destination ? (
      <form autoComplete="off" onSubmit={event => { event.preventDefault(); void configure(event.currentTarget); }}>
        <p>{t("初期状態は無効です。設定をOSの資格情報ストアに保存します。", "Off by default. Settings are saved in the OS credential store.")}</p>
        <label>OpenAI {t("互換 ベースURL", "compatible base URL")}<input name="endpoint" type="url" placeholder="https://…/v1" required /></label>
        <label>{t("モデルID", "Model ID")}<input name="model" required /></label>
        <label>API key<input type="password" name="key" autoComplete="new-password" required /></label>
        <button className="primary-button">{t("設定を保存", "Save settings")}</button>
      </form>
    ) : reply ? (
      <>
        <button onClick={() => copy(reply)}>{t("全文コピー", "Copy all")}</button>
        {suggestions(reply).map((part, index) => <div key={index}>
          <p>{part}</p><button onClick={() => copy(part)}>{copyLabel} {index + 1}</button>
        </div>)}
        <button onClick={() => { setReply(""); setSnapshot(null); setMessage(""); }}>{t("戻る", "Back")}</button>
      </>
    ) : snapshot ? (
      <>
        <strong>{whole ? t("原稿全体", "Whole draft") : t("選択範囲", "Selection")} · {Array.from(snapshot.text).length} {t("文字", "characters")}</strong>
        <span>{destination.endpoint} · {destination.model}</span>
        <p>{snapshot.instruction}</p>
        <pre tabIndex={0}>{snapshot.text}</pre>
        <small>{t("送信先で課金される場合があります。中止しても送信済みの内容は取り消せません。", "The provider may charge for each request. Cancelling cannot recall text already sent.")}</small>
        {pending ? <button onClick={() => {
          cancel(); setPending(false); setMessage(t("中止しました。", "Cancelled."));
        }}>{t("送信中… 中止", "Sending… Cancel")}</button> : <>
          <button className="primary-button" onClick={submit}>{message ? t("再送信", "Retry") : t("確認して送信", "Confirm and send")}</button>
          <button onClick={() => { setSnapshot(null); setMessage(""); }}>{t("戻る", "Back")}</button>
        </>}
      </>
    ) : (
      <>
        <span>{destination.endpoint} · {destination.model}</span>
        <label>{t("観点", "Review mode")}
          <select value={mode} onChange={event => setMode(event.target.value as Mode)}>
            <option value="proof">{t("校閲", "Proofread")}</option>
            <option value="reader">{t("試読コメント", "First impressions")}</option>
            <option value="questions">{t("壁打ち", "Brainstorm")}</option>
          </select>
        </label>
        <label>{t("対象", "Scope")}
          <select value={whole ? "whole" : "selection"} onChange={event => setWhole(event.target.value === "whole")}>
            <option value="selection">{t("選択範囲", "Selection")}</option>
            <option value="whole">{t("現在の原稿全体", "Whole draft")}</option>
          </select>
        </label>
        <button className="primary-button" onClick={preview}>{t("送信内容を確認", "Preview request")}</button>
        <button onClick={() => configure()}>{t("設定とキーを削除", "Remove settings and key")}</button>
      </>
    )}
    <span role="status">{message}</span>
  </section>;
}
