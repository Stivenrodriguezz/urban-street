use axum::{
    extract::{Multipart, Path, Query, State},
    http::{HeaderMap, Method, StatusCode},
    response::IntoResponse,
    routing::{delete, get, post, put},
    Json, Router,
};
use chrono::{Duration, Local, NaiveDate};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::json;
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    env,
    fs,
    net::SocketAddr,
    sync::{Arc, RwLock},
};
use tower_http::{
    cors::{Any, CorsLayer},
    services::ServeDir,
};

// ============================================================================
// MODELOS DE DATOS URBAN STREET (v5.6 - Colores + Tallas + Stock por Color)
// ============================================================================
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Producto {
    pub id: String,
    pub nombre: String,
    #[serde(default)]
    pub descripcion: String,
    pub categoria: String,
    pub genero: String,
    pub precio: u64,
    pub precio_descuento: Option<u64>,
    pub es_drop_exclusivo: bool,
    pub activo: bool,
    #[serde(default)]
    pub ultimas_unidades: bool,
    pub tallas_stock: HashMap<String, u32>,
    #[serde(default)]
    pub colores: Vec<String>,
    #[serde(default)]
    pub colores_stock: HashMap<String, HashMap<String, u32>>,
    #[serde(default)]
    pub imagen_url: String,
    #[serde(default)]
    pub imagenes: Vec<String>,
}

fn consolidar_stock_desde_colores(
    tallas_base: &HashMap<String, u32>,
    colores: &[String],
    colores_stock: &HashMap<String, HashMap<String, u32>>,
) -> (Vec<String>, HashMap<String, HashMap<String, u32>>, HashMap<String, u32>) {
    let mut lista_colores: Vec<String> = Vec::new();
    for c in colores {
        let limpio = c.trim().to_string();
        if !limpio.is_empty() && !lista_colores.iter().any(|x| x.eq_ignore_ascii_case(&limpio)) {
            lista_colores.push(limpio);
        }
    }
    for k in colores_stock.keys() {
        let limpio = k.trim().to_string();
        if !limpio.is_empty() && !lista_colores.iter().any(|x| x.eq_ignore_ascii_case(&limpio)) {
            lista_colores.push(limpio);
        }
    }

    if !colores_stock.is_empty() {
        let mut mapa_colores_limpio: HashMap<String, HashMap<String, u32>> = HashMap::new();
        let mut acumulado_tallas: HashMap<String, u32> = HashMap::new();

        for c in &lista_colores {
            if let Some(tallas_c) = colores_stock.get(c) {
                let mut limpias: HashMap<String, u32> = HashMap::new();
                for (t, cant) in tallas_c {
                    let t_limpia = t.trim().to_string();
                    if !t_limpia.is_empty() {
                        limpias.insert(t_limpia.clone(), *cant);
                        *acumulado_tallas.entry(t_limpia).or_insert(0) += *cant;
                    }
                }
                mapa_colores_limpio.insert(c.clone(), limpias);
            } else {
                let mut default_tallas = HashMap::new();
                for (t, cant) in tallas_base {
                    default_tallas.insert(t.clone(), *cant);
                    *acumulado_tallas.entry(t.clone()).or_insert(0) += *cant;
                }
                mapa_colores_limpio.insert(c.clone(), default_tallas);
            }
        }

        return (lista_colores, mapa_colores_limpio, acumulado_tallas);
    }

    let mut mapa_colores: HashMap<String, HashMap<String, u32>> = HashMap::new();
    for c in &lista_colores {
        mapa_colores.insert(c.clone(), tallas_base.clone());
    }

    (lista_colores, mapa_colores, tallas_base.clone())
}

fn descontar_stock_producto(
    p: &mut Producto,
    talla: &str,
    color_opt: Option<&str>,
    cantidad: u32,
) -> Result<(), String> {
    let total_talla = p.tallas_stock.get(talla).copied().unwrap_or(0);
    if total_talla < cantidad {
        return Err(format!(
            "Stock insuficiente para {} en talla {}.",
            p.nombre, talla
        ));
    }

    if let Some(col) = color_opt.map(|s| s.trim()).filter(|s| !s.is_empty()) {
        if let Some(mapa_tallas) = p.colores_stock.get_mut(col) {
            let disp_color = mapa_tallas.get(talla).copied().unwrap_or(0);
            if disp_color < cantidad {
                return Err(format!(
                    "Stock insuficiente para {} en color {} y talla {}.",
                    p.nombre, col, talla
                ));
            }
            if let Some(cant_mut) = mapa_tallas.get_mut(talla) {
                *cant_mut = cant_mut.saturating_sub(cantidad);
            }
        }
    }

    if let Some(cant_talla) = p.tallas_stock.get_mut(talla) {
        *cant_talla = cant_talla.saturating_sub(cantidad);
    }

    Ok(())
}

