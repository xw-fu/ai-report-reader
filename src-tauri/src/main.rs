// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use chrono::Local;
use log::{error, info, warn, LevelFilter};
use std::env;
use std::fs::{self, File, OpenOptions};
use std::io::Write;
use std::net::TcpListener;
use std::path::PathBuf;
use std::time::Duration;
use tauri::Manager;
use tauri_plugin_shell::ShellExt;

const DEFAULT_SERVER_PORT: u16 = 5174;
const PORT_RETRY_LIMIT: u16 = 10;
const MAX_HEALTH_CHECK_ATTEMPTS: u32 = 50; // 10 seconds (50 * 200ms)

fn get_config_dir() -> PathBuf {
    let home = env::var("HOME").expect("HOME not set");
    PathBuf::from(home)
        .join("Library")
        .join("Application Support")
        .join("AI Report Reader")
}

fn get_log_dir() -> PathBuf {
    let home = env::var("HOME").expect("HOME not set");
    PathBuf::from(home)
        .join("Library")
        .join("Logs")
        .join("AI Report Reader")
}

fn setup_logging() -> Result<PathBuf, String> {
    let log_dir = get_log_dir();
    fs::create_dir_all(&log_dir).map_err(|e| format!("Failed to create log directory: {}", e))?;

    let log_file_path = log_dir.join(format!(
        "app-{}.log",
        Local::now().format("%Y%m%d-%H%M%S")
    ));

    let log_file = OpenOptions::new()
        .create(true)
        .write(true)
        .append(true)
        .open(&log_file_path)
        .map_err(|e| format!("Failed to open log file: {}", e))?;

    env_logger::Builder::new()
        .filter_level(LevelFilter::Info)
        .format(move |buf, record| {
            writeln!(
                buf,
                "{} [{}] {}",
                Local::now().format("%Y-%m-%d %H:%M:%S"),
                record.level(),
                record.args()
            )
        })
        .target(env_logger::Target::Pipe(Box::new(log_file)))
        .init();

    Ok(log_file_path)
}

fn is_port_available(port: u16) -> bool {
    TcpListener::bind(("127.0.0.1", port)).is_ok()
}

fn find_available_port(start_port: u16) -> Result<u16, String> {
    for offset in 0..PORT_RETRY_LIMIT {
        let port = start_port + offset;
        if is_port_available(port) {
            if offset > 0 {
                warn!(
                    "Port {} was in use, using port {} instead",
                    start_port, port
                );
            }
            return Ok(port);
        }
    }
    Err(format!(
        "Could not find an available port in range {}-{}",
        start_port,
        start_port + PORT_RETRY_LIMIT - 1
    ))
}

