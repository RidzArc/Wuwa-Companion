use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Query, State,
    },
    response::{IntoResponse, Json},
    routing::{get, post},
    Router,
};
use futures_util::{SinkExt, StreamExt};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{
    collections::HashMap,
    fs,
    path::PathBuf,
    sync::atomic::{AtomicUsize, Ordering},
    sync::Arc,
};
use tokio::net::TcpListener;
use tokio::sync::{broadcast, RwLock};
use tower_http::cors::{Any, CorsLayer};

pub const DEFAULT_SYNC_PORT: u16 = 48291;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SyncMutation {
    pub table: String,
    pub action: String, // "put", "delete", "bulk_put"
    pub key: Option<String>,
    pub data: Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type")]
pub enum SyncMessage {
    #[serde(rename = "PING")]
    Ping,
    #[serde(rename = "PONG")]
    Pong,
    #[serde(rename = "WELCOME")]
    Welcome {
        client_id: String,
        server_time: u64,
        has_state: bool,
    },
    #[serde(rename = "REQUEST_STATE")]
    RequestState,
    #[serde(rename = "FULL_STATE")]
    FullState {
        origin: String,
        version: u64,
        data: HashMap<String, Value>,
    },
    #[serde(rename = "MUTATION")]
    Mutation {
        origin: String,
        timestamp: u64,
        mutation: SyncMutation,
    },
}

#[derive(Debug, Clone, Serialize)]
pub struct ServerHealthResponse {
    pub status: String,
    pub app: String,
    pub port: u16,
    pub version: String,
    pub connected_clients: usize,
    pub last_synced_at: u64,
}

#[derive(Clone)]
pub struct BroadcastPayload {
    pub origin_id: String,
    pub raw: String,
}

pub struct SharedState {
    pub data: RwLock<HashMap<String, Value>>,
    pub last_synced_at: RwLock<u64>,
    pub client_counter: AtomicUsize,
    pub active_clients: AtomicUsize,
    pub tx: broadcast::Sender<BroadcastPayload>,
    pub storage_path: Option<PathBuf>,
}

impl SharedState {
    pub fn new(storage_path: Option<PathBuf>) -> Self {
        let (tx, _) = broadcast::channel(128);
        let mut initial_data = HashMap::new();

        // Load persisted data if exists
        if let Some(ref path) = storage_path {
            if path.exists() {
                if let Ok(content) = fs::read_to_string(path) {
                    if let Ok(loaded) = serde_json::from_str::<HashMap<String, Value>>(&content) {
                        log::info!("[Sync Server] Restored state from disk ({} tables)", loaded.len());
                        initial_data = loaded;
                    }
                }
            }
        }

        Self {
            data: RwLock::new(initial_data),
            last_synced_at: RwLock::new(now_millis()),
            client_counter: AtomicUsize::new(1),
            active_clients: AtomicUsize::new(0),
            tx,
            storage_path,
        }
    }

    pub async fn persist(&self) {
        if let Some(ref path) = self.storage_path {
            let data_lock = self.data.read().await;
            if let Ok(serialized) = serde_json::to_string_pretty(&*data_lock) {
                if let Some(parent) = path.parent() {
                    let _ = fs::create_dir_all(parent);
                }
                let _ = fs::write(path, serialized);
            }
        }
    }
}

pub type AppState = Arc<SharedState>;

fn now_millis() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub async fn start_sync_server(
    port: u16,
    storage_path: Option<PathBuf>,
) -> Result<AppState, Box<dyn std::error::Error + Send + Sync>> {
    let state = Arc::new(SharedState::new(storage_path));
    let state_for_router = state.clone();

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let app = Router::new()
        .route("/health", get(health_handler))
        .route("/api/state", get(get_state_handler).post(post_state_handler))
        .route("/api/gacha-url", get(gacha_url_handler))
        .route("/api/screenshots", get(screenshots_handler))
        .route("/api/screenshot-file", get(screenshot_file_handler))
        .route("/api/open-explorer", post(open_explorer_handler))
        .route("/ws", get(ws_handler))
        .layer(cors)
        .with_state(state_for_router);

    let addr = format!("127.0.0.1:{}", port);
    let listener = TcpListener::bind(&addr).await?;
    log::info!("[Sync Server] Listening on http://{}", addr);

    tokio::spawn(async move {
        if let Err(e) = axum::serve(listener, app).await {
            log::error!("[Sync Server] Server error: {}", e);
        }
    });

    Ok(state)
}

async fn health_handler(State(state): State<AppState>) -> Json<ServerHealthResponse> {
    let last_synced = *state.last_synced_at.read().await;
    Json(ServerHealthResponse {
        status: "ok".to_string(),
        app: "wuwa-companion-desktop".to_string(),
        port: DEFAULT_SYNC_PORT,
        version: "0.1.0".to_string(),
        connected_clients: state.active_clients.load(Ordering::SeqCst),
        last_synced_at: last_synced,
    })
}

#[derive(Deserialize)]
pub struct GachaQuery {
    pub path: Option<String>,
}

async fn gacha_url_handler(Query(query): Query<GachaQuery>) -> Json<crate::gacha::GachaUrlResult> {
    let result = crate::gacha::extract_gacha_url_from_all_logs(query.path.as_deref());
    Json(result)
}

#[derive(Deserialize)]
pub struct ScreenshotsQuery {
    pub path: Option<String>,
}

#[derive(Deserialize)]
pub struct FileQuery {
    pub path: String,
}

#[derive(Deserialize)]
pub struct ExplorerActionPayload {
    pub path: String,
}

async fn screenshots_handler(
    Query(query): Query<ScreenshotsQuery>,
) -> Json<crate::screenshots::ScreenshotGalleryResponse> {
    let res = crate::screenshots::load_screenshots(query.path.as_deref());
    Json(res)
}

async fn screenshot_file_handler(Query(query): Query<FileQuery>) -> impl IntoResponse {
    let path = std::path::PathBuf::from(&query.path);
    if path.is_file() {
        if let Ok(bytes) = std::fs::read(&path) {
            let mime = if query.path.to_lowercase().ends_with(".png") {
                "image/png"
            } else if query.path.to_lowercase().ends_with(".webp") {
                "image/webp"
            } else {
                "image/jpeg"
            };
            return (
                [
                    (axum::http::header::CONTENT_TYPE, mime),
                    (axum::http::header::CACHE_CONTROL, "public, max-age=86400"),
                ],
                bytes,
            )
                .into_response();
        }
    }
    (axum::http::StatusCode::NOT_FOUND, "File not found").into_response()
}

async fn open_explorer_handler(
    Json(payload): Json<ExplorerActionPayload>,
) -> Json<serde_json::Value> {
    let p = std::path::PathBuf::from(&payload.path);
    let success = crate::screenshots::open_in_explorer(&p).is_ok();
    Json(serde_json::json!({ "success": success }))
}

async fn get_state_handler(State(state): State<AppState>) -> Json<HashMap<String, Value>> {
    let data = state.data.read().await;
    Json(data.clone())
}

async fn post_state_handler(
    State(state): State<AppState>,
    Json(body): Json<HashMap<String, Value>>,
) -> Json<serde_json::Value> {
    {
        let mut data = state.data.write().await;
        *data = body;
        *state.last_synced_at.write().await = now_millis();
    }
    state.persist().await;

    // Broadcast full state
    let json_msg = serde_json::to_string(&SyncMessage::FullState {
        origin: "http_post".to_string(),
        version: *state.last_synced_at.read().await,
        data: state.data.read().await.clone(),
    })
    .unwrap_or_default();

    let _ = state.tx.send(BroadcastPayload {
        origin_id: "http_post".to_string(),
        raw: json_msg,
    });

    Json(serde_json::json!({ "success": true }))
}

async fn ws_handler(ws: WebSocketUpgrade, State(state): State<AppState>) -> impl IntoResponse {
    let client_id = format!("client_{}", state.client_counter.fetch_add(1, Ordering::SeqCst));
    ws.on_upgrade(move |socket| handle_socket(socket, state, client_id))
}

async fn handle_socket(socket: WebSocket, state: AppState, client_id: String) {
    state.active_clients.fetch_add(1, Ordering::SeqCst);
    log::info!("[Sync Server] Client connected: {}", client_id);

    let (mut sender, mut receiver) = socket.split();
    let mut rx = state.tx.subscribe();

    // 1. Send WELCOME message to new client
    let has_state = {
        let data = state.data.read().await;
        !data.is_empty()
    };

    let welcome = SyncMessage::Welcome {
        client_id: client_id.clone(),
        server_time: now_millis(),
        has_state,
    };

    if let Ok(json) = serde_json::to_string(&welcome) {
        let _ = sender.send(Message::Text(json)).await;
    }

    // 2. Spawn task to forward broadcast messages from other clients to this socket
    let forwarder_client_id = client_id.clone();
    let forward_task = tokio::spawn(async move {
        while let Ok(payload) = rx.recv().await {
            // Do not echo back to sender
            if payload.origin_id != forwarder_client_id {
                if sender.send(Message::Text(payload.raw)).await.is_err() {
                    break;
                }
            }
        }
    });

    // 3. Process incoming messages from this client
    let receiver_state = state.clone();

    while let Some(Ok(msg)) = receiver.next().await {
        match msg {
            Message::Text(text) => {
                if let Ok(parsed) = serde_json::from_str::<SyncMessage>(&text) {
                    match parsed {
                        SyncMessage::Ping => {
                            // If needed, pong is handled or ignored
                        }
                        SyncMessage::RequestState => {
                            let current_state = receiver_state.data.read().await.clone();
                            let last_synced = *receiver_state.last_synced_at.read().await;
                            let reply = SyncMessage::FullState {
                                origin: "server".to_string(),
                                version: last_synced,
                                data: current_state,
                            };
                            if let Ok(reply_json) = serde_json::to_string(&reply) {
                                let _ = receiver_state.tx.send(BroadcastPayload {
                                    origin_id: "none".to_string(), // Broadcasts to all including requester
                                    raw: reply_json,
                                });
                            }
                        }
                        SyncMessage::FullState { origin, version: _, data } => {
                            {
                                let mut stored = receiver_state.data.write().await;
                                *stored = data;
                                *receiver_state.last_synced_at.write().await = now_millis();
                            }
                            receiver_state.persist().await;

                            let _ = receiver_state.tx.send(BroadcastPayload {
                                origin_id: origin,
                                raw: text,
                            });
                        }
                        SyncMessage::Mutation {
                            origin,
                            timestamp: _,
                            ref mutation,
                        } => {
                            // Apply mutation to local cached data
                            {
                                let mut stored = receiver_state.data.write().await;
                                let table_entry = stored
                                    .entry(mutation.table.clone())
                                    .or_insert_with(|| Value::Array(vec![]));

                                apply_mutation_to_table(table_entry, mutation);
                                *receiver_state.last_synced_at.write().await = now_millis();
                            }
                            receiver_state.persist().await;

                            // Broadcast mutation to other clients
                            let _ = receiver_state.tx.send(BroadcastPayload {
                                origin_id: origin,
                                raw: text,
                            });
                        }
                        _ => {}
                    }
                }
            }
            Message::Close(_) => {
                break;
            }
            _ => {}
        }
    }

    forward_task.abort();
    state.active_clients.fetch_sub(1, Ordering::SeqCst);
    log::info!("[Sync Server] Client disconnected: {}", client_id);
}

fn apply_mutation_to_table(table_data: &mut Value, mutation: &SyncMutation) {
    match mutation.action.as_str() {
        "put" => {
            if let Some(arr) = table_data.as_array_mut() {
                if let Some(new_id) = mutation.mutation_id() {
                    if let Some(pos) = arr.iter().position(|item| item.get("id").and_then(|v| v.as_str()) == Some(&new_id)) {
                        arr[pos] = mutation.data.clone();
                    } else {
                        arr.push(mutation.data.clone());
                    }
                } else {
                    arr.push(mutation.data.clone());
                }
            } else if table_data.is_object() {
                if let (Some(obj), Some(key)) = (table_data.as_object_mut(), &mutation.key) {
                    obj.insert(key.clone(), mutation.data.clone());
                }
            }
        }
        "bulk_put" => {
            if let Some(arr) = table_data.as_array_mut() {
                if let Some(incoming_arr) = mutation.data.as_array() {
                    for incoming_item in incoming_arr {
                        if let Some(new_id) = incoming_item.get("id").and_then(|v| v.as_str()) {
                            if let Some(pos) = arr.iter().position(|item| item.get("id").and_then(|v| v.as_str()) == Some(new_id)) {
                                arr[pos] = incoming_item.clone();
                            } else {
                                arr.push(incoming_item.clone());
                            }
                        } else {
                            arr.push(incoming_item.clone());
                        }
                    }
                }
            }
        }
        "delete" => {
            if let Some(del_id) = &mutation.key {
                if let Some(arr) = table_data.as_array_mut() {
                    arr.retain(|item| item.get("id").and_then(|v| v.as_str()) != Some(del_id.as_str()));
                } else if let Some(obj) = table_data.as_object_mut() {
                    obj.remove(del_id);
                }
            }
        }
        _ => {}
    }
}

impl SyncMutation {
    fn mutation_id(&self) -> Option<String> {
        self.key
            .clone()
            .or_else(|| self.data.get("id").and_then(|v| v.as_str()).map(|s| s.to_string()))
    }
}