fn reintegrar_stock_producto(
    p: &mut Producto,
    talla: &str,
    color_opt: Option<&str>,
    cantidad: u32,
) {
    let entry_talla = p.tallas_stock.entry(talla.to_string()).or_insert(0);
    *entry_talla += cantidad;

    if let Some(col) = color_opt.map(|s| s.trim()).filter(|s| !s.is_empty()) {
        let entry_color = p
            .colores_stock
            .entry(col.to_string())
            .or_default()
            .entry(talla.to_string())
            .or_insert(0);
        *entry_color += cantidad;
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NuevaColeccionConfig {
    pub titulo: String,
    pub subtitulo: String,
    pub descripcion: String,
    pub fecha_lanzamiento_iso: String,
    pub media_url: String,
    pub media_tipo: String,
    pub tipografia: String,
    pub color_texto: String,
    pub etiquetas: Vec<String>,
    pub activa: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReglaDescuento {
    pub activa: bool,
    pub tipo_descuento: String, // "PORCENTAJE" | "MONTO_FIJO"
    pub valor_descuento: u64,
    pub cantidad_minima_prendas: u32,
    pub monto_minimo_cop: u64,
    pub envio_gratis_desde_cop: u64,
    pub codigo_cupon: String,
    pub mensaje_promo: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UsuarioStaff {
    pub id: String,
    pub nombre: String,
    pub rol: String, // "ADMIN" | "VENDEDOR"
    pub token_acceso: String,
}

fn default_pais() -> String {
    "Colombia".to_string()
}
fn default_depto() -> String {
    "Bogotá D.C.".to_string()
}
fn default_ciudad() -> String {
    "Bogotá D.C.".to_string()
}
fn default_origen() -> String {
    "Tienda Web".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Cliente {
    pub id: String,
    #[serde(default)]
    pub fecha_registro: String,
    pub nombre: String,
    #[serde(default)]
    pub documento: String,
    pub whatsapp: String,
    #[serde(default, alias = "correo")]
    pub email: String,
    #[serde(default = "default_pais")]
    pub pais: String,
    #[serde(default = "default_depto")]
    pub departamento: String,
    #[serde(default = "default_ciudad")]
    pub ciudad: String,
    #[serde(default)]
    pub direccion: String,
    #[serde(default)]
    pub genero_preferido: String,
    #[serde(default, alias = "talla_camisa")]
    pub talla_preferida: String,
    #[serde(default)]
    pub notas: String,
    #[serde(default = "default_origen", alias = "origen")]
    pub registrado_por: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ItemFactura {
    pub producto_id: String,
    pub nombre: String,
    pub categoria: String,
    pub talla: String,
    #[serde(default)]
    pub color: String,
    pub cantidad: u32,
    pub precio_unitario: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FacturaAutomatica {
    pub consecutivo: u64,
    pub numero_factura: String,
    pub fecha_emision: String,
    pub cliente_nombre: String,
    pub cliente_whatsapp: String,
    pub pais: String,
    pub departamento: String,
    pub ciudad: String,
    pub direccion_envio: String,
    pub tipo_entrega: String,
    pub fecha_entrega_programada: String,
    pub tiempo_estimado_entrega: String,
    pub canal_venta: String,
    pub vendedor_nombre: String,
    pub metodo_pago: String,
    #[serde(default)]
    pub comprobante_url: Option<String>,
    pub items: Vec<ItemFactura>,
    pub detalle_items: String,
    pub subtotal_prendas_cop: u64,
    pub descuento_aplicado_cop: u64,
    pub valor_domicilio_cop: u64,
    pub total_pagado_cop: u64,
    pub estado_pago: String,
    pub despachado: bool,
    #[serde(default)]
    pub es_combo_outfit: bool,
    #[serde(default)]
    pub motivo_anulacion: Option<String>,
    #[serde(default)]
    pub anulado_por: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PostulacionEmpleo {
    pub id: String,
    pub fecha: String,
    pub nombre_completo: String,
    pub ciudad: String,
    pub whatsapp: String,
    pub cv_url: String,
    pub nombre_archivo: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReservaTemporal {
    pub reserva_id: String,
    pub producto_id: String,
    pub talla: String,
    #[serde(default)]
    pub color: String,
    pub cantidad: u32,
    pub expira_timestamp: i64,
}

pub struct AppState {
    pub productos: RwLock<Vec<Producto>>,
    pub coleccion: RwLock<NuevaColeccionConfig>,
    pub regla_descuento: RwLock<ReglaDescuento>,
    pub staff: RwLock<Vec<UsuarioStaff>>,
    pub clientes: RwLock<Vec<Cliente>>,
    pub facturas: RwLock<Vec<FacturaAutomatica>>,
    pub postulaciones: RwLock<Vec<PostulacionEmpleo>>,
    pub reservas: RwLock<Vec<ReservaTemporal>>,
    pub http: Client,
    pub supabase_url: String,
    pub supabase_key: String,
    pub supabase_bucket: String,
    pub public_base_url: String,
}

// ============================================================================
// PERSISTENCIA EN SUPABASE (REST + STORAGE)
// ============================================================================
impl AppState {
    fn supabase_habilitado(&self) -> bool {
        !self.supabase_url.is_empty() && !self.supabase_key.is_empty()
    }

    async fn cargar_desde_supabase(&self) {
        if !self.supabase_habilitado() {
            println!("⚠️ SUPABASE_URL no configurada. Ejecutando en memoria local.");
            return;
        }

        // 1. Productos
        let url_prod = format!("{}/rest/v1/productos?select=*", self.supabase_url);
        if let Ok(resp) = self
            .http
            .get(&url_prod)
            .header("apikey", &self.supabase_key)
            .header("Authorization", format!("Bearer {}", self.supabase_key))
            .send()
            .await
        {
            if let Ok(mut lista) = resp.json::<Vec<Producto>>().await {
                if !lista.is_empty() {
                    for p in &mut lista {
                        if p.imagenes.is_empty() && !p.imagen_url.is_empty() {
                            p.imagenes.push(p.imagen_url.clone());
                        } else if !p.imagenes.is_empty() && p.imagen_url.is_empty() {
                            p.imagen_url = p.imagenes[0].clone();
                        }
                        let (cols, col_stock, tallas_acc) = consolidar_stock_desde_colores(
                            &p.tallas_stock,
                            &p.colores,
                            &p.colores_stock,
                        );
                        p.colores = cols;
                        p.colores_stock = col_stock;
                        if !tallas_acc.is_empty() {
                            p.tallas_stock = tallas_acc;
                        }
                    }
                    *self.productos.write().unwrap() = lista;
                } else {
                    let iniciales = self.productos.read().unwrap().clone();
                    for p in iniciales {
                        self.guardar_producto_supabase(&p).await;
                    }
                }
            }
        }

        // 2. Facturas
        let url_fac = format!(
            "{}/rest/v1/facturas?select=*&order=consecutivo.asc",
            self.supabase_url
        );
        if let Ok(resp) = self
            .http
            .get(&url_fac)
            .header("apikey", &self.supabase_key)
            .header("Authorization", format!("Bearer {}", self.supabase_key))
            .send()
            .await
        {
            if let Ok(lista) = resp.json::<Vec<FacturaAutomatica>>().await {
                *self.facturas.write().unwrap() = lista;
            }
        }

        // 3. Staff
        let url_staff = format!("{}/rest/v1/staff?select=*", self.supabase_url);
        if let Ok(resp) = self
            .http
            .get(&url_staff)
            .header("apikey", &self.supabase_key)
            .header("Authorization", format!("Bearer {}", self.supabase_key))
            .send()
            .await
        {
            if let Ok(lista) = resp.json::<Vec<UsuarioStaff>>().await {
                if !lista.is_empty() {
                    *self.staff.write().unwrap() = lista;
                } else {
                    let iniciales = self.staff.read().unwrap().clone();
                    for u in iniciales {
                        self.guardar_staff_supabase(&u).await;
                    }
                }
            }
        }

        // 4. Clientes
        let url_cli = format!(
            "{}/rest/v1/clientes?select=*&order=fecha_registro.desc",
            self.supabase_url
        );
        if let Ok(resp) = self
            .http
            .get(&url_cli)
            .header("apikey", &self.supabase_key)
            .header("Authorization", format!("Bearer {}", self.supabase_key))
            .send()
            .await
        {
            if let Ok(lista) = resp.json::<Vec<Cliente>>().await {
                *self.clientes.write().unwrap() = lista;
            }
        }

        // 5. Postulaciones (CVs)
        let url_post = format!("{}/rest/v1/postulaciones?select=*", self.supabase_url);
        if let Ok(resp) = self
            .http
            .get(&url_post)
            .header("apikey", &self.supabase_key)
            .header("Authorization", format!("Bearer {}", self.supabase_key))
            .send()
            .await
        {
            if let Ok(lista) = resp.json::<Vec<PostulacionEmpleo>>().await {
                *self.postulaciones.write().unwrap() = lista;
            }
        }

        // 6. Configuración Global (Colección y Regla de Descuento)
        let url_cfg = format!("{}/rest/v1/app_config?select=*", self.supabase_url);
        if let Ok(resp) = self
            .http
            .get(&url_cfg)
            .header("apikey", &self.supabase_key)
            .header("Authorization", format!("Bearer {}", self.supabase_key))
            .send()
            .await
        {
            if let Ok(filas) = resp.json::<Vec<serde_json::Value>>().await {
                let mut tiene_col = false;
                let mut tiene_desc = false;
                for fila in filas {
                    let clave = fila["clave"].as_str().unwrap_or("");
                    if clave == "coleccion" {
                        if let Ok(c) =
                            serde_json::from_value::<NuevaColeccionConfig>(fila["valor"].clone())
                        {
                            *self.coleccion.write().unwrap() = c;
                            tiene_col = true;
                        }
                    } else if clave == "regla_descuento" {
                        if let Ok(r) =
                            serde_json::from_value::<ReglaDescuento>(fila["valor"].clone())
                        {
                            *self.regla_descuento.write().unwrap() = r;
                            tiene_desc = true;
                        }
                    }
                }
                if !tiene_col {
                    let c = self.coleccion.read().unwrap().clone();
                    self.guardar_config_supabase("coleccion", &c).await;
                }
                if !tiene_desc {
                    let r = self.regla_descuento.read().unwrap().clone();
                    self.guardar_config_supabase("regla_descuento", &r).await;
                }
            }
        }

        println!("✅ Catálogo, Facturas, Staff y CRM Clientes sincronizados con Supabase.");
    }

    async fn guardar_producto_supabase(&self, p: &Producto) {
        if !self.supabase_habilitado() {
            return;
        }
        let url = format!("{}/rest/v1/productos", self.supabase_url);
        let _ = self
            .http
            .post(&url)
            .header("apikey", &self.supabase_key)
            .header("Authorization", format!("Bearer {}", self.supabase_key))
            .header("Prefer", "resolution=merge-duplicates")
            .json(p)
            .send()
            .await;
    }

    async fn eliminar_producto_supabase(&self, id: &str) {
        if !self.supabase_habilitado() {
            return;
        }
        let url = format!("{}/rest/v1/productos?id=eq.{}", self.supabase_url, id);
        let _ = self
            .http
            .delete(&url)
            .header("apikey", &self.supabase_key)
            .header("Authorization", format!("Bearer {}", self.supabase_key))
            .send()
            .await;
    }

    async fn guardar_factura_supabase(&self, f: &FacturaAutomatica) {
        if !self.supabase_habilitado() {
            return;
        }
        let url = format!("{}/rest/v1/facturas", self.supabase_url);
        let _ = self
            .http
            .post(&url)
            .header("apikey", &self.supabase_key)
            .header("Authorization", format!("Bearer {}", self.supabase_key))
            .header("Prefer", "resolution=merge-duplicates")
            .json(f)
            .send()
            .await;
    }

    async fn guardar_cliente_supabase(&self, c: &Cliente) {
        if !self.supabase_habilitado() {
            return;
        }
        let url = format!("{}/rest/v1/clientes", self.supabase_url);
        let _ = self
            .http
            .post(&url)
            .header("apikey", &self.supabase_key)
            .header("Authorization", format!("Bearer {}", self.supabase_key))
            .header("Prefer", "resolution=merge-duplicates")
            .json(c)
            .send()
            .await;
    }

    async fn eliminar_cliente_supabase(&self, id: &str) {
        if !self.supabase_habilitado() {
            return;
        }
        let url = format!("{}/rest/v1/clientes?id=eq.{}", self.supabase_url, id);
        let _ = self
            .http
            .delete(&url)
            .header("apikey", &self.supabase_key)
            .header("Authorization", format!("Bearer {}", self.supabase_key))
            .send()
            .await;
    }

    async fn guardar_staff_supabase(&self, u: &UsuarioStaff) {
        if !self.supabase_habilitado() {
            return;
        }
        let url = format!("{}/rest/v1/staff", self.supabase_url);
        let _ = self
            .http
            .post(&url)
            .header("apikey", &self.supabase_key)
            .header("Authorization", format!("Bearer {}", self.supabase_key))
            .header("Prefer", "resolution=merge-duplicates")
            .json(u)
            .send()
            .await;
    }

    async fn eliminar_staff_supabase(&self, id: &str) {
        if !self.supabase_habilitado() {
            return;
        }
        let url = format!("{}/rest/v1/staff?id=eq.{}", self.supabase_url, id);
        let _ = self
            .http
            .delete(&url)
            .header("apikey", &self.supabase_key)
            .header("Authorization", format!("Bearer {}", self.supabase_key))
            .send()
            .await;
    }

    async fn guardar_postulacion_supabase(&self, post: &PostulacionEmpleo) {
        if !self.supabase_habilitado() {
            return;
        }
        let url = format!("{}/rest/v1/postulaciones", self.supabase_url);
        let _ = self
            .http
            .post(&url)
            .header("apikey", &self.supabase_key)
            .header("Authorization", format!("Bearer {}", self.supabase_key))
            .header("Prefer", "resolution=merge-duplicates")
            .json(post)
            .send()
            .await;
    }

    async fn guardar_config_supabase<T: Serialize>(&self, clave: &str, valor: &T) {
        if !self.supabase_habilitado() {
            return;
        }
        let url = format!("{}/rest/v1/app_config", self.supabase_url);
        let payload = json!({ "clave": clave, "valor": valor });
        let _ = self
            .http
            .post(&url)
            .header("apikey", &self.supabase_key)
            .header("Authorization", format!("Bearer {}", self.supabase_key))
            .header("Prefer", "resolution=merge-duplicates")
            .json(&payload)
            .send()
            .await;
    }

    async fn subir_archivo_storage(
        &self,
        carpeta: &str,
        nombre_archivo: &str,
        bytes: Vec<u8>,
        content_type: &str,
    ) -> String {
        let limpio = nombre_archivo
            .chars()
            .map(|c| {
                if c.is_ascii_alphanumeric() || c == '.' || c == '-' {
                    c
                } else {
                    '_'
                }
            })
            .collect::<String>();
        let ruta_relativa = format!("{}/{}_{}", carpeta, Local::now().timestamp_millis(), limpio);

        if self.supabase_habilitado() {
            let upload_url = format!(
                "{}/storage/v1/object/{}/{}",
                self.supabase_url, self.supabase_bucket, ruta_relativa
            );
            if let Ok(resp) = self
                .http
                .post(&upload_url)
                .header("apikey", &self.supabase_key)
                .header("Authorization", format!("Bearer {}", self.supabase_key))
                .header("Content-Type", content_type)
                .header("x-upsert", "true")
                .body(bytes.clone())
                .send()
                .await
            {
                if resp.status().is_success() {
                    return format!(
                        "{}/storage/v1/object/public/{}/{}",
                        self.supabase_url, self.supabase_bucket, ruta_relativa
                    );
                }
            }
        }

        let _ = fs::create_dir_all(format!("uploads/{}", carpeta));
        let ruta_disco = format!("uploads/{}", ruta_relativa);
        let _ = fs::write(&ruta_disco, bytes);
        format!("{}/uploads/{}", self.public_base_url, ruta_relativa)
    }
}

// ============================================================================
// DTOs Y PETICIONES
// ============================================================================
#[derive(Deserialize)]
struct CrearClienteReq {
    #[serde(default)]
    id: Option<String>,
    #[serde(alias = "nombre_completo")]
    nombre: String,
    #[serde(default, alias = "cedula")]
    documento: String,
    #[serde(alias = "telefono", alias = "cliente_whatsapp")]
    whatsapp: String,
    #[serde(default, alias = "correo")]
    email: String,
    #[serde(default = "default_pais")]
    pais: String,
    #[serde(default = "default_depto")]
    departamento: String,
    #[serde(default = "default_ciudad")]
    ciudad: String,
    #[serde(default, alias = "direccion_envio")]
    direccion: String,
    #[serde(default)]
    genero_preferido: String,
    #[serde(default, alias = "talla_camisa")]
    talla_preferida: String,
    #[serde(default)]
    notas: String,
    #[serde(default = "default_origen", alias = "origen")]
    registrado_por: String,
    #[serde(default)]
    fecha_registro: Option<String>,
}

#[derive(Deserialize)]
struct CrearProductoReq {
    nombre: String,
    #[serde(default)]
    descripcion: String,
    categoria: String,
    genero: String,
    precio: u64,
    precio_descuento: Option<u64>,
    es_drop_exclusivo: bool,
    #[serde(default)]
    ultimas_unidades: bool,
    #[serde(default)]
    tallas_stock: HashMap<String, u32>,
    #[serde(default)]
    colores: Vec<String>,
    #[serde(default)]
    colores_stock: HashMap<String, HashMap<String, u32>>,
    #[serde(default)]
    imagen_url: String,
    #[serde(default)]
    imagenes: Vec<String>,
}

#[derive(Deserialize)]
struct ActualizarProductoReq {
    nombre: Option<String>,
    descripcion: Option<String>,
    categoria: Option<String>,
    genero: Option<String>,
    activo: Option<bool>,
    ultimas_unidades: Option<bool>,
    tallas_stock: Option<HashMap<String, u32>>,
    colores: Option<Vec<String>>,
    colores_stock: Option<HashMap<String, HashMap<String, u32>>>,
    precio: Option<u64>,
    precio_descuento: Option<Option<u64>>,
    imagen_url: Option<String>,
    imagenes: Option<Vec<String>>,
}

#[derive(Deserialize)]
struct CotizarEnvioReq {
    pais: String,
    departamento: String,
    ciudad: String,
    #[allow(dead_code)]
    direccion: String,
    es_express: bool,
}

#[derive(Serialize)]
struct CotizarEnvioResp {
    express_habilitado: bool,
    valor_domicilio_cop: u64,
    tiempo_estimado: String,
    nota_tarifa: String,
}

#[derive(Deserialize)]
struct ReservaReq {
    producto_id: String,
    talla: String,
    #[serde(default)]
    color: String,
    cantidad: u32,
}

#[derive(Deserialize)]
struct ItemOrdenReq {
    producto_id: String,
    talla: String,
    #[serde(default)]
    color: String,
    cantidad: u32,
}

#[derive(Deserialize)]
struct CrearOrdenReq {
    items: Vec<ItemOrdenReq>,
    cliente_nombre: String,
    cliente_whatsapp: String,
    #[serde(default)]
    cliente_documento: String,
    #[serde(default, alias = "cliente_email")]
    cliente_correo: String,
    pais: String,
    departamento: String,
    ciudad: String,
    direccion_envio: String,
    tipo_entrega: String,
    fecha_entrega_programada: String,
    canal: String,
    metodo_pago: String,
    #[serde(default)]
    comprobante_url: Option<String>,
    #[serde(default)]
    es_combo_outfit: bool,
    #[serde(default)]
    cupon_aplicado: Option<String>,
}

#[derive(Deserialize)]
struct WebhookPagoReq {
    numero_factura: String,
    estado_transaccion: String,
}

#[derive(Deserialize)]
struct WompiIniciarReq {
    numero_factura: String,
}

#[derive(Deserialize)]
struct AnularFacturaReq {
    motivo: String,
}

#[derive(Deserialize)]
struct CrearStaffReq {
    nombre: String,
    #[serde(default = "default_rol_vendedor")]
    rol: String,
    token_acceso: String,
}

fn default_rol_vendedor() -> String {
    "VENDEDOR".to_string()
}

#[derive(Deserialize)]
struct BotIAReq {
    #[allow(dead_code)]
    telefono_cliente: String,
    mensaje: String,
    estatura_cm: Option<u32>,
    #[serde(default)]
    contextura: Option<String>,
    #[serde(default)]
    genero: Option<String>,
    #[serde(default)]
    color_preferido: Option<String>,
}

#[derive(Deserialize)]
struct FiltroReporteQuery {
    periodo: Option<String>,
    fecha_inicio: Option<String>,
    fecha_fin: Option<String>,
}

#[derive(Serialize)]
struct MetricaItem {
    etiqueta: String,
    cantidad: u32,
    ingresos_cop: u64,
}

#[derive(Serialize)]
struct ReporteDashboard {
    periodo: String,
    rango_aplicado: String,
    total_ingresos_cop: u64,
    facturas_pagadas: u32,
    facturas_pendientes: u32,
    facturas_rechazadas: u32,
    facturas_anuladas: u32,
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

#[derive(Serialize)]
struct ReporteVendedorPersonal {
    vendedor_nombre: String,
    rango_aplicado: String,
    ventas_realizadas: u32,
    ventas_anuladas: u32,
    prendas_vendidas: u32,
    total_vendido_cop: u64,
    facturas: Vec<FacturaAutomatica>,
}

// ============================================================================
// UTILIDADES DE SEGURIDAD, CLIENTES, WOMPI Y CÁLCULOS
// ============================================================================
fn normalizar_digitos(s: &str) -> String {
    let d: String = s.chars().filter(|c| c.is_ascii_digit()).collect();
    if d.len() > 10 {
        d[d.len() - 10..].to_string()
    } else {
        d
    }
}

fn upsert_cliente_en_memoria(state: &AppState, req: CrearClienteReq) -> Cliente {
    let mut clientes = state.clientes.write().unwrap();
    let tel_norm = normalizar_digitos(&req.whatsapp);
    let doc_norm = req.documento.trim().to_string();

    if let Some(existente) = clientes.iter_mut().find(|c| {
        (!tel_norm.is_empty() && normalizar_digitos(&c.whatsapp) == tel_norm)
            || (!doc_norm.is_empty() && c.documento.trim() == doc_norm)
    }) {
        if !req.nombre.trim().is_empty() {
            existente.nombre = req.nombre.trim().to_string();
        }
        if !doc_norm.is_empty() {
            existente.documento = doc_norm;
        }
        if !req.whatsapp.trim().is_empty() {
            existente.whatsapp = req.whatsapp.trim().to_string();
        }
        if !req.email.trim().is_empty() {
            existente.email = req.email.trim().to_string();
        }
        if !req.pais.trim().is_empty() {
            existente.pais = req.pais.trim().to_string();
        }
        if !req.departamento.trim().is_empty() {
            existente.departamento = req.departamento.trim().to_string();
        }
        if !req.ciudad.trim().is_empty() {
            existente.ciudad = req.ciudad.trim().to_string();
        }
        if !req.direccion.trim().is_empty() {
            existente.direccion = req.direccion.trim().to_string();
        }
        if !req.genero_preferido.trim().is_empty() {
            existente.genero_preferido = req.genero_preferido.trim().to_string();
        }
        if !req.talla_preferida.trim().is_empty() {
            existente.talla_preferida = req.talla_preferida.trim().to_uppercase();
        }
        if !req.notas.trim().is_empty() {
            existente.notas = req.notas.trim().to_string();
        }
        return existente.clone();
    }

    let id_final = req
        .id
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| format!("CLI-{:05}", Local::now().timestamp_millis() % 100000));
    let fecha_final = req
        .fecha_registro
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| Local::now().format("%Y-%m-%d").to_string());

    let nuevo = Cliente {
        id: id_final,
        fecha_registro: fecha_final,
        nombre: req.nombre.trim().to_string(),
        documento: doc_norm,
        whatsapp: req.whatsapp.trim().to_string(),
        email: req.email.trim().to_string(),
        pais: req.pais.trim().to_string(),
        departamento: req.departamento.trim().to_string(),
        ciudad: req.ciudad.trim().to_string(),
        direccion: req.direccion.trim().to_string(),
        genero_preferido: req.genero_preferido.trim().to_string(),
        talla_preferida: req.talla_preferida.trim().to_uppercase(),
        notas: req.notas.trim().to_string(),
        registrado_por: req.registrado_por.trim().to_string(),
    };
    clientes.insert(0, nuevo.clone());
    nuevo
}

fn validar_staff(
    state: &AppState,
    headers: &HeaderMap,
    solo_admin: bool,
) -> Result<UsuarioStaff, StatusCode> {
    let token = headers
        .get("x-staff-token")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .trim();
    let staff = state.staff.read().unwrap();
    if let Some(u) = staff.iter().find(|u| u.token_acceso == token) {
        if solo_admin && u.rol != "ADMIN" {
            return Err(StatusCode::FORBIDDEN);
        }
        return Ok(u.clone());
    }
    Err(StatusCode::UNAUTHORIZED)
}

fn calcular_firma_wompi(referencia: &str, monto_centavos: u64, integrity_secret: &str) -> String {
    let cadena = format!("{}{}COP{}", referencia, monto_centavos, integrity_secret);
    let mut hasher = Sha256::new();
    hasher.update(cadena.as_bytes());
    let resultado = hasher.finalize();
    resultado.iter().map(|b| format!("{:02x}", b)).collect()
}

fn calcular_tarifa_envio(
    pais: &str,
    departamento: &str,
    ciudad: &str,
    es_express: bool,
) -> CotizarEnvioResp {
    let p_low = pais.to_lowercase();
    let c_low = ciudad.to_lowercase();
    let d_low = departamento.to_lowercase();

    if !p_low.contains("colombia") {
        return CotizarEnvioResp {
            express_habilitado: false,
            valor_domicilio_cop: 145_000,
            tiempo_estimado: "5 a 8 días hábiles (Envío Internacional DHL)".to_string(),
            nota_tarifa: "Tarifa internacional aérea asegurada desde Bogotá D.C.".to_string(),
        };
    }
    if c_low.contains("bogot") || c_low.contains("soacha") {
        if es_express {
            return CotizarEnvioResp {
                express_habilitado: true,
                valor_domicilio_cop: 16_500,
                tiempo_estimado: "Hoy mismo (2 a 4 horas en Bogotá / Soacha)".to_string(),
                nota_tarifa: "Mensajería motorizada prioritaria.".to_string(),
            };
        }
        return CotizarEnvioResp {
            express_habilitado: true,
            valor_domicilio_cop: 9_500,
            tiempo_estimado: "1 a 2 días hábiles (Bogotá D.C.)".to_string(),
            nota_tarifa: "Tarifa urbana estándar garantizada en Bogotá D.C.".to_string(),
        };
    }
    if d_low.contains("cundinamarca") {
        return CotizarEnvioResp {
            express_habilitado: false,
            valor_domicilio_cop: 13_500,
            tiempo_estimado: "1 a 3 días hábiles (Sabana / Cundinamarca)".to_string(),
            nota_tarifa: "Despacho intermunicipal desde Bogotá D.C.".to_string(),
        };
    }
    CotizarEnvioResp {
        express_habilitado: false,
        valor_domicilio_cop: 18_500,
        tiempo_estimado: "2 a 4 días hábiles (Nacional Servientrega / InterRapidísimo)".to_string(),
        nota_tarifa: "Envío nacional asegurado desde Bogotá D.C.".to_string(),
    }
}

fn limpiar_reservas_vencidas(state: &AppState) {
    let ahora = Local::now().timestamp();
    let mut reservas = state.reservas.write().unwrap();
    let mut productos = state.productos.write().unwrap();
    reservas.retain(|r| {
        if r.expira_timestamp <= ahora {
            if let Some(p) = productos.iter_mut().find(|p| p.id == r.producto_id) {
                reintegrar_stock_producto(
                    p,
                    &r.talla,
                    if r.color.trim().is_empty() {
                        None
                    } else {
                        Some(r.color.as_str())
                    },
                    r.cantidad,
                );
            }
            false
        } else {
            true
        }
    });
}

// ============================================================================
// HANDLERS PÚBLICOS
// ============================================================================
async fn health_check(State(state): State<Arc<AppState>>) -> Json<serde_json::Value> {
    let total_clientes = state.clientes.read().unwrap().len();
    let total_productos = state.productos.read().unwrap().len();
    Json(json!({
        "status": "ok",
        "servicio": "Urban Street Backend Rust",
        "supabase_conectado": state.supabase_habilitado(),
        "total_productos": total_productos,
        "total_clientes": total_clientes
    }))
}

async fn listar_productos_publico(State(state): State<Arc<AppState>>) -> Json<Vec<Producto>> {
    limpiar_reservas_vencidas(&state);
    let prods = state.productos.read().unwrap();
    let visibles: Vec<Producto> = prods.iter().filter(|p| p.activo).cloned().collect();
    Json(visibles)
}

async fn obtener_coleccion(State(state): State<Arc<AppState>>) -> Json<NuevaColeccionConfig> {
    Json(state.coleccion.read().unwrap().clone())
}

async fn obtener_regla_descuento(State(state): State<Arc<AppState>>) -> Json<ReglaDescuento> {
    Json(state.regla_descuento.read().unwrap().clone())
}

async fn registrar_cliente_publico(
    State(state): State<Arc<AppState>>,
    Json(mut req): Json<CrearClienteReq>,
) -> impl IntoResponse {
    if req.nombre.trim().is_empty() || req.whatsapp.trim().is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            "Nombre completo y WhatsApp son obligatorios.",
        )
            .into_response();
    }
    if req.registrado_por.trim().is_empty() {
        req.registrado_por = "Tienda Web".to_string();
    }
    let cliente = upsert_cliente_en_memoria(&state, req);
    state.guardar_cliente_supabase(&cliente).await;
    (StatusCode::OK, Json(cliente)).into_response()
}

async fn buscar_cliente_publico(
    State(state): State<Arc<AppState>>,
    Path(whatsapp): Path<String>,
) -> impl IntoResponse {
    let buscado = normalizar_digitos(&whatsapp);
    if buscado.is_empty() {
        return (StatusCode::BAD_REQUEST, "WhatsApp inválido").into_response();
    }
    let clientes = state.clientes.read().unwrap();
    if let Some(c) = clientes
        .iter()
        .find(|c| normalizar_digitos(&c.whatsapp) == buscado)
    {
        return (StatusCode::OK, Json(c.clone())).into_response();
    }
    (StatusCode::NOT_FOUND, "Cliente no registrado").into_response()
}

async fn cotizar_envio(Json(req): Json<CotizarEnvioReq>) -> Json<CotizarEnvioResp> {
    Json(calcular_tarifa_envio(
        &req.pais,
        &req.departamento,
        &req.ciudad,
        req.es_express,
    ))
}

async fn reservar_talla_10min(
    State(state): State<Arc<AppState>>,
    Json(req): Json<ReservaReq>,
) -> impl IntoResponse {
    limpiar_reservas_vencidas(&state);
    let color_limpio = req.color.trim().to_string();
    let mut prods = state.productos.write().unwrap();
    if let Some(p) = prods
        .iter_mut()
        .find(|p| p.id == req.producto_id && p.activo)
    {
        let col_opt = if color_limpio.is_empty() {
            None
        } else {
            Some(color_limpio.as_str())
        };
        if descontar_stock_producto(p, &req.talla, col_opt, req.cantidad).is_ok() {
            let reserva_id = format!("RES-{}", Local::now().timestamp() % 100000);
            state.reservas.write().unwrap().push(ReservaTemporal {
                reserva_id: reserva_id.clone(),
                producto_id: req.producto_id,
                talla: req.talla,
                color: color_limpio,
                cantidad: req.cantidad,
                expira_timestamp: (Local::now() + Duration::minutes(10)).timestamp(),
            });
            return (
                StatusCode::OK,
                Json(json!({ "reserva_id": reserva_id, "minutos": 10 })),
            )
                .into_response();
        }
        return (
            StatusCode::BAD_REQUEST,
            "No hay unidades suficientes en ese color o talla.",
        )
            .into_response();
    }
    (StatusCode::NOT_FOUND, "Producto no encontrado.").into_response()
}

async fn crear_orden(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(req): Json<CrearOrdenReq>,
) -> impl IntoResponse {
    limpiar_reservas_vencidas(&state);
    if req.items.is_empty() {
        return (StatusCode::BAD_REQUEST, "El carrito está vacío.").into_response();
    }
    let vendedor_opt = validar_staff(&state, &headers, false).ok();
    let vendedor_nombre = vendedor_opt
        .as_ref()
        .map(|v| v.nombre.clone())
        .unwrap_or_else(|| "Tienda Web Oficial".to_string());

    let mut items_factura = Vec::new();
    let mut subtotal_prendas: u64 = 0;
    let mut total_prendas: u32 = 0;
    let mut productos_modificados = Vec::new();

    {
        let mut prods = state.productos.write().unwrap();
        for item in &req.items {
            let p = match prods.iter_mut().find(|p| p.id == item.producto_id) {
                Some(prod) => prod,
                None => return (StatusCode::NOT_FOUND, "Producto no encontrado.").into_response(),
            };
            let color_limpio = item.color.trim().to_string();
            let col_opt = if color_limpio.is_empty() {
                None
            } else {
                Some(color_limpio.as_str())
            };
            if let Err(err_msg) = descontar_stock_producto(p, &item.talla, col_opt, item.cantidad) {
                return (StatusCode::BAD_REQUEST, err_msg).into_response();
            }

            let precio_unit = p.precio_descuento.unwrap_or(p.precio);
            subtotal_prendas += precio_unit * (item.cantidad as u64);
            total_prendas += item.cantidad;
            items_factura.push(ItemFactura {
                producto_id: p.id.clone(),
                nombre: p.nombre.clone(),
                categoria: p.categoria.clone(),
                talla: item.talla.clone(),
                color: color_limpio,
                cantidad: item.cantidad,
                precio_unitario: precio_unit,
            });
            productos_modificados.push(p.clone());
        }
    }

    for p in productos_modificados {
        state.guardar_producto_supabase(&p).await;
    }

    // Sincronizar automáticamente el cliente en Supabase CRM
    if !req.cliente_nombre.trim().is_empty() && !req.cliente_whatsapp.trim().is_empty() {
        let talla_habitual = items_factura
            .first()
            .map(|i| i.talla.clone())
            .unwrap_or_default();
        let cli_auto = upsert_cliente_en_memoria(
            &state,
            CrearClienteReq {
                id: None,
                nombre: req.cliente_nombre.clone(),
                documento: req.cliente_documento.clone(),
                whatsapp: req.cliente_whatsapp.clone(),
                email: req.cliente_correo.clone(),
                pais: req.pais.clone(),
                departamento: req.departamento.clone(),
                ciudad: req.ciudad.clone(),
                direccion: req.direccion_envio.clone(),
                genero_preferido: String::new(),
                talla_preferida: talla_habitual,
                notas: String::new(),
                registrado_por: if req.canal == "WEB" {
                    "Checkout Web".to_string()
                } else {
                    vendedor_nombre.clone()
                },
                fecha_registro: None,
            },
        );
        state.guardar_cliente_supabase(&cli_auto).await;
    }

    let regla = state.regla_descuento.read().unwrap().clone();
    let cupon_ok = req
        .cupon_aplicado
        .as_ref()
        .map(|c| !c.trim().is_empty() && c.trim().eq_ignore_ascii_case(&regla.codigo_cupon))
        .unwrap_or(false);
    let aplica_desc = regla.activa
        && (cupon_ok
            || total_prendas >= regla.cantidad_minima_prendas
            || subtotal_prendas >= regla.monto_minimo_cop);
    let descuento_cop = if aplica_desc {
        if regla.tipo_descuento == "MONTO_FIJO" {
            regla.valor_descuento.min(subtotal_prendas)
        } else {
            (subtotal_prendas * regla.valor_descuento) / 100
        }
    } else {
        0
    };

    let es_express = req.tipo_entrega.to_lowercase().contains("express");
    let cotizacion = calcular_tarifa_envio(&req.pais, &req.departamento, &req.ciudad, es_express);
    let envio_gratis = regla.activa
        && regla.envio_gratis_desde_cop > 0
        && (subtotal_prendas - descuento_cop) >= regla.envio_gratis_desde_cop
        && !es_express;
    let valor_domicilio = if envio_gratis {
        0
    } else {
        cotizacion.valor_domicilio_cop
    };
    let total_pagado = subtotal_prendas.saturating_sub(descuento_cop) + valor_domicilio;
    let estado_pago = if req.metodo_pago == "CONTRAENTREGA" {
        "CONFIRMADO_CONTRAENTREGA".to_string()
    } else if req.metodo_pago == "TRANSFERENCIA_RECIBIDA" {
        "PAGADO_TRANSFERENCIA".to_string()
    } else {
        "PENDIENTE_WOMPI".to_string()
    };

    let detalle_items = items_factura
        .iter()
        .map(|i| {
            if i.color.trim().is_empty() {
                format!("{} ({}) x{}", i.nombre, i.talla, i.cantidad)
            } else {
                format!("{} [{}] ({}) x{}", i.nombre, i.color, i.talla, i.cantidad)
            }
        })
        .collect::<Vec<_>>()
        .join(", ");

    let factura = {
        let mut facs = state.facturas.write().unwrap();
        let consecutivo = facs.iter().map(|f| f.consecutivo).max().unwrap_or(0) + 1;
        let nueva = FacturaAutomatica {
            consecutivo,
            numero_factura: format!("US-{:05}", consecutivo),
            fecha_emision: Local::now().format("%Y-%m-%d %H:%M").to_string(),
            cliente_nombre: req.cliente_nombre,
            cliente_whatsapp: req.cliente_whatsapp,
            pais: req.pais,
            departamento: req.departamento,
            ciudad: req.ciudad,
            direccion_envio: req.direccion_envio,
            tipo_entrega: req.tipo_entrega,
            fecha_entrega_programada: req.fecha_entrega_programada,
            tiempo_estimado_entrega: cotizacion.tiempo_estimado,
            canal_venta: req.canal,
            vendedor_nombre,
            metodo_pago: req.metodo_pago,
            comprobante_url: req.comprobante_url,
            items: items_factura,
            detalle_items,
            subtotal_prendas_cop: subtotal_prendas,
            descuento_aplicado_cop: descuento_cop,
            valor_domicilio_cop: valor_domicilio,
            total_pagado_cop: total_pagado,
            estado_pago,
            despachado: false,
            es_combo_outfit: req.es_combo_outfit || aplica_desc,
            motivo_anulacion: None,
            anulado_por: None,
        };
        facs.push(nueva.clone());
        nueva
    };

    state.guardar_factura_supabase(&factura).await;
    (StatusCode::OK, Json(factura)).into_response()
}

async fn iniciar_pago_wompi(
    State(state): State<Arc<AppState>>,
    Json(req): Json<WompiIniciarReq>,
) -> impl IntoResponse {
    let pub_key = env::var("WOMPI_PUBLIC_KEY").unwrap_or_default();
    let integrity = env::var("WOMPI_INTEGRITY_SECRET").unwrap_or_default();
    let redirect_url = env::var("WOMPI_REDIRECT_URL")
        .or_else(|_| env::var("FRONTEND_URL"))
        .unwrap_or_else(|_| "http://localhost:3000".to_string());

    let facs = state.facturas.read().unwrap();
    let fac = match facs.iter().find(|f| f.numero_factura == req.numero_factura) {
        Some(f) => f.clone(),
        None => return (StatusCode::NOT_FOUND, "Factura no encontrada").into_response(),
    };

    let llaves_placeholder = pub_key.is_empty()
        || integrity.is_empty()
        || pub_key.contains("PEGA_AQUI")
        || integrity.contains("PEGA_AQUI");

    if llaves_placeholder {
        return (
            StatusCode::OK,
            Json(json!({
                "modo_real": false,
                "mensaje": "Wompi en espera de credenciales reales. Usando confirmación local."
            })),
        )
            .into_response();
    }

    let monto_centavos = fac.total_pagado_cop * 100;
    let firma = calcular_firma_wompi(&fac.numero_factura, monto_centavos, &integrity);
    let checkout_url = format!(
        "https://checkout.wompi.co/p/?public-key={}&currency=COP&amount-in-cents={}&reference={}&signature:integrity={}&redirect-url={}",
        pub_key, monto_centavos, fac.numero_factura, firma, redirect_url
    );

    (
        StatusCode::OK,
        Json(json!({
            "modo_real": true,
            "checkout_url": checkout_url
        })),
    )
        .into_response()
}

async fn verificar_wompi_tx(
    State(state): State<Arc<AppState>>,
    Path(tx_id): Path<String>,
) -> impl IntoResponse {
    let wompi_env = env::var("WOMPI_ENV").unwrap_or_else(|_| "sandbox".to_string());
    let base_api = if wompi_env.eq_ignore_ascii_case("production") {
        "https://production.wompi.co/v1/transactions"
    } else {
        "https://sandbox.wompi.co/v1/transactions"
    };
    let url = format!("{}/{}", base_api, tx_id);

    if let Ok(resp) = state.http.get(&url).send().await {
        if let Ok(data) = resp.json::<serde_json::Value>().await {
            let status = data["data"]["status"].as_str().unwrap_or("");
            let reference = data["data"]["reference"].as_str().unwrap_or("");
            if !reference.is_empty() {
                let nuevo_estado = if status == "APPROVED" {
                    "PAGADO_WOMPI"
                } else if status == "DECLINED" || status == "VOIDED" || status == "ERROR" {
                    "RECHAZADO_WOMPI"
                } else {
                    "PENDIENTE_WOMPI"
                };

                let mut fac_actualizada = None;
                let mut devolver_stock = Vec::new();
                {
                    let mut facs = state.facturas.write().unwrap();
                    if let Some(f) = facs.iter_mut().find(|f| f.numero_factura == reference) {
                        if nuevo_estado == "RECHAZADO_WOMPI" && f.estado_pago != "RECHAZADO_WOMPI" {
                            devolver_stock = f.items.clone();
                        }
                        f.estado_pago = nuevo_estado.to_string();
                        fac_actualizada = Some(f.clone());
                    }
                }

                if !devolver_stock.is_empty() {
                    let mut prods_mod = Vec::new();
                    {
                        let mut prods = state.productos.write().unwrap();
                        for it in devolver_stock {
                            if let Some(p) = prods.iter_mut().find(|p| p.id == it.producto_id) {
                                reintegrar_stock_producto(
                                    p,
                                    &it.talla,
                                    if it.color.trim().is_empty() {
                                        None
                                    } else {
                                        Some(it.color.as_str())
                                    },
                                    it.cantidad,
                                );
                                prods_mod.push(p.clone());
                            }
                        }
                    }
                    for p in prods_mod {
                        state.guardar_producto_supabase(&p).await;
                    }
                }

                if let Some(f) = fac_actualizada {
                    state.guardar_factura_supabase(&f).await;
                    return (StatusCode::OK, Json(f)).into_response();
                }
            }
        }
    }
    (StatusCode::NOT_FOUND, "Transacción no encontrada").into_response()
}

async fn webhook_pagos_local(
    State(state): State<Arc<AppState>>,
    Json(req): Json<WebhookPagoReq>,
) -> impl IntoResponse {
    let mut fac_opt = None;
    let mut devolver_stock = Vec::new();
    {
        let mut facs = state.facturas.write().unwrap();
        if let Some(f) = facs.iter_mut().find(|f| f.numero_factura == req.numero_factura) {
            if req.estado_transaccion == "APPROVED" {
                f.estado_pago = "PAGADO_ONLINE".to_string();
            } else {
                f.estado_pago = "RECHAZADO".to_string();
                devolver_stock = f.items.clone();
            }
            fac_opt = Some(f.clone());
        }
    }
    if !devolver_stock.is_empty() {
        let mut prods_mod = Vec::new();
        {
            let mut prods = state.productos.write().unwrap();
            for it in devolver_stock {
                if let Some(p) = prods.iter_mut().find(|p| p.id == it.producto_id) {
                    reintegrar_stock_producto(
                        p,
                        &it.talla,
                        if it.color.trim().is_empty() {
                            None
                        } else {
                            Some(it.color.as_str())
                        },
                        it.cantidad,
                    );
                    prods_mod.push(p.clone());
                }
            }
        }
        for p in prods_mod {
            state.guardar_producto_supabase(&p).await;
        }
    }
    if let Some(f) = fac_opt {
        state.guardar_factura_supabase(&f).await;
        return (StatusCode::OK, Json(f)).into_response();
    }
    (StatusCode::NOT_FOUND, "Factura no encontrada").into_response()
}

fn es_categoria_jean(categoria: &str, nombre: &str) -> bool {
    let c = categoria.to_lowercase();
    let n = nombre.to_lowercase();
    c.contains("jean")
        || c.contains("pantal")
        || c.contains("cargo")
        || c.contains("denim")
        || n.contains("jean")
        || n.contains("pantal")
        || n.contains("cargo")
}

async fn bot_whatsapp_ia(
    State(state): State<Arc<AppState>>,
    Json(req): Json<BotIAReq>,
) -> Json<serde_json::Value> {
    let est = req.estatura_cm.unwrap_or(175);
    let contextura = req
        .contextura
        .clone()
        .unwrap_or_else(|| "atletico".to_string())
        .to_lowercase();
    let genero_req = req.genero.clone().unwrap_or_else(|| "Todos".to_string());
    let msg_low = req.mensaje.to_lowercase();
    let color_pref = req.color_preferido.clone().unwrap_or_default().to_lowercase();

    let talla_camisa = if contextura.contains("delgad") {
        if est < 168 {
            "XS"
        } else if est <= 176 {
            "S"
        } else if est <= 184 {
            "M"
        } else {
            "L"
        }
    } else if contextura.contains("robust") {
        if est < 168 {
            "M"
        } else if est <= 176 {
            "L"
        } else if est <= 184 {
            "XL"
        } else {
            "XXL"
        }
    } else if est < 165 {
        "S"
    } else if est <= 175 {
        "M"
    } else if est <= 184 {
        "L"
    } else {
        "XL"
    };

    let es_mujer = genero_req.eq_ignore_ascii_case("Mujer")
        || msg_low.contains("mujer")
        || msg_low.contains("dama");
    let talla_jean = if es_mujer {
        if contextura.contains("delgad") {
            "28"
        } else if contextura.contains("robust") {
            "32"
        } else {
            "30"
        }
    } else if contextura.contains("delgad") {
        if est <= 174 {
            "28"
        } else {
            "30"
        }
    } else if contextura.contains("robust") {
        if est <= 175 {
            "34"
        } else {
            "36"
        }
    } else if est <= 174 {
        "30"
    } else {
        "32"
    };

    let prods = state.productos.read().unwrap();
    let activos_con_stock: Vec<Producto> = prods
        .iter()
        .filter(|p| {
            let stock_total: u32 = p.tallas_stock.values().sum();
            p.activo && stock_total > 0
        })
        .cloned()
        .collect();

    let mut filtrados: Vec<Producto> = activos_con_stock
        .iter()
        .filter(|p| {
            let gen_ok = genero_req == "Todos"
                || p.genero.eq_ignore_ascii_case(&genero_req)
                || p.genero.eq_ignore_ascii_case("Unisex");

            let busca_jean =
                msg_low.contains("jean") || msg_low.contains("pantal") || msg_low.contains("cargo");
            let busca_top = msg_low.contains("camis")
                || msg_low.contains("hoodie")
                || msg_low.contains("buzo")
                || msg_low.contains("chaqueta")
                || msg_low.contains("blusa")
                || msg_low.contains("vestido");
            let es_jean = es_categoria_jean(&p.categoria, &p.nombre);

            let cat_ok = if busca_jean && !busca_top {
                es_jean
            } else if busca_top && !busca_jean {
                !es_jean
            } else {
                true
            };

            let colores_txt = p.colores.join(" ").to_lowercase();
            let texto_prod =
                format!("{} {} {} {}", p.nombre, p.categoria, p.descripcion, colores_txt)
                    .to_lowercase();
            let color_ok = if !color_pref.is_empty() {
                texto_prod.contains(&color_pref)
            } else {
                true
            };

            gen_ok && cat_ok && color_ok
        })
        .cloned()
        .collect();

    if filtrados.is_empty() {
        filtrados = activos_con_stock
            .iter()
            .filter(|p| {
                genero_req == "Todos"
                    || p.genero.eq_ignore_ascii_case(&genero_req)
                    || p.genero.eq_ignore_ascii_case("Unisex")
            })
            .cloned()
            .collect();
    }
    if filtrados.is_empty() {
        filtrados = activos_con_stock.clone();
    }

    let mut recomendados: Vec<Producto> = Vec::new();
    if let Some(top) = filtrados
        .iter()
        .find(|p| !es_categoria_jean(&p.categoria, &p.nombre))
    {
        recomendados.push(top.clone());
    }
    if let Some(bottom) = filtrados
        .iter()
        .find(|p| es_categoria_jean(&p.categoria, &p.nombre))
    {
        recomendados.push(bottom.clone());
    }
    for p in &filtrados {
        if recomendados.len() >= 4 {
            break;
        }
        if !recomendados.iter().any(|r| r.id == p.id) {
            recomendados.push(p.clone());
        }
    }

    let consejo_color = if msg_low.contains("negr") || color_pref.contains("negr") {
        "El negro total o combinado con gris humo y tonos morados resalta brutal la silueta streetwear."
    } else if msg_low.contains("blanc") || color_pref.contains("blanc") {
        "El blanco contrastado con denim oscuro o cargo negro da un look limpio y de alto impacto."
    } else {
        "Combinar una parte superior oversize con un jean o cargo estructurado equilibra perfecto las proporciones."
    };

    let respuesta_texto = if recomendados.is_empty() {
        format!(
            "¡Qué más, parce! 👑 Para tu estatura de {}cm y contextura {}, tu talla ideal es *{}* en camisas/hoodies y *{}* en jeans. En este momento estamos reponiendo inventario; escríbenos directo al WhatsApp y te apartamos apenas llegue.",
            est, contextura, talla_camisa, talla_jean
        )
    } else {
        format!(
            "¡De una, parce! 👑 Analizando tu estatura ({}cm) y contextura ({}), te recomiendo talla *{}* en camisas/hoodies y talla *{}* en jeans. {} Aquí te armé estas opciones reales disponibles en tienda; selecciona las prendas que te gusten para añadirlas a tu bolsa o pasarlas directo con un asesor a WhatsApp:",
            est, contextura, talla_camisa, talla_jean, consejo_color
        )
    };

    Json(json!({
        "respuesta_texto": respuesta_texto,
        "talla_sugerida": talla_camisa,
        "talla_camisa_sugerida": talla_camisa,
        "talla_jean_sugerida": talla_jean,
        "productos_recomendados": recomendados,
        "consulta": req.mensaje
    }))
}

async fn postular_empleo(
    State(state): State<Arc<AppState>>,
    mut multipart: Multipart,
) -> impl IntoResponse {
    let mut nombre = String::new();
    let mut ciudad = String::new();
    let mut whatsapp = String::new();
    let mut archivo_url = String::new();
    let mut nombre_archivo = String::new();

    while let Ok(Some(field)) = multipart.next_field().await {
        let name = field.name().unwrap_or("").to_string();
        if name == "cv" {
            nombre_archivo = field.file_name().unwrap_or("hoja_de_vida.pdf").to_string();
            let content_type = field.content_type().unwrap_or("application/pdf").to_string();
            if let Ok(bytes) = field.bytes().await {
                archivo_url = state
                    .subir_archivo_storage("cvs", &nombre_archivo, bytes.to_vec(), &content_type)
                    .await;
            }
        } else if let Ok(txt) = field.text().await {
            match name.as_str() {
                "nombre_completo" => nombre = txt,
                "ciudad" => ciudad = txt,
                "whatsapp" => whatsapp = txt,
                _ => {}
            }
        }
    }

    let radicado = format!("CV-{:04}", Local::now().timestamp() % 10000);
    let post = PostulacionEmpleo {
        id: radicado.clone(),
        fecha: Local::now().format("%Y-%m-%d %H:%M").to_string(),
        nombre_completo: nombre,
        ciudad,
        whatsapp,
        cv_url: archivo_url,
        nombre_archivo,
    };
    state.postulaciones.write().unwrap().push(post.clone());
    state.guardar_postulacion_supabase(&post).await;
    (StatusCode::OK, Json(json!({ "radicado": radicado }))).into_response()
}

// ============================================================================
// HANDLERS STAFF Y ADMINISTRACIÓN (CLIENTES, CATÁLOGO, COLECCIÓN, EQUIPO)
// ============================================================================
async fn staff_login(State(state): State<Arc<AppState>>, headers: HeaderMap) -> impl IntoResponse {
    match validar_staff(&state, &headers, false) {
        Ok(u) => (StatusCode::OK, Json(u)).into_response(),
        Err(code) => code.into_response(),
    }
}

async fn staff_listar_clientes(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, false) {
        return c.into_response();
    }
    (StatusCode::OK, Json(state.clientes.read().unwrap().clone())).into_response()
}

async fn staff_crear_cliente(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(mut req): Json<CrearClienteReq>,
) -> impl IntoResponse {
    let user = match validar_staff(&state, &headers, false) {
        Ok(u) => u,
        Err(c) => return c.into_response(),
    };
    if req.nombre.trim().is_empty() || req.whatsapp.trim().is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            "Nombre completo y WhatsApp son obligatorios",
        )
            .into_response();
    }
    if req.registrado_por.trim().is_empty() {
        req.registrado_por = user.nombre;
    }
    let cliente = upsert_cliente_en_memoria(&state, req);
    state.guardar_cliente_supabase(&cliente).await;
    (StatusCode::OK, Json(cliente)).into_response()
}

async fn staff_actualizar_cliente(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Json(req): Json<CrearClienteReq>,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, false) {
        return c.into_response();
    }
    let actualizado = {
        let mut clientes = state.clientes.write().unwrap();
        if let Some(c) = clientes.iter_mut().find(|c| c.id == id) {
            if !req.nombre.trim().is_empty() {
                c.nombre = req.nombre.trim().to_string();
            }
            c.documento = req.documento.trim().to_string();
            if !req.whatsapp.trim().is_empty() {
                c.whatsapp = req.whatsapp.trim().to_string();
            }
            c.email = req.email.trim().to_string();
            c.pais = req.pais.trim().to_string();
            c.departamento = req.departamento.trim().to_string();
            c.ciudad = req.ciudad.trim().to_string();
            c.direccion = req.direccion.trim().to_string();
            c.genero_preferido = req.genero_preferido.trim().to_string();
            c.talla_preferida = req.talla_preferida.trim().to_uppercase();
            c.notas = req.notas.trim().to_string();
            Some(c.clone())
        } else {
            None
        }
    };
    if let Some(c) = actualizado {
        state.guardar_cliente_supabase(&c).await;
        return (StatusCode::OK, Json(c)).into_response();
    }
    (StatusCode::NOT_FOUND, "Cliente no encontrado").into_response()
}

async fn staff_eliminar_cliente(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, true) {
        return c.into_response();
    }
    state.clientes.write().unwrap().retain(|c| c.id != id);
    state.eliminar_cliente_supabase(&id).await;
    StatusCode::OK.into_response()
}

async fn admin_listar_productos(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, true) {
        return c.into_response();
    }
    let lista = state.productos.read().unwrap().clone();
    (StatusCode::OK, Json(lista)).into_response()
}

