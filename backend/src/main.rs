use axum::{
    extract::{Multipart, Path, Query, State},
    http::{HeaderMap, Method, StatusCode},
    response::IntoResponse,
    routing::{get, post, put},
    Json, Router,
};
use chrono::{Duration, Local, NaiveDate};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::json;
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    env, fs,
    net::SocketAddr,
    sync::{Arc, RwLock},
};
use tower_http::{
    cors::{Any, CorsLayer},
    services::ServeDir,
};

// ============================================================================
// MODELOS DE DATOS URBAN STREET (v5.7 - Tablas Conectadas + Logística + CRM)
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
    #[serde(default, alias = "stock_por_color_talla")]
    pub colores_stock: HashMap<String, HashMap<String, u32>>,
    #[serde(default)]
    pub imagen_url: String,
    #[serde(default)]
    pub imagenes: Vec<String>,
}

fn producto_desde_fila(mut v: serde_json::Value) -> Result<Producto,String> {
    let sku = v["sku"].as_str().filter(|s| !s.is_empty()).ok_or("Falta SKU")?.to_owned();
    v["id"] = json!(sku);
    v["tallas_stock"] = v["stock_por_talla"].clone();
    for k in ["precio","precio_descuento"] {
        if k=="precio_descuento" && v[k].is_null() { continue; }
        let n = v[k].as_f64().ok_or("Precio inválido")?;
        if n.fract()!=0.0 || n<0.0 || n>9_999_999_999.0 {return Err("Se requieren pesos enteros".into());}
        v[k]=json!(n as u64);
    }
    for k in ["descripcion","imagen_url","imagenes","colores","colores_stock"] {
        if v[k].is_null() {v.as_object_mut().unwrap().remove(k);}
    }
    let mut p: Producto = serde_json::from_value(v).map_err(|e| e.to_string())?;
    if p.imagenes.is_empty() && !p.imagen_url.is_empty(){p.imagenes.push(p.imagen_url.clone());}
    if p.imagen_url.is_empty(){p.imagen_url=p.imagenes.first().cloned().unwrap_or_default();}
    Ok(p)
}

fn fila_producto(p: &Producto) -> Result<serde_json::Value,String> {
    let total:u64=p.tallas_stock.values().map(|&n|u64::from(n)).sum();
    if total>i32::MAX as u64 {return Err("Stock fuera de rango".into());}
    let mut v=serde_json::to_value(p).map_err(|e|e.to_string())?;
    let o=v.as_object_mut().ok_or("Producto inválido")?;
    o.remove("id"); o.remove("tallas_stock");
    let mut tallas:Vec<_>=p.tallas_stock.keys().collect();
    tallas.sort();
    v["sku"]=json!(p.id);
    v["stock_por_talla"]=json!(p.tallas_stock);
    v["tallas"]=json!(tallas);
    v["stock_total"]=json!(total);
    v["estado_inventario"]=json!(if total==0 {"AGOTADO"} else if p.ultimas_unidades {"ULTIMAS_UNIDADES"} else {"DISPONIBLE"});
    v["galeria_urls"]=json!(p.imagenes);
    v["imagenes_urls"]=json!(p.imagenes);
    Ok(v)
}

fn consolidar_stock_desde_colores(
    tallas_base: &HashMap<String, u32>,
    colores: &[String],
    colores_stock: &HashMap<String, HashMap<String, u32>>,
) -> (
    Vec<String>,
    HashMap<String, HashMap<String, u32>>,
    HashMap<String, u32>,
) {
    let mut lista_colores: Vec<String> = Vec::new();

    for color in colores {
        let limpio = color.trim().to_string();
        if !limpio.is_empty()
            && !lista_colores
                .iter()
                .any(|existente| existente.eq_ignore_ascii_case(&limpio))
        {
            lista_colores.push(limpio);
        }
    }

    for color in colores_stock.keys() {
        let limpio = color.trim().to_string();
        if !limpio.is_empty()
            && !lista_colores
                .iter()
                .any(|existente| existente.eq_ignore_ascii_case(&limpio))
        {
            lista_colores.push(limpio);
        }
    }

    // Productos sin variantes de color conservan su inventario plano.
    if lista_colores.is_empty() {
        return (lista_colores, HashMap::new(), tallas_base.clone());
    }

    let mut matriz_limpia: HashMap<String, HashMap<String, u32>> = HashMap::new();
    let mut totales_talla: HashMap<String, u32> = HashMap::new();

    for (indice, color) in lista_colores.iter().enumerate() {
        let existente = colores_stock
            .iter()
            .find(|(nombre, _)| nombre.trim().eq_ignore_ascii_case(color));

        let mut tallas_color = HashMap::new();

        if let Some((_, stock_existente)) = existente {
            for (talla, cantidad) in stock_existente {
                let talla_limpia = talla.trim();
                if !talla_limpia.is_empty() {
                    tallas_color.insert(talla_limpia.to_string(), *cantidad);
                    *totales_talla.entry(talla_limpia.to_string()).or_insert(0) += *cantidad;
                }
            }
        } else if colores_stock.is_empty() && indice == 0 {
            // Al crear la matriz por primera vez, el stock plano se asigna una sola vez,
            // al primer color. Copiarlo a todos los colores duplicaba el inventario.
            for (talla, cantidad) in tallas_base {
                tallas_color.insert(talla.clone(), *cantidad);
                *totales_talla.entry(talla.clone()).or_insert(0) += *cantidad;
            }
        } else {
            // Un color nuevo no hereda unidades de otro color.
            for talla in tallas_base.keys() {
                tallas_color.insert(talla.clone(), 0);
            }
        }

        matriz_limpia.insert(color.clone(), tallas_color);
    }

    (lista_colores, matriz_limpia, totales_talla)
}

