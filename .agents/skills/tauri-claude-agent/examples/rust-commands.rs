// Tauri Rust Commands for Claude Agent Integration
// src-tauri/src/claude_agent.rs

use serde::{Deserialize, Serialize};
use std::io::{BufRead, BufReader, Write};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::mpsc;
use std::sync::Mutex;
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Manager, State};
use uuid::Uuid;

// ==================== State ====================

pub struct ClaudeAgentState {
    pub child: Mutex<Option<Child>>,
    pub stdin: Mutex<Option<ChildStdin>>,
}

impl Default for ClaudeAgentState {
    fn default() -> Self {
        Self {
            child: Mutex::new(None),
            stdin: Mutex::new(None),
        }
    }
}

// ==================== Types ====================

#[derive(Debug, Serialize, Deserialize)]
pub struct MessageMetadata {
    #[serde(rename = "sessionId")]
    pub session_id: String,
    #[serde(rename = "inputTokens")]
    pub input_tokens: u32,
    #[serde(rename = "outputTokens")]
    pub output_tokens: u32,
    #[serde(rename = "totalCostUsd")]
    pub total_cost_usd: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct KnowledgeAnalysisResult {
    pub title: String,
    #[serde(rename = "aiSummary")]
    pub ai_summary: String,
    #[serde(rename = "aiTags")]
    pub ai_tags: Vec<String>,
    pub tasks: Vec<ExtractedTask>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ExtractedTask {
    pub content: String,
    pub priority: Option<String>,
    #[serde(rename = "dueDate")]
    pub due_date: Option<String>,
}

// ==================== Sidecar Management ====================

fn get_oauth_token(db: &crate::db::Database) -> Option<String> {
    let conn = db.connection();
    conn.query_row(
        "SELECT access_token FROM claude_credentials
         WHERE auth_type = 'oauth'
         ORDER BY updated_at DESC LIMIT 1",
        [],
        |row| row.get(0),
    )
    .ok()
}

pub fn ensure_sidecar_running(
    state: &ClaudeAgentState,
    oauth_token: &str,
    app_handle: &AppHandle,
) -> Result<(), String> {
    let mut child_guard = state.child.lock().map_err(|e| e.to_string())?;

    // Check if already running
    if let Some(ref mut child) = *child_guard {
        match child.try_wait() {
            Ok(None) => return Ok(()), // Still running
            _ => {}                    // Exited, need restart
        }
    }

    // Get sidecar path
    let sidecar_path = app_handle
        .path()
        .resource_dir()
        .map_err(|e| e.to_string())?
        .join("sidecar")
        .join("dist")
        .join("index.js");

    // Spawn process
    let mut child = Command::new("node")
        .arg(&sidecar_path)
        .env("CLAUDE_CODE_OAUTH_TOKEN", oauth_token)
        .env(
            "COMPOSIO_API_KEY",
            std::env::var("COMPOSIO_API_KEY").unwrap_or_default(),
        )
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to spawn sidecar: {}", e))?;

    let stdin = child.stdin.take();
    let stdout = child.stdout.take();

    // Spawn stdout reader thread
    if let Some(stdout) = stdout {
        let app_handle_clone = app_handle.clone();
        thread::spawn(move || {
            let reader = BufReader::new(stdout);

            for line in reader.lines().map_while(Result::ok) {
                if line.trim().is_empty() {
                    continue;
                }

                let msg: serde_json::Value = match serde_json::from_str(&line) {
                    Ok(m) => m,
                    Err(e) => {
                        eprintln!("JSON parse error: {}", e);
                        continue;
                    }
                };

                let msg_type = msg.get("type").and_then(|t| t.as_str());
                let request_id = msg.get("requestId").and_then(|r| r.as_str());

                match (msg_type, request_id) {
                    (Some("chunk"), Some(rid)) => {
                        let event_name = format!("claude-chat-{}", rid);
                        let _ = app_handle_clone.emit(&event_name, msg.get("data"));
                    }
                    (Some("response"), Some(rid)) => {
                        let event_name = format!("claude-response-{}", rid);
                        let _ = app_handle_clone.emit(&event_name, msg.get("data"));
                    }
                    (Some("error"), Some(rid)) => {
                        let event_name = format!("claude-error-{}", rid);
                        let _ = app_handle_clone.emit(&event_name, msg.get("data"));
                    }
                    _ => {}
                }
            }
        });
    }

    *child_guard = Some(child);
    *state.stdin.lock().map_err(|e| e.to_string())? = stdin;

    Ok(())
}

// ==================== Tauri Commands ====================

#[tauri::command]
pub async fn start_claude_chat(
    prompt: String,
    cwd: String,
    session_id: Option<String>,
    model: Option<String>,
    state: State<'_, ClaudeAgentState>,
    db: State<'_, crate::db::Database>,
    app_handle: AppHandle,
) -> Result<String, String> {
    let oauth_token = get_oauth_token(&db).ok_or("Not authenticated")?;
    ensure_sidecar_running(&state, &oauth_token, &app_handle)?;

    let request_id = Uuid::new_v4().to_string();

    let message = serde_json::json!({
        "type": "request",
        "requestId": &request_id,
        "data": {
            "prompt": prompt,
            "cwd": cwd,
            "sessionId": session_id,
            "model": model,
        }
    });

    let mut stdin_guard = state.stdin.lock().map_err(|e| e.to_string())?;
    if let Some(ref mut stdin) = *stdin_guard {
        writeln!(stdin, "{}", message.to_string()).map_err(|e| format!("Write error: {}", e))?;
        stdin
            .flush()
            .map_err(|e| format!("Flush error: {}", e))?;
    } else {
        return Err("Sidecar stdin not available".to_string());
    }

    Ok(request_id)
}

#[tauri::command]
pub fn cancel_claude_chat(
    request_id: String,
    state: State<'_, ClaudeAgentState>,
) -> Result<(), String> {
    let message = serde_json::json!({
        "type": "cancel",
        "requestId": request_id,
    });

    let mut stdin_guard = state.stdin.lock().map_err(|e| e.to_string())?;
    if let Some(ref mut stdin) = *stdin_guard {
        writeln!(stdin, "{}", message.to_string()).map_err(|e| e.to_string())?;
        stdin.flush().map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[tauri::command]
pub async fn analyze_knowledge(
    content: String,
    title: Option<String>,
    file_url: Option<String>,
    file_name: Option<String>,
    state: State<'_, ClaudeAgentState>,
    db: State<'_, crate::db::Database>,
    app_handle: AppHandle,
) -> Result<KnowledgeAnalysisResult, String> {
    let oauth_token = get_oauth_token(&db).ok_or("Not authenticated")?;
    ensure_sidecar_running(&state, &oauth_token, &app_handle)?;

    let request_id = Uuid::new_v4().to_string();
    let event_name = format!("claude-response-{}", request_id);

    let (tx, rx) = mpsc::channel::<Result<KnowledgeAnalysisResult, String>>();

    let listener_id = app_handle.listen(&event_name, move |event| {
        let payload = event.payload();
        match serde_json::from_str::<KnowledgeAnalysisResult>(payload) {
            Ok(result) => {
                let _ = tx.send(Ok(result));
            }
            Err(e) => {
                let _ = tx.send(Err(e.to_string()));
            }
        }
    });

    let message = serde_json::json!({
        "type": "analyze-knowledge",
        "requestId": &request_id,
        "data": {
            "content": content,
            "title": title,
            "fileUrl": file_url,
            "fileName": file_name,
        }
    });

    {
        let mut stdin_guard = state.stdin.lock().map_err(|e| e.to_string())?;
        if let Some(ref mut stdin) = *stdin_guard {
            writeln!(stdin, "{}", message.to_string()).map_err(|e| e.to_string())?;
            stdin.flush().map_err(|e| e.to_string())?;
        }
    }

    // Wait with timeout
    let result = rx
        .recv_timeout(Duration::from_secs(60))
        .map_err(|_| "Analysis timeout")?;

    app_handle.unlisten(listener_id);

    result
}

#[tauri::command]
pub async fn restart_claude_agent(
    state: State<'_, ClaudeAgentState>,
    db: State<'_, crate::db::Database>,
    app_handle: AppHandle,
) -> Result<(), String> {
    stop_claude_agent_internal(&state)?;

    let oauth_token = get_oauth_token(&db).ok_or("Not authenticated")?;
    ensure_sidecar_running(&state, &oauth_token, &app_handle)
}

#[tauri::command]
pub fn stop_claude_agent(state: State<'_, ClaudeAgentState>) -> Result<(), String> {
    stop_claude_agent_internal(&state)
}

fn stop_claude_agent_internal(state: &ClaudeAgentState) -> Result<(), String> {
    let mut child_guard = state.child.lock().map_err(|e| e.to_string())?;

    if let Some(mut child) = child_guard.take() {
        let _ = child.kill();
        let _ = child.wait();
    }

    *state.stdin.lock().map_err(|e| e.to_string())? = None;

    Ok(())
}

// ==================== Calendar Commands ====================

#[derive(Debug, Serialize, Deserialize)]
pub struct CalendarEvent {
    pub id: String,
    pub summary: String,
    pub description: Option<String>,
    pub start: String,
    pub end: String,
    #[serde(rename = "allDay")]
    pub all_day: bool,
}

#[tauri::command]
pub async fn list_calendar_events(
    user_id: String,
    time_min: String,
    time_max: String,
    state: State<'_, ClaudeAgentState>,
    db: State<'_, crate::db::Database>,
    app_handle: AppHandle,
) -> Result<Vec<CalendarEvent>, String> {
    let oauth_token = get_oauth_token(&db).ok_or("Not authenticated")?;
    ensure_sidecar_running(&state, &oauth_token, &app_handle)?;

    let request_id = Uuid::new_v4().to_string();
    let event_name = format!("claude-response-{}", request_id);

    let (tx, rx) = mpsc::channel::<Result<Vec<CalendarEvent>, String>>();

    let listener_id = app_handle.listen(&event_name, move |event| {
        let payload = event.payload();
        match serde_json::from_str::<Vec<CalendarEvent>>(payload) {
            Ok(events) => {
                let _ = tx.send(Ok(events));
            }
            Err(e) => {
                let _ = tx.send(Err(e.to_string()));
            }
        }
    });

    let message = serde_json::json!({
        "type": "calendar-list-events",
        "requestId": &request_id,
        "data": {
            "userId": user_id,
            "timeMin": time_min,
            "timeMax": time_max,
        }
    });

    {
        let mut stdin_guard = state.stdin.lock().map_err(|e| e.to_string())?;
        if let Some(ref mut stdin) = *stdin_guard {
            writeln!(stdin, "{}", message.to_string()).map_err(|e| e.to_string())?;
            stdin.flush().map_err(|e| e.to_string())?;
        }
    }

    let result = rx
        .recv_timeout(Duration::from_secs(30))
        .map_err(|_| "Calendar request timeout")?;

    app_handle.unlisten(listener_id);

    result
}

// ==================== Registration ====================

// In lib.rs or main.rs:
//
// fn main() {
//     tauri::Builder::default()
//         .manage(ClaudeAgentState::default())
//         .manage(Database::new())
//         .invoke_handler(tauri::generate_handler![
//             start_claude_chat,
//             cancel_claude_chat,
//             analyze_knowledge,
//             restart_claude_agent,
//             stop_claude_agent,
//             list_calendar_events,
//             // OAuth commands from claude_auth.rs
//             start_claude_oauth,
//             exchange_oauth_code,
//             refresh_claude_oauth_token,
//             has_refresh_token,
//             clear_claude_credentials,
//         ])
//         .run(tauri::generate_context!())
//         .expect("error while running tauri application");
// }