async fn admin_crear_producto(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(req): Json<CrearProductoReq>,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, true) {
        return c.into_response();
    }
    let mut imagenes = req.imagenes;
    let mut imagen_url = req.imagen_url;
    if imagenes.is_empty() && !imagen_url.is_empty() {
        imagenes.push(imagen_url.clone());
    } else if !imagenes.is_empty() && imagen_url.is_empty() {
        imagen_url = imagenes[0].clone();
    }

    let (colores, colores_stock, tallas_stock) =
        consolidar_stock_desde_colores(&req.tallas_stock, &req.colores, &req.colores_stock);

    let nuevo = {
        let mut prods = state.productos.write().unwrap();
        let id = format!("US-PROD-{:04}", Local::now().timestamp() % 10000);
        let p = Producto {
            id,
            nombre: req.nombre,
            descripcion: req.descripcion,
            categoria: req.categoria,
            genero: req.genero,
            precio: req.precio,
            precio_descuento: req.precio_descuento,
            es_drop_exclusivo: req.es_drop_exclusivo,
            activo: true,
            ultimas_unidades: req.ultimas_unidades,
            tallas_stock,
            colores,
            colores_stock,
            imagen_url,
            imagenes,
        };
        prods.push(p.clone());
        p
    };
    state.guardar_producto_supabase(&nuevo).await;
    (StatusCode::OK, Json(nuevo)).into_response()
}