fn descontar_stock_producto(
    p: &mut Producto,
    talla: &str,
    color_opt: Option<&str>,
    cantidad: u32,
) -> Result<(), String> {
    if cantidad==0 {return Err("Cantidad inválida".into());}
    let talla=talla.trim();
    let total_talla = p.tallas_stock.get(talla).copied().ok_or_else(||
        format!("{} no tiene talla {}. Tallas registradas: {:?}",p.nombre,talla,p.tallas_stock.keys().collect::<Vec<_>>()))?;
    if total_talla < cantidad {
        return Err(format!(
            "Stock insuficiente para {} en talla {}.",
            p.nombre, talla
        ));
    }
    if !p.colores.is_empty() {
        let color = color_opt
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .ok_or_else(|| format!("Selecciona un color para {}.", p.nombre))?;

        let clave_color = p
            .colores_stock
            .keys()
            .find(|nombre| nombre.eq_ignore_ascii_case(color))
            .cloned()
            .ok_or_else(|| format!("El color {} no está disponible para {}.", color, p.nombre))?;

        let mapa_tallas = p.colores_stock.get_mut(&clave_color).ok_or_else(|| {
            format!("No existe inventario del color {} para {}.", color, p.nombre)
        })?;
        let disp_color = mapa_tallas.get(talla).copied().unwrap_or(0);
        if disp_color < cantidad {
            return Err(format!(
                "Stock insuficiente para {} en color {} y talla {}.",
                p.nombre, color, talla
            ));
        }
        if let Some(cant_mut) = mapa_tallas.get_mut(talla) {
            *cant_mut = cant_mut.saturating_sub(cantidad);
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

fn default_cargo_staff() -> String {
    "Asesor Comercial".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UsuarioStaff {
    pub id: String,
    pub nombre: String,
    #[serde(default = "default_cargo_staff")]
    pub cargo: String,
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
fn default_estado_envio() -> String {
    "POR_DESPACHAR".to_string()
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
    #[serde(default)]
    pub cliente_id: Option<String>,
    pub cliente_nombre: String,
    pub cliente_whatsapp: String,
    #[serde(default, alias = "cliente_email")]
    pub cliente_correo: String,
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
    #[serde(default = "default_estado_envio")]
    pub estado_envio: String,
    #[serde(default)]
    pub transportadora: Option<String>,
    #[serde(default)]
    pub numero_guia: Option<String>,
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
    // Evita que dos solicitudes simultáneas asignen el mismo consecutivo y stock
    // dentro de esta instancia del backend.
    pub orden_lock: tokio::sync::Mutex<()>,
    pub http: Client,
    pub supabase_url: String,
    pub supabase_key: String,
    pub supabase_bucket: String,
    pub public_base_url: String,
}

// ============================================================================
// PERSISTENCIA UNIFICADA EN SUPABASE (TODAS LAS TABLAS CONECTADAS)
// ============================================================================
impl AppState {
    fn supabase_habilitado(&self) -> bool {
        !self.supabase_url.is_empty() && !self.supabase_key.is_empty()
    }

    async fn upsert_supabase<T: Serialize>(
        &self,
        tabla: &str,
        columna_conflicto: &str,
        valor_conflicto: &str,
        payload: &T,
    ) -> Result<(), String> {
        if !self.supabase_habilitado() {
            return Err("Supabase no está configurado en el backend.".to_string());
        }

        let url = format!("{}/rest/v1/{}", self.supabase_url, tabla);
        let filtro = format!("eq.{}", valor_conflicto);

        // Primero actualiza por clave estable. Esto permite sincronizar tablas históricas
        // incluso cuando todavía no tienen una restricción UNIQUE para ON CONFLICT.
        let patch = self
            .http
            .patch(&url)
            .query(&[(columna_conflicto, filtro.as_str())])
            .header("apikey", &self.supabase_key)
            .header("Authorization", format!("Bearer {}", self.supabase_key))
            .header("Content-Type", "application/json")
            .header("Prefer", "return=representation")
            .json(payload)
            .send()
            .await
            .map_err(|e| format!("No se pudo conectar con Supabase ({tabla}): {e}"))?;

        let patch_status = patch.status();
        let patch_body = patch.text().await.unwrap_or_default();
        if patch_status.is_success() {
            if let Ok(serde_json::Value::Array(filas)) =
                serde_json::from_str::<serde_json::Value>(&patch_body)
            {
                if !filas.is_empty() {
                    return Ok(());
                }
            }
        }

        // Si no existía el registro, se inserta. Se conserva el error del PATCH para
        // incluir contexto cuando también falle el INSERT.
        let insert = self
            .http
            .post(&url)
            .header("apikey", &self.supabase_key)
            .header("Authorization", format!("Bearer {}", self.supabase_key))
            .header("Content-Type", "application/json")
            .header("Prefer", "return=minimal")
            .json(payload)
            .send()
            .await
            .map_err(|e| format!("No se pudo insertar en Supabase ({tabla}): {e}"))?;

        if insert.status().is_success() {
            return Ok(());
        }

        let status = insert.status();
        let body = insert.text().await.unwrap_or_default();
        Err(format!(
            "Supabase rechazó la escritura en {tabla} (HTTP {status}). {body}. Respuesta PATCH previa: HTTP {patch_status} {patch_body}"
        ))
    }

    async fn eliminar_supabase(&self, tabla: &str, columna: &str, valor: &str) -> Result<(), String> {
        if !self.supabase_habilitado() {
            return Err("Supabase no está configurado en el backend.".to_string());
        }

        let url = format!("{}/rest/v1/{}", self.supabase_url, tabla);
        let filtro = format!("eq.{}", valor);
        let resp = self
            .http
            .delete(&url)
            .query(&[(columna, filtro.as_str())])
            .header("apikey", &self.supabase_key)
            .header("Authorization", format!("Bearer {}", self.supabase_key))
            .send()
            .await
            .map_err(|e| format!("No se pudo eliminar en Supabase ({tabla}): {e}"))?;

        if resp.status().is_success() {
            Ok(())
        } else {
            let status = resp.status();
            let body = resp.text().await.unwrap_or_default();
            Err(format!("Supabase rechazó DELETE en {tabla} (HTTP {status}): {body}"))
        }
    }

    async fn cargar_desde_supabase(&self) {
        if !self.supabase_habilitado() {
            panic!("Configura SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY antes de iniciar.");
        }

        // Los identificadores públicos son SKU. El UUID solo pertenece a PostgreSQL.
        let filas = self.http.get(format!("{}/rest/v1/productos?select=*&order=id", self.supabase_url))
            .header("apikey",&self.supabase_key)
            .bearer_auth(&self.supabase_key).send().await
            .expect("Conexión de catálogo").error_for_status().expect("Lectura de catálogo")
            .json::<Vec<serde_json::Value>>().await.expect("JSON de catálogo");
        let lista: Vec<Producto> = filas.into_iter().map(|fila|
            producto_desde_fila(fila).expect("Producto incompatible. Revisar 01_estructura.sql")
        ).collect();
        *self.productos.write().unwrap() = lista;

        // 2. Facturas (fusión unificada de facturas + urban_street_facturas + urban_street_facturas_whatsapp)
        let mut mapa_facturas: HashMap<String, FacturaAutomatica> = HashMap::new();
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
                for f in lista {
                    mapa_facturas.insert(f.numero_factura.clone(), f);
                }
            }
        }

        for tabla_extra in ["urban_street_facturas", "urban_street_facturas_whatsapp"] {
            let url_extra = format!(
                "{}/rest/v1/{}?select=*&order=consecutivo.asc",
                self.supabase_url, tabla_extra
            );
            if let Ok(resp) = self
                .http
                .get(&url_extra)
                .header("apikey", &self.supabase_key)
                .header("Authorization", format!("Bearer {}", self.supabase_key))
                .send()
                .await
            {
                if let Ok(filas) = resp.json::<Vec<serde_json::Value>>().await {
                    for fila in filas {
                        let candidato = if fila.get("datos_completos").is_some()
                            && fila["datos_completos"].is_object()
                        {
                            serde_json::from_value::<FacturaAutomatica>(
                                fila["datos_completos"].clone(),
                            )
                            .or_else(|_| serde_json::from_value::<FacturaAutomatica>(fila.clone()))
                        } else {
                            serde_json::from_value::<FacturaAutomatica>(fila.clone())
                        };
                        if let Ok(mut f) = candidato {
                            if !f.numero_factura.trim().is_empty() {
                                if let Some(guia) = fila["numero_guia"].as_str() {
                                    if !guia.is_empty() {
                                        f.numero_guia = Some(guia.to_string());
                                    }
                                }
                                if let Some(transp) = fila["transportadora"].as_str() {
                                    if !transp.is_empty() {
                                        f.transportadora = Some(transp.to_string());
                                    }
                                }
                                if let Some(est_env) = fila["estado_envio"].as_str() {
                                    if !est_env.is_empty() {
                                        f.estado_envio = est_env.to_string();
                                    }
                                }
                                if let Some(comp) = fila["comprobante_url"].as_str() {
                                    if !comp.is_empty() {
                                        f.comprobante_url = Some(comp.to_string());
                                    }
                                }
                                mapa_facturas
                                    .entry(f.numero_factura.clone())
                                    .and_modify(|prev| {
                                        if tabla_extra == "urban_street_facturas" { *prev = f.clone(); }
                                        if f.comprobante_url.is_some() {
                                            prev.comprobante_url = f.comprobante_url.clone();
                                        }
                                        if f.numero_guia.is_some() {
                                            prev.numero_guia = f.numero_guia.clone();
                                        }
                                        if f.transportadora.is_some() {
                                            prev.transportadora = f.transportadora.clone();
                                        }
                                        if f.despachado {
                                            prev.despachado = true;
                                        }
                                        if f.estado_envio != "POR_DESPACHAR" {
                                            prev.estado_envio = f.estado_envio.clone();
                                        }
                                        if f.estado_pago == "ANULADA" || f.estado_pago == "ANULADO" {
                                            prev.estado_pago = "ANULADA".to_string();
                                            prev.motivo_anulacion = f.motivo_anulacion.clone();
                                            prev.anulado_por = f.anulado_por.clone();
                                        }
                                    })
                                    .or_insert(f);
                            }
                        }
                    }
                }
            }
        }

        let mut facturas_ordenadas: Vec<FacturaAutomatica> = mapa_facturas.into_values().collect();
        facturas_ordenadas.sort_by_key(|f| f.consecutivo);
        *self.facturas.write().unwrap() = facturas_ordenadas;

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
                        if let Err(e) = self.guardar_staff_supabase(&u).await { eprintln!("⚠️ No se pudo sembrar staff {}: {}", u.id, e); }
                    }
                }
            }
        }

        // 4. Clientes
        let url_cli = format!(
            "{}/rest/v1/clientes?select=id,fecha_registro,nombre,documento,whatsapp,email,pais,departamento,ciudad,direccion,genero_preferido,talla_preferida,notas,registrado_por&order=fecha_registro.desc",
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

        // 6. Configuración Global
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
                    if let Err(e) = self.guardar_config_supabase("coleccion", &c).await { eprintln!("⚠️ No se pudo sembrar configuración de colección: {}", e); }
                }
                if !tiene_desc {
                    let r = self.regla_descuento.read().unwrap().clone();
                    if let Err(e) = self.guardar_config_supabase("regla_descuento", &r).await { eprintln!("⚠️ No se pudo sembrar regla de descuento: {}", e); }
                }
            }
        }
        println!("✅ Todas las tablas de Urban Street sincronizadas con Supabase.");
    }

    async fn guardar_producto_supabase(&self, p: &Producto) -> Result<(), String> {
        let fila = fila_producto(p)?;
        let resp = self.http.post(format!("{}/rest/v1/productos?on_conflict=sku",self.supabase_url))
            .header("apikey",&self.supabase_key).bearer_auth(&self.supabase_key)
            .header("Prefer","resolution=merge-duplicates,return=representation")
            .json(&fila).send().await.map_err(|e| e.to_string())?;
        if !resp.status().is_success() {
            eprintln!("Error de catálogo: {}",resp.text().await.unwrap_or_default());
            return Err("Supabase rechazó el producto. Revisa el registro del servidor.".into());
        }
        Ok(())
    }

    async fn eliminar_producto_supabase(&self, id: &str) -> Result<(), String> {
        self.eliminar_supabase("productos", "sku", id).await
    }

    async fn guardar_factura_supabase(&self, f: &FacturaAutomatica) -> Result<(), String> {
        if !self.supabase_habilitado() {
            return Err("Variables SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY no configuradas.".to_string());
        }

        let numero = f.numero_factura.trim();
        if numero.is_empty() {
            return Err("La factura no tiene numero_factura; no se puede guardar.".to_string());
        }

        let datos = serde_json::to_value(f)
            .map_err(|e| format!("No se pudo serializar la factura {numero}: {e}"))?;
        let mut payload_espejo = datos.clone();
        if let Some(obj) = payload_espejo.as_object_mut() {
            obj.insert("datos_completos".to_string(), datos.clone());
        }

        // Esta es la tabla histórica que consulta el panel frontend. Su escritura es
        // obligatoria: no se responde éxito si no queda persistida allí.
        let mut principal = payload_espejo.clone();
        principal["canal"] = json!(f.canal_venta);
        principal["cliente_email"] = json!(f.cliente_correo);
        let resultado_historico = self
            .upsert_supabase(
                "urban_street_facturas",
                "numero_factura",
                numero,
                &principal,
            )
            .await;

        // El disparador V3/V4 actualiza la tabla general en la misma transacción.
        resultado_historico?;
        if f.canal_venta.to_uppercase().contains("WHATSAPP") {
            if let Err(error) = self
                .upsert_supabase(
                    "urban_street_facturas_whatsapp",
                    "numero_factura",
                    numero,
                    &payload_espejo,
                )
                .await
            {
                eprintln!("⚠️ Espejo WhatsApp no actualizado para {numero}: {error}");
            }
        }

        Ok(())
    }

    async fn guardar_cliente_supabase(&self, c: &Cliente) -> Result<(), String> {
        self.upsert_supabase("clientes", "id", &c.id, c).await
    }

    async fn eliminar_cliente_supabase(&self, id: &str) -> Result<(), String> {
        self.eliminar_supabase("clientes", "id", id).await
    }

    async fn guardar_staff_supabase(&self, u: &UsuarioStaff) -> Result<(), String> {
        self.upsert_supabase("staff", "id", &u.id, u).await
    }

    async fn eliminar_staff_supabase(&self, id: &str) -> Result<(), String> {
        self.eliminar_supabase("staff", "id", id).await
    }

    async fn guardar_postulacion_supabase(&self, post: &PostulacionEmpleo) -> Result<(), String> {
        self.upsert_supabase("postulaciones", "id", &post.id, post).await
    }

    async fn guardar_config_supabase<T: Serialize>(&self, clave: &str, valor: &T) -> Result<(), String> {
        let payload = json!({ "clave": clave, "valor": valor });
        self.upsert_supabase("app_config", "clave", clave, &payload).await
    }

    async fn subir_archivo_storage(
        &self,
        carpeta: &str,
        nombre_archivo: &str,
        bytes: Vec<u8>,
        content_type: &str,
    ) -> Result<String, String> {
        if bytes.is_empty() {
            return Err("El archivo recibido está vacío.".to_string());
        }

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
            let response = self
                .http
                .post(&upload_url)
                .header("apikey", &self.supabase_key)
                .header("Authorization", format!("Bearer {}", self.supabase_key))
                .header("Content-Type", content_type)
                .header("x-upsert", "true")
                .body(bytes)
                .send()
                .await
                .map_err(|e| format!("No se pudo conectar con Supabase Storage: {e}"))?;

            if response.status().is_success() {
                return Ok(format!(
                    "{}/storage/v1/object/public/{}/{}",
                    self.supabase_url, self.supabase_bucket, ruta_relativa
                ));
            }

            let status = response.status();
            let body = response.text().await.unwrap_or_default();
            return Err(format!(
                "Supabase Storage rechazó la carga (HTTP {status}). Verifica el bucket '{}' y sus permisos. {body}",
                self.supabase_bucket
            ));
        }

        // Respaldo únicamente para desarrollo local. En producción no se debe confirmar
        // un archivo alojado en el disco efímero del contenedor.
        let directorio = format!("uploads/{}", carpeta);
        fs::create_dir_all(&directorio)
            .map_err(|e| format!("No se pudo crear el directorio local de archivos: {e}"))?;
        let ruta_disco = format!("uploads/{}", ruta_relativa);
        fs::write(&ruta_disco, bytes)
            .map_err(|e| format!("No se pudo guardar el archivo localmente: {e}"))?;

        Ok(format!("{}/uploads/{}", self.public_base_url, ruta_relativa))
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
    #[serde(default, alias = "stock_por_color_talla")]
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
    #[serde(alias = "stock_por_color_talla")]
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
    #[serde(default)]
    reserva_id: Option<String>,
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
    #[serde(default)]
    valor_domicilio_cop: Option<u64>,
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
struct WompiIniciarReq {
    numero_factura: String,
}