async fn wait_for_server_ready(port: u16) -> Result<(), String> {
    let health_check_url = format!("http://localhost:{}/api/health", port);
    let client = reqwest::Client::new();

    for attempt in 1..=MAX_HEALTH_CHECK_ATTEMPTS {
        match client.get(&health_check_url).send().await {
            Ok(response) if response.status().is_success() => {
                info!("Server ready on port {} after {} attempts", port, attempt);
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
    // Initialize logging first
    let log_file_path = match setup_logging() {
        Ok(path) => {
            info!("AI Report Reader starting...");
            info!("Log file: {}", path.display());
            path
        }
        Err(err) => {
            eprintln!("Warning: Failed to setup logging: {}", err);
            eprintln!("Continuing without file logging...");
            PathBuf::new()
        }
    };

    let config_dir = get_config_dir();
    let config_dir_str = config_dir.to_string_lossy().to_string();

    // Find available port
    let server_port = match find_available_port(DEFAULT_SERVER_PORT) {
        Ok(port) => {
            info!("Using port {} for server", port);
            port
        }
        Err(err) => {
            error!("Failed to find available port: {}", err);
            eprintln!("Failed to find available port: {}", err);
            std::process::exit(1);
        }
    };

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
            info!("Starting server sidecar on port {}...", server_port);
            let shell = app_handle.shell();
            let mut sidecar_command = shell
                .sidecar("server-macos-arm64")
                .expect("failed to create server sidecar")
                .env("APP_CONFIG_DIR", &config_dir_str)
                .env("PORT", server_port.to_string());

            // The built web UI ships as a bundle resource (see tauri.conf.json
            // "resources"); tell the sidecar where it is so it can serve the SPA
            // itself. The webview is then pointed at the server's own origin (see
            // navigate() below), keeping the page and its /api + /raw requests
            // same-origin. In `tauri dev` this resource path won't exist (Vite
            // serves the UI), and the sidecar falls back to ../../web/dist.
            if let Ok(resource_dir) = app.path().resource_dir() {
                sidecar_command = sidecar_command.env(
                    "WEB_DIST",
                    resource_dir.join("web-dist").to_string_lossy().to_string(),
                );
            }

            let (mut rx, _child) = sidecar_command
                .spawn()
                .expect("failed to spawn server");

            // Monitor server output in background
            let log_path_clone = log_file_path.clone();
            tauri::async_runtime::spawn(async move {
                while let Some(event) = rx.recv().await {
                    match event {
                        tauri_plugin_shell::process::CommandEvent::Stdout(line) => {
                            let line_str = String::from_utf8_lossy(&line);
                            info!("[server] {}", line_str);
                            println!("[server] {}", line_str);
                        }
                        tauri_plugin_shell::process::CommandEvent::Stderr(line) => {
                            let line_str = String::from_utf8_lossy(&line);
                            warn!("[server] {}", line_str);
                            eprintln!("[server] {}", line_str);
                        }
                        tauri_plugin_shell::process::CommandEvent::Error(err) => {
                            error!("[server] error: {}", err);
                            eprintln!("[server] error: {}", err);
                        }
                        tauri_plugin_shell::process::CommandEvent::Terminated(payload) => {
                            warn!("[server] terminated: {:?}", payload);
                            eprintln!("[server] terminated: {:?}", payload);
                        }
                        _ => {}
                    }
                }
            });

            // Wait for server health check
            let window_clone = window.clone();
            let app_handle_clone = app_handle.clone();
            let log_path_for_error = log_file_path.clone();
            tauri::async_runtime::spawn(async move {
                match wait_for_server_ready(server_port).await {
                    Ok(_) => {
                        info!("Server started successfully on port {}", server_port);
                        println!("Server started successfully on port {}", server_port);

                        // In a bundled build the webview loads the SPA from the
                        // tauri:// custom protocol, which cannot reach the sidecar:
                        // WebKit rejects fetch() against the custom scheme with
                        // "The string did not match the expected pattern.", and the
                        // dynamic port is unknown to relative URLs anyway. The
                        // sidecar already serves the SPA (web/dist) next to its
                        // /api and /raw routes, so point the webview at the server's
                        // own HTTP origin to keep the page and its requests aligned.
                        //
                        // In `tauri dev` the webview is loaded from the Vite dev
                        // server (HMR + /api proxy), which already works, so leave
                        // it alone.
                        if !tauri::is_dev() {
                            let server_url = format!("http://localhost:{}/", server_port);
                            match server_url.parse::<tauri::Url>() {
                                Ok(url) => {
                                    if let Err(err) = window_clone.navigate(url) {
                                        error!("Failed to load UI from {}: {}", server_url, err);
                                    }
                                }
                                Err(err) => {
                                    error!("Failed to parse server URL {}: {}", server_url, err);
                                }
                            }
                        }

                        window_clone.show().unwrap();
                    }
                    Err(err) => {
                        error!("Server startup failed: {}", err);
                        eprintln!("Server startup failed: {}", err);
                        use tauri_plugin_dialog::{DialogExt, MessageDialogKind};
                        let log_msg = if log_path_for_error.as_os_str().is_empty() {
                            String::from("~/Library/Logs/AI Report Reader/")
                        } else {
                            log_path_for_error.display().to_string()
                        };
                        app_handle_clone.dialog()
                            .message(format!(
                                "Failed to start server: {}\n\nCheck logs at:\n{}",
                                err, log_msg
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
                info!("Window close requested, hiding instead");
                window.hide().unwrap();
                api.prevent_close();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