async fn admin_actualizar_producto(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Json(req): Json<ActualizarProductoReq>,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, true) {
        return c.into_response();
    }
    let actualizado = {
        let mut prods = state.productos.write().unwrap();
        if let Some(p) = prods.iter_mut().find(|p| p.id == id) {
            if let Some(nom) = req.nombre {
                p.nombre = nom;
            }
            if let Some(desc) = req.descripcion {
                p.descripcion = desc;
            }
            if let Some(cat) = req.categoria {
                p.categoria = cat;
            }
            if let Some(gen) = req.genero {
                p.genero = gen;
            }
            if let Some(act) = req.activo {
                p.activo = act;
            }
            if let Some(ult) = req.ultimas_unidades {
                p.ultimas_unidades = ult;
            }
            if let Some(st) = req.tallas_stock {
                p.tallas_stock = st;
            }
            if req.colores.is_some() || req.colores_stock.is_some() {
                let cols_in = req.colores.unwrap_or_else(|| p.colores.clone());
                let col_stock_in = req.colores_stock.unwrap_or_else(|| p.colores_stock.clone());
                let (cols, col_stock, tallas_acc) =
                    consolidar_stock_desde_colores(&p.tallas_stock, &cols_in, &col_stock_in);
                p.colores = cols;
                p.colores_stock = col_stock;
                if !tallas_acc.is_empty() {
                    p.tallas_stock = tallas_acc;
                }
            }
            if let Some(pr) = req.precio {
                p.precio = pr;
            }
            if let Some(pd) = req.precio_descuento {
                p.precio_descuento = pd;
            }
            if let Some(imgs) = req.imagenes {
                p.imagenes = imgs.clone();
                if req.imagen_url.is_none() {
                    p.imagen_url = imgs.first().cloned().unwrap_or_default();
                }
            }
            if let Some(img) = req.imagen_url {
                p.imagen_url = img;
            }
            Some(p.clone())
        } else {
            None
        }
    };
    if let Some(p) = actualizado {
        state.guardar_producto_supabase(&p).await;
        return (StatusCode::OK, Json(p)).into_response();
    }
    (StatusCode::NOT_FOUND, "Producto no encontrado").into_response()
}

