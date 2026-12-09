"use client";
import React, { useEffect, useState } from "react";

interface Producto {
  id: string;
  nombre: string;
  descripcion?: string;
  categoria: string;
  genero: string;
  precio: number;
  precio_descuento: number | null;
  es_drop_exclusivo: boolean;
  activo: boolean;
  ultimas_unidades: boolean;
  tallas_stock: Record<string, number>;
  colores?: string[];
  stock_por_color_talla?: Record<string, Record<string, number>>;
  imagen_url: string;
  imagenes?: string[];
}

interface ClienteFidelizacion {
  id: string;
  nombre: string;
  whatsapp: string;
  email: string;
  ciudad: string;
  direccion: string;
  talla_preferida: string;
  notas: string;
  registrado_por: string;
  fecha_registro: string;
}

interface UsuarioStaff {
  id: string;
  nombre: string;
  rol: "ADMIN" | "VENDEDOR" | string;
  token_acceso: string;
}

interface ItemFactura {
  producto_id: string;
  nombre: string;
  categoria: string;
  talla: string;
  cantidad: number;
  precio_unitario: number;
}

interface FacturaAutomatica {
  consecutivo: number;
  numero_factura: string;
  fecha_emision: string;
  cliente_nombre: string;
  cliente_whatsapp: string;
  pais: string;
  departamento: string;
  ciudad: string;
  direccion_envio: string;
  tipo_entrega: string;
  fecha_entrega_programada: string;
  tiempo_estimado_entrega: string;
  canal_venta: string;
  vendedor_nombre: string;
  metodo_pago: string;
  comprobante_url?: string | null;
  items: ItemFactura[];
  detalle_items: string;
  subtotal_prendas_cop: number;
  descuento_aplicado_cop: number;
  valor_domicilio_cop: number;
  total_pagado_cop: number;
  estado_pago: string;
  despachado: boolean;
  es_combo_outfit: boolean;
  motivo_anulacion?: string | null;
  anulado_por?: string | null;
}

interface NuevaColeccionConfig {
  titulo: string;
  subtitulo: string;
  descripcion: string;
  fecha_lanzamiento_iso: string;
  media_url: string;
  media_tipo: string;
  tipografia: string;
  color_texto: string;
  etiquetas: string[];
  activa: boolean;
}

interface ReglaDescuento {
  activa: boolean;
  tipo_descuento: string;
  valor_descuento: number;
  cantidad_minima_prendas: number;
  monto_minimo_cop: number;
  envio_gratis_desde_cop: number;
  codigo_cupon: string;
  mensaje_promo: string;
}

interface PostulacionEmpleo {
  id: string;
  fecha: string;
  nombre_completo: string;
  ciudad: string;
  whatsapp: string;
  cv_url: string;
  nombre_archivo: string;
}

interface MetricaItem {
  etiqueta: string;
  cantidad: number;
  ingresos_cop: number;
}

interface ReporteDashboard {
  periodo: string;
  rango_aplicado: string;
  total_ingresos_cop: number;
  facturas_pagadas: number;
  facturas_pendientes: number;
  facturas_rechazadas: number;
  facturas_anuladas: number;
  total_anulado_cop: number;
  ticket_promedio_cop: number;
  prendas_vendidas: number;
  por_vendedor: MetricaItem[];
  por_categoria: MetricaItem[];
  prendas_top: MetricaItem[];
  tallas_top: MetricaItem[];
  ciudades_top: MetricaItem[];
  facturas: FacturaAutomatica[];
}

interface ReporteVendedorPersonal {
  vendedor_nombre: string;
  rango_aplicado: string;
  ventas_realizadas: number;
  ventas_anuladas: number;
  prendas_vendidas: number;
  total_vendido_cop: number;
  facturas: FacturaAutomatica[];
}

interface OpcionColor {
  nombre: string;
  hex: string;
}

const CATALOGO_COLORES: OpcionColor[] = [
  { nombre: "Negro Carbón", hex: "#111115" },
  { nombre: "Blanco Hueso", hex: "#F4F4F5" },
  { nombre: "Gris Ceniza", hex: "#71717A" },
  { nombre: "Morado Urban", hex: "#9333EA" },
  { nombre: "Azul Índigo", hex: "#2563EB" },
  { nombre: "Verde Militar", hex: "#3F6212" },
  { nombre: "Beige Arena", hex: "#D6C7B2" },
  { nombre: "Rojo Carmesí", hex: "#DC2626" },
];

const RAW_API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080")
  .trim()
  .replace(/\/+$/, "");
const API_URL =
  RAW_API_URL.startsWith("http://") || RAW_API_URL.startsWith("https://")
    ? RAW_API_URL
    : `https://${RAW_API_URL}`;

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "")
  .trim()
  .replace(/\/+$/, "");
const SUPABASE_ANON_KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
const SUPABASE_BUCKET = "urban-street";

function resolverUrlMedia(url?: string | null): string {
  if (!url) return "";
  if (url.startsWith("http://localhost:8080")) {
    return url.replace("http://localhost:8080", API_URL);
  }
  if (url.startsWith("/")) {
    return `${API_URL}${url}`;
  }
  return url;
}

function normalizarTelefono(tel: string): string {
  const soloDigitos = tel.replace(/\D/g, "");
  return soloDigitos.length > 10 ? soloDigitos.slice(-10) : soloDigitos;
}

function obtenerGaleriaProducto(p: Producto): string[] {
  const lista = Array.isArray(p.imagenes) ? p.imagenes.filter(Boolean) : [];
  if (p.imagen_url && !lista.includes(p.imagen_url)) {
    return [p.imagen_url, ...lista];
  }
  return lista;
}

function obtenerTallasSugeridas(categoria: string, genero: string): Record<string, number> {
  const cat = categoria.toLowerCase();
  const gen = genero.toLowerCase();

  if (cat.includes("jean") || cat.includes("cargo") || cat.includes("pantalon")) {
    if (gen === "mujer") {
      return { "6": 4, "8": 6, "10": 6, "12": 4, "14": 2 };
    }
    return { "28": 4, "30": 6, "32": 8, "34": 5, "36": 3 };
  }

  if (cat.includes("calzado") || cat.includes("tenis") || cat.includes("zapato")) {
    if (gen === "mujer") {
      return { "35": 2, "36": 4, "37": 5, "38": 4, "39": 2 };
    }
    return { "39": 2, "40": 4, "41": 6, "42": 5, "43": 2 };
  }

  if (cat.includes("accesorio") || cat.includes("gorra") || cat.includes("bolso")) {
    return { ÚNICA: 10 };
  }

  if (gen === "mujer") {
    return { XS: 3, S: 6, M: 8, L: 5, XL: 2 };
  }
  return { S: 5, M: 8, L: 8, XL: 4 };
}

function consolidarTallasDesdeMatriz(
  matriz: Record<string, Record<string, number>>,
  tallasBase: string[]
): Record<string, number> {
  const totales: Record<string, number> = {};
  for (const t of tallasBase) {
    totales[t] = 0;
  }
  for (const porTalla of Object.values(matriz)) {
    for (const [talla, cant] of Object.entries(porTalla || {})) {
      totales[talla] = (totales[talla] || 0) + Math.max(0, Number(cant) || 0);
    }
  }
  return totales;
}

function construirMatrizInicial(
  colores: string[],
  tallasStock: Record<string, number>,
  existente?: Record<string, Record<string, number>>
): Record<string, Record<string, number>> {
  const tallasKeys = Object.keys(tallasStock);
  const coloresActivos = colores.length > 0 ? colores : ["Negro Carbón"];
  const resultado: Record<string, Record<string, number>> = {};

  coloresActivos.forEach((color, idxColor) => {
    resultado[color] = {};
    tallasKeys.forEach((talla) => {
      if (existente?.[color]?.[talla] !== undefined) {
        resultado[color][talla] = Math.max(0, Number(existente[color][talla]) || 0);
      } else if (idxColor === 0) {
        resultado[color][talla] = Math.max(0, Number(tallasStock[talla]) || 0);
      } else {
        resultado[color][talla] = 0;
      }
    });
  });

  return resultado;
}

function calcularStockTotalMatriz(matriz: Record<string, Record<string, number>>): number {
  let total = 0;
  for (const porTalla of Object.values(matriz)) {
    for (const cant of Object.values(porTalla || {})) {
      total += Math.max(0, Number(cant) || 0);
    }
  }
  return total;
}

function calcularStockTotalPlano(tallasStock: Record<string, number>): number {
  return Object.values(tallasStock || {}).reduce(
    (acc, cant) => acc + Math.max(0, Number(cant) || 0),
    0
  );
}

function buscarHexColor(nombreColor: string): string {
  const encontrado = CATALOGO_COLORES.find(
    (c) => c.nombre.toLowerCase() === nombreColor.trim().toLowerCase()
  );
  if (encontrado) return encontrado.hex;
  const matchHex = nombreColor.match(/#[0-9a-fA-F]{6}/);
  return matchHex ? matchHex[0] : "#9333EA";
}

async function subirArchivoStorage(
  file: File,
  carpeta: "productos" | "coleccion" | "comprobantes",
  tokenStaff: string
): Promise<{ url: string; tipo: "video" | "imagen" } | null> {
  const tipoMedia: "video" | "imagen" = file.type.startsWith("video/") ? "video" : "imagen";

  if (SUPABASE_URL && SUPABASE_ANON_KEY) {
    const ext = file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "bin";
    const nombreLimpio = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const ruta = `${carpeta}/${nombreLimpio}`;

    const resSupa = await fetch(`${SUPABASE_URL}/storage/v1/object/${SUPABASE_BUCKET}/${ruta}`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": file.type || "application/octet-stream",
        "x-upsert": "true",
      },
      body: file,
    });

    if (resSupa.ok) {
      return {
        url: `${SUPABASE_URL}/storage/v1/object/public/${SUPABASE_BUCKET}/${ruta}`,
        tipo: tipoMedia,
      };
    }
  }

  const endpointRust =
    carpeta === "comprobantes"
      ? `${API_URL}/api/staff/upload-comprobante`
      : `${API_URL}/api/admin/upload`;
  const fd = new FormData();
  fd.append("file", file);

  const resRust = await fetch(endpointRust, {
    method: "POST",
    headers: { "x-staff-token": tokenStaff },
    body: fd,
  });

  if (resRust.ok) {
    const data = await resRust.json();
    return {
      url: data.url,
      tipo: data.tipo === "video" ? "video" : tipoMedia,
    };
  }

  return null;
}

async function sincronizarExtrasProductoSupabase(
  id: string,
  descripcion: string,
  imagenes: string[],
  colores?: string[],
  stockPorColorTalla?: Record<string, Record<string, number>>
) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !id) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/productos?id=eq.${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        descripcion,
        imagenes,
        imagen_url: imagenes[0] || "",
        ...(colores ? { colores } : {}),
        ...(stockPorColorTalla ? { stock_por_color_talla: stockPorColorTalla } : {}),
      }),
    });
  } catch {
    // Si alguna columna aún no existe en Supabase, no bloquea el flujo
  }
}

const TALLAS_INICIALES = obtenerTallasSugeridas("Hoodies", "Unisex");
const COLORES_INICIALES = ["Negro Carbón"];