#[derive(Deserialize)]
struct AnularFacturaReq {
    motivo: String,
}

#[derive(Deserialize)]
struct ActualizarLogisticaReq {
    #[serde(default)]
    estado_envio: Option<String>,
    #[serde(default)]
    transportadora: Option<String>,
    #[serde(default)]
    numero_guia: Option<String>,
    #[serde(default)]
    comprobante_url: Option<String>,
    #[serde(default)]
    estado_pago: Option<String>,
}

#[derive(Deserialize)]
struct CrearStaffReq {
    nombre: String,
    #[serde(default = "default_cargo_staff")]
    cargo: String,
    #[serde(default = "default_rol_vendedor")]
    rol: String,
    token_acceso: String,
}

#[derive(Deserialize)]
struct ActualizarStaffReq {
    #[serde(default)]
    nombre: Option<String>,
    #[serde(default)]
    cargo: Option<String>,
    #[serde(default)]
    rol: Option<String>,
    #[serde(default)]
    token_acceso: Option<String>,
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
    if token.is_empty() {
        return Err(StatusCode::UNAUTHORIZED);
    }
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
    state.reservas.write().unwrap().retain(|r|r.expira_timestamp>ahora);
}

// Aplicar reservas solo sobre copias. El inventario físico cambia al vender.
fn aplicar_reservas(p: &mut Producto, reservas: &[ReservaTemporal]) -> Result<(),String> {
    for r in reservas {
        if r.producto_id == p.id {
            descontar_stock_producto(p,&r.talla,Some(&r.color),r.cantidad)?;
        }
    }
    Ok(())
}

// ============================================================================
// HANDLERS PÚBLICOS
// ============================================================================
async fn health_check(State(state): State<Arc<AppState>>) -> Json<serde_json::Value> {
    let total_clientes = state.clientes.read().unwrap().len();
    let total_productos = state.productos.read().unwrap().len();
    let total_facturas = state.facturas.read().unwrap().len();
    Json(json!({
        "status": "ok",
        "servicio": "Urban Street Backend Rust",
        "version_backend": "urban-sin-semillas-01",
        "supabase_configurado": state.supabase_habilitado(),
        "total_productos": total_productos,
        "total_clientes": total_clientes,
        "total_facturas": total_facturas
    }))
}

async fn listar_productos_publico(State(state): State<Arc<AppState>>) -> Json<Vec<Producto>> {
    limpiar_reservas_vencidas(&state);
    let prods = state.productos.read().unwrap();
    let mut visibles: Vec<Producto> = prods.iter().filter(|p| p.activo).cloned().collect();
    let reservas=state.reservas.read().unwrap();
    for p in &mut visibles {let _=aplicar_reservas(p,&reservas);}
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
    if let Err(error) = state.guardar_cliente_supabase(&cliente).await {
        return (StatusCode::BAD_GATEWAY, format!("No se pudo guardar el cliente en Supabase: {error}")).into_response();
    }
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

fn generar_token_reserva(state:&AppState)->Option<String>{
    let n=std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).ok()?.as_nanos();
    Some(format!("RES-{:x}",Sha256::digest(format!("{}:{}",state.supabase_key,n).as_bytes())))
}