async fn admin_eliminar_producto(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, true) {
        return c.into_response();
    }
    state.productos.write().unwrap().retain(|p| p.id != id);
    state.eliminar_producto_supabase(&id).await;
    StatusCode::OK.into_response()
}

async fn admin_upload_media(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    mut multipart: Multipart,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, true) {
        return c.into_response();
    }
    while let Ok(Some(field)) = multipart.next_field().await {
        let nombre = field.file_name().unwrap_or("media.jpg").to_string();
        let content_type = field.content_type().unwrap_or("image/jpeg").to_string();
        let tipo = if content_type.starts_with("video") {
            "video"
        } else {
            "imagen"
        };
        if let Ok(bytes) = field.bytes().await {
            let url = state
                .subir_archivo_storage("productos", &nombre, bytes.to_vec(), &content_type)
                .await;
            return (StatusCode::OK, Json(json!({ "url": url, "tipo": tipo }))).into_response();
        }
    }
    (StatusCode::BAD_REQUEST, "No se recibió archivo").into_response()
}

async fn staff_upload_comprobante(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    mut multipart: Multipart,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, false) {
        return c.into_response();
    }
    while let Ok(Some(field)) = multipart.next_field().await {
        let nombre = field.file_name().unwrap_or("comprobante.jpg").to_string();
        let content_type = field.content_type().unwrap_or("image/jpeg").to_string();
        if let Ok(bytes) = field.bytes().await {
            let url = state
                .subir_archivo_storage("comprobantes", &nombre, bytes.to_vec(), &content_type)
                .await;
            return (StatusCode::OK, Json(json!({ "url": url }))).into_response();
        }
    }
    (StatusCode::BAD_REQUEST, "No se recibió comprobante").into_response()
}