export default function UrbanStreetAdminPanel() {
  const [tokenInput, setTokenInput] = useState("");
  const [tokenActivo, setTokenActivo] = useState("");
  const [usuarioActual, setUsuarioActual] = useState<UsuarioStaff | null>(null);
  const [errorLogin, setErrorLogin] = useState("");
  const [cargandoLogin, setCargandoLogin] = useState(false);
  const [sincronizando, setSincronizando] = useState(false);

  const [tabActiva, setTabActiva] = useState<string>("dashboard");
  const [aviso, setAviso] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<ReporteDashboard | null>(null);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [pedidos, setPedidos] = useState<FacturaAutomatica[]>([]);
  const [misVentas, setMisVentas] = useState<ReporteVendedorPersonal | null>(null);
  const [staffLista, setStaffLista] = useState<UsuarioStaff[]>([]);
  const [coleccion, setColeccion] = useState<NuevaColeccionConfig | null>(null);
  const [reglaDescuento, setReglaDescuento] = useState<ReglaDescuento | null>(null);
  const [postulaciones, setPostulaciones] = useState<PostulacionEmpleo[]>([]);

  // CRM y Fidelización de Clientes
  const [clientesLista, setClientesLista] = useState<ClienteFidelizacion[]>([]);
  const [cliNombre, setCliNombre] = useState("");
  const [cliWhatsapp, setCliWhatsapp] = useState("");
  const [cliEmail, setCliEmail] = useState("");
  const [cliCiudad, setCliCiudad] = useState("Bogotá D.C.");
  const [cliDireccion, setCliDireccion] = useState("");
  const [cliTallaPref, setCliTallaPref] = useState("");
  const [cliNotas, setCliNotas] = useState("");
  const [busquedaCliente, setBusquedaCliente] = useState("");
  const [filtroNivelCliente, setFiltroNivelCliente] = useState<
    "TODOS" | "VIP" | "FRECUENTE" | "NUEVO"
  >("TODOS");
  const [guardandoCliente, setGuardandoCliente] = useState(false);

  const [periodoDash, setPeriodoDash] = useState("todo");
  const [fechaIniDash, setFechaIniDash] = useState("");
  const [fechaFinDash, setFechaFinDash] = useState("");
  const [filtroPedidos, setFiltroPedidos] = useState<
    "TODOS" | "PENDIENTE_DESPACHO" | "DESPACHADOS" | "ANULADOS"
  >("TODOS");
  const [busquedaPedido, setBusquedaPedido] = useState("");

  // Formulario Nueva Prenda (con colores, color personalizado, tallas por género/categoría y matriz color x talla)
  const [prodNombre, setProdNombre] = useState("");
  const [prodDescripcion, setProdDescripcion] = useState("");
  const [prodCategoria, setProdCategoria] = useState("Hoodies");
  const [prodGenero, setProdGenero] = useState("Unisex");
  const [prodPrecio, setProdPrecio] = useState("");
  const [prodPrecioDesc, setProdPrecioDesc] = useState("");
  const [prodDrop, setProdDrop] = useState(true);
  const [prodUltimas, setProdUltimas] = useState(false);
  const [prodImagenes, setProdImagenes] = useState<string[]>([]);
  const [coloresForm, setColoresForm] = useState<string[]>(COLORES_INICIALES);
  const [colorPersonalizadoNombre, setColorPersonalizadoNombre] = useState("");
  const [colorPersonalizadoHex, setColorPersonalizadoHex] = useState("#EAB308");
  const [tallasForm, setTallasForm] = useState<Record<string, number>>(TALLAS_INICIALES);
  const [matrizStockForm, setMatrizStockForm] = useState<Record<string, Record<string, number>>>(
    () => construirMatrizInicial(COLORES_INICIALES, TALLAS_INICIALES)
  );
  const [nuevaTallaKey, setNuevaTallaKey] = useState("");
  const [nuevaTallaCant, setNuevaTallaCant] = useState("5");
  const [subiendoMediaProd, setSubiendoMediaProd] = useState(false);
  const [progresoSubidaProd, setProgresoSubidaProd] = useState("");

  // Edición de catálogo existente (incluye color x talla y color personalizado)
  const [stockEditando, setStockEditando] = useState<Record<string, Record<string, number>>>({});
  const [matrizEditando, setMatrizEditando] = useState<
    Record<string, Record<string, Record<string, number>>>
  >({});
  const [coloresEditando, setColoresEditando] = useState<Record<string, string[]>>({});
  const [nuevoColorProd, setNuevoColorProd] = useState<
    Record<string, { nombre: string; hex: string }>
  >({});
  const [preciosEditando, setPreciosEditando] = useState<
    Record<string, { precio: string; oferta: string; descripcion: string }>
  >({});
  const [subiendoExtraProdId, setSubiendoExtraProdId] = useState<string | null>(null);

  const [staffNombre, setStaffNombre] = useState("");
  const [staffRol, setStaffRol] = useState<"VENDEDOR" | "ADMIN">("VENDEDOR");
  const [staffToken, setStaffToken] = useState("");

  const [ventaItems, setVentaItems] = useState<
    { producto_id: string; talla: string; cantidad: number }[]
  >([]);
  const [selProdId, setSelProdId] = useState("");
  const [selTalla, setSelTalla] = useState("");
  const [selCant, setSelCant] = useState(1);
  const [vClienteNombre, setVClienteNombre] = useState("");
  const [vClienteWa, setVClienteWa] = useState("");
  const [vPais, setVPais] = useState("Colombia");
  const [vDepto, setVDepto] = useState("Bogotá D.C.");
  const [vCiudad, setVCiudad] = useState("Bogotá D.C.");
  const [vDireccion, setVDireccion] = useState("");
  const [vTipoEntrega, setVTipoEntrega] = useState("Estándar Programado");
  const [vFechaEntrega, setVFechaEntrega] = useState("Mañana | 2:00 PM - 6:00 PM");
  const [vMetodoPago, setVMetodoPago] = useState("TRANSFERENCIA_RECIBIDA");
  const [vComprobanteUrl, setVComprobanteUrl] = useState("");
  const [subiendoComprobante, setSubiendoComprobante] = useState(false);

  const [facturaAnularModal, setFacturaAnularModal] = useState<string | null>(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState("");
  const [etiquetasTexto, setEtiquetasTexto] = useState("");

  const mostrarAviso = (msg: string) => {
    setAviso(msg);
    setTimeout(() => setAviso(null), 5000);
  };

  // Helpers para sincronizar Colores + Tallas + Stock por Color y Talla en el formulario de creación
  const aplicarPresetTallasYGenero = (nuevaCat: string, nuevoGen: string) => {
    const base = obtenerTallasSugeridas(nuevaCat, nuevoGen);
    setTallasForm(base);
    setMatrizStockForm((prev) => construirMatrizInicial(coloresForm, base, prev));
  };

  const toggleColorEnFormulario = (nombreColor: string) => {
    setColoresForm((prev) => {
      const existe = prev.includes(nombreColor);
      let siguiente: string[];
      if (existe) {
        if (prev.length === 1) {
          mostrarAviso("⚠️ Debes mantener al menos un color activo para la prenda.");
          return prev;
        }
        siguiente = prev.filter((c) => c !== nombreColor);
      } else {
        siguiente = [...prev, nombreColor];
      }
      setMatrizStockForm((prevMatriz) => construirMatrizInicial(siguiente, tallasForm, prevMatriz));
      return siguiente;
    });
  };

  const agregarColorPersonalizadoFormulario = () => {
    const nombreLimpio = colorPersonalizadoNombre.trim();
    if (!nombreLimpio) {
      mostrarAviso("⚠️ Escribe un nombre para tu color personalizado.");
      return;
    }
    const etiqueta = nombreLimpio.includes("#")
      ? nombreLimpio
      : `${nombreLimpio} (${colorPersonalizadoHex.toUpperCase()})`;

    if (!coloresForm.includes(etiqueta)) {
      const siguiente = [...coloresForm, etiqueta];
      setColoresForm(siguiente);
      setMatrizStockForm((prevMatriz) => construirMatrizInicial(siguiente, tallasForm, prevMatriz));
    }
    setColorPersonalizadoNombre("");
  };

  const cambiarCeldaMatrizFormulario = (color: string, talla: string, valor: number) => {
    const cantLimpia = Math.max(0, Number.isNaN(valor) ? 0 : valor);
    setMatrizStockForm((prev) => {
      const siguienteMatriz: Record<string, Record<string, number>> = {
        ...prev,
        [color]: {
          ...(prev[color] || {}),
          [talla]: cantLimpia,
        },
      };
      setTallasForm(consolidarTallasDesdeMatriz(siguienteMatriz, Object.keys(tallasForm)));
      return siguienteMatriz;
    });
  };

  const totalUnidadesNuevaPrenda = calcularStockTotalMatriz(matrizStockForm);

  // Helpers para edición de un producto existente
  const cambiarCeldaMatrizProducto = (
    prodId: string,
    color: string,
    talla: string,
    valor: number,
    tallasBase: string[]
  ) => {
    const cantLimpia = Math.max(0, Number.isNaN(valor) ? 0 : valor);
    setMatrizEditando((prev) => {
      const matrizActual = prev[prodId] || {};
      const siguienteMatriz: Record<string, Record<string, number>> = {
        ...matrizActual,
        [color]: {
          ...(matrizActual[color] || {}),
          [talla]: cantLimpia,
        },
      };
      setStockEditando((prevStock) => ({
        ...prevStock,
        [prodId]: consolidarTallasDesdeMatriz(siguienteMatriz, tallasBase),
      }));
      return {
        ...prev,
        [prodId]: siguienteMatriz,
      };
    });
  };

  const agregarColorPersonalizadoProducto = (prod: Producto) => {
    const cfg = nuevoColorProd[prod.id] || { nombre: "", hex: "#9333EA" };
    const limpio = cfg.nombre.trim();
    if (!limpio) return;
    const etiqueta = limpio.includes("#") ? limpio : `${limpio} (${cfg.hex.toUpperCase()})`;
    const coloresActuales = coloresEditando[prod.id] || prod.colores || ["Negro Carbón"];
    if (!coloresActuales.includes(etiqueta)) {
      const siguientesColores = [...coloresActuales, etiqueta];
      const tallasActuales = stockEditando[prod.id] || prod.tallas_stock;
      setColoresEditando((prev) => ({ ...prev, [prod.id]: siguientesColores }));
      setMatrizEditando((prev) => ({
        ...prev,
        [prod.id]: construirMatrizInicial(siguientesColores, tallasActuales, prev[prod.id]),
      }));
    }
    setNuevoColorProd((prev) => ({ ...prev, [prod.id]: { nombre: "", hex: cfg.hex } }));
  };

  const cargarClientesCRM = async (token: string) => {
    let cargados: ClienteFidelizacion[] = [];

    if (SUPABASE_URL && SUPABASE_ANON_KEY) {
      try {
        const resSupa = await fetch(
          `${SUPABASE_URL}/rest/v1/clientes?select=*&order=fecha_registro.desc`,
          {
            headers: {
              apikey: SUPABASE_ANON_KEY,
              Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            },
          }
        );
        if (resSupa.ok) {
          const data = await resSupa.json();
          if (Array.isArray(data)) cargados = data;
        }
      } catch {
        // continuar con respaldo
      }
    }

    if (cargados.length === 0) {
      try {
        const resRust = await fetch(`${API_URL}/api/staff/clientes`, {
          headers: { "x-staff-token": token },
        });
        if (resRust.ok) {
          const data = await resRust.json();
          if (Array.isArray(data)) cargados = data;
        }
      } catch {
        // continuar con respaldo local
      }
    }

    if (cargados.length === 0) {
      try {
        const local = localStorage.getItem("urban_street_clientes_v1");
        if (local) {
          const parsed = JSON.parse(local);
          if (Array.isArray(parsed)) cargados = parsed;
        }
      } catch {
        // ignorar
      }
    }

    if (cargados.length > 0) {
      setClientesLista(cargados);
      try {
        localStorage.setItem("urban_street_clientes_v1", JSON.stringify(cargados));
      } catch {
        // ignorar
      }
    }
  };

  const autenticarToken = async (token: string) => {
    const limpio = token.trim();
    if (!limpio) return;
    setCargandoLogin(true);
    setErrorLogin("");
    try {
      const res = await fetch(`${API_URL}/api/staff/login`, {
        method: "POST",
        headers: { "x-staff-token": limpio },
      });
      if (!res.ok) {
        setErrorLogin("Clave de acceso inválida. Verifica tu token de Administrador o Vendedor.");
        sessionStorage.removeItem("urban_staff_token");
        setUsuarioActual(null);
        return;
      }
      const user: UsuarioStaff = await res.json();
      setUsuarioActual(user);
      setTokenActivo(limpio);
      sessionStorage.setItem("urban_staff_token", limpio);
      setTabActiva(user.rol === "ADMIN" ? "dashboard" : "venta_asistida");
      await cargarTodo(limpio, user.rol);
    } catch {
      setErrorLogin(
        `No se pudo conectar con el servidor Rust (${API_URL}). Si Render estaba en reposo, espera 30 segundos e intenta de nuevo.`
      );
    } finally {
      setCargandoLogin(false);
    }
  };

  useEffect(() => {
    const guardado = sessionStorage.getItem("urban_staff_token");
    if (guardado) {
      setTokenInput(guardado);
      autenticarToken(guardado);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!usuarioActual || !tokenActivo) return;
    const intervalo = setInterval(() => {
      cargarTodo(tokenActivo, usuarioActual.rol, undefined, undefined, undefined, true);
    }, 30000);
    return () => clearInterval(intervalo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuarioActual, tokenActivo, periodoDash, fechaIniDash, fechaFinDash]);

  const cargarTodo = async (
    token: string,
    rol: string,
    periodoOverride?: string,
    iniOverride?: string,
    finOverride?: string,
    silencioso = false
  ) => {
    if (!silencioso) setSincronizando(true);
    try {
      const headers = { "x-staff-token": token };

      const [resPedidos, resMisVentas, resProdsPub] = await Promise.all([
        fetch(`${API_URL}/api/staff/pedidos`, { headers }),
        fetch(`${API_URL}/api/staff/mis-ventas`, { headers }),
        fetch(`${API_URL}/api/productos`),
      ]);

      if (resPedidos.ok) setPedidos(await resPedidos.json());
      if (resMisVentas.ok) setMisVentas(await resMisVentas.json());
      await cargarClientesCRM(token);

      if (rol === "ADMIN") {
        const periodoEfectivo = periodoOverride ?? periodoDash;
        const iniEfectivo = iniOverride !== undefined ? iniOverride : fechaIniDash;
        const finEfectivo = finOverride !== undefined ? finOverride : fechaFinDash;

        const params = new URLSearchParams();
        if (iniEfectivo || finEfectivo) {
          if (iniEfectivo) params.set("fecha_inicio", iniEfectivo);
          if (finEfectivo) params.set("fecha_fin", finEfectivo);
        } else {
          params.set("periodo", periodoEfectivo);
        }

        const [resDash, resProdsAdmin, resStaff, resCol, resDesc, resPost] = await Promise.all([
          fetch(`${API_URL}/api/admin/dashboard?${params.toString()}`, { headers }),
          fetch(`${API_URL}/api/admin/productos`, { headers }),
          fetch(`${API_URL}/api/admin/vendedores`, { headers }),
          fetch(`${API_URL}/api/coleccion`).catch(() => fetch(`${API_URL}/api/nueva-coleccion`)),
          fetch(`${API_URL}/api/regla-descuento`).catch(() => fetch(`${API_URL}/api/descuentos`)),
          fetch(`${API_URL}/api/admin/postulaciones`, { headers }),
        ]);

        if (resDash.ok) setDashboard(await resDash.json());
        if (resProdsAdmin.ok) {
          const listaP: Producto[] = await resProdsAdmin.json();
          setProductos(listaP);
          inicializarSelectoresVenta(listaP);
          if (!silencioso) {
            const mapaStock: Record<string, Record<string, number>> = {};
            const mapaMatriz: Record<string, Record<string, Record<string, number>>> = {};
            const mapaColores: Record<string, string[]> = {};
            const mapaPrecios: Record<
              string,
              { precio: string; oferta: string; descripcion: string }
            > = {};

            listaP.forEach((p) => {
              const cols =
                Array.isArray(p.colores) && p.colores.length > 0
                  ? p.colores
                  : ["Negro Carbón"];
              mapaStock[p.id] = { ...p.tallas_stock };
              mapaColores[p.id] = cols;
              mapaMatriz[p.id] = construirMatrizInicial(
                cols,
                p.tallas_stock,
                p.stock_por_color_talla
              );
              mapaPrecios[p.id] = {
                precio: String(p.precio),
                oferta: p.precio_descuento ? String(p.precio_descuento) : "",
                descripcion: p.descripcion || "",
              };
            });

            setStockEditando(mapaStock);
            setMatrizEditando(mapaMatriz);
            setColoresEditando(mapaColores);
            setPreciosEditando(mapaPrecios);
          }
        }
        if (resStaff.ok) setStaffLista(await resStaff.json());
        if (resCol && resCol.ok && !silencioso) {
          const colData: NuevaColeccionConfig = await resCol.json();
          setColeccion(colData);
          setEtiquetasTexto(colData.etiquetas.join(", "));
        }
        if (resDesc && resDesc.ok && !silencioso) setReglaDescuento(await resDesc.json());
        if (resPost.ok) setPostulaciones(await resPost.json());
      } else if (resProdsPub.ok) {
        const listaP: Producto[] = await resProdsPub.json();
        setProductos(listaP);
        inicializarSelectoresVenta(listaP);
      }
    } catch (err) {
      console.error("Error sincronizando panel:", err);
      if (!silencioso) {
        mostrarAviso("⚠️ Error de red al sincronizar datos con el servidor.");
      }
    } finally {
      if (!silencioso) setSincronizando(false);
    }
  };

  const inicializarSelectoresVenta = (listaP: Producto[]) => {
    if (listaP.length > 0 && !selProdId) {
      const primero = listaP[0];
      setSelProdId(primero.id);
      const primeraTalla = Object.keys(primero.tallas_stock)[0] || "M";
      setSelTalla(primeraTalla);
    }
  };

  const cerrarSesion = () => {
    sessionStorage.removeItem("urban_staff_token");
    setUsuarioActual(null);
    setTokenActivo("");
    setTokenInput("");
  };

  const subirMultiplesImagenesProducto = async (files: FileList) => {
    const listaArchivos = Array.from(files);
    if (listaArchivos.length === 0) return;

    setSubiendoMediaProd(true);
    const nuevasUrls: string[] = [];

    try {
      for (let i = 0; i < listaArchivos.length; i++) {
        setProgresoSubidaProd(`Subiendo foto ${i + 1} de ${listaArchivos.length}...`);
        const subida = await subirArchivoStorage(listaArchivos[i], "productos", tokenActivo);
        if (subida) {
          nuevasUrls.push(subida.url);
        }
      }

      if (nuevasUrls.length > 0) {
        setProdImagenes((prev) => [...prev, ...nuevasUrls]);
        mostrarAviso(
          `✅ ${nuevasUrls.length} foto(s) guardada(s) permanentemente en la nube.`
        );
      } else {
        mostrarAviso("⚠️ No se pudieron subir las fotos. Verifica los permisos del bucket en Supabase.");
      }
    } catch {
      mostrarAviso("⚠️ Error de red al subir las fotografías.");
    } finally {
      setSubiendoMediaProd(false);
      setProgresoSubidaProd("");
    }
  };

  const agregarFotosAProductoExistente = async (prod: Producto, files: FileList) => {
    const listaArchivos = Array.from(files);
    if (listaArchivos.length === 0) return;

    setSubiendoExtraProdId(prod.id);
    try {
      const nuevasUrls: string[] = [];
      for (const archivo of listaArchivos) {
        const subida = await subirArchivoStorage(archivo, "productos", tokenActivo);
        if (subida) nuevasUrls.push(subida.url);
      }

      if (nuevasUrls.length > 0) {
        const galeriaActual = obtenerGaleriaProducto(prod);
        const galeriaFinal = [...galeriaActual, ...nuevasUrls];
        await actualizarProductoParcial(
          prod.id,
          {
            imagen_url: galeriaFinal[0] || "",
            imagenes: galeriaFinal,
            descripcion: preciosEditando[prod.id]?.descripcion ?? prod.descripcion ?? "",
          },
          `📸 Se añadieron ${nuevasUrls.length} foto(s) a ${prod.nombre}.`
        );
      }
    } finally {
      setSubiendoExtraProdId(null);
    }
  };

  const eliminarFotoDeProductoExistente = async (prod: Producto, urlEliminar: string) => {
    const galeriaActual = obtenerGaleriaProducto(prod);
    const galeriaFinal = galeriaActual.filter((u) => u !== urlEliminar);
    await actualizarProductoParcial(
      prod.id,
      {
        imagen_url: galeriaFinal[0] || "",
        imagenes: galeriaFinal,
        descripcion: preciosEditando[prod.id]?.descripcion ?? prod.descripcion ?? "",
      },
      "🗑️ Foto eliminada de la galería de la prenda."
    );
  };

  const crearProducto = async (e: React.FormEvent) => {
    e.preventDefault();
    const precioNum = parseInt(prodPrecio, 10);
    if (isNaN(precioNum) || precioNum <= 0) {
      mostrarAviso("⚠️ Ingresa un precio válido en COP.");
      return;
    }
    const precioDescNum = prodPrecioDesc.trim() ? parseInt(prodPrecioDesc, 10) : null;
    const fotoPortada = prodImagenes[0] || "";
    const tallasFinales = consolidarTallasDesdeMatriz(matrizStockForm, Object.keys(tallasForm));

    try {
      const res = await fetch(`${API_URL}/api/admin/productos`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-staff-token": tokenActivo,
        },
        body: JSON.stringify({
          nombre: prodNombre,
          descripcion: prodDescripcion.trim(),
          categoria: prodCategoria,
          genero: prodGenero,
          precio: precioNum,
          precio_descuento: precioDescNum,
          es_drop_exclusivo: prodDrop,
          ultimas_unidades: prodUltimas,
          tallas_stock: tallasFinales,
          colores: coloresForm,
          stock_por_color_talla: matrizStockForm,
          imagen_url: fotoPortada,
          imagenes: prodImagenes,
        }),
      });

      if (res.ok) {
        const creado = await res.json().catch(() => null);
        if (creado?.id) {
          await sincronizarExtrasProductoSupabase(
            creado.id,
            prodDescripcion.trim(),
            prodImagenes,
            coloresForm,
            matrizStockForm
          );
        }
        mostrarAviso(
          `👑 Prenda "${prodNombre}" publicada (${totalUnidadesNuevaPrenda} unid. en ${coloresForm.length} color(es)).`
        );
        const tallasReset = obtenerTallasSugeridas(prodCategoria, prodGenero);
        const coloresReset = ["Negro Carbón"];
        setProdNombre("");
        setProdDescripcion("");
        setProdPrecio("");
        setProdPrecioDesc("");
        setProdImagenes([]);
        setProdUltimas(false);
        setColoresForm(coloresReset);
        setTallasForm(tallasReset);
        setMatrizStockForm(construirMatrizInicial(coloresReset, tallasReset));
        await cargarTodo(tokenActivo, usuarioActual?.rol || "ADMIN");
      } else {
        mostrarAviso(`⚠️ ${await res.text()}`);
      }
    } catch {
      mostrarAviso("⚠️ Error de conexión al publicar la prenda.");
    }
  };

  const actualizarProductoParcial = async (
    id: string,
    payload: Record<string, unknown>,
    msgOk: string
  ) => {
    try {
      const res = await fetch(`${API_URL}/api/admin/productos/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-staff-token": tokenActivo,
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const prodActual = productos.find((x) => x.id === id);
        if (
          Array.isArray(payload.imagenes) ||
          typeof payload.descripcion === "string" ||
          Array.isArray(payload.colores) ||
          payload.stock_por_color_talla
        ) {
          const imgs = Array.isArray(payload.imagenes)
            ? (payload.imagenes as string[])
            : prodActual
            ? obtenerGaleriaProducto(prodActual)
            : [];
          const desc =
            typeof payload.descripcion === "string"
              ? payload.descripcion
              : prodActual?.descripcion || "";
          const cols = Array.isArray(payload.colores)
            ? (payload.colores as string[])
            : coloresEditando[id] || prodActual?.colores;
          const matriz =
            (payload.stock_por_color_talla as Record<string, Record<string, number>> | undefined) ||
            matrizEditando[id] ||
            prodActual?.stock_por_color_talla;
          await sincronizarExtrasProductoSupabase(id, desc, imgs, cols, matriz);
        }
        mostrarAviso(msgOk);
        await cargarTodo(tokenActivo, usuarioActual?.rol || "ADMIN");
      } else {
        mostrarAviso("⚠️ Error actualizando producto.");
      }
    } catch {
      mostrarAviso("⚠️ Error de red al actualizar la prenda.");
    }
  };

  const eliminarProducto = async (id: string, nombre: string) => {
    try {
      const res = await fetch(`${API_URL}/api/admin/productos/${id}`, {
        method: "DELETE",
        headers: { "x-staff-token": tokenActivo },
      });
      if (res.ok) {
        mostrarAviso(`🗑️ Prenda "${nombre}" eliminada del catálogo.`);
        await cargarTodo(tokenActivo, usuarioActual?.rol || "ADMIN");
      } else {
        mostrarAviso(`⚠️ ${await res.text()}`);
      }
    } catch {
      mostrarAviso("⚠️ Error de conexión al eliminar la prenda.");
    }
  };

  const registrarClienteCRM = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cliNombre.trim() || !cliWhatsapp.trim()) return;

    const telNorm = normalizarTelefono(cliWhatsapp);
    const yaExiste = clientesLista.some((c) => normalizarTelefono(c.whatsapp) === telNorm);
    if (yaExiste) {
      mostrarAviso("⚠️ Ya existe un cliente registrado con ese número de WhatsApp.");
      return;
    }

    setGuardandoCliente(true);
    const nuevoCliente: ClienteFidelizacion = {
      id: `CLI-${Date.now().toString().slice(-6)}`,
      nombre: cliNombre.trim(),
      whatsapp: cliWhatsapp.trim(),
      email: cliEmail.trim(),
      ciudad: cliCiudad.trim() || "Bogotá D.C.",
      direccion: cliDireccion.trim(),
      talla_preferida: cliTallaPref.trim().toUpperCase(),
      notas: cliNotas.trim(),
      registrado_por: usuarioActual?.nombre || "Staff",
      fecha_registro: new Date().toISOString().slice(0, 10),
    };

    try {
      if (SUPABASE_URL && SUPABASE_ANON_KEY) {
        await fetch(`${SUPABASE_URL}/rest/v1/clientes`, {
          method: "POST",
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            "Content-Type": "application/json",
            Prefer: "return=minimal",
          },
          body: JSON.stringify(nuevoCliente),
        }).catch(() => null);
      }

      await fetch(`${API_URL}/api/staff/clientes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-staff-token": tokenActivo,
        },
        body: JSON.stringify(nuevoCliente),
      }).catch(() => null);

      const actualizada = [nuevoCliente, ...clientesLista];
      setClientesLista(actualizada);
      localStorage.setItem("urban_street_clientes_v1", JSON.stringify(actualizada));

      mostrarAviso(`👤 Cliente "${nuevoCliente.nombre}" registrado en el programa de fidelización.`);
      setCliNombre("");
      setCliWhatsapp("");
      setCliEmail("");
      setCliDireccion("");
      setCliTallaPref("");
      setCliNotas("");
    } finally {
      setGuardandoCliente(false);
    }
  };

  const importarClientesDesdePedidos = async () => {
    const telefonosExistentes = new Set(clientesLista.map((c) => normalizarTelefono(c.whatsapp)));
    const nuevos: ClienteFidelizacion[] = [];

    pedidos.forEach((f, idx) => {
      const telNorm = normalizarTelefono(f.cliente_whatsapp);
      if (telNorm && !telefonosExistentes.has(telNorm)) {
        telefonosExistentes.add(telNorm);
        nuevos.push({
          id: `CLI-${Date.now().toString().slice(-5)}${idx}`,
          nombre: f.cliente_nombre,
          whatsapp: f.cliente_whatsapp,
          email: "",
          ciudad: f.ciudad || "Bogotá D.C.",
          direccion: f.direccion_envio || "",
          talla_preferida: f.items?.[0]?.talla || "",
          notas: "Importado automáticamente desde historial de pedidos",
          registrado_por: usuarioActual?.nombre || "Sistema",
          fecha_registro: f.fecha_emision.slice(0, 10) || new Date().toISOString().slice(0, 10),
        });
      }
    });

    if (nuevos.length === 0) {
      mostrarAviso("✅ Todos los compradores de tus facturas ya están registrados en Clientes.");
      return;
    }

    if (SUPABASE_URL && SUPABASE_ANON_KEY) {
      await fetch(`${SUPABASE_URL}/rest/v1/clientes`, {
        method: "POST",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify(nuevos),
      }).catch(() => null);
    }

    const actualizada = [...nuevos, ...clientesLista];
    setClientesLista(actualizada);
    localStorage.setItem("urban_street_clientes_v1", JSON.stringify(actualizada));
    mostrarAviso(`👑 Se importaron ${nuevos.length} cliente(s) nuevos desde tus facturas.`);
  };

  const crearUsuarioStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_URL}/api/admin/vendedores`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-staff-token": tokenActivo,
        },
        body: JSON.stringify({
          nombre: staffNombre,
          rol: staffRol,
          token_acceso: staffToken,
        }),
      });
      if (res.ok) {
        mostrarAviso(`✅ Perfil ${staffRol} creado para ${staffNombre}.`);
        setStaffNombre("");
        setStaffToken("");
        await cargarTodo(tokenActivo, "ADMIN");
      } else {
        mostrarAviso(`⚠️ ${await res.text()}`);
      }
    } catch {
      mostrarAviso("⚠️ Error de red al crear el usuario.");
    }
  };

  const eliminarUsuarioStaff = async (id: string, nombre: string) => {
    try {
      const res = await fetch(`${API_URL}/api/admin/vendedores/${id}`, {
        method: "DELETE",
        headers: { "x-staff-token": tokenActivo },
      });
      if (res.ok) {
        mostrarAviso(`🗑️ Acceso revocado para ${nombre}.`);
        await cargarTodo(tokenActivo, "ADMIN");
      } else {
        mostrarAviso(`⚠️ ${await res.text()}`);
      }
    } catch {
      mostrarAviso("⚠️ Error de conexión al eliminar el acceso.");
    }
  };

  const despacharPedido = async (numFactura: string) => {
    try {
      const res = await fetch(`${API_URL}/api/staff/despachar/${numFactura}`, {
        method: "PUT",
        headers: { "x-staff-token": tokenActivo },
      });
      if (res.ok) {
        mostrarAviso(`🚚 Pedido ${numFactura} marcado como DESPACHADO.`);
        await cargarTodo(tokenActivo, usuarioActual?.rol || "VENDEDOR");
      } else {
        mostrarAviso(`⚠️ ${await res.text()}`);
      }
    } catch {
      mostrarAviso("⚠️ Error de conexión al despachar el pedido.");
    }
  };

  const confirmarAnulacionFactura = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!facturaAnularModal) return;
    try {
      const res = await fetch(`${API_URL}/api/staff/anular/${facturaAnularModal}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-staff-token": tokenActivo,
        },
        body: JSON.stringify({ motivo: motivoAnulacion }),
      });
      if (res.ok) {
        mostrarAviso(`❌ Factura ${facturaAnularModal} anulada y stock reintegrado.`);
        setFacturaAnularModal(null);
        setMotivoAnulacion("");
        await cargarTodo(tokenActivo, usuarioActual?.rol || "VENDEDOR");
      } else {
        mostrarAviso(`⚠️ ${await res.text()}`);
      }
    } catch {
      mostrarAviso("⚠️ Error de conexión al anular la factura.");
    }
  };

  const subirComprobanteVenta = async (file: File) => {
    setSubiendoComprobante(true);
    try {
      const subida = await subirArchivoStorage(file, "comprobantes", tokenActivo);
      if (subida) {
        setVComprobanteUrl(subida.url);
        mostrarAviso("📎 Comprobante cargado permanentemente.");
      } else {
        mostrarAviso("⚠️ No se pudo cargar el comprobante.");
      }
    } catch {
      mostrarAviso("⚠️ Error de red al subir el comprobante.");
    } finally {
      setSubiendoComprobante(false);
    }
  };

  const agregarItemVentaAsistida = () => {
    if (!selProdId || !selTalla) return;
    setVentaItems((prev) => {
      const idx = prev.findIndex((x) => x.producto_id === selProdId && x.talla === selTalla);
      if (idx > -1) {
        const copia = [...prev];
        copia[idx] = { ...copia[idx], cantidad: copia[idx].cantidad + selCant };
        return copia;
      }
      return [...prev, { producto_id: selProdId, talla: selTalla, cantidad: selCant }];
    });
    setSelCant(1);
  };

  const registrarVentaAsistida = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ventaItems.length === 0) {
      mostrarAviso("⚠️ Agrega al menos una prenda a la venta.");
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/orden`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-staff-token": tokenActivo,
        },
        body: JSON.stringify({
          items: ventaItems,
          cliente_nombre: vClienteNombre,
          cliente_whatsapp: vClienteWa,
          pais: vPais,
          departamento: vDepto,
          ciudad: vCiudad,
          direccion_envio: vDireccion,
          tipo_entrega: vTipoEntrega,
          fecha_entrega_programada: vFechaEntrega,
          canal: "WHATSAPP_STAFF",
          metodo_pago: vMetodoPago,
          comprobante_url: vComprobanteUrl || null,
          es_combo_outfit: ventaItems.reduce((a, b) => a + b.cantidad, 0) >= 2,
        }),
      });

      if (res.ok) {
        const fac: FacturaAutomatica = await res.json();
        mostrarAviso(
          `👑 Factura ${fac.numero_factura} generada por $${fac.total_pagado_cop.toLocaleString("es-CO")} COP.`
        );
        setVentaItems([]);
        setVClienteNombre("");
        setVClienteWa("");
        setVDireccion("");
        setVComprobanteUrl("");
        await cargarTodo(tokenActivo, usuarioActual?.rol || "VENDEDOR");
      } else {
        mostrarAviso(`⚠️ ${await res.text()}`);
      }
    } catch {
      mostrarAviso("⚠️ Error de conexión al emitir la factura.");
    }
  };

  const subirMediaColeccion = async (file: File) => {
    try {
      const subida = await subirArchivoStorage(file, "coleccion", tokenActivo);
      if (subida && coleccion) {
        setColeccion({ ...coleccion, media_url: subida.url, media_tipo: subida.tipo });
        mostrarAviso("✅ Banner multimedia guardado. Pulsa 'Guardar Colección' para publicar.");
      } else {
        mostrarAviso("⚠️ No se pudo subir el archivo multimedia.");
      }
    } catch {
      mostrarAviso("⚠️ Error de red al subir el banner.");
    }
  };

  const guardarColeccion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coleccion) return;
    const payload: NuevaColeccionConfig = {
      ...coleccion,
      etiquetas: etiquetasTexto
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    };
    try {
      const res = await fetch(`${API_URL}/api/admin/coleccion`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-staff-token": tokenActivo,
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        mostrarAviso("🔥 Banner de Nueva Colección actualizado.");
        await cargarTodo(tokenActivo, "ADMIN");
      } else {
        mostrarAviso(`⚠️ ${await res.text()}`);
      }
    } catch {
      mostrarAviso("⚠️ Error de red al guardar la colección.");
    }
  };

  const guardarReglaDescuento = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reglaDescuento) return;
    try {
      const res = await fetch(`${API_URL}/api/admin/regla-descuento`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-staff-token": tokenActivo,
        },
        body: JSON.stringify(reglaDescuento),
      });
      if (res.ok) {
        mostrarAviso("🎁 Reglas de descuentos y cupones actualizadas.");
        await cargarTodo(tokenActivo, "ADMIN");
      } else {
        mostrarAviso(`⚠️ ${await res.text()}`);
      }
    } catch {
      mostrarAviso("⚠️ Error de red al guardar las promociones.");
    }
  };

  if (!usuarioActual) {
    return (
      <div className="min-h-screen bg-[#09090B] text-white flex items-center justify-center p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            autenticarToken(tokenInput);
          }}
          className="bg-[#121216] border border-purple-500/40 rounded-2xl max-w-md w-full p-7 sm:p-9 space-y-5 shadow-2xl"
        >
          <div className="text-center space-y-2">
            <span className="text-4xl block">👑</span>
            <h1 className="text-2xl font-black uppercase italic">
              URBAN <span className="text-purple-500">STREET</span> STAFF
            </h1>
            <p className="text-xs text-zinc-400">
              Acceso exclusivo para Administradores y Asesores de Venta
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400 block">
              Clave de Acceso (Token Staff)
            </label>
            <input
              type="password"
              required
              placeholder="Ingresa tu clave de acceso..."
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-700 focus:border-purple-500 rounded-xl px-4 py-3 text-sm"
            />
          </div>

          {errorLogin && (
            <p className="bg-rose-950/70 border border-rose-500/50 text-rose-300 text-xs p-3 rounded-xl font-bold">
              ⚠️ {errorLogin}
            </p>
          )}

          <button
            type="submit"
            disabled={cargandoLogin}
            className="w-full bg-purple-600 hover:bg-purple-500 text-white font-extrabold uppercase text-xs py-3.5 rounded-xl transition shadow-lg shadow-purple-700/30"
          >
            {cargandoLogin ? "Verificando credenciales..." : "Ingresar al Panel →"}
          </button>

          <div className="text-center pt-2">
            <a href="/" className="text-xs text-zinc-500 hover:text-purple-400 underline">
              ← Volver a la tienda pública
            </a>
          </div>
        </form>
      </div>
    );
  }

  const esAdmin = usuarioActual.rol === "ADMIN";
  const productoSeleccionadoVenta = productos.find((p) => p.id === selProdId);

  const pedidosFiltrados = pedidos.filter((f) => {
    const matchEstado =
      filtroPedidos === "TODOS" ||
      (filtroPedidos === "PENDIENTE_DESPACHO" && !f.despachado && f.estado_pago !== "ANULADA") ||
      (filtroPedidos === "DESPACHADOS" && f.despachado) ||
      (filtroPedidos === "ANULADOS" && f.estado_pago === "ANULADA");
    const q = busquedaPedido.toLowerCase();
    const matchTexto =
      !q ||
      f.numero_factura.toLowerCase().includes(q) ||
      f.cliente_nombre.toLowerCase().includes(q) ||
      f.cliente_whatsapp.includes(q) ||
      f.ciudad.toLowerCase().includes(q);
    return matchEstado && matchTexto;
  });

  const clientesConMetricas = clientesLista.map((cli) => {
    const telNorm = normalizarTelefono(cli.whatsapp);
    const comprasValidas = pedidos.filter(
      (f) =>
        f.estado_pago !== "ANULADA" &&
        ((telNorm && normalizarTelefono(f.cliente_whatsapp) === telNorm) ||
          f.cliente_nombre.trim().toLowerCase() === cli.nombre.trim().toLowerCase())
    );
    const totalCompras = comprasValidas.length;
    const totalInvertido = comprasValidas.reduce((acc, f) => acc + f.total_pagado_cop, 0);
    const totalPrendas = comprasValidas.reduce(
      (acc, f) => acc + f.items.reduce((s, it) => s + it.cantidad, 0),
      0
    );
    const ultimaCompra = comprasValidas[0]?.fecha_emision || "Sin compras aún";
    const nivel: "VIP" | "FRECUENTE" | "NUEVO" =
      totalCompras >= 4 ? "VIP" : totalCompras >= 2 ? "FRECUENTE" : "NUEVO";

    return {
      ...cli,
      totalCompras,
      totalInvertido,
      totalPrendas,
      ultimaCompra,
      nivel,
    };
  });

  const clientesFiltrados = clientesConMetricas.filter((c) => {
    const okNivel = filtroNivelCliente === "TODOS" || c.nivel === filtroNivelCliente;
    const q = busquedaCliente.toLowerCase();
    const okBusq =
      !q ||
      c.nombre.toLowerCase().includes(q) ||
      c.whatsapp.includes(q) ||
      c.ciudad.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q);
    return okNivel && okBusq;
  });

  const tabsDisponibles = esAdmin
    ? [
        { id: "dashboard", label: "📊 Dashboard" },
        { id: "pedidos", label: `📦 Pedidos (${pedidos.length})` },
        { id: "venta_asistida", label: "🛍️ Venta WhatsApp" },
        { id: "clientes", label: `👤 Clientes (${clientesLista.length})` },
        { id: "catalogo", label: `👕 Catálogo (${productos.length})` },
        { id: "coleccion", label: "🔥 Colección & Promos" },
        { id: "staff", label: `👥 Equipo (${staffLista.length})` },
        { id: "postulaciones", label: `💼 CVs (${postulaciones.length})` },
      ]
    : [
        { id: "venta_asistida", label: "🛍️ Registrar Venta" },
        { id: "clientes", label: `👤 Clientes (${clientesLista.length})` },
        { id: "pedidos", label: `📦 Pedidos (${pedidos.length})` },
        { id: "mis_ventas", label: "💰 Mis Ventas" },
      ];

  const tallasFormKeys = Object.keys(tallasForm);

  return (
    <div className="min-h-screen bg-[#09090B] text-white">
      {aviso && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-[#141418] border border-purple-500 text-purple-200 px-5 py-3 rounded-full shadow-2xl text-xs font-bold flex items-center gap-3 max-w-[92vw]">
          <span>{aviso}</span>
          <button onClick={() => setAviso(null)}>✕</button>
        </div>
      )}

      <header className="sticky top-0 z-40 bg-[#09090B]/95 backdrop-blur border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-2xl">👑</span>
            <div>
              <h1 className="text-base sm:text-lg font-black uppercase italic">
                URBAN <span className="text-purple-500">STREET</span> • PANEL {usuarioActual.rol}
              </h1>
              <p className="text-[11px] text-zinc-400">
                Sesión activa: <strong className="text-white">{usuarioActual.nombre}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => cargarTodo(tokenActivo, usuarioActual.rol)}
              disabled={sincronizando}
              className="bg-zinc-900 hover:bg-zinc-800 border border-purple-500/40 text-purple-300 text-xs font-bold uppercase px-3 py-2 rounded-lg transition"
            >
              {sincronizando ? "⏳ Actualizando..." : "🔄 Sincronizar"}
            </button>
            <a
              href="/"
              className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold uppercase px-3 py-2 rounded-lg"
            >
              Ver Tienda
            </a>
            <button
              onClick={cerrarSesion}
              className="bg-rose-600/20 hover:bg-rose-600 border border-rose-500/50 text-rose-200 hover:text-white text-xs font-bold uppercase px-3 py-2 rounded-lg transition"
            >
              Salir
            </button>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-3 flex gap-2 overflow-x-auto">
          {tabsDisponibles.map((t) => (
            <button
              key={t.id}
              onClick={() => setTabActiva(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold uppercase whitespace-nowrap transition ${
                tabActiva === t.id
                  ? "bg-purple-600 text-white shadow-lg shadow-purple-700/30"
                  : "bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* DASHBOARD ADMIN */}
        {tabActiva === "dashboard" && esAdmin && dashboard && (
          <div className="space-y-6">
            <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1">
                <span className="text-[10px] font-black uppercase tracking-widest text-purple-400">
                  Reporte Financiero y Operativo
                </span>
                <h2 className="text-xl font-black uppercase">{dashboard.rango_aplicado}</h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: "todo", label: "Todo" },
                  { id: "dia", label: "Hoy" },
                  { id: "semana", label: "7 Días" },
                  { id: "mes", label: "30 Días" },
                  { id: "anual", label: "Año" },
                ].map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setFechaIniDash("");
                      setFechaFinDash("");
                      setPeriodoDash(p.id);
                      cargarTodo(tokenActivo, "ADMIN", p.id, "", "");
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase ${
                      periodoDash === p.id && !fechaIniDash
                        ? "bg-purple-600 text-white"
                        : "bg-zinc-900 text-zinc-400 border border-zinc-800"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
                <input
                  type="date"
                  value={fechaIniDash}
                  onChange={(e) => setFechaIniDash(e.target.value)}
                  className="bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs"
                />
                <input
                  type="date"
                  value={fechaFinDash}
                  onChange={(e) => setFechaFinDash(e.target.value)}
                  className="bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs"
                />
                <button
                  onClick={() =>
                    cargarTodo(tokenActivo, "ADMIN", periodoDash, fechaIniDash, fechaFinDash)
                  }
                  className="bg-purple-600 hover:bg-purple-500 text-xs font-extrabold uppercase px-3 py-1.5 rounded-lg"
                >
                  Filtrar
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#121216] border border-purple-500/40 rounded-2xl p-5">
                <span className="text-[11px] font-bold text-zinc-400 uppercase">
                  Ingresos Confirmados
                </span>
                <p className="text-2xl sm:text-3xl font-black text-purple-400 mt-1">
                  ${dashboard.total_ingresos_cop.toLocaleString("es-CO")}
                </p>
                <span className="text-[11px] text-emerald-400 font-bold">
                  {dashboard.facturas_pagadas} facturas cerradas
                </span>
              </div>

              <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-5">
                <span className="text-[11px] font-bold text-zinc-400 uppercase">Ticket Promedio</span>
                <p className="text-2xl sm:text-3xl font-black text-white mt-1">
                  ${dashboard.ticket_promedio_cop.toLocaleString("es-CO")}
                </p>
                <span className="text-[11px] text-zinc-400">
                  {dashboard.prendas_vendidas} prendas vendidas
                </span>
              </div>

              <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-5">
                <span className="text-[11px] font-bold text-zinc-400 uppercase">Pendientes Pago</span>
                <p className="text-2xl sm:text-3xl font-black text-amber-400 mt-1">
                  {dashboard.facturas_pendientes}
                </p>
                <span className="text-[11px] text-zinc-400">En validación Wompi</span>
              </div>

              <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-5">
                <span className="text-[11px] font-bold text-zinc-400 uppercase">Anuladas</span>
                <p className="text-2xl sm:text-3xl font-black text-rose-400 mt-1">
                  {dashboard.facturas_anuladas}
                </p>
                <span className="text-[11px] text-zinc-400">
                  ${dashboard.total_anulado_cop.toLocaleString("es-CO")} COP
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              {[
                { titulo: "🏆 Ventas por Asesor / Canal", items: dashboard.por_vendedor },
                { titulo: "🔥 Prendas Más Vendidas", items: dashboard.prendas_top },
                { titulo: "📏 Tallas Más Pedidas", items: dashboard.tallas_top },
              ].map((bloque) => (
                <div
                  key={bloque.titulo}
                  className="bg-[#121216] border border-zinc-800 rounded-2xl p-5 space-y-3"
                >
                  <h3 className="font-black uppercase text-purple-300">{bloque.titulo}</h3>
                  {bloque.items.length === 0 ? (
                    <p className="text-zinc-500">Sin datos en este período.</p>
                  ) : (
                    bloque.items.slice(0, 6).map((it) => (
                      <div
                        key={it.etiqueta}
                        className="flex justify-between border-b border-zinc-800/80 pb-1.5"
                      >
                        <span className="font-bold truncate pr-2">
                          {it.etiqueta} ({it.cantidad})
                        </span>
                        <span className="text-purple-400 font-black shrink-0">
                          ${it.ingresos_cop.toLocaleString("es-CO")}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PEDIDOS */}
        {tabActiva === "pedidos" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {(["TODOS", "PENDIENTE_DESPACHO", "DESPACHADOS", "ANULADOS"] as const).map(
                  (est) => (
                    <button
                      key={est}
                      onClick={() => setFiltroPedidos(est)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold uppercase ${
                        filtroPedidos === est
                          ? "bg-purple-600 text-white"
                          : "bg-zinc-900 text-zinc-400 border border-zinc-800"
                      }`}
                    >
                      {est.replace("_", " ")}
                    </button>
                  )
                )}
              </div>
              <input
                placeholder="🔍 Buscar factura, cliente, WhatsApp o ciudad..."
                value={busquedaPedido}
                onChange={(e) => setBusquedaPedido(e.target.value)}
                className="w-full sm:w-80 bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2 text-xs"
              />
            </div>

            <div className="space-y-3">
              {pedidosFiltrados.length === 0 ? (
                <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-10 text-center text-sm text-zinc-500">
                  No hay pedidos que coincidan con el filtro actual.
                </div>
              ) : (
                pedidosFiltrados.map((f) => (
                  <div
                    key={f.numero_factura}
                    className="bg-[#121216] border border-zinc-800 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="bg-purple-600 text-white font-black px-2.5 py-0.5 rounded">
                          {f.numero_factura}
                        </span>
                        <span className="text-zinc-400">{f.fecha_emision}</span>
                        <span
                          className={`font-black px-2 py-0.5 rounded ${
                            f.estado_pago === "ANULADA"
                              ? "bg-rose-600/30 text-rose-300"
                              : f.estado_pago.includes("PENDIENTE")
                              ? "bg-amber-500/20 text-amber-300"
                              : "bg-emerald-600/20 text-emerald-300"
                          }`}
                        >
                          {f.estado_pago}
                        </span>
                        <span
                          className={`font-black px-2 py-0.5 rounded ${
                            f.despachado
                              ? "bg-sky-600/20 text-sky-300"
                              : "bg-zinc-800 text-zinc-300"
                          }`}
                        >
                          {f.despachado ? "🚚 DESPACHADO" : "📦 POR DESPACHAR"}
                        </span>
                      </div>

                      <p className="text-sm font-bold">
                        {f.cliente_nombre} •{" "}
                        <a
                          href={`https://wa.me/57${f.cliente_whatsapp.replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-emerald-400 underline"
                        >
                          {f.cliente_whatsapp}
                        </a>
                      </p>
                      <p className="text-zinc-400">
                        📍 {f.direccion_envio} — <strong>{f.ciudad}</strong> ({f.tipo_entrega})
                      </p>
                      <p className="text-zinc-200 font-semibold">🛍️ {f.detalle_items}</p>
                      <p className="text-zinc-500">
                        Asesor: <strong className="text-zinc-300">{f.vendedor_nombre}</strong> •
                        Canal: {f.canal_venta}
                      </p>
                      {f.motivo_anulacion && (
                        <p className="text-rose-400 font-bold">
                          Motivo anulación ({f.anulado_por}): {f.motivo_anulacion}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3 shrink-0">
                      <div className="lg:text-right">
                        <span className="text-lg font-black text-purple-400 block">
                          ${f.total_pagado_cop.toLocaleString("es-CO")} COP
                        </span>
                        {f.comprobante_url && (
                          <a
                            href={resolverUrlMedia(f.comprobante_url)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] text-sky-400 underline font-bold"
                          >
                            📎 Ver Comprobante Adjunto
                          </a>
                        )}
                      </div>

                      {f.estado_pago !== "ANULADA" && (
                        <div className="flex gap-2">
                          {!f.despachado && (
                            <button
                              onClick={() => despacharPedido(f.numero_factura)}
                              className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold uppercase px-3 py-2 rounded-lg"
                            >
                              ✓ Despachar
                            </button>
                          )}
                          <button
                            onClick={() => setFacturaAnularModal(f.numero_factura)}
                            className="bg-rose-600/20 hover:bg-rose-600 border border-rose-500/40 text-rose-200 hover:text-white font-extrabold uppercase px-3 py-2 rounded-lg"
                          >
                            Anular
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* VENTA ASISTIDA WHATSAPP / POS */}
        {tabActiva === "venta_asistida" && (
          <form
            onSubmit={registrarVentaAsistida}
            className="bg-[#121216] border border-purple-500/40 rounded-2xl p-5 sm:p-8 max-w-3xl mx-auto space-y-5"
          >
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-purple-400">
                Facturación Directa a nombre de {usuarioActual.nombre}
              </span>
              <h2 className="text-xl font-black uppercase mt-1">
                🛍️ Registrar Venta WhatsApp / POS
              </h2>
            </div>

            {clientesLista.length > 0 && (
              <div className="bg-purple-950/30 border border-purple-500/30 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <span className="font-bold text-purple-300">👤 ¿Cliente ya registrado?</span>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const cli = clientesLista.find((c) => c.id === e.target.value);
                    if (cli) {
                      setVClienteNombre(cli.nombre);
                      setVClienteWa(cli.whatsapp);
                      if (cli.ciudad) setVCiudad(cli.ciudad);
                      if (cli.direccion) setVDireccion(cli.direccion);
                    }
                  }}
                  className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs sm:w-72"
                >
                  <option value="">-- Seleccionar cliente para autocompletar --</option>
                  {clientesLista.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} ({c.whatsapp})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 space-y-3">
              <label className="text-xs font-extrabold uppercase text-purple-300 block">
                1. Agregar prendas al pedido:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <select
                  value={selProdId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setSelProdId(pid);
                    const p = productos.find((x) => x.id === pid);
                    if (p) setSelTalla(Object.keys(p.tallas_stock)[0] || "M");
                  }}
                  className="sm:col-span-6 bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs"
                >
                  {productos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre} (${(p.precio_descuento ?? p.precio).toLocaleString("es-CO")})
                    </option>
                  ))}
                </select>

                <select
                  value={selTalla}
                  onChange={(e) => setSelTalla(e.target.value)}
                  className="sm:col-span-3 bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs"
                >
                  {Object.entries(productoSeleccionadoVenta?.tallas_stock || {}).map(([t, st]) => (
                    <option key={t} value={t}>
                      Talla {t} ({st} disp.)
                    </option>
                  ))}
                </select>

                <input
                  type="number"
                  min={1}
                  value={selCant}
                  onChange={(e) => setSelCant(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="sm:col-span-1 bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-2 text-xs text-center font-bold"
                />

                <button
                  type="button"
                  onClick={agregarItemVentaAsistida}
                  className="sm:col-span-2 bg-purple-600 hover:bg-purple-500 text-xs font-extrabold uppercase rounded-lg py-2"
                >
                  + Añadir
                </button>
              </div>

              {ventaItems.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-zinc-800 text-xs">
                  {ventaItems.map((it, idx) => {
                    const p = productos.find((x) => x.id === it.producto_id);
                    return (
                      <div
                        key={idx}
                        className="flex justify-between items-center bg-zinc-900 px-3 py-2 rounded-lg"
                      >
                        <span>
                          <strong>{p?.nombre}</strong> • Talla {it.talla} x{it.cantidad}
                        </span>
                        <button
                          type="button"
                          onClick={() => setVentaItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-rose-400 font-bold"
                        >
                          Quitar
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Nombre completo del cliente"
                value={vClienteNombre}
                onChange={(e) => setVClienteNombre(e.target.value)}
                className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 text-xs"
              />
              <input
                required
                placeholder="WhatsApp del cliente"
                value={vClienteWa}
                onChange={(e) => setVClienteWa(e.target.value)}
                className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 text-xs"
              />
              <input
                required
                placeholder="País"
                value={vPais}
                onChange={(e) => setVPais(e.target.value)}
                className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 text-xs"
              />
              <input
                required
                placeholder="Departamento"
                value={vDepto}
                onChange={(e) => setVDepto(e.target.value)}
                className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 text-xs"
              />
              <input
                required
                placeholder="Ciudad"
                value={vCiudad}
                onChange={(e) => setVCiudad(e.target.value)}
                className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 text-xs"
              />
              <input
                required
                placeholder="Dirección completa de entrega"
                value={vDireccion}
                onChange={(e) => setVDireccion(e.target.value)}
                className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={vTipoEntrega}
                onChange={(e) => setVTipoEntrega(e.target.value)}
                className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 text-xs"
              >
                <option value="Estándar Programado">🚚 Estándar Programado</option>
                <option value="Express Hoy Mismo">⚡ Express Hoy Mismo</option>
              </select>
              <input
                value={vFechaEntrega}
                onChange={(e) => setVFechaEntrega(e.target.value)}
                placeholder="Franja de entrega"
                className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 text-xs"
              />
              <select
                value={vMetodoPago}
                onChange={(e) => setVMetodoPago(e.target.value)}
                className="bg-zinc-900 border border-purple-500/60 rounded-lg px-3 py-2.5 text-xs font-bold"
              >
                <option value="TRANSFERENCIA_RECIBIDA">📲 Transferencia Nequi / Bancolombia</option>
                <option value="CONTRAENTREGA">💵 Pago Contraentrega</option>
                <option value="WOMPI">💳 Link de Pago Wompi</option>
              </select>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <span className="font-bold text-zinc-300 block">
                  Comprobante de transferencia (opcional):
                </span>
                {vComprobanteUrl && (
                  <span className="text-emerald-400 text-[11px]">✓ Archivo listo</span>
                )}
              </div>
              <input
                type="file"
                accept="image/*,.pdf"
                disabled={subiendoComprobante}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) subirComprobanteVenta(f);
                }}
                className="text-xs text-zinc-400"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-purple-600 hover:bg-purple-500 text-white font-extrabold uppercase py-3.5 rounded-xl text-xs shadow-lg shadow-purple-700/30"
            >
              ✅ Emitir Factura y Descontar Inventario
            </button>
          </form>
        )}

        {/* MÓDULO DE CLIENTES Y FIDELIZACIÓN */}
        {tabActiva === "clientes" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={registrarClienteCRM}
              className="lg:col-span-4 bg-[#121216] border border-purple-500/40 rounded-2xl p-5 sm:p-6 space-y-4 text-xs"
            >
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-purple-400">
                  Base de Datos & Fidelización
                </span>
                <h2 className="text-lg font-black uppercase mt-0.5">👤 Registrar Cliente</h2>
                <p className="text-[11px] text-zinc-400 mt-1">
                  El sistema contará automáticamente sus compras y monto acumulado por WhatsApp.
                </p>
              </div>

              <input
                required
                placeholder="Nombre completo *"
                value={cliNombre}
                onChange={(e) => setCliNombre(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5"
              />

              <input
                required
                placeholder="WhatsApp / Celular (Ej: 3113489347) *"
                value={cliWhatsapp}
                onChange={(e) => setCliWhatsapp(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5"
              />

              <input
                type="email"
                placeholder="Correo electrónico (opcional)"
                value={cliEmail}
                onChange={(e) => setCliEmail(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5"
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="Ciudad"
                  value={cliCiudad}
                  onChange={(e) => setCliCiudad(e.target.value)}
                  className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5"
                />
                <input
                  placeholder="Talla habitual (Ej: L / 32)"
                  value={cliTallaPref}
                  onChange={(e) => setCliTallaPref(e.target.value.toUpperCase())}
                  className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5"
                />
              </div>

              <input
                placeholder="Dirección habitual de entrega"
                value={cliDireccion}
                onChange={(e) => setCliDireccion(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5"
              />

              <textarea
                rows={2}
                placeholder="Notas de estilo, prendas favoritas o cumpleaños..."
                value={cliNotas}
                onChange={(e) => setCliNotas(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
              />

              <button
                type="submit"
                disabled={guardandoCliente}
                className="w-full bg-purple-600 hover:bg-purple-500 text-white font-extrabold uppercase py-3 rounded-xl"
              >
                {guardandoCliente ? "Guardando..." : "Guardar Cliente en Fidelización →"}
              </button>

              <button
                type="button"
                onClick={importarClientesDesdePedidos}
                className="w-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-purple-300 font-bold uppercase py-2.5 rounded-xl text-[11px]"
              >
                📥 Importar compradores de facturas
              </button>
            </form>

            <div className="lg:col-span-8 space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-4">
                  <span className="text-[10px] font-bold uppercase text-zinc-400">
                    Total Clientes
                  </span>
                  <p className="text-2xl font-black text-white mt-0.5">
                    {clientesConMetricas.length}
                  </p>
                </div>
                <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-4">
                  <span className="text-[10px] font-bold uppercase text-emerald-400">
                    Frecuentes (2+ compras)
                  </span>
                  <p className="text-2xl font-black text-emerald-400 mt-0.5">
                    {clientesConMetricas.filter((c) => c.nivel === "FRECUENTE").length}
                  </p>
                </div>
                <div className="bg-[#121216] border border-purple-500/40 rounded-2xl p-4">
                  <span className="text-[10px] font-bold uppercase text-purple-400">
                    VIP Club (4+ compras)
                  </span>
                  <p className="text-2xl font-black text-purple-400 mt-0.5">
                    {clientesConMetricas.filter((c) => c.nivel === "VIP").length}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(["TODOS", "VIP", "FRECUENTE", "NUEVO"] as const).map((niv) => (
                    <button
                      key={niv}
                      onClick={() => setFiltroNivelCliente(niv)}
                      className={`px-3 py-1.5 rounded-lg font-extrabold uppercase text-[11px] ${
                        filtroNivelCliente === niv
                          ? "bg-purple-600 text-white"
                          : "bg-zinc-900 text-zinc-400 border border-zinc-800"
                      }`}
                    >
                      {niv}
                    </button>
                  ))}
                </div>
                <input
                  placeholder="🔍 Buscar cliente por nombre, WhatsApp o ciudad..."
                  value={busquedaCliente}
                  onChange={(e) => setBusquedaCliente(e.target.value)}
                  className="w-full sm:w-72 bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2"
                />
              </div>

              {clientesFiltrados.length === 0 ? (
                <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-10 text-center text-zinc-500">
                  No hay clientes registrados con ese criterio. Registra uno nuevo o importa tus
                  compradores desde las facturas.
                </div>
              ) : (
                <div className="space-y-3">
                  {clientesFiltrados.map((c) => (
                    <div
                      key={c.id}
                      className="bg-[#121216] border border-zinc-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded font-black text-[10px] uppercase ${
                              c.nivel === "VIP"
                                ? "bg-purple-600 text-white"
                                : c.nivel === "FRECUENTE"
                                ? "bg-emerald-600/20 text-emerald-300 border border-emerald-500/40"
                                : "bg-zinc-800 text-zinc-300"
                            }`}
                          >
                            {c.nivel === "VIP"
                              ? "👑 VIP CLUB"
                              : c.nivel === "FRECUENTE"
                              ? "⭐ FRECUENTE"
                              : "🆕 NUEVO"}
                          </span>
                          <span className="text-zinc-500 font-mono">{c.id}</span>
                          {c.talla_preferida && (
                            <span className="bg-zinc-900 border border-zinc-700 px-2 py-0.5 rounded text-[10px] font-bold text-purple-300">
                              Talla: {c.talla_preferida}
                            </span>
                          )}
                        </div>

                        <h3 className="text-sm font-black">{c.nombre}</h3>
                        <p className="text-zinc-400">
                          📱{" "}
                          <a
                            href={`https://wa.me/57${c.whatsapp.replace(/\D/g, "")}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-emerald-400 underline font-bold"
                          >
                            {c.whatsapp}
                          </a>{" "}
                          • 📍 {c.ciudad}
                          {c.email ? ` • ✉️ ${c.email}` : ""}
                        </p>
                        {c.direccion && <p className="text-zinc-500">🏠 {c.direccion}</p>}
                        {c.notas && <p className="text-zinc-300 italic">📝 {c.notas}</p>}
                        <p className="text-[10px] text-zinc-500">
                          Registrado por {c.registrado_por} ({c.fecha_registro}) • Última compra:{" "}
                          <strong className="text-zinc-300">{c.ultimaCompra}</strong>
                        </p>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-zinc-800">
                        <div className="sm:text-right">
                          <span className="text-base font-black text-purple-400 block">
                            {c.totalCompras} {c.totalCompras === 1 ? "compra" : "compras"}
                          </span>
                          <span className="text-[11px] font-bold text-emerald-400 block">
                            ${c.totalInvertido.toLocaleString("es-CO")} COP ({c.totalPrendas}{" "}
                            prendas)
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setVClienteNombre(c.nombre);
                            setVClienteWa(c.whatsapp);
                            if (c.ciudad) setVCiudad(c.ciudad);
                            if (c.direccion) setVDireccion(c.direccion);
                            setTabActiva("venta_asistida");
                            mostrarAviso(`🛍️ Datos de ${c.nombre} cargados en Venta WhatsApp.`);
                          }}
                          className="bg-purple-600/20 hover:bg-purple-600 border border-purple-500/40 text-purple-200 hover:text-white font-extrabold uppercase px-3 py-1.5 rounded-lg text-[10px] transition"
                        >
                          + Registrar Venta
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* MIS VENTAS VENDEDOR */}
        {tabActiva === "mis_ventas" && misVentas && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-[#121216] border border-purple-500/40 rounded-2xl p-5">
                <span className="text-xs text-zinc-400 uppercase font-bold">Total Vendido</span>
                <p className="text-2xl font-black text-purple-400 mt-1">
                  ${misVentas.total_vendido_cop.toLocaleString("es-CO")} COP
                </p>
              </div>
              <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-5">
                <span className="text-xs text-zinc-400 uppercase font-bold">Ventas Cerradas</span>
                <p className="text-2xl font-black text-emerald-400 mt-1">
                  {misVentas.ventas_realizadas}
                </p>
              </div>
              <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-5">
                <span className="text-xs text-zinc-400 uppercase font-bold">
                  Prendas Colocadas
                </span>
                <p className="text-2xl font-black text-white mt-1">{misVentas.prendas_vendidas}</p>
              </div>
            </div>
          </div>
        )}

        {/* CATÁLOGO ADMIN (COLORES + COLOR PERSONALIZADO + TALLAS POR GÉNERO/PRENDA + STOCK POR COLOR, TALLA Y TOTAL) */}
        {tabActiva === "catalogo" && esAdmin && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={crearProducto}
              className="lg:col-span-5 bg-[#121216] border border-purple-500/40 rounded-2xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-black uppercase text-purple-400">
                  ➕ Publicar Nueva Prenda
                </h2>
                <span className="bg-purple-600/20 border border-purple-500/40 text-purple-300 text-[10px] font-black uppercase px-2.5 py-1 rounded-full">
                  Total: {totalUnidadesNuevaPrenda} unid.
                </span>
              </div>

              <input
                required
                placeholder="Nombre de la prenda (Ej: Jean Cargo Imperial)"
                value={prodNombre}
                onChange={(e) => setProdNombre(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 text-xs"
              />

              <div>
                <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1">
                  Descripción del Producto (Material, horma, detalles)
                </label>
                <textarea
                  rows={3}
                  placeholder="Ej: Algodón 100% pesado 320gr, corte oversize, estampado en alta densidad y costuras reforzadas..."
                  value={prodDescripcion}
                  onChange={(e) => setProdDescripcion(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1">
                    Categoría
                  </label>
                  <select
                    value={prodCategoria}
                    onChange={(e) => {
                      const cat = e.target.value;
                      setProdCategoria(cat);
                      aplicarPresetTallasYGenero(cat, prodGenero);
                    }}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs"
                  >
                    <option value="Hoodies">Hoodies</option>
                    <option value="Camisas">Camisas</option>
                    <option value="Camisetas">Camisetas</option>
                    <option value="Chaquetas">Chaquetas</option>
                    <option value="Jeans">Jeans</option>
                    <option value="Cargos">Cargos / Pantalones</option>
                    <option value="Calzado">Calzado</option>
                    <option value="Outfit">Outfit</option>
                    <option value="Accesorios">Accesorios</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1">
                    Género
                  </label>
                  <select
                    value={prodGenero}
                    onChange={(e) => {
                      const gen = e.target.value;
                      setProdGenero(gen);
                      aplicarPresetTallasYGenero(prodCategoria, gen);
                    }}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs"
                  >
                    <option value="Unisex">Unisex</option>
                    <option value="Hombre">Hombre</option>
                    <option value="Mujer">Mujer</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  required
                  type="number"
                  placeholder="Precio normal COP"
                  value={prodPrecio}
                  onChange={(e) => setProdPrecio(e.target.value)}
                  className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  placeholder="Precio oferta (opcional)"
                  value={prodPrecioDesc}
                  onChange={(e) => setProdPrecioDesc(e.target.value)}
                  className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs"
                />
              </div>

              {/* Catálogo de Colores + Color Personalizado */}
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold uppercase text-purple-300">
                    🎨 Colores de la Prenda:
                  </span>
                  <span className="text-[10px] text-zinc-400">
                    {coloresForm.length} seleccionado(s)
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {CATALOGO_COLORES.map((col) => {
                    const activo = coloresForm.includes(col.nombre);
                    return (
                      <button
                        key={col.nombre}
                        type="button"
                        onClick={() => toggleColorEnFormulario(col.nombre)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                          activo
                            ? "bg-purple-600/25 border-purple-500 text-white"
                            : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white"
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                          style={{ backgroundColor: col.hex }}
                        />
                        <span>{col.nombre}</span>
                      </button>
                    );
                  })}
                </div>

                {coloresForm.some(
                  (c) => !CATALOGO_COLORES.some((base) => base.nombre === c)
                ) && (
                  <div className="flex flex-wrap gap-1.5">
                    {coloresForm
                      .filter((c) => !CATALOGO_COLORES.some((base) => base.nombre === c))
                      .map((custom) => (
                        <span
                          key={custom}
                          className="flex items-center gap-1.5 bg-purple-950/50 border border-purple-500/40 text-purple-200 px-2.5 py-1 rounded-lg text-[11px] font-bold"
                        >
                          <span
                            className="w-3 h-3 rounded-full border border-white/30"
                            style={{ backgroundColor: buscarHexColor(custom) }}
                          />
                          <span>{custom}</span>
                          <button
                            type="button"
                            onClick={() => toggleColorEnFormulario(custom)}
                            className="text-rose-400 font-black ml-0.5"
                          >
                            ✕
                          </button>
                        </span>
                      ))}
                  </div>
                )}

                <div className="pt-2 border-t border-zinc-800/80 flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <input
                    type="color"
                    value={colorPersonalizadoHex}
                    onChange={(e) => setColorPersonalizadoHex(e.target.value)}
                    title="Elige tono personalizado"
                    className="w-9 h-8 rounded cursor-pointer bg-zinc-900 border border-zinc-700 p-0.5 shrink-0"
                  />
                  <input
                    type="text"
                    placeholder="Color personalizado (Ej: Lavado Vintage, Vino)"
                    value={colorPersonalizadoNombre}
                    onChange={(e) => setColorPersonalizadoNombre(e.target.value)}
                    className="flex-1 min-w-0 bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={agregarColorPersonalizadoFormulario}
                    className="bg-zinc-800 hover:bg-purple-600 text-white font-extrabold uppercase px-3 py-1.5 rounded-lg text-[10px] shrink-0 transition"
                  >
                    + Color
                  </button>
                </div>
              </div>

              {/* Galería ilimitada de fotografías */}
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-zinc-300">
                    📸 Fotografías del producto (Sin límite):
                  </label>
                  <span className="text-[10px] font-black text-purple-400">
                    {prodImagenes.length} cargada(s)
                  </span>
                </div>

                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={subiendoMediaProd}
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      subirMultiplesImagenesProducto(e.target.files);
                      e.target.value = "";
                    }
                  }}
                  className="text-xs text-zinc-400 w-full"
                />

                {subiendoMediaProd && (
                  <p className="text-[11px] text-purple-300 font-bold animate-pulse">
                    ⏳ {progresoSubidaProd || "Subiendo fotos a Supabase Storage..."}
                  </p>
                )}

                {prodImagenes.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {prodImagenes.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="relative bg-zinc-900 border border-zinc-800 rounded-lg p-1.5 flex flex-col items-center gap-1"
                      >
                        <img
                          src={resolverUrlMedia(url)}
                          alt={`Foto ${idx + 1}`}
                          className="h-20 w-full object-contain rounded"
                        />
                        <div className="flex items-center justify-between w-full gap-1">
                          {idx === 0 ? (
                            <span className="bg-purple-600 text-[9px] font-black uppercase px-1.5 py-0.5 rounded">
                              Portada
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                const copia = [...prodImagenes];
                                const [elegida] = copia.splice(idx, 1);
                                setProdImagenes([elegida, ...copia]);
                              }}
                              className="bg-zinc-800 hover:bg-purple-600 text-[9px] font-bold px-1.5 py-0.5 rounded"
                            >
                              ★ Portada
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setProdImagenes((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="bg-rose-600/30 hover:bg-rose-600 text-rose-200 text-[9px] font-black px-1.5 py-0.5 rounded"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Tallas según género/categoría + Stock por Color, Talla y Total */}
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold uppercase text-purple-300">
                    📏 Stock por Color y Talla:
                  </span>
                  <button
                    type="button"
                    onClick={() => aplicarPresetTallasYGenero(prodCategoria, prodGenero)}
                    className="bg-zinc-800 hover:bg-purple-600 text-[10px] font-extrabold uppercase px-2.5 py-1 rounded transition"
                  >
                    ↻ Tallas {prodCategoria} ({prodGenero})
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {tallasFormKeys.map((talla) => {
                    const totalPorTalla = coloresForm.reduce(
                      (acc, c) => acc + (matrizStockForm[c]?.[talla] ?? 0),
                      0
                    );
                    return (
                      <div
                        key={talla}
                        className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1"
                      >
                        <span className="font-black text-purple-300">{talla}</span>
                        <span className="text-[10px] text-zinc-400">({totalPorTalla})</span>
                        {tallasFormKeys.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextTallas = { ...tallasForm };
                              delete nextTallas[talla];
                              const nextMatriz: Record<string, Record<string, number>> = {};
                              for (const c of coloresForm) {
                                const fila = { ...(matrizStockForm[c] || {}) };
                                delete fila[talla];
                                nextMatriz[c] = fila;
                              }
                              setTallasForm(nextTallas);
                              setMatrizStockForm(nextMatriz);
                            }}
                            className="text-rose-400 font-bold text-[10px]"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Matriz Color x Talla */}
                <div className="space-y-2.5 pt-1">
                  {coloresForm.map((color) => {
                    const subtotalColor = tallasFormKeys.reduce(
                      (acc, t) => acc + (matrizStockForm[color]?.[t] ?? 0),
                      0
                    );
                    return (
                      <div
                        key={color}
                        className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-2.5 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 font-bold text-white">
                            <span
                              className="w-3 h-3 rounded-full border border-white/30"
                              style={{ backgroundColor: buscarHexColor(color) }}
                            />
                            <span>{color}</span>
                          </div>
                          <span className="text-[11px] font-black text-emerald-400">
                            {subtotalColor} unid.
                          </span>
                        </div>

                        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                          {tallasFormKeys.map((talla) => (
                            <div
                              key={`${color}-${talla}`}
                              className="bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1 flex items-center justify-between gap-1"
                            >
                              <span className="text-[10px] font-black text-purple-300">
                                {talla}
                              </span>
                              <input
                                type="number"
                                min={0}
                                value={matrizStockForm[color]?.[talla] ?? 0}
                                onChange={(e) =>
                                  cambiarCeldaMatrizFormulario(
                                    color,
                                    talla,
                                    parseInt(e.target.value, 10) || 0
                                  )
                                }
                                className="w-11 bg-transparent text-right font-bold text-xs focus:outline-none"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-between items-center bg-purple-950/30 border border-purple-500/30 rounded-lg px-3 py-2 font-black">
                  <span className="text-purple-200 uppercase text-[11px]">
                    Stock Total de la Prenda:
                  </span>
                  <span className="text-sm text-purple-300">
                    {totalUnidadesNuevaPrenda} unidades
                  </span>
                </div>

                <div className="flex gap-1.5 pt-1">
                  <input
                    placeholder="Agregar talla extra (Ej: XXL, 38 o ÚNICA)"
                    value={nuevaTallaKey}
                    onChange={(e) => setNuevaTallaKey(e.target.value.toUpperCase())}
                    className="flex-1 bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    value={nuevaTallaCant}
                    onChange={(e) => setNuevaTallaCant(e.target.value)}
                    className="w-16 bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-xs text-center"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const tKey = nuevaTallaKey.trim();
                      if (!tKey) return;
                      const cantIni = Math.max(0, parseInt(nuevaTallaCant, 10) || 0);
                      const siguienteMatriz = { ...matrizStockForm };
                      coloresForm.forEach((col, i) => {
                        siguienteMatriz[col] = {
                          ...(siguienteMatriz[col] || {}),
                          [tKey]: i === 0 ? cantIni : 0,
                        };
                      });
                      const siguienteTallas = { ...tallasForm };
                      setMatrizStockForm(siguienteMatriz);
                      setTallasForm(
                        consolidarTallasDesdeMatriz(siguienteMatriz, [
                          ...Object.keys(siguienteTallas),
                          tKey,
                        ])
                      );
                      setNuevaTallaKey("");
                    }}
                    className="bg-zinc-800 hover:bg-zinc-700 px-3 rounded-lg font-bold"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodDrop}
                    onChange={(e) => setProdDrop(e.target.checked)}
                  />
                  <span>Drop Exclusivo</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodUltimas}
                    onChange={(e) => setProdUltimas(e.target.checked)}
                  />
                  <span>Etiqueta &quot;Últimas Unidades&quot;</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={subiendoMediaProd}
                className="w-full bg-purple-600 hover:bg-purple-500 text-white font-extrabold uppercase py-3 rounded-xl text-xs"
              >
                Publicar Prenda en Tienda ({totalUnidadesNuevaPrenda} unid.) →
              </button>
            </form>

            {/* Listado de productos publicados */}
            <div className="lg:col-span-7 space-y-4">
              {productos.map((p) => {
                const editPrecio = preciosEditando[p.id] || {
                  precio: String(p.precio),
                  oferta: p.precio_descuento ? String(p.precio_descuento) : "",
                  descripcion: p.descripcion || "",
                };
                const galeriaProd = obtenerGaleriaProducto(p);
                const stockMapProd = stockEditando[p.id] || p.tallas_stock;
                const tallasProdKeys = Object.keys(stockMapProd);
                const coloresProd = coloresEditando[p.id] || p.colores || ["Negro Carbón"];
                const matrizProd =
                  matrizEditando[p.id] ||
                  construirMatrizInicial(coloresProd, stockMapProd, p.stock_por_color_talla);
                const totalStockProd =
                  matrizEditando[p.id] || p.stock_por_color_talla
                    ? calcularStockTotalMatriz(matrizProd)
                    : calcularStockTotalPlano(stockMapProd);
                const customInput = nuevoColorProd[p.id] || { nombre: "", hex: "#9333EA" };

                return (
                  <div
                    key={p.id}
                    className="bg-[#121216] border border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap justify-between items-start gap-3">
                      <div className="flex items-center gap-3">
                        {galeriaProd[0] ? (
                          <img
                            src={resolverUrlMedia(galeriaProd[0])}
                            alt={p.nombre}
                            className="w-14 h-14 object-contain bg-zinc-950 rounded-xl border border-zinc-800"
                          />
                        ) : (
                          <div className="w-14 h-14 bg-zinc-950 rounded-xl flex items-center justify-center text-2xl">
                            🧥
                          </div>
                        )}
                        <div>
                          <span className="text-[10px] font-bold uppercase text-purple-400">
                            {p.id} • {p.categoria} • {p.genero} • {totalStockProd} unid. totales
                          </span>
                          <h3 className="text-sm font-black">{p.nombre}</h3>
                          <p className="text-zinc-300 font-bold">
                            ${(p.precio_descuento ?? p.precio).toLocaleString("es-CO")} COP
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() =>
                            actualizarProductoParcial(
                              p.id,
                              { activo: !p.activo },
                              p.activo
                                ? "Prenda ocultada de la tienda."
                                : "Prenda activada en tienda."
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg font-extrabold uppercase ${
                            p.activo
                              ? "bg-emerald-600/20 text-emerald-300"
                              : "bg-rose-600/20 text-rose-300"
                          }`}
                        >
                          {p.activo ? "● Visible" : "○ Oculto"}
                        </button>

                        <button
                          onClick={() =>
                            actualizarProductoParcial(
                              p.id,
                              { ultimas_unidades: !p.ultimas_unidades },
                              "Etiqueta de últimas unidades actualizada."
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg font-extrabold uppercase ${
                            p.ultimas_unidades
                              ? "bg-amber-500 text-black"
                              : "bg-zinc-900 text-zinc-400 border border-zinc-700"
                          }`}
                        >
                          🔥 Últimas Unid.
                        </button>

                        <button
                          onClick={() => eliminarProducto(p.id, p.nombre)}
                          className="px-2.5 py-1 rounded-lg font-extrabold uppercase bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white transition"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>

                    {/* Galería de fotos del producto */}
                    <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase text-zinc-400">
                          Galería de Fotos ({galeriaProd.length})
                        </span>
                        <label className="cursor-pointer bg-zinc-900 hover:bg-purple-600/30 border border-zinc-700 hover:border-purple-500 text-purple-300 text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-lg">
                          {subiendoExtraProdId === p.id
                            ? "⏳ Subiendo..."
                            : "+ Añadir más fotos"}
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            disabled={subiendoExtraProdId === p.id}
                            onChange={(e) => {
                              if (e.target.files && e.target.files.length > 0) {
                                agregarFotosAProductoExistente(p, e.target.files);
                                e.target.value = "";
                              }
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {galeriaProd.length > 0 && (
                        <div className="flex gap-2 overflow-x-auto pb-1">
                          {galeriaProd.map((url, idx) => (
                            <div
                              key={`${url}-${idx}`}
                              className="relative shrink-0 w-16 h-16 bg-zinc-900 border border-zinc-800 rounded-lg p-1"
                            >
                              <img
                                src={resolverUrlMedia(url)}
                                alt={`Vista ${idx + 1}`}
                                className="w-full h-full object-contain rounded"
                              />
                              <button
                                type="button"
                                onClick={() => eliminarFotoDeProductoExistente(p, url)}
                                className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center"
                              >
                                ✕
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Edición de descripción, colores, stock por color/talla y precios */}
                    <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-3">
                      <div>
                        <span className="text-[10px] text-zinc-400 block mb-1">Descripción:</span>
                        <input
                          type="text"
                          placeholder="Añade o edita la descripción de esta prenda..."
                          value={editPrecio.descripcion}
                          onChange={(e) =>
                            setPreciosEditando((prev) => ({
                              ...prev,
                              [p.id]: { ...editPrecio, descripcion: e.target.value },
                            }))
                          }
                          className="w-full bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1.5 text-xs"
                        />
                      </div>

                      {/* Colores y stock por color y talla */}
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10px] font-extrabold uppercase text-purple-300">
                            Stock por Color y Talla (Total: {totalStockProd} unid.)
                          </span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={customInput.hex}
                              onChange={(e) =>
                                setNuevoColorProd((prev) => ({
                                  ...prev,
                                  [p.id]: { ...customInput, hex: e.target.value },
                                }))
                              }
                              className="w-6 h-6 rounded bg-zinc-900 border border-zinc-700 p-0.5 cursor-pointer"
                            />
                            <input
                              type="text"
                              placeholder="Nuevo color..."
                              value={customInput.nombre}
                              onChange={(e) =>
                                setNuevoColorProd((prev) => ({
                                  ...prev,
                                  [p.id]: { ...customInput, nombre: e.target.value },
                                }))
                              }
                              className="w-28 bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={() => agregarColorPersonalizadoProducto(p)}
                              className="bg-zinc-800 hover:bg-purple-600 text-[10px] font-extrabold uppercase px-2 py-1 rounded"
                            >
                              + Color
                            </button>
                          </div>
                        </div>

                        {coloresProd.map((color) => {
                          const subColor = tallasProdKeys.reduce(
                            (acc, t) => acc + (matrizProd[color]?.[t] ?? 0),
                            0
                          );
                          return (
                            <div
                              key={color}
                              className="bg-zinc-900 border border-zinc-800 rounded-lg p-2 space-y-1.5"
                            >
                              <div className="flex items-center justify-between">
                                <span className="flex items-center gap-1.5 font-bold text-zinc-200">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full border border-white/30"
                                    style={{ backgroundColor: buscarHexColor(color) }}
                                  />
                                  {color}
                                </span>
                                <span className="text-[10px] font-black text-emerald-400">
                                  {subColor} unid.
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {tallasProdKeys.map((talla) => (
                                  <div
                                    key={`${color}-${talla}`}
                                    className="flex items-center gap-1 bg-zinc-950 border border-zinc-800 px-2 py-0.5 rounded"
                                  >
                                    <span className="font-black text-purple-300 text-[10px]">
                                      {talla}:
                                    </span>
                                    <input
                                      type="number"
                                      min={0}
                                      value={matrizProd[color]?.[talla] ?? 0}
                                      onChange={(e) =>
                                        cambiarCeldaMatrizProducto(
                                          p.id,
                                          color,
                                          talla,
                                          parseInt(e.target.value, 10) || 0,
                                          tallasProdKeys
                                        )
                                      }
                                      className="w-11 bg-transparent text-right font-bold text-[11px] focus:outline-none"
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 items-center pt-1 border-t border-zinc-800/80">
                        <div>
                          <span className="text-[10px] text-zinc-400 block">Precio COP:</span>
                          <input
                            type="number"
                            value={editPrecio.precio}
                            onChange={(e) =>
                              setPreciosEditando((prev) => ({
                                ...prev,
                                [p.id]: { ...editPrecio, precio: e.target.value },
                              }))
                            }
                            className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-xs font-bold"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-zinc-400 block">
                            Oferta COP (vacío = sin):
                          </span>
                          <input
                            type="number"
                            value={editPrecio.oferta}
                            onChange={(e) =>
                              setPreciosEditando((prev) => ({
                                ...prev,
                                [p.id]: { ...editPrecio, oferta: e.target.value },
                              }))
                            }
                            className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-xs font-bold"
                          />
                        </div>
                        <button
                          onClick={() => {
                            const pr = parseInt(editPrecio.precio, 10) || p.precio;
                            const of = editPrecio.oferta.trim()
                              ? parseInt(editPrecio.oferta, 10)
                              : null;
                            const tallasActualizadas =
                              stockEditando[p.id] ||
                              consolidarTallasDesdeMatriz(matrizProd, tallasProdKeys);
                            actualizarProductoParcial(
                              p.id,
                              {
                                tallas_stock: tallasActualizadas,
                                colores: coloresProd,
                                stock_por_color_talla: matrizProd,
                                precio: pr,
                                precio_descuento: of,
                                descripcion: editPrecio.descripcion,
                              },
                              `✅ Cambios guardados para ${p.nombre} (${totalStockProd} unid.).`
                            );
                          }}
                          className="col-span-2 sm:col-span-1 bg-purple-600/30 hover:bg-purple-600 border border-purple-500/40 text-purple-200 hover:text-white font-extrabold uppercase px-3 py-2 rounded-lg transition self-end"
                        >
                          Guardar Cambios
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* COLECCIÓN Y PROMOS */}
        {tabActiva === "coleccion" && esAdmin && coleccion && reglaDescuento && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={guardarColeccion}
              className="bg-[#121216] border border-zinc-800 rounded-2xl p-6 space-y-4 text-xs"
            >
              <h2 className="text-lg font-black uppercase text-purple-400">
                🔥 Banner Nueva Colección
              </h2>
              <input
                value={coleccion.titulo}
                onChange={(e) => setColeccion({ ...coleccion, titulo: e.target.value })}
                placeholder="Título principal"
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
              />
              <input
                value={coleccion.subtitulo}
                onChange={(e) => setColeccion({ ...coleccion, subtitulo: e.target.value })}
                placeholder="Subtítulo"
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
              />
              <textarea
                rows={3}
                value={coleccion.descripcion}
                onChange={(e) => setColeccion({ ...coleccion, descripcion: e.target.value })}
                placeholder="Descripción de la colección"
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
              />
              <input
                value={etiquetasTexto}
                onChange={(e) => setEtiquetasTexto(e.target.value)}
                placeholder="Etiquetas separadas por coma"
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
              />
              <div>
                <label className="font-bold text-zinc-400 block mb-1">
                  Imagen o Video del Banner:
                </label>
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) subirMediaColeccion(f);
                  }}
                />
              </div>
              <label className="flex items-center gap-2 font-bold">
                <input
                  type="checkbox"
                  checked={coleccion.activa}
                  onChange={(e) => setColeccion({ ...coleccion, activa: e.target.checked })}
                />
                <span>Mostrar sección Nueva Colección en portada</span>
              </label>
              <button
                type="submit"
                className="w-full bg-purple-600 hover:bg-purple-500 font-extrabold uppercase py-3 rounded-xl"
              >
                Guardar Colección
              </button>
            </form>

            <form
              onSubmit={guardarReglaDescuento}
              className="bg-[#121216] border border-zinc-800 rounded-2xl p-6 space-y-4 text-xs"
            >
              <h2 className="text-lg font-black uppercase text-emerald-400">
                🎁 Cupones, Combos y Envío Gratis
              </h2>
              <label className="flex items-center gap-2 font-bold">
                <input
                  type="checkbox"
                  checked={reglaDescuento.activa}
                  onChange={(e) => setReglaDescuento({ ...reglaDescuento, activa: e.target.checked })}
                />
                <span>Promoción global activa</span>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-zinc-400 block mb-1">Tipo descuento</label>
                  <select
                    value={reglaDescuento.tipo_descuento}
                    onChange={(e) =>
                      setReglaDescuento({ ...reglaDescuento, tipo_descuento: e.target.value })
                    }
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
                  >
                    <option value="PORCENTAJE">Porcentaje (%)</option>
                    <option value="MONTO_FIJO">Monto Fijo (COP)</option>
                  </select>
                </div>
                <div>
                  <label className="text-zinc-400 block mb-1">Valor (% o COP)</label>
                  <input
                    type="number"
                    value={reglaDescuento.valor_descuento}
                    onChange={(e) =>
                      setReglaDescuento({
                        ...reglaDescuento,
                        valor_descuento: Number(e.target.value),
                      })
                    }
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="text-zinc-400 block mb-1">Mínimo prendas combo</label>
                  <input
                    type="number"
                    value={reglaDescuento.cantidad_minima_prendas}
                    onChange={(e) =>
                      setReglaDescuento({
                        ...reglaDescuento,
                        cantidad_minima_prendas: Number(e.target.value),
                      })
                    }
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="text-zinc-400 block mb-1">Envío gratis desde (COP)</label>
                  <input
                    type="number"
                    value={reglaDescuento.envio_gratis_desde_cop}
                    onChange={(e) =>
                      setReglaDescuento({
                        ...reglaDescuento,
                        envio_gratis_desde_cop: Number(e.target.value),
                      })
                    }
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
                  />
                </div>
              </div>
              <input
                value={reglaDescuento.codigo_cupon}
                onChange={(e) =>
                  setReglaDescuento({ ...reglaDescuento, codigo_cupon: e.target.value.toUpperCase() })
                }
                placeholder="Código cupón (Ej: URBANVIP)"
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 uppercase font-bold"
              />
              <input
                value={reglaDescuento.mensaje_promo}
                onChange={(e) =>
                  setReglaDescuento({ ...reglaDescuento, mensaje_promo: e.target.value })
                }
                placeholder="Mensaje promocional"
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
              />
              <button
                type="submit"
                className="w-full bg-emerald-600 hover:bg-emerald-500 font-extrabold uppercase py-3 rounded-xl"
              >
                Guardar Reglas Promocionales
              </button>
            </form>
          </div>
        )}

        {/* EQUIPO STAFF */}
        {tabActiva === "staff" && esAdmin && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={crearUsuarioStaff}
              className="lg:col-span-5 bg-[#121216] border border-purple-500/40 rounded-2xl p-6 space-y-4 text-xs"
            >
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-purple-400">
                  Control de Accesos
                </span>
                <h2 className="text-lg font-black uppercase mt-0.5">
                  ➕ Crear Administrador o Vendedor
                </h2>
              </div>

              <div>
                <label className="text-zinc-400 font-bold block mb-1">
                  Nombre completo del integrante:
                </label>
                <input
                  required
                  placeholder="Ej: Laura Gómez"
                  value={staffNombre}
                  onChange={(e) => setStaffNombre(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5"
                />
              </div>

              <div>
                <label className="text-zinc-400 font-bold block mb-1">Rol asignado:</label>
                <select
                  value={staffRol}
                  onChange={(e) => setStaffRol(e.target.value as "VENDEDOR" | "ADMIN")}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 font-bold"
                >
                  <option value="VENDEDOR">
                    🛍️ VENDEDOR (Ventas WhatsApp, Clientes, Pedidos y Mis Ventas)
                  </option>
                  <option value="ADMIN">
                    👑 ADMINISTRADOR (Acceso Total, Catálogo, Dashboard y Equipo)
                  </option>
                </select>
              </div>

              <div>
                <label className="text-zinc-400 font-bold block mb-1">
                  Clave / Token de acceso personal:
                </label>
                <input
                  required
                  placeholder="Ej: ADMIN-LAURA-2026 o VENDEDOR-02"
                  value={staffToken}
                  onChange={(e) => setStaffToken(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 font-mono"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-purple-600 hover:bg-purple-500 text-white font-extrabold uppercase py-3 rounded-xl"
              >
                Guardar Nuevo Perfil Staff →
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {staffLista.map((u) => (
                <div
                  key={u.id}
                  className="bg-[#121216] border border-zinc-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded font-black text-[10px] uppercase ${
                          u.rol === "ADMIN"
                            ? "bg-purple-600 text-white"
                            : "bg-emerald-600/20 text-emerald-300 border border-emerald-500/40"
                        }`}
                      >
                        {u.rol === "ADMIN" ? "👑 ADMINISTRADOR" : "🛍️ VENDEDOR"}
                      </span>
                      <span className="text-zinc-500 font-mono">{u.id}</span>
                    </div>
                    <h3 className="text-sm font-black mt-1">{u.nombre}</h3>
                    <p className="text-zinc-400 font-mono mt-0.5">
                      Clave: <strong className="text-zinc-200">{u.token_acceso}</strong>
                    </p>
                  </div>

                  {u.id !== "STF-001" && (
                    <button
                      onClick={() => eliminarUsuarioStaff(u.id, u.nombre)}
                      className="bg-rose-600/20 hover:bg-rose-600 border border-rose-500/40 text-rose-200 hover:text-white font-extrabold uppercase px-3 py-2 rounded-lg transition"
                    >
                      Eliminar Acceso
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* POSTULACIONES CVS */}
        {tabActiva === "postulaciones" && esAdmin && (
          <div className="space-y-3 text-xs">
            {postulaciones.length === 0 ? (
              <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-10 text-center text-zinc-500">
                Aún no hay hojas de vida recibidas.
              </div>
            ) : (
              postulaciones.map((cv) => (
                <div
                  key={cv.id}
                  className="bg-[#121216] border border-zinc-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <span className="text-purple-400 font-black">{cv.id}</span> •{" "}
                    <span className="text-zinc-400">{cv.fecha}</span>
                    <h3 className="text-sm font-black mt-0.5">{cv.nombre_completo}</h3>
                    <p className="text-zinc-400">
                      📍 {cv.ciudad} • WhatsApp: {cv.whatsapp}
                    </p>
                  </div>
                  <a
                    href={resolverUrlMedia(cv.cv_url)}
                    target="_blank"
                    rel="noreferrer"
                    className="bg-purple-600 hover:bg-purple-500 text-white font-extrabold uppercase px-4 py-2 rounded-lg"
                  >
                    📄 Abrir CV ({cv.nombre_archivo})
                  </a>
                </div>
              ))
            )}
          </div>
        )}
      </main>

      {facturaAnularModal && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <form
            onSubmit={confirmarAnulacionFactura}
            className="bg-[#141418] border border-rose-500/50 rounded-2xl max-w-md w-full p-6 space-y-4 text-xs"
          >
            <h3 className="text-base font-black uppercase text-rose-400">
              Anular Factura {facturaAnularModal}
            </h3>
            <p className="text-zinc-400">
              Al anular esta factura, las prendas volverán automáticamente al inventario disponible.
            </p>
            <textarea
              required
              rows={3}
              placeholder="Escribe el motivo de anulación..."
              value={motivoAnulacion}
              onChange={(e) => setMotivoAnulacion(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-3"
            />
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setFacturaAnularModal(null)}
                className="bg-zinc-800 px-4 py-2 rounded-lg font-bold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="bg-rose-600 px-4 py-2 rounded-lg font-extrabold uppercase"
              >
                Confirmar Anulación
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}