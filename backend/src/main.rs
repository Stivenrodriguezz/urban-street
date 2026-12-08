use axum::{
    extract::{Multipart, Path, Query, State},
    http::{HeaderMap, StatusCode},
    routing::{delete, get, post, put},
    Json, Router,
};
use chrono::{Duration, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    env,
    sync::{Arc, Mutex},
};
use tower_http::{cors::CorsLayer, services::ServeDir};
use uuid::Uuid;

// ==========================================
// 1. CONFIGURACIÓN NUBE Y MODELOS v5.0
// ==========================================

#[derive(Clone)]
struct CloudConfig {
    supabase_url: String,
    supabase_key: String,
    supabase_bucket: String,
    wompi_env: String,
    wompi_public_key: String,
    wompi_private_key: String,
    wompi_integrity_secret: String,
    frontend_url: String,
    backend_url: String,
}

impl CloudConfig {
    fn from_env() -> Self {
        Self {
            supabase_url: env::var("SUPABASE_URL")
                .unwrap_or_default()
                .trim()
                .trim_end_matches('/')
                .to_string(),
            supabase_key: env::var("SUPABASE_SERVICE_ROLE_KEY")
                .unwrap_or_default()
                .trim()
                .to_string(),
            supabase_bucket: env::var("SUPABASE_BUCKET")
                .unwrap_or_else(|_| "urban-street-media".to_string())
                .trim()
                .to_string(),
            wompi_env: env::var("WOMPI_ENV")
                .unwrap_or_else(|_| "sandbox".to_string())
                .trim()
                .to_string(),
            wompi_public_key: env::var("WOMPI_PUBLIC_KEY")
                .unwrap_or_default()
                .trim()
                .to_string(),
            wompi_private_key: env::var("WOMPI_PRIVATE_KEY")
                .unwrap_or_default()
                .trim()
                .to_string(),
            wompi_integrity_secret: env::var("WOMPI_INTEGRITY_SECRET")
                .unwrap_or_default()
                .trim()
                .to_string(),
            frontend_url: env::var("FRONTEND_URL")
                .unwrap_or_else(|_| "http://localhost:3000".to_string())
                .trim()
                .to_string(),
            backend_url: env::var("BACKEND_URL")
                .unwrap_or_else(|_| "http://localhost:8080".to_string())
                .trim()
                .to_string(),
        }
    }

    fn supabase_activo(&self) -> bool {
        !self.supabase_url.is_empty()
            && !self.supabase_key.is_empty()
            && !self.supabase_key.contains("PEGA_AQUI")
    }
}