async fn admin_actualizar_coleccion(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(nueva): Json<NuevaColeccionConfig>,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, true) {
        return c.into_response();
    }
    *state.coleccion.write().unwrap() = nueva.clone();
    state.guardar_config_supabase("coleccion", &nueva).await;
    (StatusCode::OK, Json(nueva)).into_response()
}

async fn admin_actualizar_descuento(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(nueva): Json<ReglaDescuento>,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, true) {
        return c.into_response();
    }
    *state.regla_descuento.write().unwrap() = nueva.clone();
    state.guardar_config_supabase("regla_descuento", &nueva).await;
    (StatusCode::OK, Json(nueva)).into_response()
}

async fn admin_listar_vendedores(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, true) {
        return c.into_response();
    }
    (StatusCode::OK, Json(state.staff.read().unwrap().clone())).into_response()
}

async fn admin_crear_vendedor(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(req): Json<CrearStaffReq>,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, true) {
        return c.into_response();
    }
    let nombre = req.nombre.trim().to_string();
    let token_acceso = req.token_acceso.trim().to_string();
    let rol = if req.rol.trim().eq_ignore_ascii_case("ADMIN") {
        "ADMIN".to_string()
    } else {
        "VENDEDOR".to_string()
    };

    if nombre.is_empty() || token_acceso.is_empty() {
        return (StatusCode::BAD_REQUEST, "Nombre y clave obligatorios").into_response();
    }

    let nuevo = {
        let mut staff = state.staff.write().unwrap();
        if staff.iter().any(|u| u.token_acceso == token_acceso) {
            return (
                StatusCode::CONFLICT,
                "Esa clave ya está asignada a otro usuario",
            )
                .into_response();
        }
        let u = UsuarioStaff {
            id: format!("STF-{:04}", Local::now().timestamp() % 10000),
            nombre,
            rol,
            token_acceso,
        };
        staff.push(u.clone());
        u
    };

    state.guardar_staff_supabase(&nuevo).await;
    (StatusCode::OK, Json(nuevo)).into_response()
}