async fn reservar_talla_10min(
    State(state): State<Arc<AppState>>,
    Json(req): Json<ReservaReq>,
) -> impl IntoResponse {
    limpiar_reservas_vencidas(&state);
    let _guard=state.orden_lock.lock().await;
    let color_limpio = req.color.trim().to_string();
    let producto=state.productos.read().unwrap().iter().find(|p|p.id==req.producto_id && p.activo).cloned();
    if let Some(p) = producto
    {
        let col_opt = if color_limpio.is_empty() {
            None
        } else {
            Some(color_limpio.as_str())
        };
        let mut libre=p.clone();
        if aplicar_reservas(&mut libre,&state.reservas.read().unwrap()).is_ok()
           && descontar_stock_producto(&mut libre,&req.talla,col_opt,req.cantidad).is_ok() {
            let reserva_id = match generar_token_reserva(&state) {Some(t)=>t,None=>return StatusCode::SERVICE_UNAVAILABLE.into_response()};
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
    // Serializa el proceso de venta en esta instancia para evitar consecutivos repetidos.
    let _orden_guard = state.orden_lock.lock().await;
    limpiar_reservas_vencidas(&state);

    if req.items.is_empty() {
        return (StatusCode::BAD_REQUEST, "El carrito está vacío.").into_response();
    }
    if req.items.iter().any(|item| item.cantidad == 0) {
        return (StatusCode::BAD_REQUEST, "La cantidad de cada prenda debe ser mayor que cero.").into_response();
    }

    let vendedor_opt = validar_staff(&state, &headers, false).ok();
    if req.metodo_pago=="TRANSFERENCIA_RECIBIDA" && vendedor_opt.is_none() {
        return (StatusCode::FORBIDDEN,"Solo el personal puede confirmar transferencias.").into_response();
    }
    let vendedor_nombre = vendedor_opt
        .as_ref()
        .map(|v| v.nombre.clone())
        .unwrap_or_else(|| "Tienda Web Oficial".to_string());

    // Se trabaja sobre una copia: si una talla o color falla, no se descuenta stock
    // parcialmente de las prendas anteriores del mismo carrito.
    let productos_originales = state.productos.read().unwrap().clone();
    let mut productos_candidatos = productos_originales.clone();
    let mut items_factura = Vec::new();
    let mut subtotal_prendas: u64 = 0;
    let mut total_prendas: u32 = 0;

    let mut pendientes=state.reservas.read().unwrap().clone();
    for item in &req.items {
        if let Some(token)=item.reserva_id.as_deref().filter(|id| !id.is_empty()) {
            let pos=pendientes.iter().position(|r|r.reserva_id==token && r.producto_id==item.producto_id &&
                r.talla.trim()==item.talla.trim() && r.cantidad==item.cantidad &&
                r.color.eq_ignore_ascii_case(item.color.trim()));
            match pos {Some(i)=>{pendientes.remove(i);},None=>return (StatusCode::CONFLICT,"Reserva vencida o incompatible.").into_response()}
        }
        let p = match productos_candidatos.iter_mut().find(|p| p.id == item.producto_id && p.activo) {
            Some(prod) => prod,
            None => return (StatusCode::NOT_FOUND, format!("Producto no encontrado o inactivo: {}", item.producto_id)).into_response(),
        };

        let color_limpio = item.color.trim().to_string();
        let color_opt = if color_limpio.is_empty() { None } else { Some(color_limpio.as_str()) };
        if let Err(error_stock) = descontar_stock_producto(p, &item.talla, color_opt, item.cantidad) {
            return (StatusCode::BAD_REQUEST, error_stock).into_response();
        }

        if aplicar_reservas(&mut p.clone(),&pendientes).is_err(){
            return (StatusCode::CONFLICT,"Hay unidades reservadas. Envía reserva_id o espera a que expire.").into_response();
        }
        let precio_unitario = p.precio_descuento.unwrap_or(p.precio);
        subtotal_prendas = match subtotal_prendas.checked_add(precio_unitario.saturating_mul(item.cantidad as u64)) {
            Some(total) => total,
            None => return (StatusCode::BAD_REQUEST, "El valor de la venta supera el límite permitido.").into_response(),
        };
        total_prendas = total_prendas.saturating_add(item.cantidad);

        items_factura.push(ItemFactura {
            producto_id: p.id.clone(),
            nombre: p.nombre.clone(),
            categoria: p.categoria.clone(),
            talla: item.talla.trim().to_string(),
            color: color_limpio,
            cantidad: item.cantidad,
            precio_unitario,
        });
    }

    let productos_modificados: Vec<Producto> = productos_candidatos
        .iter()
        .filter(|producto| {
            productos_originales
                .iter()
                .find(|original| original.id == producto.id)
                .map(|original| original.tallas_stock != producto.tallas_stock || original.colores_stock != producto.colores_stock)
                .unwrap_or(false)
        })
        .cloned()
        .collect();

    // Registrar/actualizar el cliente antes de enlazarlo con la factura.
    let cliente_id_vinculado = if !req.cliente_nombre.trim().is_empty() && !req.cliente_whatsapp.trim().is_empty() {
        let talla_habitual = items_factura.first().map(|i| i.talla.clone()).unwrap_or_default();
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
                registrado_por: if req.canal.eq_ignore_ascii_case("WEB") { "Checkout Web".to_string() } else { vendedor_nombre.clone() },
                fecha_registro: None,
            },
        );
        if let Err(error) = state.guardar_cliente_supabase(&cli_auto).await {
            return (StatusCode::BAD_GATEWAY, format!("No se pudo guardar el cliente en Supabase: {error}")).into_response();
        }
        Some(cli_auto.id)
    } else {
        None
    };

    let regla = state.regla_descuento.read().unwrap().clone();
    let cupon_ok = req.cupon_aplicado
        .as_ref()
        .map(|c| !c.trim().is_empty() && c.trim().eq_ignore_ascii_case(&regla.codigo_cupon))
        .unwrap_or(false);
    let aplica_desc = regla.activa
        && (cupon_ok || total_prendas >= regla.cantidad_minima_prendas || subtotal_prendas >= regla.monto_minimo_cop);
    let descuento_cop = if aplica_desc {
        if regla.tipo_descuento == "MONTO_FIJO" {
            regla.valor_descuento.min(subtotal_prendas)
        } else {
            (subtotal_prendas.saturating_mul(regla.valor_descuento)) / 100
        }
    } else { 0 };

    let es_express = req.tipo_entrega.to_lowercase().contains("express");
    let cotizacion = calcular_tarifa_envio(&req.pais, &req.departamento, &req.ciudad, es_express);
    let envio_gratis = regla.activa
        && regla.envio_gratis_desde_cop > 0
        && subtotal_prendas.saturating_sub(descuento_cop) >= regla.envio_gratis_desde_cop
        && !es_express;
    let valor_domicilio = req.valor_domicilio_cop.unwrap_or_else(|| {
        if envio_gratis { 0 } else { cotizacion.valor_domicilio_cop }
    });
    let total_pagado = subtotal_prendas.saturating_sub(descuento_cop).saturating_add(valor_domicilio);

    let estado_pago = if req.metodo_pago == "CONTRAENTREGA" {
        "CONFIRMADO_CONTRAENTREGA".to_string()
    } else if req.metodo_pago == "TRANSFERENCIA_RECIBIDA" {
        "PAGADO_TRANSFERENCIA".to_string()
    } else {
        "PENDIENTE_WOMPI".to_string()
    };

    let detalle_items = items_factura.iter().map(|item| {
        if item.color.trim().is_empty() {
            format!("{} ({}) x{}", item.nombre, item.talla, item.cantidad)
        } else {
            format!("{} [{}] ({}) x{}", item.nombre, item.color, item.talla, item.cantidad)
        }
    }).collect::<Vec<_>>().join(", ");

    let consecutivo = state.facturas.read().unwrap().iter().map(|f| f.consecutivo).max().unwrap_or(0).saturating_add(1);
    let factura = FacturaAutomatica {
        consecutivo,
        numero_factura: format!("FAC-US-{:04}", consecutivo),
        fecha_emision: Local::now().format("%Y-%m-%d %H:%M").to_string(),
        cliente_id: cliente_id_vinculado,
        cliente_nombre: req.cliente_nombre,
        cliente_whatsapp: req.cliente_whatsapp,
        cliente_correo: req.cliente_correo,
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
        estado_envio: "POR_DESPACHAR".to_string(),
        transportadora: None,
        numero_guia: None,
        es_combo_outfit: req.es_combo_outfit || aplica_desc,
        motivo_anulacion: None,
        anulado_por: None,
    };

    // Primero confirma inventario en Supabase. Ante cualquier error se revierte lo ya
    // escrito y la venta no se reporta como exitosa.
    let mut productos_guardados: Vec<String> = Vec::new();
    for producto in &productos_modificados {
        if let Err(error) = state.guardar_producto_supabase(producto).await {
            for id in &productos_guardados {
                if let Some(original) = productos_originales.iter().find(|p| &p.id == id) {
                    if let Err(error_reversion) = state.guardar_producto_supabase(original).await {
                        eprintln!("🚨 No se pudo revertir inventario de {}: {}", id, error_reversion);
                    }
                }
            }
            return (StatusCode::BAD_GATEWAY, format!("No se pudo persistir el inventario. La venta fue detenida: {error}")).into_response();
        }
        productos_guardados.push(producto.id.clone());
    }

    if let Err(error) = state.guardar_factura_supabase(&factura).await {
        for id in &productos_guardados {
            if let Some(original) = productos_originales.iter().find(|p| &p.id == id) {
                if let Err(error_reversion) = state.guardar_producto_supabase(original).await {
                    eprintln!("🚨 No se pudo revertir inventario de {} después de fallo de factura: {}", id, error_reversion);
                }
            }
        }
        return (StatusCode::BAD_GATEWAY, format!("No se confirmó la venta porque Supabase no guardó la factura: {error}")).into_response();
    }

    // La memoria se actualiza solamente después de confirmar la escritura principal.
    {
        let mut productos = state.productos.write().unwrap();
        for producto_actualizado in &productos_modificados {
            if let Some(producto) = productos.iter_mut().find(|p| p.id == producto_actualizado.id) {
                *producto = producto_actualizado.clone();
            }
        }
    }
    state.reservas.write().unwrap().retain(|r|pendientes.iter().any(|x|x.reserva_id==r.reserva_id));
    state.facturas.write().unwrap().push(factura.clone());

    (StatusCode::CREATED, Json(factura)).into_response()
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
    let tx_id = tx_id.trim();
    if tx_id.is_empty() {
        return (StatusCode::BAD_REQUEST, "Identificador de transacción vacío.").into_response();
    }

    let wompi_env = env::var("WOMPI_ENV").unwrap_or_else(|_| "sandbox".to_string());
    let base_api = if wompi_env.eq_ignore_ascii_case("production") {
        "https://production.wompi.co/v1/transactions"
    } else {
        "https://sandbox.wompi.co/v1/transactions"
    };
    let url = format!("{}/{}", base_api, tx_id);

    let respuesta = match state.http.get(&url).send().await {
        Ok(resp) => resp,
        Err(error) => {
            return (StatusCode::BAD_GATEWAY, format!("No se pudo consultar Wompi: {error}")).into_response();
        }
    };
    if !respuesta.status().is_success() {
        let status = respuesta.status();
        let cuerpo = respuesta.text().await.unwrap_or_default();
        return (StatusCode::BAD_GATEWAY, format!("Wompi respondió HTTP {status}: {cuerpo}")).into_response();
    }
    let data = match respuesta.json::<serde_json::Value>().await {
        Ok(valor) => valor,
        Err(error) => return (StatusCode::BAD_GATEWAY, format!("Respuesta inválida de Wompi: {error}")).into_response(),
    };

    let transaccion = match data.get("data") {
        Some(valor) if valor.is_object() => valor,
        _ => return (StatusCode::BAD_GATEWAY, "Wompi no devolvió los datos de la transacción.").into_response(),
    };
    let referencia = transaccion.get("reference").and_then(|v| v.as_str()).unwrap_or("").trim();
    let status = transaccion.get("status").and_then(|v| v.as_str()).unwrap_or("").trim().to_ascii_uppercase();
    if referencia.is_empty() || status.is_empty() {
        return (StatusCode::BAD_GATEWAY, "La respuesta de Wompi no contiene referencia o estado.").into_response();
    }

    let estado_nuevo = match status.as_str() {
        "APPROVED" => "PAGADO_WOMPI",
        "DECLINED" | "VOIDED" | "ERROR" => "RECHAZADO_WOMPI",
        _ => "PENDIENTE_WOMPI",
    };

    let _orden_guard = state.orden_lock.lock().await;
    let factura_original = match state
        .facturas
        .read()
        .unwrap()
        .iter()
        .find(|f| f.numero_factura == referencia)
        .cloned()
    {
        Some(f) => f,
        None => return (StatusCode::NOT_FOUND, "No existe factura asociada a la referencia Wompi.").into_response(),
    };

    if factura_original.estado_pago == "ANULADA" {
        return (StatusCode::CONFLICT, "La factura está anulada y no puede modificarse desde Wompi.").into_response();
    }

    let moneda = transaccion.get("currency").and_then(|v| v.as_str()).unwrap_or("");
    let monto_centavos = transaccion
        .get("amount_in_cents")
        .or_else(|| transaccion.get("amountInCents"))
        .and_then(|v| v.as_u64());
    let monto_esperado = factura_original.total_pagado_cop.checked_mul(100);
    if moneda != "COP" || monto_centavos.is_none() || monto_centavos != monto_esperado {
        return (StatusCode::BAD_REQUEST, "El monto o la moneda de Wompi no coincide con la factura.").into_response();
    }

    if factura_original.estado_pago == estado_nuevo {
        return (StatusCode::OK, Json(factura_original)).into_response();
    }
    if factura_original.estado_pago == "PAGADO_ONLINE"
        || factura_original.estado_pago == "PAGADO_WOMPI"
        || factura_original.estado_pago == "PAGADO_TRANSFERENCIA"
    {
        return (StatusCode::CONFLICT, "La factura ya tiene un pago confirmado; no se aplicó otro estado.").into_response();
    }
    if factura_original.estado_pago == "RECHAZADO_WOMPI" || factura_original.estado_pago == "RECHAZADO" {
        return (StatusCode::CONFLICT, "La transacción ya fue rechazada; no se puede reabrir la venta con el mismo pago.").into_response();
    }

    let mut factura_actualizada = factura_original.clone();
    factura_actualizada.estado_pago = estado_nuevo.to_string();

    let devolver_stock = estado_nuevo == "RECHAZADO_WOMPI"
        && factura_original.estado_pago.starts_with("PENDIENTE");
    let productos_originales = state.productos.read().unwrap().clone();
    let mut productos_candidatos = productos_originales.clone();
    if devolver_stock {
        for item in &factura_original.items {
            if let Some(producto) = productos_candidatos.iter_mut().find(|p| p.id == item.producto_id) {
                reintegrar_stock_producto(
                    producto,
                    &item.talla,
                    if item.color.trim().is_empty() { None } else { Some(item.color.as_str()) },
                    item.cantidad,
                );
            }
        }
    }

    let productos_modificados: Vec<Producto> = productos_candidatos
        .iter()
        .filter(|producto| {
            productos_originales
                .iter()
                .find(|original| original.id == producto.id)
                .map(|original| {
                    original.tallas_stock != producto.tallas_stock
                        || original.colores_stock != producto.colores_stock
                })
                .unwrap_or(false)
        })
        .cloned()
        .collect();

    let mut productos_guardados: Vec<String> = Vec::new();
    for producto in &productos_modificados {
        if let Err(error) = state.guardar_producto_supabase(producto).await {
            for id in &productos_guardados {
                if let Some(original) = productos_originales.iter().find(|p| &p.id == id) {
                    if let Err(reversion) = state.guardar_producto_supabase(original).await {
                        eprintln!("🚨 No se pudo revertir producto {} tras consulta Wompi: {}", id, reversion);
                    }
                }
            }
            return (StatusCode::BAD_GATEWAY, format!("No se pudo sincronizar inventario con Supabase: {error}")).into_response();
        }
        productos_guardados.push(producto.id.clone());
    }

    if let Err(error) = state.guardar_factura_supabase(&factura_actualizada).await {
        for id in &productos_guardados {
            if let Some(original) = productos_originales.iter().find(|p| &p.id == id) {
                if let Err(reversion) = state.guardar_producto_supabase(original).await {
                    eprintln!("🚨 No se pudo revertir producto {} después de fallo de factura Wompi: {}", id, reversion);
                }
            }
        }
        return (StatusCode::BAD_GATEWAY, format!("No se pudo actualizar la factura en Supabase: {error}")).into_response();
    }

    {
        let mut productos = state.productos.write().unwrap();
        for actualizado in &productos_modificados {
            if let Some(producto) = productos.iter_mut().find(|p| p.id == actualizado.id) {
                *producto = actualizado.clone();
            }
        }
    }
    if let Some(factura) = state
        .facturas
        .write()
        .unwrap()
        .iter_mut()
        .find(|f| f.numero_factura == referencia)
    {
        *factura = factura_actualizada.clone();
    }

    (StatusCode::OK, Json(factura_actualizada)).into_response()
}

