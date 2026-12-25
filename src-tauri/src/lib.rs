#[cfg(target_os = "windows")]
use tauri::Manager;

#[tauri::command]
fn toggle_fullscreen(window: tauri::WebviewWindow) -> Result<bool, String> {
  #[cfg(desktop)]
  {
    let next = !window.is_fullscreen().map_err(|e| e.to_string())?;
    if next {
      let _ = window.unmaximize();
    }
    window.set_fullscreen(next).map_err(|e| e.to_string())?;
    Ok(next)
  }
  #[cfg(not(desktop))]
  {
    let _ = window;
    Ok(false)
  }
}

#[tauri::command]
fn window_minimize(window: tauri::WebviewWindow) -> Result<(), String> {
  #[cfg(desktop)]
  {
    window.minimize().map_err(|e| e.to_string())
  }
  #[cfg(not(desktop))]
  {
    let _ = window;
    Ok(())
  }
}

#[tauri::command]
fn window_close(window: tauri::WebviewWindow) -> Result<(), String> {
  #[cfg(desktop)]
  {
    window.close().map_err(|e| e.to_string())
  }
  #[cfg(not(desktop))]
  {
    let _ = window;
    Ok(())
  }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .invoke_handler(tauri::generate_handler![
      toggle_fullscreen,
      window_minimize,
      window_close
    ])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      #[cfg(target_os = "windows")]
      if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_decorations(false);
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