async fn admin_eliminar_vendedor(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, true) {
        return c.into_response();
    }
    if id == "STF-001" {
        return (
            StatusCode::BAD_REQUEST,
            "No se puede eliminar el Administrador Principal",
        )
            .into_response();
    }
    state.staff.write().unwrap().retain(|u| u.id != id);
    state.eliminar_staff_supabase(&id).await;
    StatusCode::OK.into_response()
}

async fn admin_listar_postulaciones(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, true) {
        return c.into_response();
    }
    (
        StatusCode::OK,
        Json(state.postulaciones.read().unwrap().clone()),
    )
        .into_response()
}

async fn admin_dashboard(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Query(q): Query<FiltroReporteQuery>,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, true) {
        return c.into_response();
    }
    let hoy = Local::now().date_naive();
    let periodo = q.periodo.clone().unwrap_or_else(|| "todo".to_string());
    let (fecha_ini, fecha_fin, rango_label) = if q.fecha_inicio.is_some() || q.fecha_fin.is_some() {
        let ini = q
            .fecha_inicio
            .as_deref()
            .and_then(|s| NaiveDate::parse_from_str(s, "%Y-%m-%d").ok())
            .unwrap_or_else(|| NaiveDate::from_ymd_opt(2020, 1, 1).unwrap());
        let fin = q
            .fecha_fin
            .as_deref()
            .and_then(|s| NaiveDate::parse_from_str(s, "%Y-%m-%d").ok())
            .unwrap_or(hoy);
        (ini, fin, format!("{} a {}", ini, fin))
    } else {
        match periodo.as_str() {
            "dia" => (hoy, hoy, format!("Hoy ({})", hoy)),
            "semana" => (hoy - Duration::days(7), hoy, "Últimos 7 días".to_string()),
            "mes" => (hoy - Duration::days(30), hoy, "Últimos 30 días".to_string()),
            "anual" => (hoy - Duration::days(365), hoy, "Último Año".to_string()),
            _ => (
                NaiveDate::from_ymd_opt(2020, 1, 1).unwrap(),
                hoy + Duration::days(1),
                "Historial Completo (Día 1)".to_string(),
            ),
        }
    };

    let todas = state.facturas.read().unwrap().clone();
    let filtradas: Vec<FacturaAutomatica> = todas
        .into_iter()
        .filter(|f| {
            let f_str = f.fecha_emision.split_whitespace().next().unwrap_or("");
            if let Ok(d) = NaiveDate::parse_from_str(f_str, "%Y-%m-%d") {
                d >= fecha_ini && d <= fecha_fin
            } else {
                true
            }
        })
        .collect();

    let mut total_ingresos = 0;
    let mut pagadas = 0;
    let mut pendientes = 0;
    let mut rechazadas = 0;
    let mut anuladas = 0;
    let mut total_anulado = 0;
    let mut prendas_vendidas = 0;
    let mut map_vend: HashMap<String, (u32, u64)> = HashMap::new();
    let mut map_cat: HashMap<String, (u32, u64)> = HashMap::new();
    let mut map_prendas: HashMap<String, (u32, u64)> = HashMap::new();
    let mut map_tallas: HashMap<String, (u32, u64)> = HashMap::new();
    let mut map_ciudades: HashMap<String, (u32, u64)> = HashMap::new();

    for f in &filtradas {
        if f.estado_pago == "ANULADA" {
            anuladas += 1;
            total_anulado += f.total_pagado_cop;
            continue;
        }
        if f.estado_pago.contains("RECHAZADO") {
            rechazadas += 1;
            continue;
        }
        if f.estado_pago.contains("PENDIENTE") {
            pendientes += 1;
        } else {
            pagadas += 1;
            total_ingresos += f.total_pagado_cop;
        }
        let ev = map_vend.entry(f.vendedor_nombre.clone()).or_insert((0, 0));
        ev.0 += 1;
        ev.1 += f.total_pagado_cop;
        let ec = map_ciudades.entry(f.ciudad.clone()).or_insert((0, 0));
        ec.0 += 1;
        ec.1 += f.total_pagado_cop;

        for it in &f.items {
            prendas_vendidas += it.cantidad;
            let monto = it.precio_unitario * (it.cantidad as u64);
            let ecat = map_cat.entry(it.categoria.clone()).or_insert((0, 0));
            ecat.0 += it.cantidad;
            ecat.1 += monto;
            let ep = map_prendas.entry(it.nombre.clone()).or_insert((0, 0));
            ep.0 += it.cantidad;
            ep.1 += monto;
            let et = map_tallas.entry(it.talla.clone()).or_insert((0, 0));
            et.0 += it.cantidad;
            et.1 += monto;
        }
    }

    let convertir = |m: HashMap<String, (u32, u64)>| -> Vec<MetricaItem> {
        let mut v: Vec<MetricaItem> = m
            .into_iter()
            .map(|(etiqueta, (cantidad, ingresos_cop))| MetricaItem {
                etiqueta,
                cantidad,
                ingresos_cop,
            })
            .collect();
        v.sort_by(|a, b| b.ingresos_cop.cmp(&a.ingresos_cop));
        v
    };

    let ticket_promedio = if pagadas > 0 {
        total_ingresos / (pagadas as u64)
    } else {
        0
    };
    let mut facturas_orden_inverso = filtradas;
    facturas_orden_inverso.reverse();

    (
        StatusCode::OK,
        Json(ReporteDashboard {
            periodo,
            rango_aplicado: rango_label,
            total_ingresos_cop: total_ingresos,
            facturas_pagadas: pagadas,
            facturas_pendientes: pendientes,
            facturas_rechazadas: rechazadas,
            facturas_anuladas: anuladas,
            total_anulado_cop: total_anulado,
            ticket_promedio_cop: ticket_promedio,
            prendas_vendidas,
            por_vendedor: convertir(map_vend),
            por_categoria: convertir(map_cat),
            prendas_top: convertir(map_prendas),
            tallas_top: convertir(map_tallas),
            ciudades_top: convertir(map_ciudades),
            ventas_descuento_vs_normal: vec![],
            ventas_combo_vs_individual: vec![],
            rangos_precio: vec![],
            facturas: facturas_orden_inverso,
        }),
    )
        .into_response()
}

async fn staff_listar_pedidos(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, false) {
        return c.into_response();
    }
    let mut facs = state.facturas.read().unwrap().clone();
    facs.reverse();
    (StatusCode::OK, Json(facs)).into_response()
}

async fn staff_mis_ventas(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> impl IntoResponse {
    let user = match validar_staff(&state, &headers, false) {
        Ok(u) => u,
        Err(c) => return c.into_response(),
    };
    let facs = state.facturas.read().unwrap();
    let mias: Vec<FacturaAutomatica> = facs
        .iter()
        .filter(|f| f.vendedor_nombre == user.nombre)
        .cloned()
        .collect();
    let mut cerradas = 0;
    let mut anuladas = 0;
    let mut prendas = 0;
    let mut total = 0;
    for f in &mias {
        if f.estado_pago == "ANULADA" {
            anuladas += 1;
        } else {
            cerradas += 1;
            total += f.total_pagado_cop;
            for it in &f.items {
                prendas += it.cantidad;
            }
        }
    }
    (
        StatusCode::OK,
        Json(ReporteVendedorPersonal {
            vendedor_nombre: user.nombre,
            rango_aplicado: "Historial Completo".to_string(),
            ventas_realizadas: cerradas,
            ventas_anuladas: anuladas,
            prendas_vendidas: prendas,
            total_vendido_cop: total,
            facturas: mias,
        }),
    )
        .into_response()
}

async fn staff_despachar_pedido(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(num_factura): Path<String>,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, false) {
        return c.into_response();
    }
    let mut fac_opt = None;
    {
        let mut facs = state.facturas.write().unwrap();
        if let Some(f) = facs.iter_mut().find(|f| f.numero_factura == num_factura) {
            f.despachado = true;
            fac_opt = Some(f.clone());
        }
    }
    if let Some(f) = fac_opt {
        state.guardar_factura_supabase(&f).await;
        return (StatusCode::OK, Json(f)).into_response();
    }
    (StatusCode::NOT_FOUND, "Factura no encontrada").into_response()
}