fn aplicar_auth_supabase(req: reqwest::RequestBuilder, key: &str) -> reqwest::RequestBuilder {
    let req = req.header("apikey", key);
    if key.starts_with("eyJ") {
        req.header("Authorization", format!("Bearer {}", key))
    } else {
        req
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct Producto {
    id: String,
    nombre: String,
    categoria: String,
    genero: String,
    precio: u64,
    precio_descuento: Option<u64>,
    es_drop_exclusivo: bool,
    activo: bool,
    tallas_stock: HashMap<String, u32>,
    imagen_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct NuevaColeccionConfig {
    titulo: String,
    subtitulo: String,
    descripcion: String,
    fecha_lanzamiento_iso: String,
    media_url: String,
    media_tipo: String,
    tipografia: String,
    color_texto: String,
    etiquetas: Vec<String>,
    activa: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct ReglaDescuento {
    activa: bool,
    tipo_descuento: String,
    valor_descuento: u64,
    cantidad_minima_prendas: u32,
    monto_minimo_cop: u64,
    envio_gratis_desde_cop: u64,
    codigo_cupon: String,
    mensaje_promo: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct UsuarioStaff {
    id: String,
    nombre: String,
    rol: String,
    token_acceso: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct PostulacionEmpleo {
    id: String,
    fecha: String,
    nombre_completo: String,
    ciudad: String,
    whatsapp: String,
    cv_url: String,
    nombre_archivo: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct ReservaTemporal {
    reserva_id: String,
    producto_id: String,
    talla: String,
    cantidad: u32,
    expira_en_iso: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct ItemFactura {
    producto_id: String,
    nombre: String,
    categoria: String,
    talla: String,
    cantidad: u32,
    precio_unitario: u64,
    tenia_descuento_individual: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct FacturaAutomatica {
    consecutivo: u32,
    numero_factura: String,
    fecha_emision: String,
    fecha_iso: String,
    cliente_nombre: String,
    cliente_whatsapp: String,
    pais: String,
    departamento: String,
    ciudad: String,
    direccion_envio: String,
    tipo_entrega: String,
    fecha_entrega_programada: String,
    tiempo_estimado_entrega: String,
    canal_venta: String,
    vendedor_id: Option<String>,
    vendedor_nombre: String,
    metodo_pago: String,
    es_combo_outfit: bool,
    items: Vec<ItemFactura>,
    detalle_items: String,
    subtotal_prendas_cop: u64,
    descuento_aplicado_cop: u64,
    valor_domicilio_cop: u64,
    total_pagado_cop: u64,
    estado_pago: String,
    despachado: bool,
    motivo_anulacion: Option<String>,
    anulado_por: Option<String>,
    fecha_anulacion: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct TiendaData {
    productos: Vec<Producto>,
    coleccion: NuevaColeccionConfig,
    regla_descuento: ReglaDescuento,
    staff: Vec<UsuarioStaff>,
    postulaciones: Vec<PostulacionEmpleo>,
    reservas: Vec<ReservaTemporal>,
    facturas: Vec<FacturaAutomatica>,
    consecutivo_factura: u32,
}

struct AppState {
    data: Mutex<TiendaData>,
    http: reqwest::Client,
    cloud: CloudConfig,
}

type SharedState = Arc<AppState>;

// ==========================================
// 2. DTOs DE PETICIONES Y REPORTES
// ==========================================

#[derive(Debug, Deserialize)]
struct CrearProductoAdmin {
    nombre: String,
    categoria: String,
    genero: String,
    precio: u64,
    precio_descuento: Option<u64>,
    es_drop_exclusivo: bool,
    tallas_stock: HashMap<String, u32>,
    imagen_url: String,
}

#[derive(Debug, Deserialize)]
struct ActualizarProductoAdmin {
    precio: Option<u64>,
    precio_descuento: Option<u64>,
    activo: Option<bool>,
    tallas_stock: Option<HashMap<String, u32>>,
}

#[derive(Debug, Deserialize)]
struct CrearVendedor {
    nombre: String,
    token_acceso: String,
}

#[derive(Debug, Deserialize)]
struct SolicitudReserva {
    producto_id: String,
    talla: String,
    cantidad: u32,
}

#[derive(Debug, Deserialize)]
struct SolicitudEnvio {
    pais: String,
    departamento: String,
    ciudad: String,
    direccion: String,
    es_express: bool,
}

#[derive(Debug, Serialize)]
struct RespuestaEnvio {
    origen: String,
    destino: String,
    express_habilitado: bool,
    valor_domicilio_cop: u64,
    tiempo_estimado: String,
    nota_tarifa: String,
}

#[derive(Debug, Deserialize)]
struct ItemOrdenRequest {
    producto_id: String,
    talla: String,
    cantidad: u32,
}

#[derive(Debug, Deserialize)]
struct SolicitudOrdenCompleta {
    items: Vec<ItemOrdenRequest>,
    cliente_nombre: String,
    cliente_whatsapp: String,
    pais: String,
    departamento: String,
    ciudad: String,
    direccion_envio: String,
    tipo_entrega: String,
    fecha_entrega_programada: String,
    canal: String,
    metodo_pago: String,
    es_combo_outfit: bool,
    cupon_aplicado: Option<String>,
}

#[derive(Debug, Deserialize)]
struct IniciarWompiRequest {
    numero_factura: String,
}

#[derive(Debug, Serialize)]
struct RespuestaWompiInicio {
    modo_real: bool,
    checkout_url: String,
    referencia: String,
    monto_centavos: u64,
    public_key: String,
}

#[derive(Debug, Deserialize)]
struct WebhookPagoManual {
    numero_factura: String,
    estado_transaccion: String,
}

#[derive(Debug, Deserialize)]
struct AnularFacturaRequest {
    motivo: String,
}

#[derive(Debug, Deserialize)]
struct FiltroFechas {
    periodo: Option<String>,
    fecha_inicio: Option<String>,
    fecha_fin: Option<String>,
}

#[derive(Debug, Serialize)]
struct MetricaItem {
    etiqueta: String,
    cantidad: u64,
    ingresos_cop: u64,
}

#[derive(Debug, Serialize)]
struct ReporteDashboard {
    periodo: String,
    rango_aplicado: String,
    total_ingresos_cop: u64,
    facturas_pagadas: usize,
    facturas_pendientes: usize,
    facturas_rechazadas: usize,
    facturas_anuladas: usize,
    total_anulado_cop: u64,
    ticket_promedio_cop: u64,
    prendas_vendidas: u32,
    por_vendedor: Vec<MetricaItem>,
    por_categoria: Vec<MetricaItem>,
    prendas_top: Vec<MetricaItem>,
    tallas_top: Vec<MetricaItem>,
    ciudades_top: Vec<MetricaItem>,
    ventas_descuento_vs_normal: Vec<MetricaItem>,
    ventas_combo_vs_individual: Vec<MetricaItem>,
    rangos_precio: Vec<MetricaItem>,
    facturas: Vec<FacturaAutomatica>,
}

#[derive(Debug, Serialize)]
struct ReporteVendedorPersonal {
    vendedor_nombre: String,
    rango_aplicado: String,
    ventas_realizadas: usize,
    ventas_anuladas: usize,
    prendas_vendidas: u32,
    total_vendido_cop: u64,
    facturas: Vec<FacturaAutomatica>,
}

#[derive(Debug, Deserialize)]
struct MensajeBotWhatsApp {
    telefono_cliente: String,
    mensaje: String,
    estatura_cm: Option<u32>,
}

#[derive(Debug, Serialize)]
struct RespuestaBotIA {
    respuesta_texto: String,
    productos_sugeridos: Vec<Producto>,
}

// ==========================================
// 3. SINCRONIZACIÓN CON SUPABASE (NUBE)
// ==========================================

fn datos_iniciales() -> TiendaData {
    let mut stock_hoodie = HashMap::new();
    stock_hoodie.insert("S".to_string(), 4);
    stock_hoodie.insert("M".to_string(), 7);
    stock_hoodie.insert("L".to_string(), 5);
    stock_hoodie.insert("XL".to_string(), 4);

    let mut stock_cargo = HashMap::new();
    stock_cargo.insert("28".to_string(), 3);
    stock_cargo.insert("30".to_string(), 6);
    stock_cargo.insert("32".to_string(), 6);
    stock_cargo.insert("34".to_string(), 4);

    let mut stock_tee = HashMap::new();
    stock_tee.insert("XS".to_string(), 3);
    stock_tee.insert("S".to_string(), 8);
    stock_tee.insert("M".to_string(), 10);
    stock_tee.insert("L".to_string(), 7);
    stock_tee.insert("XL".to_string(), 5);

    TiendaData {
        productos: vec![
            Producto {
                id: "US-001".to_string(),
                nombre: "Hoodie Shadow Crown Heavyweight 450g".to_string(),
                categoria: "Hoodies".to_string(),
                genero: "Unisex".to_string(),
                precio: 175000,
                precio_descuento: None,
                es_drop_exclusivo: true,
                activo: true,
                tallas_stock: stock_hoodie,
                imagen_url: "".to_string(),
            },
            Producto {
                id: "US-002".to_string(),
                nombre: "Cargo Baggy Camo Purple Edition".to_string(),
                categoria: "Pantalones Cargo".to_string(),
                genero: "Hombre".to_string(),
                precio: 185000,
                precio_descuento: Some(155000),
                es_drop_exclusivo: true,
                activo: true,
                tallas_stock: stock_cargo,
                imagen_url: "".to_string(),
            },
            Producto {
                id: "US-003".to_string(),
                nombre: "Camiseta Boxy Fit Royal Graffiti".to_string(),
                categoria: "Camisetas Oversize".to_string(),
                genero: "Unisex".to_string(),
                precio: 105000,
                precio_descuento: None,
                es_drop_exclusivo: false,
                activo: true,
                tallas_stock: stock_tee,
                imagen_url: "".to_string(),
            },
        ],
        coleccion: NuevaColeccionConfig {
            titulo: "SHADOW CROWN // NUEVA COLECCIÓN".to_string(),
            subtitulo: "EDICIÓN LIMITADA • FLOW DE OTRO NIVEL".to_string(),
            descripcion: "Siluetas heavyweight de alto gramaje, estampados reactivos y cortes boxy exclusivos diseñados en Bogotá.".to_string(),
            fecha_lanzamiento_iso: (Utc::now() - Duration::minutes(5)).to_rfc3339(),
            media_url: "".to_string(),
            media_tipo: "imagen".to_string(),
            tipografia: "font-black italic tracking-tight".to_string(),
            color_texto: "#FFFFFF".to_string(),
            etiquetas: vec![
                "Nueva Colección".to_string(),
                "Precios Exclusivos".to_string(),
                "Entregas Rápidas".to_string(),
            ],
            activa: true,
        },
        regla_descuento: ReglaDescuento {
            activa: true,
            tipo_descuento: "PORCENTAJE".to_string(),
            valor_descuento: 12,
            cantidad_minima_prendas: 3,
            monto_minimo_cop: 380000,
            envio_gratis_desde_cop: 450000,
            codigo_cupon: "URBANVIP".to_string(),
            mensaje_promo: "Lleva 3 prendas, supera $380.000 COP o usa el cupón URBANVIP y activa 12% OFF en tu pinta".to_string(),
        },
        staff: vec![
            UsuarioStaff {
                id: "STF-01".to_string(),
                nombre: "Gilder Vallejo (CEO)".to_string(),
                rol: "ADMIN".to_string(),
                token_acceso: "URBAN-ADMIN-2026".to_string(),
            },
            UsuarioStaff {
                id: "STF-02".to_string(),
                nombre: "Vendedor Sede Bogotá".to_string(),
                rol: "VENDEDOR".to_string(),
                token_acceso: "VENDEDOR-01".to_string(),
            },
        ],
        postulaciones: Vec::new(),
        reservas: Vec::new(),
        facturas: Vec::new(),
        consecutivo_factura: 0,
    }
}

async fn cargar_desde_supabase(http: &reqwest::Client, cloud: &CloudConfig) -> TiendaData {
    if !cloud.supabase_activo() {
        println!("⚠️ Falta pegar SUPABASE_SERVICE_ROLE_KEY en backend/.env — operando en memoria local.");
        return datos_iniciales();
    }

    let url = format!(
        "{}/rest/v1/urban_street_estado?id=eq.principal&select=datos",
        cloud.supabase_url
    );

    if let Ok(resp) = aplicar_auth_supabase(http.get(&url), &cloud.supabase_key)
        .send()
        .await
    {
        if resp.status().is_success() {
            if let Ok(filas) = resp.json::<Vec<serde_json::Value>>().await {
                if let Some(primera) = filas.first() {
                    if let Some(datos_val) = primera.get("datos") {
                        if let Ok(estado_nube) = serde_json::from_value::<TiendaData>(datos_val.clone()) {
                            println!("☁️ Estado de Urban Street cargado desde Supabase PostgreSQL.");
                            return estado_nube;
                        }
                    }
                }
            }
        } else {
            println!("⚠️ Supabase respondió estado HTTP {}: revisa tu Secret Key en backend/.env", resp.status());
        }
    }

    let inicial = datos_iniciales();
    sincronizar_nube_ahora(http, cloud, &inicial, None).await;
    println!("☁️ Base de datos inicializada en Supabase PostgreSQL.");
    inicial
}

async fn sincronizar_nube_ahora(
    http: &reqwest::Client,
    cloud: &CloudConfig,
    snap: &TiendaData,
    factura_opt: Option<&FacturaAutomatica>,
) {
    if !cloud.supabase_activo() {
        return;
    }

    let url_estado = format!("{}/rest/v1/urban_street_estado", cloud.supabase_url);
    let body_estado = serde_json::json!({
        "id": "principal",
        "datos": snap,
        "actualizado_en": Utc::now().to_rfc3339(),
    });

    let _ = aplicar_auth_supabase(http.post(&url_estado), &cloud.supabase_key)
        .header("Content-Type", "application/json")
        .header("Prefer", "resolution=merge-duplicates")
        .json(&body_estado)
        .send()
        .await;

    if let Some(fac) = factura_opt {
        let url_fac = format!("{}/rest/v1/urban_street_facturas", cloud.supabase_url);
        let body_fac = serde_json::json!({
            "numero_factura": fac.numero_factura,
            "consecutivo": fac.consecutivo,
            "fecha_emision": fac.fecha_emision,
            "cliente_nombre": fac.cliente_nombre,
            "cliente_whatsapp": fac.cliente_whatsapp,
            "ciudad": fac.ciudad,
            "vendedor_nombre": fac.vendedor_nombre,
            "metodo_pago": fac.metodo_pago,
            "detalle_items": fac.detalle_items,
            "total_pagado_cop": fac.total_pagado_cop,
            "estado_pago": fac.estado_pago,
            "despachado": fac.despachado,
            "motivo_anulacion": fac.motivo_anulacion,
            "anulado_por": fac.anulado_por,
            "fecha_anulacion": fac.fecha_anulacion,
            "datos_completos": fac,
            "actualizado_en": Utc::now().to_rfc3339(),
        });

        let _ = aplicar_auth_supabase(http.post(&url_fac), &cloud.supabase_key)
            .header("Content-Type", "application/json")
            .header("Prefer", "resolution=merge-duplicates")
            .json(&body_fac)
            .send()
            .await;
    }
}

fn sincronizar_nube_async(
    http: reqwest::Client,
    cloud: CloudConfig,
    snap: TiendaData,
    factura_opt: Option<FacturaAutomatica>,
) {
    tokio::spawn(async move {
        sincronizar_nube_ahora(&http, &cloud, &snap, factura_opt.as_ref()).await;
    });
}

async fn subir_archivo_storage_o_local(
    http: &reqwest::Client,
    cloud: &CloudConfig,
    nombre_archivo: &str,
    content_type: &str,
    bytes: Vec<u8>,
) -> Result<String, String> {
    if cloud.supabase_activo() {
        let upload_url = format!(
            "{}/storage/v1/object/{}/{}",
            cloud.supabase_url, cloud.supabase_bucket, nombre_archivo
        );

        let resp = aplicar_auth_supabase(http.post(&upload_url), &cloud.supabase_key)
            .header("Content-Type", content_type)
            .header("x-upsert", "true")
            .body(bytes.clone())
            .send()
            .await
            .map_err(|e| e.to_string())?;

        if resp.status().is_success() {
            return Ok(format!(
                "{}/storage/v1/object/public/{}/{}",
                cloud.supabase_url, cloud.supabase_bucket, nombre_archivo
            ));
        }
    }

    tokio::fs::create_dir_all("uploads").await.ok();
    let ruta = format!("uploads/{}", nombre_archivo);
    tokio::fs::write(&ruta, &bytes)
        .await
        .map_err(|e| e.to_string())?;
    Ok(format!("{}/uploads/{}", cloud.backend_url, nombre_archivo))
}

// ==========================================
// 4. SERVIDOR PRINCIPAL
// ==========================================

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();
    tokio::fs::create_dir_all("uploads").await.ok();

    let cloud = CloudConfig::from_env();
    let http = reqwest::Client::new();
    let data_inicial = cargar_desde_supabase(&http, &cloud).await;

    let estado = Arc::new(AppState {
        data: Mutex::new(data_inicial),
        http,
        cloud,
    });

    // Vigilante concurrente: libera reservas expiradas de 10 minutos
    let estado_vigilante = Arc::clone(&estado);
    tokio::spawn(async move {
        loop {
            tokio::time::sleep(std::time::Duration::from_secs(30)).await;
            let snap_opt = {
                let mut data = estado_vigilante.data.lock().unwrap();
                let ahora = Utc::now();
                let mut expiradas = Vec::new();

                data.reservas.retain(|r| {
                    let exp = chrono::DateTime::parse_from_rfc3339(&r.expira_en_iso)
                        .map(|dt| dt.with_timezone(&Utc))
                        .unwrap_or(ahora);
                    if ahora > exp {
                        expiradas.push(r.clone());
                        false
                    } else {
                        true
                    }
                });

                if !expiradas.is_empty() {
                    for r in expiradas {
                        if let Some(prod) = data.productos.iter_mut().find(|p| p.id == r.producto_id) {
                            if let Some(stock) = prod.tallas_stock.get_mut(&r.talla) {
                                *stock += r.cantidad;
                            }
                        }
                    }
                    Some(data.clone())
                } else {
                    None
                }
            };

            if let Some(snap) = snap_opt {
                sincronizar_nube_async(
                    estado_vigilante.http.clone(),
                    estado_vigilante.cloud.clone(),
                    snap,
                    None,
                );
            }
        }
    });

    let app = Router::new()
        .route("/", get(|| async { "Urban Street Engine v5.0 Cloud (Supabase + Wompi) - Online" }))
        // Rutas Públicas Tienda
        .route("/api/productos", get(listar_productos))
        .route("/api/coleccion", get(obtener_coleccion))
        .route("/api/regla-descuento", get(obtener_regla_descuento))
        .route("/api/calcular-envio", post(calcular_tarifa_envio))
        .route("/api/reservar", post(reservar_stock_temporal))
        .route("/api/orden", post(crear_orden_con_consecutivo))
        .route("/api/trabaja-con-nosotros", post(recibir_postulacion_cv))
        // Pasarela Wompi & Simulador Local
        .route("/api/pagos/wompi/iniciar", post(iniciar_checkout_wompi))
        .route("/api/pagos/wompi/verificar/:transaction_id", get(verificar_transaccion_wompi))
        .route("/api/webhook/wompi", post(webhook_oficial_wompi))
        .route("/api/webhook/pagos", post(webhook_confirmacion_manual))
        // Asistente IA "Gilder"
        .route("/api/bot/whatsapp-ia", post(asistente_ia_gilder))
        // Staff (Vendedores y Admin)
        .route("/api/staff/login", post(verificar_rol_staff))
        .route("/api/staff/despachar/:numero_factura", put(marcar_pedido_despachado))
        .route("/api/staff/anular/:numero_factura", put(anular_factura_prueba_o_error))
        .route("/api/staff/pedidos", get(listar_pedidos_vendedor))
        .route("/api/staff/mis-ventas", get(vendedor_mis_ventas))
        // Exclusivas Administrador
        .route("/api/admin/upload", post(admin_subir_archivo))
        .route("/api/admin/coleccion", put(admin_actualizar_coleccion))
        .route("/api/admin/productos", post(admin_crear_producto))
        .route("/api/admin/productos/:id", put(admin_actualizar_producto))
        .route("/api/admin/regla-descuento", put(admin_actualizar_descuento))
        .route("/api/admin/dashboard", get(admin_dashboard_ventas))
        .route("/api/admin/postulaciones", get(admin_listar_postulaciones))
        .route("/api/admin/vendedores", get(admin_listar_staff).post(admin_crear_vendedor))
        .route("/api/admin/vendedores/:id", delete(admin_eliminar_vendedor))
        .nest_service("/uploads", ServeDir::new("uploads"))
        .layer(CorsLayer::permissive())
        .with_state(estado);

    println!("🚀 Urban Street Engine v5.0 Cloud corriendo en http://localhost:8080");
    let listener = tokio::net::TcpListener::bind("0.0.0.0:8080").await.unwrap();
    axum::serve(listener, app).await.unwrap();
}

// ==========================================
// 5. HELPERS DE ROLES, FECHAS Y ENVÍOS
// ==========================================

fn obtener_usuario_por_token(headers: &HeaderMap, data: &TiendaData) -> Option<UsuarioStaff> {
    let token = headers.get("x-staff-token").and_then(|v| v.to_str().ok())?;
    data.staff.iter().find(|u| u.token_acceso == token).cloned()
}

fn exigir_admin(headers: &HeaderMap, data: &TiendaData) -> Result<UsuarioStaff, (StatusCode, String)> {
    match obtener_usuario_por_token(headers, data) {
        Some(u) if u.rol == "ADMIN" => Ok(u),
        _ => Err((StatusCode::UNAUTHORIZED, "Acceso exclusivo de Administrador".to_string())),
    }
}

fn exigir_staff(headers: &HeaderMap, data: &TiendaData) -> Result<UsuarioStaff, (StatusCode, String)> {
    obtener_usuario_por_token(headers, data)
        .ok_or((StatusCode::UNAUTHORIZED, "Credencial de personal inválida".to_string()))
}

fn parsear_fecha_factura(f: &FacturaAutomatica) -> chrono::DateTime<Utc> {
    chrono::DateTime::parse_from_rfc3339(&f.fecha_iso)
        .map(|dt| dt.with_timezone(&Utc))
        .unwrap_or_else(|_| Utc::now())
}

fn filtrar_facturas_por_rango(
    facturas: &[FacturaAutomatica],
    filtro: &FiltroFechas,
) -> (Vec<FacturaAutomatica>, String) {
    let ahora = Utc::now();

    let inicio_opt = filtro
        .fecha_inicio
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .and_then(|s| NaiveDate::parse_from_str(s.trim(), "%Y-%m-%d").ok());

    let fin_opt = filtro
        .fecha_fin
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .and_then(|s| NaiveDate::parse_from_str(s.trim(), "%Y-%m-%d").ok());

    if inicio_opt.is_some() || fin_opt.is_some() {
        let filtradas: Vec<FacturaAutomatica> = facturas
            .iter()
            .filter(|f| {
                let d = parsear_fecha_factura(f).date_naive();
                let ok_ini = inicio_opt.map(|ini| d >= ini).unwrap_or(true);
                let ok_fin = fin_opt.map(|fin| d <= fin).unwrap_or(true);
                ok_ini && ok_fin
            })
            .rev()
            .cloned()
            .collect();

        let etiqueta = format!(
            "{} a {}",
            inicio_opt.map(|d| d.to_string()).unwrap_or_else(|| "Inicio".to_string()),
            fin_opt.map(|d| d.to_string()).unwrap_or_else(|| "Hoy".to_string())
        );
        return (filtradas, etiqueta);
    }

    let periodo = filtro.periodo.as_deref().unwrap_or("mes");
    let dias_limite = match periodo {
        "dia" => 1,
        "semana" => 7,
        "mes" => 30,
        "trimestral" => 90,
        "semestral" => 180,
        "anual" => 365,
        _ => 30,
    };

    let fecha_corte = ahora - Duration::days(dias_limite);
    let filtradas: Vec<FacturaAutomatica> = facturas
        .iter()
        .filter(|f| parsear_fecha_factura(f) >= fecha_corte)
        .rev()
        .cloned()
        .collect();

    (filtradas, periodo.to_uppercase())
}

fn logica_envio_bogota(
    pais: &str,
    departamento: &str,
    ciudad: &str,
    direccion: &str,
    es_express_solicitado: bool,
) -> (bool, u64, String, String) {
    let pais_norm = pais.trim().to_lowercase();
    let depto_norm = departamento.trim().to_lowercase();
    let ciudad_norm = ciudad.trim().to_lowercase();
    let dir_norm = direccion.trim().to_lowercase();

    let es_bogota = ciudad_norm.contains("bogotá")
        || ciudad_norm.contains("bogota")
        || depto_norm.contains("bogotá")
        || depto_norm.contains("bogota");
    let es_soacha = ciudad_norm.contains("soacha");

    let express_habilitado = pais_norm == "colombia" && (es_bogota || es_soacha);
    let aplicar_express = express_habilitado && es_express_solicitado;

    let es_zona_extendida = [
        "vereda", "km ", "kilometro", "kilómetro", "parcela", "finca", "usme",
        "ciudad bolivar", "ciudad bolívar", "bosa", "suba", "san cristobal",
        "san cristóbal", "alto", "cazuca", "cazucá", "compartir", "indumil", "corregimiento",
    ]
    .iter()
    .any(|&kw| dir_norm.contains(kw));

    let recargo_direccion: u64 = if !dir_norm.is_empty() && es_zona_extendida { 3500 } else { 0 };

    if pais_norm != "colombia" {
        let tarifa_intl = match pais_norm.as_str() {
            "estados unidos" => 128000,
            "méxico" | "mexico" => 118000,
            "españa" | "espana" => 145000,
            _ => 150000,
        };
        return (
            false,
            tarifa_intl + recargo_direccion,
            "4 a 7 días hábiles (Envío Internacional Certificado)".to_string(),
            "Tarifa aérea internacional asegurada desde Bogotá D.C.".to_string(),
        );
    }

    if es_bogota {
        if aplicar_express {
            (
                true,
                16500 + recargo_direccion,
                "Hoy mismo • Express (2 a 4 horas en Bogotá D.C.)".to_string(),
                "Mensajería prioritaria directa dentro de Bogotá D.C.".to_string(),
            )
        } else {
            (
                true,
                9500 + recargo_direccion,
                "1 a 2 días hábiles (Bogotá D.C.)".to_string(),
                "Tarifa urbana estándar garantizada en Bogotá D.C.".to_string(),
            )
        }
    } else if es_soacha {
        if aplicar_express {
            (
                true,
                19500 + recargo_direccion,
                "Hoy mismo • Express (3 a 5 horas a Soacha)".to_string(),
                "Mensajería prioritaria Bogotá - Soacha".to_string(),
            )
        } else {
            (
                true,
                11500 + recargo_direccion,
                "1 a 2 días hábiles (Soacha)".to_string(),
                "Tarifa metropolitano Soacha garantizada".to_string(),
            )
        }
    } else if depto_norm.contains("cundinamarca") {
        (
            false,
            13500 + recargo_direccion,
            "1 a 2 días hábiles (Cundinamarca)".to_string(),
            "Tarifa transportadora regional Cundinamarca".to_string(),
        )
    } else if [
        "antioquia", "valle del cauca", "atlántico", "atlantico", "santander",
        "bolívar", "bolivar", "risaralda", "caldas", "quindío", "quindio",
        "tolima", "huila", "meta", "norte de santander", "boyacá", "boyaca",
        "cesar", "córdoba", "cordoba", "magdalena", "sucre", "nariño", "narino",
        "cauca", "casanare",
    ]
    .iter()
    .any(|&d| depto_norm.contains(d))
    {
        (
            false,
            17500 + recargo_direccion,
            "2 a 3 días hábiles (Trayecto Nacional)".to_string(),
            "Tarifa transportadora nacional asegurada desde Bogotá".to_string(),
        )
    } else {
        (
            false,
            26500 + recargo_direccion,
            "3 a 5 días hábiles (Trayecto Especial Nacional)".to_string(),
            "Trayecto especial aéreo/terrestre asegurado sin pérdida".to_string(),
        )
    }
}

fn aplicar_estado_transaccion(
    data: &mut TiendaData,
    numero_factura: &str,
    estado_tx: &str,
) -> Option<FacturaAutomatica> {
    let idx = data.facturas.iter().position(|f| f.numero_factura == numero_factura)?;
    if data.facturas[idx].estado_pago == "ANULADA" {
        return Some(data.facturas[idx].clone());
    }

    if estado_tx == "APPROVED" {
        data.facturas[idx].estado_pago = "PAGADO_RECIBIDO".to_string();
    } else if matches!(estado_tx, "DECLINED" | "VOIDED" | "ERROR") {
        if data.facturas[idx].estado_pago != "PAGO_RECHAZADO" {
            let items_devolver = data.facturas[idx].items.clone();
            for item in items_devolver {
                if let Some(prod) = data.productos.iter_mut().find(|p| p.id == item.producto_id) {
                    if let Some(stock) = prod.tallas_stock.get_mut(&item.talla) {
                        *stock += item.cantidad;
                    }
                }
            }
        }
        data.facturas[idx].estado_pago = "PAGO_RECHAZADO".to_string();
    }

    Some(data.facturas[idx].clone())
}

// ==========================================
// 6. ENDPOINTS TIENDA, ÓRDENES Y WOMPI
// ==========================================

async fn listar_productos(State(state): State<SharedState>) -> Json<Vec<Producto>> {
    let data = state.data.lock().unwrap();
    Json(data.productos.iter().filter(|p| p.activo).cloned().collect())
}

async fn obtener_coleccion(State(state): State<SharedState>) -> Json<NuevaColeccionConfig> {
    let data = state.data.lock().unwrap();
    Json(data.coleccion.clone())
}

async fn obtener_regla_descuento(State(state): State<SharedState>) -> Json<ReglaDescuento> {
    let data = state.data.lock().unwrap();
    Json(data.regla_descuento.clone())
}

async fn calcular_tarifa_envio(Json(payload): Json<SolicitudEnvio>) -> Json<RespuestaEnvio> {
    let (express_ok, valor, tiempo, nota) = logica_envio_bogota(
        &payload.pais,
        &payload.departamento,
        &payload.ciudad,
        &payload.direccion,
        payload.es_express,
    );
    Json(RespuestaEnvio {
        origen: "Bogotá D.C.".to_string(),
        destino: format!("{}, {} ({})", payload.ciudad, payload.departamento, payload.pais),
        express_habilitado: express_ok,
        valor_domicilio_cop: valor,
        tiempo_estimado: tiempo,
        nota_tarifa: nota,
    })
}

async fn reservar_stock_temporal(
    State(state): State<SharedState>,
    Json(payload): Json<SolicitudReserva>,
) -> Result<(StatusCode, Json<ReservaTemporal>), (StatusCode, String)> {
    let (reserva, snap) = {
        let mut data = state.data.lock().unwrap();
        let prod = data
            .productos
            .iter_mut()
            .find(|p| p.id == payload.producto_id && p.activo)
            .ok_or((StatusCode::NOT_FOUND, "Prenda no disponible".to_string()))?;

        let stock = prod
            .tallas_stock
            .get_mut(&payload.talla)
            .ok_or((StatusCode::BAD_REQUEST, "Talla no disponible".to_string()))?;

        if *stock < payload.cantidad {
            return Err((StatusCode::CONFLICT, "Unidades agotadas en esa talla".to_string()));
        }

        *stock -= payload.cantidad;
        let reserva = ReservaTemporal {
            reserva_id: format!("RES-{}", &Uuid::new_v4().to_string()[..6].to_uppercase()),
            producto_id: payload.producto_id,
            talla: payload.talla,
            cantidad: payload.cantidad,
            expira_en_iso: (Utc::now() + Duration::minutes(10)).to_rfc3339(),
        };
        data.reservas.push(reserva.clone());
        (reserva, data.clone())
    };

    sincronizar_nube_async(state.http.clone(), state.cloud.clone(), snap, None);
    Ok((StatusCode::CREATED, Json(reserva)))
}

async fn crear_orden_con_consecutivo(
    headers: HeaderMap,
    State(state): State<SharedState>,
    Json(payload): Json<SolicitudOrdenCompleta>,
) -> Result<(StatusCode, Json<FacturaAutomatica>), (StatusCode, String)> {
    if payload.items.is_empty() {
        return Err((StatusCode::BAD_REQUEST, "La bolsa está vacía".to_string()));
    }

    let (factura, snap) = {
        let mut data = state.data.lock().unwrap();
        let staff_opt = obtener_usuario_por_token(&headers, &data);

        let mut subtotal: u64 = 0;
        let mut total_prendas: u32 = 0;
        let mut items_factura = Vec::new();
        let mut resumen_txt = Vec::new();

        for item in &payload.items {
            let prod = data
                .productos
                .iter()
                .find(|p| p.id == item.producto_id && p.activo)
                .ok_or((StatusCode::NOT_FOUND, format!("Producto {} no encontrado", item.producto_id)))?;
            let stock = prod.tallas_stock.get(&item.talla).copied().unwrap_or(0);
            if stock < item.cantidad {
                return Err((
                    StatusCode::CONFLICT,
                    format!("Stock insuficiente para {} en talla {}", prod.nombre, item.talla),
                ));
            }
        }

        for item in &payload.items {
            let prod = data
                .productos
                .iter_mut()
                .find(|p| p.id == item.producto_id)
                .unwrap();
            let stock = prod.tallas_stock.get_mut(&item.talla).unwrap();
            *stock -= item.cantidad;

            let precio_unit = prod.precio_descuento.unwrap_or(prod.precio);
            subtotal += precio_unit * (item.cantidad as u64);
            total_prendas += item.cantidad;

            items_factura.push(ItemFactura {
                producto_id: prod.id.clone(),
                nombre: prod.nombre.clone(),
                categoria: prod.categoria.clone(),
                talla: item.talla.clone(),
                cantidad: item.cantidad,
                precio_unitario: precio_unit,
                tenia_descuento_individual: prod.precio_descuento.is_some(),
            });
            resumen_txt.push(format!("{} ({}) x{}", prod.nombre, item.talla, item.cantidad));
        }

        let regla = data.regla_descuento.clone();
        let cupon_valido = payload
            .cupon_aplicado
            .as_ref()
            .map(|c| !c.trim().is_empty() && c.trim().eq_ignore_ascii_case(&regla.codigo_cupon))
            .unwrap_or(false);

        let aplica_descuento = regla.activa
            && (payload.es_combo_outfit
                || cupon_valido
                || total_prendas >= regla.cantidad_minima_prendas
                || subtotal >= regla.monto_minimo_cop);

        let descuento_cop = if aplica_descuento {
            if regla.tipo_descuento == "MONTO_FIJO" {
                regla.valor_descuento.min(subtotal)
            } else {
                (subtotal * regla.valor_descuento) / 100
            }
        } else {
            0
        };

        let es_express = payload.tipo_entrega.to_lowercase().contains("express");
        let (_, mut valor_domicilio, tiempo_estimado, _) = logica_envio_bogota(
            &payload.pais,
            &payload.departamento,
            &payload.ciudad,
            &payload.direccion_envio,
            es_express,
        );

        if regla.activa
            && regla.envio_gratis_desde_cop > 0
            && (subtotal - descuento_cop) >= regla.envio_gratis_desde_cop
            && !es_express
        {
            valor_domicilio = 0;
        }

        let total_final = (subtotal - descuento_cop) + valor_domicilio;

        data.consecutivo_factura += 1;
        let consecutivo = data.consecutivo_factura;
        let numero_factura = format!("FAC-US-{:04}", consecutivo);

        let (vendedor_id, vendedor_nombre, canal_final) = match staff_opt {
            Some(u) => (Some(u.id), u.nombre, "WHATSAPP_VENDEDOR".to_string()),
            None => (None, "Tienda Web Directa".to_string(), payload.canal),
        };

        let estado_inicial = if payload.metodo_pago == "CONTRAENTREGA" {
            "CONFIRMADO_CONTRAENTREGA".to_string()
        } else if payload.metodo_pago == "TRANSFERENCIA_RECIBIDA" {
            "PAGADO_RECIBIDO".to_string()
        } else {
            "PENDIENTE_PASARELA".to_string()
        };

        let ahora = Utc::now();
        let factura = FacturaAutomatica {
            consecutivo,
            numero_factura,
            fecha_emision: ahora.format("%Y-%m-%d %H:%M:%S UTC").to_string(),
            fecha_iso: ahora.to_rfc3339(),
            cliente_nombre: payload.cliente_nombre,
            cliente_whatsapp: payload.cliente_whatsapp,
            pais: payload.pais,
            departamento: payload.departamento,
            ciudad: payload.ciudad,
            direccion_envio: payload.direccion_envio,
            tipo_entrega: payload.tipo_entrega,
            fecha_entrega_programada: payload.fecha_entrega_programada,
            tiempo_estimado_entrega: tiempo_estimado,
            canal_venta: canal_final,
            vendedor_id,
            vendedor_nombre,
            metodo_pago: payload.metodo_pago,
            es_combo_outfit: payload.es_combo_outfit || aplica_descuento,
            items: items_factura,
            detalle_items: resumen_txt.join(" + "),
            subtotal_prendas_cop: subtotal,
            descuento_aplicado_cop: descuento_cop,
            valor_domicilio_cop: valor_domicilio,
            total_pagado_cop: total_final,
            estado_pago: estado_inicial,
            despachado: false,
            motivo_anulacion: None,
            anulado_por: None,
            fecha_anulacion: None,
        };

        data.facturas.push(factura.clone());
        (factura, data.clone())
    };

    sincronizar_nube_async(
        state.http.clone(),
        state.cloud.clone(),
        snap,
        Some(factura.clone()),
    );
    Ok((StatusCode::CREATED, Json(factura)))
}

fn urlencoding_basico(input: &str) -> String {
    input
        .replace(':', "%3A")
        .replace('/', "%2F")
        .replace('?', "%3F")
        .replace('&', "%26")
}

async fn iniciar_checkout_wompi(
    State(state): State<SharedState>,
    Json(payload): Json<IniciarWompiRequest>,
) -> Result<Json<RespuestaWompiInicio>, (StatusCode, String)> {
    let data = state.data.lock().unwrap();
    let fac = data
        .facturas
        .iter()
        .find(|f| f.numero_factura == payload.numero_factura)
        .ok_or((StatusCode::NOT_FOUND, "Factura no encontrada".to_string()))?;

    let monto_centavos = fac.total_pagado_cop * 100;
    let pub_key = &state.cloud.wompi_public_key;
    let secret = &state.cloud.wompi_integrity_secret;

    let modo_real = !pub_key.is_empty()
        && !secret.is_empty()
        && !pub_key.contains("PEGA_AQUI")
        && !secret.contains("PEGA_AQUI");

    let cadena_firma = format!("{}{}COP{}", fac.numero_factura, monto_centavos, secret);
    let mut hasher = Sha256::new();
    hasher.update(cadena_firma.as_bytes());
    let firma_hex = format!("{:x}", hasher.finalize());

    let redirect_encoded = urlencoding_basico(&state.cloud.frontend_url);
    let checkout_url = if modo_real {
        format!(
            "https://checkout.wompi.co/p/?public-key={}&currency=COP&amount-in-cents={}&reference={}&signature:integrity={}&redirect-url={}",
            pub_key, monto_centavos, fac.numero_factura, firma_hex, redirect_encoded
        )
    } else {
        String::new()
    };

    Ok(Json(RespuestaWompiInicio {
        modo_real,
        checkout_url,
        referencia: fac.numero_factura.clone(),
        monto_centavos,
        public_key: pub_key.clone(),
    }))
}

async fn verificar_transaccion_wompi(
    Path(transaction_id): Path<String>,
    State(state): State<SharedState>,
) -> Result<Json<FacturaAutomatica>, (StatusCode, String)> {
    let base_wompi = if state.cloud.wompi_env == "production" {
        "https://production.wompi.co/v1/transactions"
    } else {
        "https://sandbox.wompi.co/v1/transactions"
    };

    let url = format!("{}/{}", base_wompi, transaction_id);
    let mut req = state.http.get(&url);
    if !state.cloud.wompi_private_key.is_empty()
        && !state.cloud.wompi_private_key.contains("PEGA_AQUI")
    {
        req = req.header(
            "Authorization",
            format!("Bearer {}", state.cloud.wompi_private_key),
        );
    }

    let resp = req
        .send()
        .await
        .map_err(|e| (StatusCode::BAD_GATEWAY, e.to_string()))?;

    let json_val: serde_json::Value = resp
        .json()
        .await
        .map_err(|e| (StatusCode::BAD_GATEWAY, e.to_string()))?;

    let tx_data = json_val
        .get("data")
        .ok_or((StatusCode::BAD_REQUEST, "Respuesta inválida de Wompi".to_string()))?;

    let referencia = tx_data
        .get("reference")
        .and_then(|v| v.as_str())
        .ok_or((StatusCode::BAD_REQUEST, "Sin referencia en transacción".to_string()))?;

    let status = tx_data
        .get("status")
        .and_then(|v| v.as_str())
        .unwrap_or("PENDING");

    let (actualizada, snap) = {
        let mut data = state.data.lock().unwrap();
        let fac = aplicar_estado_transaccion(&mut data, referencia, status)
            .ok_or((StatusCode::NOT_FOUND, "Factura no encontrada".to_string()))?;
        (fac, data.clone())
    };

    sincronizar_nube_async(
        state.http.clone(),
        state.cloud.clone(),
        snap,
        Some(actualizada.clone()),
    );

    Ok(Json(actualizada))
}

async fn webhook_oficial_wompi(
    State(state): State<SharedState>,
    Json(payload): Json<serde_json::Value>,
) -> StatusCode {
    if let Some(tx) = payload.pointer("/data/transaction") {
        if let (Some(referencia), Some(status)) = (
            tx.get("reference").and_then(|v| v.as_str()),
            tx.get("status").and_then(|v| v.as_str()),
        ) {
            let res_opt = {
                let mut data = state.data.lock().unwrap();
                aplicar_estado_transaccion(&mut data, referencia, status)
                    .map(|f| (f, data.clone()))
            };
            if let Some((fac, snap)) = res_opt {
                sincronizar_nube_async(state.http.clone(), state.cloud.clone(), snap, Some(fac));
            }
        }
    }
    StatusCode::OK
}

async fn webhook_confirmacion_manual(
    State(state): State<SharedState>,
    Json(payload): Json<WebhookPagoManual>,
) -> Result<Json<FacturaAutomatica>, (StatusCode, String)> {
    let (actualizada, snap) = {
        let mut data = state.data.lock().unwrap();
        let fac = aplicar_estado_transaccion(&mut data, &payload.numero_factura, &payload.estado_transaccion)
            .ok_or((StatusCode::NOT_FOUND, "Factura no encontrada".to_string()))?;
        (fac, data.clone())
    };

    sincronizar_nube_async(
        state.http.clone(),
        state.cloud.clone(),
        snap,
        Some(actualizada.clone()),
    );
    Ok(Json(actualizada))
}

async fn recibir_postulacion_cv(
    State(state): State<SharedState>,
    mut multipart: Multipart,
) -> Result<(StatusCode, Json<serde_json::Value>), (StatusCode, String)> {
    let mut nombre_completo = String::new();
    let mut ciudad = String::new();
    let mut whatsapp = String::new();
    let mut cv_url = String::new();
    let mut nombre_archivo = String::new();

    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|e| (StatusCode::BAD_REQUEST, e.to_string()))?
    {
        let campo = field.name().unwrap_or("").to_string();
        if campo == "nombre_completo" {
            nombre_completo = field.text().await.unwrap_or_default();
        } else if campo == "ciudad" {
            ciudad = field.text().await.unwrap_or_default();
        } else if campo == "whatsapp" {
            whatsapp = field.text().await.unwrap_or_default();
        } else if campo == "cv" {
            let orig = field.file_name().unwrap_or("hoja_de_vida.pdf").to_string();
            let ctype = field
                .content_type()
                .unwrap_or("application/pdf")
                .to_string();
            nombre_archivo = orig.clone();
            let ext = orig.split('.').last().unwrap_or("pdf").to_lowercase();
            let guardado = format!("cv_{}.{}", &Uuid::new_v4().to_string()[..8], ext);
            let bytes = field
                .bytes()
                .await
                .map_err(|e| (StatusCode::BAD_REQUEST, e.to_string()))?
                .to_vec();

            cv_url = subir_archivo_storage_o_local(
                &state.http,
                &state.cloud,
                &guardado,
                &ctype,
                bytes,
            )
            .await
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e))?;
        }
    }

    if nombre_completo.is_empty() || cv_url.is_empty() {
        return Err((
            StatusCode::BAD_REQUEST,
            "Debes completar tus datos y adjuntar tu CV en PDF o Word".to_string(),
        ));
    }

    let (id, snap) = {
        let mut data = state.data.lock().unwrap();
        let id = format!("CV-{:03}", data.postulaciones.len() + 1);
        data.postulaciones.push(PostulacionEmpleo {
            id: id.clone(),
            fecha: Utc::now().format("%Y-%m-%d %H:%M").to_string(),
            nombre_completo,
            ciudad,
            whatsapp,
            cv_url,
            nombre_archivo,
        });
        (id, data.clone())
    };

    sincronizar_nube_async(state.http.clone(), state.cloud.clone(), snap, None);
    Ok((
        StatusCode::CREATED,
        Json(serde_json::json!({ "ok": true, "radicado": id })),
    ))
}

async fn asistente_ia_gilder(
    State(state): State<SharedState>,
    Json(payload): Json<MensajeBotWhatsApp>,
) -> Json<RespuestaBotIA> {
    let data = state.data.lock().unwrap();
    let _tel = &payload.telefono_cliente;

    let talla_ideal = match payload.estatura_cm {
        Some(h) if h < 166 => "XS o S (corte boxy limpio y con estilo)",
        Some(h) if h <= 176 => "M (fit oversize preciso para tu estatura)",
        Some(h) if h <= 184 => "L (flow amplio, caída heavyweight brutal)",
        Some(_) => "XL o XXL (silueta full streetwear de alto impacto)",
        None => "M o L según qué tan suelta te guste la pinta",
    };

    let disponibles: Vec<Producto> = data.productos.iter().filter(|p| p.activo).cloned().collect();
    let promo = &data.regla_descuento;

    let respuesta = format!(
        "¡Qué más, parce! 👑 Soy Gilder, tu asesor de moda en Urban Street. Para lo que buscas ('{}'), te recomiendo talla {}. Despachamos directo desde Bogotá D.C. (con Express el mismo día en Bogotá y Soacha). Hoy tenemos activo: {}. ¿Te ayudo a armar la pinta completa?",
        payload.mensaje, talla_ideal, promo.mensaje_promo
    );

    Json(RespuestaBotIA {
        respuesta_texto: respuesta,
        productos_sugeridos: disponibles,
    })
}

// ==========================================
// 7. STAFF: DESPACHOS, ANULACIONES Y VENTAS
// ==========================================

async fn verificar_rol_staff(
    headers: HeaderMap,
    State(state): State<SharedState>,
) -> Result<Json<UsuarioStaff>, (StatusCode, String)> {
    let data = state.data.lock().unwrap();
    let user = exigir_staff(&headers, &data)?;
    Ok(Json(user))
}

async fn listar_pedidos_vendedor(
    headers: HeaderMap,
    State(state): State<SharedState>,
) -> Result<Json<Vec<FacturaAutomatica>>, (StatusCode, String)> {
    let data = state.data.lock().unwrap();
    exigir_staff(&headers, &data)?;
    Ok(Json(data.facturas.iter().rev().cloned().collect()))
}

async fn vendedor_mis_ventas(
    headers: HeaderMap,
    Query(filtro): Query<FiltroFechas>,
    State(state): State<SharedState>,
) -> Result<Json<ReporteVendedorPersonal>, (StatusCode, String)> {
    let data = state.data.lock().unwrap();
    let user = exigir_staff(&headers, &data)?;

    let (filtradas, rango_aplicado) = filtrar_facturas_por_rango(&data.facturas, &filtro);
    let mis_facturas: Vec<FacturaAutomatica> = filtradas
        .into_iter()
        .filter(|f| f.vendedor_id.as_deref() == Some(user.id.as_str()))
        .collect();

    let mut ventas_realizadas = 0;
    let mut ventas_anuladas = 0;
    let mut prendas_vendidas = 0;
    let mut total_vendido_cop = 0;

    for f in &mis_facturas {
        if f.estado_pago == "ANULADA" {
            ventas_anuladas += 1;
        } else if f.estado_pago == "PAGADO_RECIBIDO" || f.estado_pago == "CONFIRMADO_CONTRAENTREGA" {
            ventas_realizadas += 1;
            total_vendido_cop += f.total_pagado_cop;
            prendas_vendidas += f.items.iter().map(|i| i.cantidad).sum::<u32>();
        }
    }

    Ok(Json(ReporteVendedorPersonal {
        vendedor_nombre: user.nombre,
        rango_aplicado,
        ventas_realizadas,
        ventas_anuladas,
        prendas_vendidas,
        total_vendido_cop,
        facturas: mis_facturas,
    }))
}

async fn marcar_pedido_despachado(
    headers: HeaderMap,
    Path(numero_factura): Path<String>,
    State(state): State<SharedState>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    let (fac_clone, snap) = {
        let mut data = state.data.lock().unwrap();
        exigir_staff(&headers, &data)?;

        let fac = data
            .facturas
            .iter_mut()
            .find(|f| f.numero_factura == numero_factura)
            .ok_or((StatusCode::NOT_FOUND, "Factura no encontrada".to_string()))?;

        if fac.estado_pago == "ANULADA" {
            return Err((StatusCode::BAD_REQUEST, "No se puede despachar una factura anulada".to_string()));
        }

        fac.despachado = true;
        (fac.clone(), data.clone())
    };

    sincronizar_nube_async(state.http.clone(), state.cloud.clone(), snap, Some(fac_clone));
    Ok(Json(serde_json::json!({ "ok": true, "numero_factura": numero_factura })))
}

async fn anular_factura_prueba_o_error(
    headers: HeaderMap,
    Path(numero_factura): Path<String>,
    State(state): State<SharedState>,
    Json(payload): Json<AnularFacturaRequest>,
) -> Result<Json<FacturaAutomatica>, (StatusCode, String)> {
    let (fac_anulada, snap) = {
        let mut data = state.data.lock().unwrap();
        let user = exigir_staff(&headers, &data)?;

        let idx = data
            .facturas
            .iter()
            .position(|f| f.numero_factura == numero_factura)
            .ok_or((StatusCode::NOT_FOUND, "Factura no encontrada".to_string()))?;

        if data.facturas[idx].estado_pago == "ANULADA" {
            return Err((StatusCode::BAD_REQUEST, "Esta factura ya está anulada".to_string()));
        }

        if data.facturas[idx].estado_pago != "PAGO_RECHAZADO" {
            let items_reintegrar = data.facturas[idx].items.clone();
            for item in items_reintegrar {
                if let Some(prod) = data.productos.iter_mut().find(|p| p.id == item.producto_id) {
                    if let Some(stock) = prod.tallas_stock.get_mut(&item.talla) {
                        *stock += item.cantidad;
                    }
                }
            }
        }

        let motivo_limpio = if payload.motivo.trim().is_empty() {
            "Venta de prueba / Error de digitación".to_string()
        } else {
            payload.motivo.trim().to_string()
        };

        data.facturas[idx].estado_pago = "ANULADA".to_string();
        data.facturas[idx].despachado = false;
        data.facturas[idx].motivo_anulacion = Some(motivo_limpio);
        data.facturas[idx].anulado_por = Some(user.nombre);
        data.facturas[idx].fecha_anulacion = Some(Utc::now().format("%Y-%m-%d %H:%M UTC").to_string());

        (data.facturas[idx].clone(), data.clone())
    };

    sincronizar_nube_async(
        state.http.clone(),
        state.cloud.clone(),
        snap,
        Some(fac_anulada.clone()),
    );
    Ok(Json(fac_anulada))
}

// ==========================================
// 8. ENDPOINTS EXCLUSIVOS ADMINISTRADOR
// ==========================================

async fn admin_subir_archivo(
    headers: HeaderMap,
    State(state): State<SharedState>,
    mut multipart: Multipart,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    {
        let data = state.data.lock().unwrap();
        exigir_admin(&headers, &data)?;
    }

    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|e| (StatusCode::BAD_REQUEST, e.to_string()))?
    {
        if field.name() == Some("archivo") || field.name() == Some("imagen") {
            let nombre_orig = field.file_name().unwrap_or("media.jpg").to_string();
            let ctype = field
                .content_type()
                .unwrap_or("application/octet-stream")
                .to_string();
            let ext = nombre_orig.split('.').last().unwrap_or("jpg").to_lowercase();
            let archivo_final = format!("us_{}.{}", &Uuid::new_v4().to_string()[..8], ext);

            let bytes = field
                .bytes()
                .await
                .map_err(|e| (StatusCode::BAD_REQUEST, e.to_string()))?
                .to_vec();

            let tipo = if ["mp4", "webm", "mov"].contains(&ext.as_str()) {
                "video"
            } else if ["pdf", "ppt", "pptx"].contains(&ext.as_str()) {
                "presentacion"
            } else {
                "imagen"
            };

            let url = subir_archivo_storage_o_local(
                &state.http,
                &state.cloud,
                &archivo_final,
                &ctype,
                bytes,
            )
            .await
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e))?;

            return Ok(Json(serde_json::json!({ "url": url, "tipo": tipo })));
        }
    }

    Err((StatusCode::BAD_REQUEST, "No se adjuntó ningún archivo".to_string()))
}

async fn admin_actualizar_coleccion(
    headers: HeaderMap,
    State(state): State<SharedState>,
    Json(payload): Json<NuevaColeccionConfig>,
) -> Result<Json<NuevaColeccionConfig>, (StatusCode, String)> {
    let snap = {
        let mut data = state.data.lock().unwrap();
        exigir_admin(&headers, &data)?;
        data.coleccion = payload.clone();
        data.clone()
    };
    sincronizar_nube_async(state.http.clone(), state.cloud.clone(), snap, None);
    Ok(Json(payload))
}

async fn admin_crear_producto(
    headers: HeaderMap,
    State(state): State<SharedState>,
    Json(payload): Json<CrearProductoAdmin>,
) -> Result<(StatusCode, Json<Producto>), (StatusCode, String)> {
    let (nuevo, snap) = {
        let mut data = state.data.lock().unwrap();
        exigir_admin(&headers, &data)?;

        let nuevo = Producto {
            id: format!("US-{:03}", data.productos.len() + 1),
            nombre: payload.nombre,
            categoria: payload.categoria,
            genero: payload.genero,
            precio: payload.precio,
            precio_descuento: payload.precio_descuento,
            es_drop_exclusivo: payload.es_drop_exclusivo,
            activo: true,
            tallas_stock: payload.tallas_stock,
            imagen_url: payload.imagen_url,
        };

        data.productos.push(nuevo.clone());
        (nuevo, data.clone())
    };
    sincronizar_nube_async(state.http.clone(), state.cloud.clone(), snap, None);
    Ok((StatusCode::CREATED, Json(nuevo)))
}

async fn admin_actualizar_producto(
    headers: HeaderMap,
    Path(id): Path<String>,
    State(state): State<SharedState>,
    Json(payload): Json<ActualizarProductoAdmin>,
) -> Result<Json<Producto>, (StatusCode, String)> {
    let (prod_actualizado, snap) = {
        let mut data = state.data.lock().unwrap();
        exigir_admin(&headers, &data)?;

        let prod = data
            .productos
            .iter_mut()
            .find(|p| p.id == id)
            .ok_or((StatusCode::NOT_FOUND, "Prenda no encontrada".to_string()))?;

        if let Some(p) = payload.precio {
            prod.precio = p;
        }
        if payload.precio_descuento.is_some() {
            prod.precio_descuento = payload.precio_descuento;
        }
        if let Some(a) = payload.activo {
            prod.activo = a;
        }
        if let Some(s) = payload.tallas_stock {
            prod.tallas_stock = s;
        }

        (prod.clone(), data.clone())
    };
    sincronizar_nube_async(state.http.clone(), state.cloud.clone(), snap, None);
    Ok(Json(prod_actualizado))
}

async fn admin_actualizar_descuento(
    headers: HeaderMap,
    State(state): State<SharedState>,
    Json(payload): Json<ReglaDescuento>,
) -> Result<Json<ReglaDescuento>, (StatusCode, String)> {
    let snap = {
        let mut data = state.data.lock().unwrap();
        exigir_admin(&headers, &data)?;
        data.regla_descuento = payload.clone();
        data.clone()
    };
    sincronizar_nube_async(state.http.clone(), state.cloud.clone(), snap, None);
    Ok(Json(payload))
}

async fn admin_dashboard_ventas(
    headers: HeaderMap,
    Query(filtro): Query<FiltroFechas>,
    State(state): State<SharedState>,
) -> Result<Json<ReporteDashboard>, (StatusCode, String)> {
    let data = state.data.lock().unwrap();
    exigir_admin(&headers, &data)?;

    let periodo = filtro.periodo.clone().unwrap_or_else(|| "mes".to_string());
    let (filtradas, rango_aplicado) = filtrar_facturas_por_rango(&data.facturas, &filtro);

    let mut total_ingresos = 0;
    let mut pagadas = 0;
    let mut pendientes = 0;
    let mut rechazadas = 0;
    let mut anuladas = 0;
    let mut total_anulado_cop = 0;
    let mut prendas_vendidas = 0;

    let mut map_vendedores: HashMap<String, (u64, u64)> = HashMap::new();
    let mut map_cat: HashMap<String, (u64, u64)> = HashMap::new();
    let mut map_prendas: HashMap<String, (u64, u64)> = HashMap::new();
    let mut map_tallas: HashMap<String, (u64, u64)> = HashMap::new();
    let mut map_ciudades: HashMap<String, (u64, u64)> = HashMap::new();
    let mut map_rangos: HashMap<String, (u64, u64)> = HashMap::new();

    let mut desc_cant = 0u64;
    let mut desc_ing = 0u64;
    let mut norm_cant = 0u64;
    let mut norm_ing = 0u64;

    let mut combo_cant = 0u64;
    let mut combo_ing = 0u64;
    let mut indiv_cant = 0u64;
    let mut indiv_ing = 0u64;

    for f in &filtradas {
        match f.estado_pago.as_str() {
            "ANULADA" => {
                anuladas += 1;
                total_anulado_cop += f.total_pagado_cop;
            }
            "PAGADO_RECIBIDO" | "CONFIRMADO_CONTRAENTREGA" => {
                pagadas += 1;
                total_ingresos += f.total_pagado_cop;

                let ev = map_vendedores.entry(f.vendedor_nombre.clone()).or_insert((0, 0));
                ev.0 += 1;
                ev.1 += f.total_pagado_cop;

                let entry_c = map_ciudades
                    .entry(format!("{}, {}", f.ciudad, f.departamento))
                    .or_insert((0, 0));
                entry_c.0 += 1;
                entry_c.1 += f.total_pagado_cop;

                if f.es_combo_outfit || f.descuento_aplicado_cop > 0 {
                    combo_cant += 1;
                    combo_ing += f.total_pagado_cop;
                } else {
                    indiv_cant += 1;
                    indiv_ing += f.total_pagado_cop;
                }

                for it in &f.items {
                    let cant_u64 = it.cantidad as u64;
                    let sub_it = it.precio_unitario * cant_u64;
                    prendas_vendidas += it.cantidad;

                    let ec = map_cat.entry(it.categoria.clone()).or_insert((0, 0));
                    ec.0 += cant_u64;
                    ec.1 += sub_it;

                    let ep = map_prendas.entry(it.nombre.clone()).or_insert((0, 0));
                    ep.0 += cant_u64;
                    ep.1 += sub_it;

                    let et = map_tallas.entry(it.talla.clone()).or_insert((0, 0));
                    et.0 += cant_u64;
                    et.1 += sub_it;

                    let rango = if it.precio_unitario < 120000 {
                        "Menos de $120.000 COP"
                    } else if it.precio_unitario <= 170000 {
                        "$120.000 – $170.000 COP"
                    } else {
                        "Más de $170.000 COP"
                    };
                    let er = map_rangos.entry(rango.to_string()).or_insert((0, 0));
                    er.0 += cant_u64;
                    er.1 += sub_it;

                    if it.tenia_descuento_individual {
                        desc_cant += cant_u64;
                        desc_ing += sub_it;
                    } else {
                        norm_cant += cant_u64;
                        norm_ing += sub_it;
                    }
                }
            }
            "PAGO_RECHAZADO" => rechazadas += 1,
            _ => pendientes += 1,
        }
    }

    let convertir_ordenado = |mapa: HashMap<String, (u64, u64)>| -> Vec<MetricaItem> {
        let mut vec: Vec<MetricaItem> = mapa
            .into_iter()
            .map(|(etiqueta, (cantidad, ingresos_cop))| MetricaItem {
                etiqueta,
                cantidad,
                ingresos_cop,
            })
            .collect();
        vec.sort_by(|a, b| b.ingresos_cop.cmp(&a.ingresos_cop));
        vec
    };

    let ticket_promedio = if pagadas > 0 {
        total_ingresos / (pagadas as u64)
    } else {
        0
    };

    Ok(Json(ReporteDashboard {
        periodo,
        rango_aplicado,
        total_ingresos_cop: total_ingresos,
        facturas_pagadas: pagadas,
        facturas_pendientes: pendientes,
        facturas_rechazadas: rechazadas,
        facturas_anuladas: anuladas,
        total_anulado_cop,
        ticket_promedio_cop: ticket_promedio,
        prendas_vendidas,
        por_vendedor: convertir_ordenado(map_vendedores),
        por_categoria: convertir_ordenado(map_cat),
        prendas_top: convertir_ordenado(map_prendas),
        tallas_top: convertir_ordenado(map_tallas),
        ciudades_top: convertir_ordenado(map_ciudades),
        ventas_descuento_vs_normal: vec![
            MetricaItem {
                etiqueta: "Con Descuento / Oferta".to_string(),
                cantidad: desc_cant,
                ingresos_cop: desc_ing,
            },
            MetricaItem {
                etiqueta: "Precio Full / Regular".to_string(),
                cantidad: norm_cant,
                ingresos_cop: norm_ing,
            },
        ],
        ventas_combo_vs_individual: vec![
            MetricaItem {
                etiqueta: "En Combo / Outfit / Promo".to_string(),
                cantidad: combo_cant,
                ingresos_cop: combo_ing,
            },
            MetricaItem {
                etiqueta: "Compra Individual".to_string(),
                cantidad: indiv_cant,
                ingresos_cop: indiv_ing,
            },
        ],
        rangos_precio: convertir_ordenado(map_rangos),
        facturas: filtradas,
    }))
}

async fn admin_listar_postulaciones(
    headers: HeaderMap,
    State(state): State<SharedState>,
) -> Result<Json<Vec<PostulacionEmpleo>>, (StatusCode, String)> {
    let data = state.data.lock().unwrap();
    exigir_admin(&headers, &data)?;
    Ok(Json(data.postulaciones.iter().rev().cloned().collect()))
}

async fn admin_listar_staff(
    headers: HeaderMap,
    State(state): State<SharedState>,
) -> Result<Json<Vec<UsuarioStaff>>, (StatusCode, String)> {
    let data = state.data.lock().unwrap();
    exigir_admin(&headers, &data)?;
    Ok(Json(data.staff.clone()))
}

async fn admin_crear_vendedor(
    headers: HeaderMap,
    State(state): State<SharedState>,
    Json(payload): Json<CrearVendedor>,
) -> Result<(StatusCode, Json<UsuarioStaff>), (StatusCode, String)> {
    let (nuevo, snap) = {
        let mut data = state.data.lock().unwrap();
        exigir_admin(&headers, &data)?;

        let nuevo = UsuarioStaff {
            id: format!("STF-{:02}", data.staff.len() + 1),
            nombre: payload.nombre,
            rol: "VENDEDOR".to_string(),
            token_acceso: payload.token_acceso,
        };

        data.staff.push(nuevo.clone());
        (nuevo, data.clone())
    };
    sincronizar_nube_async(state.http.clone(), state.cloud.clone(), snap, None);
    Ok((StatusCode::CREATED, Json(nuevo)))
}

async fn admin_eliminar_vendedor(
    headers: HeaderMap,
    Path(id): Path<String>,
    State(state): State<SharedState>,
) -> Result<StatusCode, (StatusCode, String)> {
    let snap = {
        let mut data = state.data.lock().unwrap();
        exigir_admin(&headers, &data)?;
        data.staff.retain(|u| !(u.id == id && u.rol == "VENDEDOR"));
        data.clone()
    };
    sincronizar_nube_async(state.http.clone(), state.cloud.clone(), snap, None);
    Ok(StatusCode::NO_CONTENT)
}