fn extraer_valor_propiedad_wompi(data: &serde_json::Value, ruta: &str) -> Option<String> {
    let mut actual = data;
    for segmento in ruta.split('.') {
        actual = actual.get(segmento)?;
    }

    match actual {
        serde_json::Value::String(valor) => Some(valor.clone()),
        serde_json::Value::Number(valor) => Some(valor.to_string()),
        serde_json::Value::Bool(valor) => Some(valor.to_string()),
        _ => None,
    }
}

fn checksum_wompi_igual(calculado: &str, recibido: &str) -> bool {
    let a = calculado.trim().to_ascii_lowercase();
    let b = recibido.trim().to_ascii_lowercase();
    if a.len() != b.len() {
        return false;
    }

    // Comparación de tiempo constante para evitar filtrar coincidencias parciales.
    a.bytes()
        .zip(b.bytes())
        .fold(0u8, |acumulado, (x, y)| acumulado | (x ^ y))
        == 0
}

async fn webhook_pagos_local(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(evento): Json<serde_json::Value>,
) -> impl IntoResponse {
    let secreto_eventos = env::var("WOMPI_EVENTS_SECRET").unwrap_or_default();
    if secreto_eventos.trim().is_empty() {
        eprintln!("🚨 WOMPI_EVENTS_SECRET no está configurado; se rechazó el webhook por seguridad.");
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            "Webhook deshabilitado: configura WOMPI_EVENTS_SECRET en el backend.",
        )
            .into_response();
    }

    if evento.get("event").and_then(|v| v.as_str()) != Some("transaction.updated") {
        // Los demás eventos de Wompi no afectan el registro de ventas de esta tienda.
        return (StatusCode::OK, Json(json!({ "recibido": true, "procesado": false })))
            .into_response();
    }

    let data = match evento.get("data") {
        Some(valor) if valor.is_object() => valor,
        _ => return (StatusCode::BAD_REQUEST, "Evento Wompi sin objeto data.").into_response(),
    };
    let firma = match evento.get("signature") {
        Some(valor) if valor.is_object() => valor,
        _ => return (StatusCode::UNAUTHORIZED, "Evento Wompi sin firma.").into_response(),
    };
    let propiedades = match firma.get("properties").and_then(|v| v.as_array()) {
        Some(lista) if !lista.is_empty() => lista,
        _ => return (StatusCode::UNAUTHORIZED, "Firma Wompi sin propiedades verificables.").into_response(),
    };
    let timestamp = match evento.get("timestamp") {
        Some(valor) if valor.is_number() => valor.to_string(),
        _ => return (StatusCode::UNAUTHORIZED, "Evento Wompi sin timestamp válido.").into_response(),
    };

    let mut cadena_firma = String::new();
    for propiedad in propiedades {
        let ruta = match propiedad.as_str() {
            Some(valor) if !valor.trim().is_empty() => valor,
            _ => return (StatusCode::UNAUTHORIZED, "Propiedad inválida en la firma Wompi.").into_response(),
        };
        let valor = match extraer_valor_propiedad_wompi(data, ruta) {
            Some(valor) => valor,
            None => return (StatusCode::UNAUTHORIZED, format!("No se pudo validar la propiedad firmada: {ruta}")).into_response(),
        };
        cadena_firma.push_str(&valor);
    }
    cadena_firma.push_str(&timestamp);
    cadena_firma.push_str(secreto_eventos.trim());

    let mut hasher = Sha256::new();
    hasher.update(cadena_firma.as_bytes());
    let checksum_calculado = hasher
        .finalize()
        .iter()
        .map(|byte| format!("{:02X}", byte))
        .collect::<String>();

    let checksum_header = headers
        .get("X-Event-Checksum")
        .and_then(|valor| valor.to_str().ok())
        .unwrap_or("");
    let checksum_body = firma.get("checksum").and_then(|v| v.as_str()).unwrap_or("");
    let checksum_recibido = if !checksum_header.trim().is_empty() {
        checksum_header
    } else {
        checksum_body
    };
    if checksum_recibido.trim().is_empty()
        || !checksum_wompi_igual(&checksum_calculado, checksum_recibido)
    {
        eprintln!("🚨 Firma de webhook Wompi inválida. Evento rechazado.");
        return (StatusCode::UNAUTHORIZED, "Firma de evento Wompi inválida.").into_response();
    }

    let transaccion = match data.get("transaction") {
        Some(valor) if valor.is_object() => valor,
        _ => return (StatusCode::BAD_REQUEST, "Evento sin data.transaction.").into_response(),
    };
    let referencia = transaccion
        .get("reference")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let estado_transaccion = transaccion
        .get("status")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_ascii_uppercase();
    if referencia.is_empty() || estado_transaccion.is_empty() {
        return (StatusCode::BAD_REQUEST, "La transacción no contiene referencia o estado.").into_response();
    }

    let estado_nuevo = match estado_transaccion.as_str() {
        "APPROVED" => "PAGADO_ONLINE",
        "DECLINED" | "VOIDED" | "ERROR" => "RECHAZADO_WOMPI",
        _ => {
            return (
                StatusCode::OK,
                Json(json!({ "recibido": true, "procesado": false, "estado": estado_transaccion })),
            )
                .into_response();
        }
    };

    // Las notificaciones pueden repetirse. La misma factura no puede devolver stock
    // dos veces por un reintento automático del webhook.
    let _orden_guard = state.orden_lock.lock().await;
    let factura_original = match state
        .facturas
        .read()
        .unwrap()
        .iter()
        .find(|f| f.numero_factura == referencia)
        .cloned()
    {
        Some(f) => f,
        None => return (StatusCode::NOT_FOUND, "Factura no encontrada para la referencia Wompi.").into_response(),
    };

    if factura_original.estado_pago == "ANULADA" {
        return (StatusCode::CONFLICT, "La factura está anulada y no puede modificarse desde el webhook.").into_response();
    }

    let moneda = transaccion.get("currency").and_then(|v| v.as_str()).unwrap_or("");
    let monto_centavos = transaccion
        .get("amount_in_cents")
        .or_else(|| transaccion.get("amountInCents"))
        .and_then(|v| v.as_u64());
    let monto_esperado = factura_original.total_pagado_cop.checked_mul(100);
    if moneda != "COP" || monto_centavos.is_none() || monto_centavos != monto_esperado {
        return (
            StatusCode::BAD_REQUEST,
            "El monto o la moneda de la transacción no coincide con la factura.",
        )
            .into_response();
    }

    if factura_original.estado_pago == estado_nuevo {
        return (StatusCode::OK, Json(factura_original)).into_response();
    }
    if factura_original.estado_pago == "PAGADO_ONLINE"
        || factura_original.estado_pago == "PAGADO_WOMPI"
        || factura_original.estado_pago == "PAGADO_TRANSFERENCIA"
    {
        return (StatusCode::CONFLICT, "La factura ya tiene un pago confirmado; no se aplicó el evento.").into_response();
    }
    if factura_original.estado_pago == "RECHAZADO_WOMPI" || factura_original.estado_pago == "RECHAZADO" {
        return (StatusCode::CONFLICT, "La transacción ya fue rechazada; no se puede reabrir la venta con el mismo pago.").into_response();
    }

    let mut factura_actualizada = factura_original.clone();
    factura_actualizada.estado_pago = estado_nuevo.to_string();

    let devolver_stock = estado_nuevo == "RECHAZADO_WOMPI"
        && factura_original.estado_pago.starts_with("PENDIENTE");
    let productos_originales = state.productos.read().unwrap().clone();
    let mut productos_candidatos = productos_originales.clone();

    if devolver_stock {
        for item in &factura_original.items {
            if let Some(producto) = productos_candidatos
                .iter_mut()
                .find(|p| p.id == item.producto_id)
            {
                reintegrar_stock_producto(
                    producto,
                    &item.talla,
                    if item.color.trim().is_empty() { None } else { Some(item.color.as_str()) },
                    item.cantidad,
                );
            }
        }
    }

    let productos_modificados: Vec<Producto> = productos_candidatos
        .iter()
        .filter(|producto| {
            productos_originales
                .iter()
                .find(|original| original.id == producto.id)
                .map(|original| {
                    original.tallas_stock != producto.tallas_stock
                        || original.colores_stock != producto.colores_stock
                })
                .unwrap_or(false)
        })
        .cloned()
        .collect();

    let mut productos_guardados: Vec<String> = Vec::new();
    for producto in &productos_modificados {
        if let Err(error) = state.guardar_producto_supabase(producto).await {
            for id in &productos_guardados {
                if let Some(original) = productos_originales.iter().find(|p| &p.id == id) {
                    if let Err(reversion) = state.guardar_producto_supabase(original).await {
                        eprintln!("🚨 No se pudo revertir producto {} tras fallo del webhook: {}", id, reversion);
                    }
                }
            }
            return (StatusCode::BAD_GATEWAY, format!("No se pudo actualizar el inventario desde el webhook: {error}")).into_response();
        }
        productos_guardados.push(producto.id.clone());
    }

    if let Err(error) = state.guardar_factura_supabase(&factura_actualizada).await {
        for id in &productos_guardados {
            if let Some(original) = productos_originales.iter().find(|p| &p.id == id) {
                if let Err(reversion) = state.guardar_producto_supabase(original).await {
                    eprintln!("🚨 No se pudo revertir producto {} después de fallo de factura: {}", id, reversion);
                }
            }
        }
        return (StatusCode::BAD_GATEWAY, format!("No se pudo persistir el estado de pago enviado por Wompi: {error}")).into_response();
    }

    {
        let mut productos = state.productos.write().unwrap();
        for actualizado in &productos_modificados {
            if let Some(producto) = productos.iter_mut().find(|p| p.id == actualizado.id) {
                *producto = actualizado.clone();
            }
        }
    }
    if let Some(factura) = state
        .facturas
        .write()
        .unwrap()
        .iter_mut()
        .find(|f| f.numero_factura == referencia)
    {
        *factura = factura_actualizada.clone();
    }

    (StatusCode::OK, Json(factura_actualizada)).into_response()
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
        let field_name = field.name().unwrap_or("").to_string();
        if field_name == "cv" {
            nombre_archivo = field.file_name().unwrap_or("hoja_de_vida.pdf").to_string();
            let content_type = field.content_type().unwrap_or("application/pdf").to_string();
            let bytes = match field.bytes().await {
                Ok(bytes) => bytes,
                Err(error) => return (StatusCode::BAD_REQUEST, format!("No se pudo leer el archivo: {error}")).into_response(),
            };
            archivo_url = match state.subir_archivo_storage("cvs", &nombre_archivo, bytes.to_vec(), &content_type).await {
                Ok(url) => url,
                Err(error) => return (StatusCode::BAD_GATEWAY, format!("No se pudo guardar la hoja de vida: {error}")).into_response(),
            };
        } else if let Ok(txt) = field.text().await {
            match field_name.as_str() {
                "nombre_completo" => nombre = txt,
                "ciudad" => ciudad = txt,
                "whatsapp" => whatsapp = txt,
                _ => {}
            }
        }
    }

    if nombre.trim().is_empty() || whatsapp.trim().is_empty() || archivo_url.trim().is_empty() {
        return (StatusCode::BAD_REQUEST, "Nombre, WhatsApp y hoja de vida son obligatorios.").into_response();
    }

    let radicado = format!("CV-{}-{:04}", Local::now().format("%y%m%d%H%M%S"), Local::now().timestamp_subsec_millis());
    let post = PostulacionEmpleo {
        id: radicado.clone(),
        fecha: Local::now().format("%Y-%m-%d %H:%M").to_string(),
        nombre_completo: nombre.trim().to_string(),
        ciudad: ciudad.trim().to_string(),
        whatsapp: whatsapp.trim().to_string(),
        cv_url: archivo_url,
        nombre_archivo,
    };

    if let Err(error) = state.guardar_postulacion_supabase(&post).await {
        return (StatusCode::BAD_GATEWAY, format!("El archivo se cargó, pero no se pudo registrar la postulación: {error}")).into_response();
    }
    state.postulaciones.write().unwrap().push(post);
    (StatusCode::CREATED, Json(json!({ "radicado": radicado }))).into_response()
}

