mod ai_review;
mod cloud_backup;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(ai_review::ActiveReview::default())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            ai_review::review_settings,
            ai_review::save_review_settings,
            ai_review::forget_review_settings,
            ai_review::review_text,
            ai_review::cancel_review,
            cloud_backup::connect_webdav,
            cloud_backup::webdav_connection_status,
            cloud_backup::disconnect_webdav,
            cloud_backup::upload_webdav_backup,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