async fn staff_anular_factura(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(num_factura): Path<String>,
    Json(req): Json<AnularFacturaReq>,
) -> impl IntoResponse {
    let user = match validar_staff(&state, &headers, false) {
        Ok(u) => u,
        Err(c) => return c.into_response(),
    };
    let mut fac_opt = None;
    let mut devolver = Vec::new();
    {
        let mut facs = state.facturas.write().unwrap();
        if let Some(f) = facs.iter_mut().find(|f| f.numero_factura == num_factura) {
            if f.estado_pago != "ANULADA" {
                f.estado_pago = "ANULADA".to_string();
                f.motivo_anulacion = Some(req.motivo);
                f.anulado_por = Some(user.nombre);
                devolver = f.items.clone();
            }
            fac_opt = Some(f.clone());
        }
    }
    if !devolver.is_empty() {
        let mut prods_mod = Vec::new();
        {
            let mut prods = state.productos.write().unwrap();
            for it in devolver {
                if let Some(p) = prods.iter_mut().find(|p| p.id == it.producto_id) {
                    reintegrar_stock_producto(
                        p,
                        &it.talla,
                        if it.color.trim().is_empty() {
                            None
                        } else {
                            Some(it.color.as_str())
                        },
                        it.cantidad,
                    );
                    prods_mod.push(p.clone());
                }
            }
        }
        for p in prods_mod {
            state.guardar_producto_supabase(&p).await;
        }
    }
    if let Some(f) = fac_opt {
        state.guardar_factura_supabase(&f).await;
        return (StatusCode::OK, Json(f)).into_response();
    }
    (StatusCode::NOT_FOUND, "Factura no encontrada").into_response()
}

// ============================================================================
// ARRANQUE DEL SERVIDOR AXUM
// ============================================================================
#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();
    let supabase_url = env::var("SUPABASE_URL").unwrap_or_default();
    let supabase_key = env::var("SUPABASE_SERVICE_ROLE_KEY")
        .or_else(|_| env::var("SUPABASE_ANON_KEY"))
        .unwrap_or_default();
    let supabase_bucket =
        env::var("SUPABASE_BUCKET").unwrap_or_else(|_| "urban-street".to_string());
    let public_base_url = env::var("PUBLIC_BASE_URL")
        .or_else(|_| env::var("RENDER_EXTERNAL_URL"))
        .or_else(|_| env::var("BACKEND_URL"))
        .unwrap_or_else(|_| "http://localhost:8080".to_string());

    let mut tallas_camisa = HashMap::new();
    tallas_camisa.insert("S".to_string(), 6);
    tallas_camisa.insert("M".to_string(), 10);
    tallas_camisa.insert("L".to_string(), 8);
    tallas_camisa.insert("XL".to_string(), 4);

    let mut tallas_jean = HashMap::new();
    tallas_jean.insert("28".to_string(), 5);
    tallas_jean.insert("30".to_string(), 8);
    tallas_jean.insert("32".to_string(), 10);
    tallas_jean.insert("34".to_string(), 6);
    tallas_jean.insert("36".to_string(), 3);

    let (cols_hoodie, col_stock_hoodie, _) = consolidar_stock_desde_colores(
        &tallas_camisa,
        &vec!["Negro Carbón".to_string(), "Morado Imperial".to_string()],
        &HashMap::new(),
    );
    let (cols_jean, col_stock_jean, _) = consolidar_stock_desde_colores(
        &tallas_jean,
        &vec!["Negro Carbón".to_string(), "Gris Humo".to_string()],
        &HashMap::new(),
    );

    let productos_semilla = vec![
        Producto {
            id: "US-PROD-001".to_string(),
            nombre: "Hoodie Heavyweight Royal Crown".to_string(),
            descripcion: "Algodón peruano 100% de 450gr, corte oversize y estampado en alta densidad.".to_string(),
            categoria: "Hoodies".to_string(),
            genero: "Unisex".to_string(),
            precio: 185_000,
            precio_descuento: Some(159_000),
            es_drop_exclusivo: true,
            activo: true,
            ultimas_unidades: false,
            tallas_stock: tallas_camisa,
            colores: cols_hoodie,
            colores_stock: col_stock_hoodie,
            imagen_url: String::new(),
            imagenes: Vec::new(),
        },
        Producto {
            id: "US-PROD-002".to_string(),
            nombre: "Jean Cargo Tactical Bogotá".to_string(),
            descripcion: "Denim rígido premium de 14 oz con bolsillos cargo funcionales y bota recta.".to_string(),
            categoria: "Jeans".to_string(),
            genero: "Unisex".to_string(),
            precio: 175_000,
            precio_descuento: None,
            es_drop_exclusivo: true,
            activo: true,
            ultimas_unidades: true,
            tallas_stock: tallas_jean,
            colores: cols_jean,
            colores_stock: col_stock_jean,
            imagen_url: String::new(),
            imagenes: Vec::new(),
        },
    ];

    let staff_inicial = vec![
        UsuarioStaff {
            id: "STF-001".to_string(),
            nombre: "Administrador Principal".to_string(),
            rol: "ADMIN".to_string(),
            token_acceso: env::var("ADMIN_TOKEN").unwrap_or_else(|_| "URBAN-ADMIN-2026".to_string()),
        },
        UsuarioStaff {
            id: "STF-002".to_string(),
            nombre: "Asesor WhatsApp 01".to_string(),
            rol: "VENDEDOR".to_string(),
            token_acceso: "VENDEDOR-01".to_string(),
        },
    ];

    let state = Arc::new(AppState {
        productos: RwLock::new(productos_semilla),
        coleccion: RwLock::new(NuevaColeccionConfig {
            titulo: "DROP IMPERIAL BOGOTÁ".to_string(),
            subtitulo: "COLECCIÓN CÁPSULA • EDICIÓN LIMITADA".to_string(),
            descripcion: "Prendas de alto gramaje diseñadas en Bogotá D.C. Confección premium y siluetas oversize exclusivas.".to_string(),
            fecha_lanzamiento_iso: "2026-01-01T00:00:00Z".to_string(),
            media_url: String::new(),
            media_tipo: "imagen".to_string(),
            tipografia: "font-black italic tracking-tight".to_string(),
            color_texto: "#FFFFFF".to_string(),
            etiquetas: vec!["GRAMAJE 450G".to_string(), "EDICIÓN LIMITADA".to_string()],
            activa: true,
        }),
        regla_descuento: RwLock::new(ReglaDescuento {
            activa: true,
            tipo_descuento: "PORCENTAJE".to_string(),
            valor_descuento: 15,
            cantidad_minima_prendas: 2,
            monto_minimo_cop: 320_000,
            envio_gratis_desde_cop: 280_000,
            codigo_cupon: "URBANVIP".to_string(),
            mensaje_promo: "¡15% OFF llevando 2 o más prendas + Envío Gratis desde $280.000 COP!".to_string(),
        }),
        staff: RwLock::new(staff_inicial),
        clientes: RwLock::new(Vec::new()),
        facturas: RwLock::new(Vec::new()),
        postulaciones: RwLock::new(Vec::new()),
        reservas: RwLock::new(Vec::new()),
        http: Client::new(),
        supabase_url,
        supabase_key,
        supabase_bucket,
        public_base_url,
    });

    state.cargar_desde_supabase().await;

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PUT,
            Method::DELETE,
            Method::OPTIONS,
        ])
        .allow_headers(Any);

    let app = Router::new()
        .route("/", get(health_check))
        .route("/api/health", get(health_check))
        .route("/api/productos", get(listar_productos_publico))
        .route("/api/coleccion", get(obtener_coleccion))
        .route("/api/nueva-coleccion", get(obtener_coleccion))
        .route("/api/regla-descuento", get(obtener_regla_descuento))
        .route("/api/descuentos", get(obtener_regla_descuento))
        .route("/api/clientes/registro", post(registrar_cliente_publico))
        .route("/api/clientes/buscar/:whatsapp", get(buscar_cliente_publico))
        .route("/api/calcular-envio", post(cotizar_envio))
        .route("/api/reservar", post(reservar_talla_10min))
        .route("/api/orden", post(crear_orden))
        .route("/api/pagos/wompi/iniciar", post(iniciar_pago_wompi))
        .route("/api/pagos/wompi/verificar/:tx_id", get(verificar_wompi_tx))
        .route("/api/webhook/pagos", post(webhook_pagos_local))
        .route("/api/bot/whatsapp-ia", post(bot_whatsapp_ia))
        .route("/api/trabaja-con-nosotros", post(postular_empleo))
        // Staff & Admin
        .route("/api/staff/login", post(staff_login))
        .route(
            "/api/staff/clientes",
            get(staff_listar_clientes).post(staff_crear_cliente),
        )
        .route(
            "/api/staff/clientes/:id",
            put(staff_actualizar_cliente).delete(staff_eliminar_cliente),
        )
        .route(
            "/api/admin/clientes",
            get(staff_listar_clientes).post(staff_crear_cliente),
        )
        .route(
            "/api/admin/clientes/:id",
            put(staff_actualizar_cliente).delete(staff_eliminar_cliente),
        )
        .route(
            "/api/staff/upload-comprobante",
            post(staff_upload_comprobante),
        )
        .route("/api/staff/pedidos", get(staff_listar_pedidos))
        .route("/api/staff/mis-ventas", get(staff_mis_ventas))
        .route(
            "/api/staff/despachar/:num_factura",
            put(staff_despachar_pedido),
        )
        .route(
            "/api/staff/anular/:num_factura",
            put(staff_anular_factura),
        )
        .route(
            "/api/admin/productos",
            get(admin_listar_productos).post(admin_crear_producto),
        )
        .route(
            "/api/admin/productos/:id",
            put(admin_actualizar_producto).delete(admin_eliminar_producto),
        )
        .route("/api/admin/upload", post(admin_upload_media))
        .route("/api/admin/coleccion", put(admin_actualizar_coleccion))
        .route(
            "/api/admin/regla-descuento",
            put(admin_actualizar_descuento),
        )
        .route(
            "/api/admin/vendedores",
            get(admin_listar_vendedores).post(admin_crear_vendedor),
        )
        .route(
            "/api/admin/vendedores/:id",
            delete(admin_eliminar_vendedor),
        )
        .route("/api/admin/postulaciones", get(admin_listar_postulaciones))
        .route("/api/admin/dashboard", get(admin_dashboard))
        .nest_service("/uploads", ServeDir::new("uploads"))
        .layer(cors)
        .with_state(state);

    let port: u16 = env::var("PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(8080);
    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    println!("👑 Servidor Urban Street corriendo en http://{}", addr);
    let listener = tokio::net::TcpListener::bind(addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}