// ============================================================================
// HANDLERS STAFF Y ADMINISTRACIÓN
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
    let clientes_antes = state.clientes.read().unwrap().clone();
    let cliente = upsert_cliente_en_memoria(&state, req);
    if let Err(error) = state.guardar_cliente_supabase(&cliente).await {
        *state.clientes.write().unwrap() = clientes_antes;
        return (StatusCode::BAD_GATEWAY, format!("No se pudo guardar el cliente en Supabase: {error}")).into_response();
    }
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
    let clientes_antes = state.clientes.read().unwrap().clone();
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
        if let Err(error) = state.guardar_cliente_supabase(&c).await {
            *state.clientes.write().unwrap() = clientes_antes;
            return (StatusCode::BAD_GATEWAY, format!("No se pudo actualizar el cliente en Supabase: {error}")).into_response();
        }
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
    if let Err(error) = state.eliminar_cliente_supabase(&id).await {
        return (StatusCode::BAD_GATEWAY, format!("No se pudo eliminar el cliente en Supabase: {error}")).into_response();
    }
    state.clientes.write().unwrap().retain(|c| c.id != id);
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
    let _guard=state.orden_lock.lock().await;
    if let Err(c) = validar_staff(&state, &headers, true) {
        return c.into_response();
    }
    if req.nombre.trim().is_empty() || req.categoria.trim().is_empty() || req.precio == 0 {
        return (StatusCode::BAD_REQUEST, "Nombre, categoría y precio válido son obligatorios.").into_response();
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

    let nuevo = Producto {
        id: format!("US-PROD-{}-{:04}", Local::now().format("%y%m%d%H%M%S"), Local::now().timestamp_subsec_millis()),
        nombre: req.nombre.trim().to_string(),
        descripcion: req.descripcion,
        categoria: req.categoria.trim().to_string(),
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

    if let Err(error) = state.guardar_producto_supabase(&nuevo).await {
        return (StatusCode::BAD_GATEWAY, format!("No se pudo guardar el producto en Supabase: {error}")).into_response();
    }
    state.productos.write().unwrap().push(nuevo.clone());
    (StatusCode::CREATED, Json(nuevo)).into_response()
}

async fn admin_actualizar_producto(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Json(req): Json<ActualizarProductoReq>,
) -> impl IntoResponse {
    let _guard=state.orden_lock.lock().await;
    if let Err(c) = validar_staff(&state, &headers, true) {
        return c.into_response();
    }

    let original = match state.productos.read().unwrap().iter().find(|p| p.id == id).cloned() {
        Some(producto) => producto,
        None => return (StatusCode::NOT_FOUND, "Producto no encontrado").into_response(),
    };
    let mut actualizado = original.clone();

    if let Some(nombre) = req.nombre { actualizado.nombre = nombre; }
    if let Some(descripcion) = req.descripcion { actualizado.descripcion = descripcion; }
    if let Some(categoria) = req.categoria { actualizado.categoria = categoria; }
    if let Some(genero) = req.genero { actualizado.genero = genero; }
    if let Some(activo) = req.activo { actualizado.activo = activo; }
    if let Some(ultimas) = req.ultimas_unidades { actualizado.ultimas_unidades = ultimas; }
    if let Some(stock) = req.tallas_stock { actualizado.tallas_stock = stock; }

    if req.colores.is_some() || req.colores_stock.is_some() {
        let colores_entrada = req.colores.unwrap_or_else(|| actualizado.colores.clone());
        let stock_colores_entrada = req.colores_stock.unwrap_or_else(|| actualizado.colores_stock.clone());
        let (colores, stock_colores, totales) = consolidar_stock_desde_colores(
            &actualizado.tallas_stock,
            &colores_entrada,
            &stock_colores_entrada,
        );
        actualizado.colores = colores;
        actualizado.colores_stock = stock_colores;
        if !totales.is_empty() { actualizado.tallas_stock = totales; }
    }

    if let Some(precio) = req.precio { actualizado.precio = precio; }
    if let Some(precio_descuento) = req.precio_descuento { actualizado.precio_descuento = precio_descuento; }
    if let Some(imagenes) = req.imagenes {
        actualizado.imagenes = imagenes.clone();
        if req.imagen_url.is_none() { actualizado.imagen_url = imagenes.first().cloned().unwrap_or_default(); }
    }
    if let Some(imagen) = req.imagen_url { actualizado.imagen_url = imagen; }

    if let Err(error) = state.guardar_producto_supabase(&actualizado).await {
        return (StatusCode::BAD_GATEWAY, format!("No se pudo actualizar el producto en Supabase: {error}")).into_response();
    }

    if let Some(producto) = state.productos.write().unwrap().iter_mut().find(|p| p.id == id) {
        *producto = actualizado.clone();
    }
    (StatusCode::OK, Json(actualizado)).into_response()
}

async fn admin_eliminar_producto(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> impl IntoResponse {
    let _guard=state.orden_lock.lock().await;
    if let Err(c) = validar_staff(&state, &headers, true) {
        return c.into_response();
    }
    if let Err(error) = state.eliminar_producto_supabase(&id).await {
        return (StatusCode::BAD_GATEWAY, format!("No se pudo eliminar el producto en Supabase: {error}")).into_response();
    }
    state.productos.write().unwrap().retain(|p| p.id != id);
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
            return match state.subir_archivo_storage("productos", &nombre, bytes.to_vec(), &content_type).await {
                Ok(url) => (StatusCode::OK, Json(json!({ "url": url, "tipo": tipo }))).into_response(),
                Err(error) => (StatusCode::BAD_GATEWAY, Json(json!({ "error": error }))).into_response(),
            };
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
            return match state.subir_archivo_storage("comprobantes", &nombre, bytes.to_vec(), &content_type).await {
                Ok(url) => (StatusCode::OK, Json(json!({ "url": url }))).into_response(),
                Err(error) => (StatusCode::BAD_GATEWAY, Json(json!({ "error": error }))).into_response(),
            };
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
    if let Err(error) = state.guardar_config_supabase("coleccion", &nueva).await {
        return (StatusCode::BAD_GATEWAY, format!("No se pudo guardar la colección en Supabase: {error}")).into_response();
    }
    *state.coleccion.write().unwrap() = nueva.clone();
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
    if let Err(error) = state.guardar_config_supabase("regla_descuento", &nueva).await {
        return (StatusCode::BAD_GATEWAY, format!("No se pudo guardar la regla de descuento en Supabase: {error}")).into_response();
    }
    *state.regla_descuento.write().unwrap() = nueva.clone();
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
    if let Err(c) = validar_staff(&state, &headers, true) { return c.into_response(); }

    let nombre = req.nombre.trim().to_string();
    let token_acceso = req.token_acceso.trim().to_string();
    let rol = if req.rol.trim().eq_ignore_ascii_case("ADMIN") { "ADMIN".to_string() } else { "VENDEDOR".to_string() };
    let cargo = if req.cargo.trim().is_empty() {
        if rol == "ADMIN" { "Administrador General".to_string() } else { "Asesor Comercial".to_string() }
    } else { req.cargo.trim().to_string() };

    if nombre.is_empty() || token_acceso.is_empty() {
        return (StatusCode::BAD_REQUEST, "Nombre y clave obligatorios").into_response();
    }
    if state.staff.read().unwrap().iter().any(|u| u.token_acceso == token_acceso) {
        return (StatusCode::CONFLICT, "Esa clave ya está asignada a otro usuario").into_response();
    }

    let nuevo = UsuarioStaff {
        id: format!("STF-{}-{:04}", Local::now().format("%y%m%d%H%M%S"), Local::now().timestamp_subsec_millis()),
        nombre,
        cargo,
        rol,
        token_acceso,
    };

    if let Err(error) = state.guardar_staff_supabase(&nuevo).await {
        return (StatusCode::BAD_GATEWAY, format!("No se pudo guardar el usuario staff en Supabase: {error}")).into_response();
    }
    state.staff.write().unwrap().push(nuevo.clone());
    (StatusCode::CREATED, Json(nuevo)).into_response()
}

async fn admin_actualizar_vendedor(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Json(req): Json<ActualizarStaffReq>,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, true) {
        return c.into_response();
    }

    let staff_antes = state.staff.read().unwrap().clone();
    let actualizado = {
        let mut staff = state.staff.write().unwrap();
        if let Some(nuevo_tok) = &req.token_acceso {
            let t = nuevo_tok.trim();
            if !t.is_empty() && staff.iter().any(|u| u.id != id && u.token_acceso == t) {
                return (
                    StatusCode::CONFLICT,
                    "Esa clave ya está asignada a otro usuario",
                )
                    .into_response();
            }
        }
        if let Some(u) = staff.iter_mut().find(|u| u.id == id) {
            if let Some(nom) = req.nombre {
                if !nom.trim().is_empty() {
                    u.nombre = nom.trim().to_string();
                }
            }
            if let Some(car) = req.cargo {
                if !car.trim().is_empty() {
                    u.cargo = car.trim().to_string();
                }
            }
            if let Some(r) = req.rol {
                if !r.trim().is_empty() {
                    u.rol = if r.trim().eq_ignore_ascii_case("ADMIN") {
                        "ADMIN".to_string()
                    } else {
                        "VENDEDOR".to_string()
                    };
                }
            }
            if let Some(tok) = req.token_acceso {
                if !tok.trim().is_empty() {
                    u.token_acceso = tok.trim().to_string();
                }
            }
            Some(u.clone())
        } else {
            None
        }
    };

    if let Some(u) = actualizado {
        if let Err(error) = state.guardar_staff_supabase(&u).await {
            *state.staff.write().unwrap() = staff_antes;
            return (StatusCode::BAD_GATEWAY, format!("No se pudo actualizar el usuario staff en Supabase: {error}")).into_response();
        }
        return (StatusCode::OK, Json(u)).into_response();
    }
    (StatusCode::NOT_FOUND, "Usuario no encontrado").into_response()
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
    if let Err(error) = state.eliminar_staff_supabase(&id).await {
        return (StatusCode::BAD_GATEWAY, format!("No se pudo eliminar el usuario staff en Supabase: {error}")).into_response();
    }
    state.staff.write().unwrap().retain(|u| u.id != id);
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
    let mut map_desc: HashMap<String, (u32, u64)> = HashMap::new();
    let mut map_combo: HashMap<String, (u32, u64)> = HashMap::new();
    let mut map_rango: HashMap<String, (u32, u64)> = HashMap::new();

    for f in &filtradas {
        if f.estado_pago == "ANULADA" || f.estado_pago == "ANULADO" {
            anuladas += 1;
            total_anulado += f.total_pagado_cop;
            continue;
        }
        if f.estado_pago.contains("RECHAZADO") {
            rechazadas += 1;
            continue;
        }
        if f.estado_pago.contains("PENDIENTE") || f.estado_pago == "CONFIRMADO_CONTRAENTREGA" {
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

        let etiq_desc = if f.descuento_aplicado_cop > 0 {
            "Con Descuento / Cupón"
        } else {
            "Precio Regular"
        };
        let ed = map_desc.entry(etiq_desc.to_string()).or_insert((0, 0));
        ed.0 += 1;
        ed.1 += f.total_pagado_cop;

        let etiq_combo = if f.es_combo_outfit {
            "Combo / Outfit"
        } else {
            "Compra Individual"
        };
        let ecb = map_combo.entry(etiq_combo.to_string()).or_insert((0, 0));
        ecb.0 += 1;
        ecb.1 += f.total_pagado_cop;

        let etiq_rango = if f.total_pagado_cop < 150_000 {
            "Menos de $150k"
        } else if f.total_pagado_cop <= 300_000 {
            "$150k - $300k"
        } else {
            "Más de $300k"
        };
        let er = map_rango.entry(etiq_rango.to_string()).or_insert((0, 0));
        er.0 += 1;
        er.1 += f.total_pagado_cop;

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
            ventas_descuento_vs_normal: convertir(map_desc),
            ventas_combo_vs_individual: convertir(map_combo),
            rangos_precio: convertir(map_rango),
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
        if f.estado_pago == "ANULADA" || f.estado_pago == "ANULADO" {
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

    let _orden_guard = state.orden_lock.lock().await;
    let mut factura_actualizada = match state
        .facturas
        .read()
        .unwrap()
        .iter()
        .find(|f| f.numero_factura == num_factura)
        .cloned()
    {
        Some(f) => f,
        None => return (StatusCode::NOT_FOUND, "Factura no encontrada").into_response(),
    };

    factura_actualizada.despachado = true;
    if factura_actualizada.estado_envio == "POR_DESPACHAR" {
        factura_actualizada.estado_envio = "DESPACHADO".to_string();
    }

    if let Err(error) = state.guardar_factura_supabase(&factura_actualizada).await {
        return (
            StatusCode::BAD_GATEWAY,
            format!("No se confirmó el despacho porque Supabase rechazó la factura: {error}"),
        )
            .into_response();
    }

    if let Some(f) = state
        .facturas
        .write()
        .unwrap()
        .iter_mut()
        .find(|f| f.numero_factura == num_factura)
    {
        *f = factura_actualizada.clone();
    }

    (StatusCode::OK, Json(factura_actualizada)).into_response()
}

async fn staff_actualizar_logistica(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(num_factura): Path<String>,
    Json(req): Json<ActualizarLogisticaReq>,
) -> impl IntoResponse {
    if let Err(c) = validar_staff(&state, &headers, false) {
        return c.into_response();
    }

    let _orden_guard = state.orden_lock.lock().await;
    let mut factura_actualizada = match state
        .facturas
        .read()
        .unwrap()
        .iter()
        .find(|f| f.numero_factura == num_factura)
        .cloned()
    {
        Some(f) => f,
        None => return (StatusCode::NOT_FOUND, "Factura no encontrada").into_response(),
    };

    if let Some(est) = req.estado_envio {
        if !est.trim().is_empty() {
            factura_actualizada.estado_envio = est.trim().to_string();
            if factura_actualizada.estado_envio != "POR_DESPACHAR" {
                factura_actualizada.despachado = true;
            }
        }
    }
    if let Some(transp) = req.transportadora {
        if !transp.trim().is_empty() {
            factura_actualizada.transportadora = Some(transp.trim().to_string());
        }
    }
    if let Some(guia) = req.numero_guia {
        if !guia.trim().is_empty() {
            factura_actualizada.numero_guia = Some(guia.trim().to_string());
            factura_actualizada.despachado = true;
            factura_actualizada.estado_envio = "EN_CAMINO".to_string();
        }
    }
    if let Some(comp) = req.comprobante_url {
        if !comp.trim().is_empty() {
            factura_actualizada.comprobante_url = Some(comp.trim().to_string());
        }
    }
    if let Some(est_pago) = req.estado_pago {
        if !est_pago.trim().is_empty() {
            factura_actualizada.estado_pago = est_pago.trim().to_string();
        }
    }

    if let Err(error) = state.guardar_factura_supabase(&factura_actualizada).await {
        return (
            StatusCode::BAD_GATEWAY,
            format!("No se confirmó el cambio logístico porque Supabase rechazó la factura: {error}"),
        )
            .into_response();
    }

    if let Some(f) = state
        .facturas
        .write()
        .unwrap()
        .iter_mut()
        .find(|f| f.numero_factura == num_factura)
    {
        *f = factura_actualizada.clone();
    }

    (StatusCode::OK, Json(factura_actualizada)).into_response()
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

    // La anulación y la devolución de inventario se serializan con las ventas para
    // evitar que una venta simultánea lea el stock antes de esta actualización.
    let _orden_guard = state.orden_lock.lock().await;

    let factura_original = match state
        .facturas
        .read()
        .unwrap()
        .iter()
        .find(|f| f.numero_factura == num_factura)
        .cloned()
    {
        Some(f) => f,
        None => return (StatusCode::NOT_FOUND, "Factura no encontrada").into_response(),
    };

    if factura_original.estado_pago == "ANULADA" {
        return (StatusCode::OK, Json(factura_original)).into_response();
    }

    let mut factura_actualizada = factura_original.clone();
    factura_actualizada.estado_pago = "ANULADA".to_string();
    factura_actualizada.estado_envio = "ANULADA".to_string();
    factura_actualizada.motivo_anulacion = Some(req.motivo);
    factura_actualizada.anulado_por = Some(user.nombre);

    // Preparar la devolución en una copia; no modificar memoria hasta que todas
    // las escrituras de Supabase hayan sido confirmadas.
    let productos_originales = state.productos.read().unwrap().clone();
    let mut productos_candidatos = productos_originales.clone();
    for item in &factura_original.items {
        if let Some(producto) = productos_candidatos
            .iter_mut()
            .find(|p| p.id == item.producto_id)
        {
            reintegrar_stock_producto(
                producto,
                &item.talla,
                if item.color.trim().is_empty() {
                    None
                } else {
                    Some(item.color.as_str())
                },
                item.cantidad,
            );
        }
    }

    let productos_modificados: Vec<Producto> = productos_candidatos
        .iter()
        .filter(|producto| {
            productos_originales
                .iter()
                .find(|original| original.id == producto.id)
                .map(|original| {
                    original.tallas_stock != producto.tallas_stock
                        || original.colores_stock != producto.colores_stock
                })
                .unwrap_or(false)
        })
        .cloned()
        .collect();

    let mut productos_guardados: Vec<String> = Vec::new();
    for producto in &productos_modificados {
        if let Err(error) = state.guardar_producto_supabase(producto).await {
            for id in &productos_guardados {
                if let Some(original) = productos_originales.iter().find(|p| &p.id == id) {
                    if let Err(error_reversion) = state.guardar_producto_supabase(original).await {
                        eprintln!("🚨 No se pudo revertir inventario de {}: {}", id, error_reversion);
                    }
                }
            }
            return (
                StatusCode::BAD_GATEWAY,
                format!("No se anuló la factura porque no se pudo devolver el inventario: {error}"),
            )
                .into_response();
        }
        productos_guardados.push(producto.id.clone());
    }

    if let Err(error) = state.guardar_factura_supabase(&factura_actualizada).await {
        for id in &productos_guardados {
            if let Some(original) = productos_originales.iter().find(|p| &p.id == id) {
                if let Err(error_reversion) = state.guardar_producto_supabase(original).await {
                    eprintln!("🚨 No se pudo revertir inventario de {} después de fallo de anulación: {}", id, error_reversion);
                }
            }
        }
        return (
            StatusCode::BAD_GATEWAY,
            format!("No se anuló la factura porque Supabase no confirmó el cambio: {error}"),
        )
            .into_response();
    }

    {
        let mut productos = state.productos.write().unwrap();
        for producto_actualizado in &productos_modificados {
            if let Some(producto) = productos.iter_mut().find(|p| p.id == producto_actualizado.id) {
                *producto = producto_actualizado.clone();
            }
        }
    }
    if let Some(factura) = state
        .facturas
        .write()
        .unwrap()
        .iter_mut()
        .find(|f| f.numero_factura == num_factura)
    {
        *factura = factura_actualizada.clone();
    }

    (StatusCode::OK, Json(factura_actualizada)).into_response()
}

// ============================================================================
// ARRANQUE DEL SERVIDOR AXUM
// ============================================================================
#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();

    let supabase_url = env::var("SUPABASE_URL").unwrap_or_default();
    let supabase_key = env::var("SUPABASE_SERVICE_ROLE_KEY").unwrap_or_default();
    if supabase_key.is_empty() {
        eprintln!("🚨 SUPABASE_SERVICE_ROLE_KEY no está configurada. Las operaciones persistentes quedarán deshabilitadas y deben corregirse antes de producción.");
    }
    let supabase_bucket =
        env::var("SUPABASE_BUCKET").unwrap_or_else(|_| "urban-street-media".to_string());
    let public_base_url = env::var("PUBLIC_BASE_URL")
        .or_else(|_| env::var("RENDER_EXTERNAL_URL"))
        .or_else(|_| env::var("BACKEND_URL"))
        .unwrap_or_else(|_| "http://localhost:8080".to_string());

    let productos_semilla: Vec<Producto> = Vec::new();
    // No crear personal de demostración ni usar tokens predeterminados.
    let staff_inicial: Vec<UsuarioStaff> = Vec::new();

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
        orden_lock: tokio::sync::Mutex::new(()),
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
            "/api/staff/logistica/:num_factura",
            put(staff_actualizar_logistica),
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
            put(admin_actualizar_vendedor).delete(admin_eliminar_vendedor),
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

#[cfg(test)]
mod pruebas_catalogo {
    use super::*;
    fn ejemplo() -> Producto {
        producto_desde_fila(json!({
            "sku":"US-002","nombre":"Cargo","categoria":"Pantalón",
            "genero":"Unisex","precio":120000.00,"activo":true,
            "stock_por_talla":{"28":3},"es_drop_exclusivo":false
        })).unwrap()
    }
    #[test]
    fn conserva_sku_y_calcula_total() {
        let fila=fila_producto(&ejemplo()).unwrap();
        assert_eq!(fila["sku"],"US-002");
        assert!(fila.get("id").is_none());
        assert_eq!(fila["stock_total"],3);
        assert_eq!(producto_desde_fila(fila).unwrap().precio,120000);
    }
    #[test]
    fn talla_inexistente_no_descontada(){
        let mut p=ejemplo();
        assert!(descontar_stock_producto(&mut p,"30",None,1).is_err());
        assert!(descontar_stock_producto(&mut p,"28",None,4).is_err());
        assert_eq!(p.tallas_stock["28"],3);
    }
    #[test]
    fn reserva_solo_afecta_disponibilidad(){
        let mut p=ejemplo();
        let mut visible=p.clone();
        let r=ReservaTemporal{reserva_id:"r".into(),producto_id:p.id.clone(),
            talla:"28".into(),color:String::new(),cantidad:1,expira_timestamp:Local::now().timestamp()+600};
        aplicar_reservas(&mut visible,&[r]).unwrap();
        assert_eq!(visible.tallas_stock["28"],2);
        assert_eq!(p.tallas_stock["28"],3);
        descontar_stock_producto(&mut p,"28",None,1).unwrap();
        assert_eq!(p.tallas_stock["28"],2);
    }
}
