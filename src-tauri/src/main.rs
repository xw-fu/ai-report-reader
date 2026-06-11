// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::env;
use std::path::PathBuf;
use std::time::Duration;
use tauri::Manager;
use tauri_plugin_shell::ShellExt;

const SERVER_PORT: u16 = 5174;
const HEALTH_CHECK_URL: &str = "http://localhost:5174/api/health";
const MAX_HEALTH_CHECK_ATTEMPTS: u32 = 50; // 10 seconds (50 * 200ms)

fn get_config_dir() -> PathBuf {
    let home = env::var("HOME").expect("HOME not set");
    PathBuf::from(home)
        .join("Library")
        .join("Application Support")
        .join("AI Report Reader")
}

async fn wait_for_server_ready() -> Result<(), String> {
    let client = reqwest::Client::new();

    for attempt in 1..=MAX_HEALTH_CHECK_ATTEMPTS {
        match client.get(HEALTH_CHECK_URL).send().await {
            Ok(response) if response.status().is_success() => {
                println!("Server ready after {} attempts", attempt);
                return Ok(());
            }
            _ => {
                tokio::time::sleep(Duration::from_millis(200)).await;
            }
        }
    }

    Err(format!(
        "Server failed to start after {} seconds",
        MAX_HEALTH_CHECK_ATTEMPTS / 5
    ))
}

fn create_app_menu<R: tauri::Runtime>(
    app_handle: &impl tauri::Manager<R>,
) -> tauri::Result<tauri::menu::Menu<R>> {
    use tauri::menu::Menu;

    // Create a simple menu for the application
    // In Tauri 2, detailed menu customization may require native menu APIs
    Menu::new(app_handle)
}

fn main() {
    let config_dir = get_config_dir();
    let config_dir_str = config_dir.to_string_lossy().to_string();

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(move |app| {
            let app_handle = app.handle().clone();

            // Set up menu
            if let Ok(menu) = create_app_menu(&app_handle) {
                let _ = app.set_menu(menu);
            }

            let window = app.get_webview_window("main").unwrap();

            // Hide window initially until server is ready
            window.hide().unwrap();

            // Spawn server sidecar
            let shell = app_handle.shell();
            let sidecar_command = shell
                .sidecar("server-macos-arm64")
                .expect("failed to create server sidecar");

            let (mut rx, _child) = sidecar_command
                .env("APP_CONFIG_DIR", &config_dir_str)
                .env("PORT", SERVER_PORT.to_string())
                .spawn()
                .expect("failed to spawn server");

            // Monitor server output in background
            tauri::async_runtime::spawn(async move {
                while let Some(event) = rx.recv().await {
                    match event {
                        tauri_plugin_shell::process::CommandEvent::Stdout(line) => {
                            println!("[server] {}", String::from_utf8_lossy(&line))
                        }
                        tauri_plugin_shell::process::CommandEvent::Stderr(line) => {
                            eprintln!("[server] {}", String::from_utf8_lossy(&line))
                        }
                        tauri_plugin_shell::process::CommandEvent::Error(err) => {
                            eprintln!("[server] error: {}", err)
                        }
                        tauri_plugin_shell::process::CommandEvent::Terminated(payload) => {
                            eprintln!("[server] terminated: {:?}", payload);
                        }
                        _ => {}
                    }
                }
            });

            // Wait for server health check
            let window_clone = window.clone();
            let app_handle_clone = app_handle.clone();
            tauri::async_runtime::spawn(async move {
                match wait_for_server_ready().await {
                    Ok(_) => {
                        println!("Server started successfully");
                        window_clone.show().unwrap();
                    }
                    Err(err) => {
                        eprintln!("Server startup failed: {}", err);
                        use tauri_plugin_dialog::{DialogExt, MessageDialogKind};
                        app_handle_clone.dialog()
                            .message(format!(
                                "Failed to start server: {}\n\nCheck logs at ~/Library/Logs/AI Report Reader/",
                                err
                            ))
                            .kind(MessageDialogKind::Error)
                            .title("Server Startup Failed")
                            .blocking_show();
                        std::process::exit(1);
                    }
                }
            });

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                // Hide window instead of closing
                window.hide().unwrap();
                api.prevent_close();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
