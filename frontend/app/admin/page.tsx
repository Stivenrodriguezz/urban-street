"use client";

import React, { useState } from "react";

interface Producto {
  id: string;
  nombre: string;
  categoria: string;
  genero: string;
  precio: number;
  precio_descuento: number | null;
  es_drop_exclusivo: boolean;
  activo: boolean;
  ultimas_unidades: boolean;
  tallas_stock: Record<string, number>;
  imagen_url: string;
}

interface UsuarioStaff {
  id: string;
  nombre: string;
  rol: "ADMIN" | "VENDEDOR";
  token_acceso: string;
}

interface FacturaAutomatica {
  consecutivo: number;
  numero_factura: string;
  fecha_emision: string;
  cliente_nombre: string;
  cliente_whatsapp: string;
  ciudad: string;
  departamento: string;
  direccion_envio: string;
  tipo_entrega: string;
  vendedor_nombre: string;
  metodo_pago: string;
  comprobante_url?: string | null;
  detalle_items: string;
  total_pagado_cop: number;
  estado_pago: string;
  despachado: boolean;
  motivo_anulacion?: string | null;
  anulado_por?: string | null;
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
  ventas_descuento_vs_normal: MetricaItem[];
  ventas_combo_vs_individual: MetricaItem[];
  rangos_precio: MetricaItem[];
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

interface PostulacionEmpleo {
  id: string;
  fecha: string;
  nombre_completo: string;
  ciudad: string;
  whatsapp: string;
  cv_url: string;
  nombre_archivo: string;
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

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

export default function UrbanStreetStaffPanel() {
  const [token, setToken] = useState("");
  const [usuario, setUsuario] = useState<UsuarioStaff | null>(null);
  const [errorLogin, setErrorLogin] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);

  // Estado Administrador
  const [tabAdmin, setTabAdmin] = useState<"dashboard" | "catalogo" | "coleccion" | "descuentos" | "vendedores" | "hojas_vida">("dashboard");
  const [periodo, setPeriodo] = useState("todo");
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");
  const [dashboard, setDashboard] = useState<ReporteDashboard | null>(null);
  const [adminProductos, setAdminProductos] = useState<Producto[]>([]);
  const [stockEditado, setStockEditado] = useState<Record<string, Record<string, number>>>({});
  const [staffLista, setStaffLista] = useState<UsuarioStaff[]>([]);
  const [postulaciones, setPostulaciones] = useState<PostulacionEmpleo[]>([]);

  // Form Nuevo Producto (Admin)
  const [prodNombre, setProdNombre] = useState("");
  const [prodCategoria, setProdCategoria] = useState("Hoodies");
  const [prodGenero, setProdGenero] = useState("Unisex");
  const [prodPrecio, setProdPrecio] = useState("175000");
  const [prodDescuento, setProdDescuento] = useState("");
  const [prodDrop, setProdDrop] = useState(true);
  const [prodUltimas, setProdUltimas] = useState(false);
  const [prodTallasTexto, setProdTallasTexto] = useState("S:5, M:8, L:6, XL:4");
  const [prodImagenUrl, setProdImagenUrl] = useState("");
  const [subiendoMedia, setSubiendoMedia] = useState(false);

  // Form Colección & Descuentos (Admin)
  const [coleccion, setColeccion] = useState<NuevaColeccionConfig | null>(null);
  const [reglaDesc, setReglaDesc] = useState<ReglaDescuento | null>(null);

  // Form Nuevo Vendedor (Admin)
  const [vendNombre, setVendNombre] = useState("");
  const [vendToken, setVendToken] = useState("");

  // Estado Vendedor
  const [productosVendedor, setProductosVendedor] = useState<Producto[]>([]);
  const [pedidosVendedor, setPedidosVendedor] = useState<FacturaAutomatica[]>([]);
  const [misVentas, setMisVentas] = useState<ReporteVendedorPersonal | null>(null);
  const [vProdId, setVProdId] = useState("");
  const [vTalla, setVTalla] = useState("M");
  const [vCantidad, setVCantidad] = useState(1);
  const [vClienteNombre, setVClienteNombre] = useState("");
  const [vClienteWhatsapp, setVClienteWhatsapp] = useState("");
  const [vCiudad, setVCiudad] = useState("Bogotá D.C.");
  const [vDireccion, setVDireccion] = useState("");
  const [vTipoEntrega, setVTipoEntrega] = useState("Estándar Programado");
  const [vMetodoPago, setVMetodoPago] = useState("TRANSFERENCIA_RECIBIDA");
  const [vComprobanteUrl, setVComprobanteUrl] = useState("");
  const [subiendoComprobante, setSubiendoComprobante] = useState(false);

  // Modal Ver Comprobante
  const [comprobanteModalUrl, setComprobanteModalUrl] = useState<string | null>(null);

  const notificar = (msg: string) => {
    setAviso(msg);
    setTimeout(() => setAviso(null), 5000);
  };

  const iniciarSesion = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorLogin("");
    const res = await fetch(`${API_URL}/api/staff/login`, {
      method: "POST",
      headers: { "x-staff-token": token.trim() },
    });
    if (!res.ok) {
      setErrorLogin("Clave de acceso incorrecta.");
      return;
    }
    const user: UsuarioStaff = await res.json();
    setUsuario(user);
    if (user.rol === "ADMIN") {
      await cargarTodoAdmin(token.trim(), periodo, fechaInicio, fechaFin);
    } else {
      await cargarTodoVendedor(token.trim());
    }
  };

  const cargarTodoAdmin = async (tk: string, per: string, ini: string, fin: string) => {
    const q = new URLSearchParams();
    if (ini || fin) {
      if (ini) q.set("fecha_inicio", ini);
      if (fin) q.set("fecha_fin", fin);
    } else {
      q.set("periodo", per);
    }

    const headers = { "x-staff-token": tk };
    const [rDash, rProds, rStaff, rCvs, rCol, rDesc] = await Promise.all([
      fetch(`${API_URL}/api/admin/dashboard?${q.toString()}`, { headers }),
      fetch(`${API_URL}/api/admin/productos`, { headers }),
      fetch(`${API_URL}/api/admin/vendedores`, { headers }),
      fetch(`${API_URL}/api/admin/postulaciones`, { headers }),
      fetch(`${API_URL}/api/coleccion`),
      fetch(`${API_URL}/api/regla-descuento`),
    ]);

    if (rDash.ok) setDashboard(await rDash.json());
    if (rProds.ok) {
      const lista: Producto[] = await rProds.json();
      setAdminProductos(lista);
      const mapaStocks: Record<string, Record<string, number>> = {};
      lista.forEach((p) => {
        mapaStocks[p.id] = { ...p.tallas_stock };
      });
      setStockEditado(mapaStocks);
    }
    if (rStaff.ok) setStaffLista(await rStaff.json());
    if (rCvs.ok) setPostulaciones(await rCvs.json());
    if (rCol.ok) setColeccion(await rCol.json());
    if (rDesc.ok) setReglaDesc(await rDesc.json());
  };

  const cargarTodoVendedor = async (tk: string) => {
    const headers = { "x-staff-token": tk };
    const [rProds, rPed, rMis] = await Promise.all([
      fetch(`${API_URL}/api/productos`),
      fetch(`${API_URL}/api/staff/pedidos`, { headers }),
      fetch(`${API_URL}/api/staff/mis-ventas`, { headers }),
    ]);
    if (rProds.ok) {
      const lista: Producto[] = await rProds.json();
      setProductosVendedor(lista);
      if (lista.length > 0 && !vProdId) {
        setVProdId(lista[0].id);
        const primTalla = Object.keys(lista[0].tallas_stock)[0];
        if (primTalla) setVTalla(primTalla);
      }
    }
    if (rPed.ok) setPedidosVendedor(await rPed.json());
    if (rMis.ok) setMisVentas(await rMis.json());
  };

  const subirArchivoAdmin = async (file: File, destino: "producto" | "coleccion") => {
    setSubiendoMedia(true);
    try {
      const fd = new FormData();
      fd.append("archivo", file);
      const res = await fetch(`${API_URL}/api/admin/upload`, {
        method: "POST",
        headers: { "x-staff-token": token },
        body: fd,
      });
      if (res.ok) {
        const data = await res.json();
        if (destino === "producto") {
          setProdImagenUrl(data.url);
          notificar("✅ Fotografía cargada en alta calidad.");
        } else if (coleccion) {
          setColeccion({ ...coleccion, media_url: data.url, media_tipo: data.tipo });
          notificar("✅ Media de colección cargada.");
        }
      }
    } finally {
      setSubiendoMedia(false);
    }
  };

  const crearProductoAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const tallas_stock: Record<string, number> = {};
    prodTallasTexto.split(",").forEach((par) => {
      const [t, c] = par.split(":").map((x) => x.trim());
      if (t) tallas_stock[t.toUpperCase()] = parseInt(c) || 0;
    });

    const res = await fetch(`${API_URL}/api/admin/productos`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-staff-token": token },
      body: JSON.stringify({
        nombre: prodNombre,
        categoria: prodCategoria,
        genero: prodGenero,
        precio: parseInt(prodPrecio) || 100000,
        precio_descuento: prodDescuento ? parseInt(prodDescuento) : null,
        es_drop_exclusivo: prodDrop,
        ultimas_unidades: prodUltimas,
        tallas_stock,
        imagen_url: prodImagenUrl,
      }),
    });

    if (res.ok) {
      notificar("👑 Prenda publicada en el catálogo oficial.");
      setProdNombre("");
      setProdDescuento("");
      setProdImagenUrl("");
      setProdUltimas(false);
      await cargarTodoAdmin(token, periodo, fechaInicio, fechaFin);
    }
  };

  const actualizarProductoAdmin = async (
    id: string,
    cambios: { activo?: boolean; ultimas_unidades?: boolean; tallas_stock?: Record<string, number> }
  ) => {
    const res = await fetch(`${API_URL}/api/admin/productos/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-staff-token": token },
      body: JSON.stringify(cambios),
    });
    if (res.ok) {
      notificar("✅ Prenda actualizada y sincronizada en Supabase.");
      await cargarTodoAdmin(token, periodo, fechaInicio, fechaFin);
    }
  };

  const marcarProductoAgotado = async (prod: Producto) => {
    const stockCero: Record<string, number> = {};
    Object.keys(prod.tallas_stock).forEach((t) => {
      stockCero[t] = 0;
    });
    await actualizarProductoAdmin(prod.id, { tallas_stock: stockCero, ultimas_unidades: false });
  };

  const guardarColeccion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coleccion) return;
    const res = await fetch(`${API_URL}/api/admin/coleccion`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-staff-token": token },
      body: JSON.stringify(coleccion),
    });
    if (res.ok) notificar("✅ Nueva Colección actualizada en tienda.");
  };

  const guardarDescuentos = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reglaDesc) return;
    const res = await fetch(`${API_URL}/api/admin/regla-descuento`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-staff-token": token },
      body: JSON.stringify(reglaDesc),
    });
    if (res.ok) notificar("✅ Reglas de descuento y envío gratis guardadas.");
  };

  const crearVendedor = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${API_URL}/api/admin/vendedores`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-staff-token": token },
      body: JSON.stringify({ nombre: vendNombre, token_acceso: vendToken }),
    });
    if (res.ok) {
      notificar("✅ Vendedor creado con éxito.");
      setVendNombre("");
      setVendToken("");
      await cargarTodoAdmin(token, periodo, fechaInicio, fechaFin);
    }
  };

  const eliminarVendedor = async (id: string) => {
    await fetch(`${API_URL}/api/admin/vendedores/${id}`, {
      method: "DELETE",
      headers: { "x-staff-token": token },
    });
    await cargarTodoAdmin(token, periodo, fechaInicio, fechaFin);
  };

  const exportarCSVExcel = () => {
    if (!dashboard) return;
    const filas = [
      ["Factura", "Fecha", "Cliente", "WhatsApp", "Ciudad", "Vendedor", "Metodo Pago", "Detalle", "Total COP", "Estado", "Despachado"],
      ...dashboard.facturas.map((f) => [
        f.numero_factura,
        f.fecha_emision,
        f.cliente_nombre,
        f.cliente_whatsapp,
        f.ciudad,
        f.vendedor_nombre,
        f.metodo_pago,
        `"${f.detalle_items}"`,
        f.total_pagado_cop,
        f.estado_pago,
        f.despachado ? "SI" : "NO",
      ]),
    ];
    const csv = filas.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Urban_Street_Reporte_${dashboard.rango_aplicado.replace(/\s+/g, "_")}.csv`;
    a.click();
  };

  // Funciones Vendedor
  const subirComprobantePagoVendedor = async (file: File) => {
    setSubiendoComprobante(true);
    try {
      const fd = new FormData();
      fd.append("archivo", file);
      const res = await fetch(`${API_URL}/api/staff/upload-comprobante`, {
        method: "POST",
        headers: { "x-staff-token": token },
        body: fd,
      });
      if (res.ok) {
        const data = await res.json();
        setVComprobanteUrl(data.url);
        notificar("✅ Comprobante de pago adjuntado correctamente.");
      }
    } finally {
      setSubiendoComprobante(false);
    }
  };

  const registrarVentaWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vProdId) return;
    const res = await fetch(`${API_URL}/api/orden`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-staff-token": token },
      body: JSON.stringify({
        items: [{ producto_id: vProdId, talla: vTalla, cantidad: vCantidad }],
        cliente_nombre: vClienteNombre,
        cliente_whatsapp: vClienteWhatsapp,
        pais: "Colombia",
        departamento: vCiudad.toLowerCase().includes("bogot") ? "Bogotá D.C." : "Cundinamarca",
        ciudad: vCiudad,
        direccion_envio: vDireccion,
        tipo_entrega: vTipoEntrega,
        fecha_entrega_programada: "Hoy / Programado WhatsApp",
        canal: "WHATSAPP_VENDEDOR",
        metodo_pago: vMetodoPago,
        comprobante_url: vComprobanteUrl || null,
        es_combo_outfit: false,
        cupon_aplicado: null,
      }),
    });

    if (res.ok) {
      const fac: FacturaAutomatica = await res.json();
      notificar(`✅ Venta registrada con factura ${fac.numero_factura}.`);
      setVClienteNombre("");
      setVClienteWhatsapp("");
      setVDireccion("");
      setVComprobanteUrl("");
      await cargarTodoVendedor(token);
    } else {
      notificar(`⚠️ ${await res.text()}`);
    }
  };

  const marcarDespachado = async (numFactura: string) => {
    const res = await fetch(`${API_URL}/api/staff/despachar/${numFactura}`, {
      method: "PUT",
      headers: { "x-staff-token": token },
    });
    if (res.ok) {
      notificar(`📦 Pedido ${numFactura} marcado como despachado.`);
      if (usuario?.rol === "ADMIN") await cargarTodoAdmin(token, periodo, fechaInicio, fechaFin);
      else await cargarTodoVendedor(token);
    }
  };

  const anularFactura = async (numFactura: string) => {
    const motivo = window.prompt(`Motivo de anulación para ${numFactura} (devuelve el stock automáticamente):`, "Venta de prueba / Error de digitación");
    if (motivo === null) return;
    const res = await fetch(`${API_URL}/api/staff/anular/${numFactura}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-staff-token": token },
      body: JSON.stringify({ motivo }),
    });
    if (res.ok) {
      notificar(`🚫 Factura ${numFactura} anulada y stock reintegrado.`);
      if (usuario?.rol === "ADMIN") await cargarTodoAdmin(token, periodo, fechaInicio, fechaFin);
      else await cargarTodoVendedor(token);
    }
  };

  // PANTALLA DE LOGIN
  if (!usuario) {
    return (
      <div className="min-h-screen bg-[#09090B] text-white flex items-center justify-center p-4">
        <form onSubmit={iniciarSesion} className="bg-[#141418] border border-purple-500/50 rounded-2xl max-w-md w-full p-8 space-y-5 shadow-2xl">
          <div className="text-center space-y-1">
            <span className="text-4xl block">👑</span>
            <h1 className="text-2xl font-black uppercase">Urban Street Staff</h1>
            <p className="text-xs text-zinc-400">Acceso Administrador y Equipo de Ventas</p>
          </div>
          <input
            type="password"
            required
            placeholder="Ingresa tu clave de acceso"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-700 focus:border-purple-500 rounded-xl px-4 py-3 text-sm"
          />
          {errorLogin && <p className="text-xs text-rose-400 font-bold text-center">{errorLogin}</p>}
          <button type="submit" className="w-full bg-purple-600 hover:bg-purple-500 font-extrabold uppercase py-3.5 rounded-xl text-xs">
            Ingresar al Panel →
          </button>
          <a href="/" className="block text-center text-xs text-zinc-500 hover:text-zinc-300">
            ← Volver a la Tienda
          </a>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090B] text-white pb-16">
      {aviso && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-[#141418] border border-purple-500 text-purple-200 px-5 py-3 rounded-full shadow-2xl text-xs font-bold">
          {aviso}
        </div>
      )}

      {/* MODAL PARA VER COMPROBANTE DE PAGO */}
      {comprobanteModalUrl && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4" onClick={() => setComprobanteModalUrl(null)}>
          <div className="bg-[#141418] border border-purple-500 rounded-2xl max-w-lg w-full p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <span className="text-xs font-black uppercase text-purple-400">🧾 Comprobante de Pago Adjunto</span>
              <button onClick={() => setComprobanteModalUrl(null)} className="text-zinc-400 hover:text-white">✕</button>
            </div>
            <img src={comprobanteModalUrl} alt="Comprobante de pago" className="w-full h-auto max-h-[75vh] object-contain rounded-xl bg-zinc-950" />
          </div>
        </div>
      )}

      {/* Header Staff */}
      <header className="bg-[#121216] border-b border-zinc-800 px-4 sm:px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <span className="text-2xl">👑</span>
            <div>
              <h1 className="font-black uppercase text-base sm:text-lg">
                URBAN STREET • <span className="text-purple-400">{usuario.rol}</span>
              </h1>
              <p className="text-[11px] text-zinc-400">Sesión activa: {usuario.nombre} • Sincronizado con Supabase</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a href="/" className="bg-zinc-900 border border-zinc-700 px-3 py-2 rounded-lg text-xs font-bold">
              Ver Tienda
            </a>
            <button
              onClick={() => {
                setUsuario(null);
                setToken("");
              }}
              className="bg-rose-950/60 border border-rose-500/40 text-rose-300 px-3 py-2 rounded-lg text-xs font-bold"
            >
              Salir
            </button>
          </div>
        </div>
      </header>

      {/* ========================================================
          VISTA EXCLUSIVA ADMINISTRADOR
         ======================================================== */}
      {usuario.rol === "ADMIN" ? (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
          {/* Pestañas Admin */}
          <div className="flex flex-wrap gap-2 border-b border-zinc-800 pb-4">
            {[
              { id: "dashboard", label: "📊 Informe Ejecutivo (Día 1)" },
              { id: "catalogo", label: "👕 Catálogo e Inventario Visual" },
              { id: "coleccion", label: "🔥 Nueva Colección" },
              { id: "descuentos", label: "🎁 Descuentos y Envío" },
              { id: "vendedores", label: "👥 Vendedores" },
              { id: "hojas_vida", label: `💼 Hojas de Vida (${postulaciones.length})` },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTabAdmin(t.id as typeof tabAdmin)}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold uppercase transition ${
                  tabAdmin === t.id ? "bg-purple-600 text-white" : "bg-zinc-900 text-zinc-400 border border-zinc-800"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* TAB 1: DASHBOARD EJECUTIVO PERMANENTE */}
          {tabAdmin === "dashboard" && dashboard && (
            <div className="space-y-6">
              <div className="bg-[#121216] border border-zinc-800 p-4 rounded-2xl flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: "todo", label: "🏆 Todo el Historial (Día 1)" },
                    { id: "dia", label: "Hoy" },
                    { id: "semana", label: "7 Días" },
                    { id: "mes", label: "30 Días" },
                    { id: "anual", label: "Anual" },
                  ].map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setPeriodo(p.id);
                        setFechaInicio("");
                        setFechaFin("");
                        cargarTodoAdmin(token, p.id, "", "");
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                        periodo === p.id && !fechaInicio ? "bg-purple-600 text-white" : "bg-zinc-950 text-zinc-400"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <input type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} className="bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5" />
                  <span>a</span>
                  <input type="date" value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} className="bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5" />
                  <button
                    onClick={() => cargarTodoAdmin(token, periodo, fechaInicio, fechaFin)}
                    className="bg-zinc-800 hover:bg-zinc-700 px-3 py-1.5 rounded-lg font-bold"
                  >
                    Filtrar
                  </button>
                  <button onClick={exportarCSVExcel} className="bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 rounded-lg font-extrabold">
                    📥 Exportar Excel
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-[#121216] border border-purple-500/40 p-5 rounded-2xl">
                  <span className="text-[11px] uppercase text-zinc-400 font-bold">Ingresos Confirmados ({dashboard.rango_aplicado})</span>
                  <p className="text-2xl font-black text-purple-400 mt-1">${dashboard.total_ingresos_cop.toLocaleString("es-CO")} COP</p>
                </div>
                <div className="bg-[#121216] border border-zinc-800 p-5 rounded-2xl">
                  <span className="text-[11px] uppercase text-zinc-400 font-bold">Facturas Pagadas</span>
                  <p className="text-2xl font-black text-emerald-400 mt-1">{dashboard.facturas_pagadas}</p>
                </div>
                <div className="bg-[#121216] border border-zinc-800 p-5 rounded-2xl">
                  <span className="text-[11px] uppercase text-zinc-400 font-bold">Prendas Vendidas</span>
                  <p className="text-2xl font-black mt-1">{dashboard.prendas_vendidas}</p>
                </div>
                <div className="bg-[#121216] border border-zinc-800 p-5 rounded-2xl">
                  <span className="text-[11px] uppercase text-zinc-400 font-bold">Ticket Promedio</span>
                  <p className="text-2xl font-black text-amber-400 mt-1">${dashboard.ticket_promedio_cop.toLocaleString("es-CO")} COP</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="bg-[#121216] border border-zinc-800 p-5 rounded-2xl space-y-2">
                  <h3 className="font-black uppercase text-purple-400">🏆 Prendas Más Vendidas</h3>
                  {dashboard.prendas_top.map((item) => (
                    <div key={item.etiqueta} className="flex justify-between border-b border-zinc-800/80 pb-1">
                      <span>{item.etiqueta} ({item.cantidad})</span>
                      <span className="font-bold">${item.ingresos_cop.toLocaleString("es-CO")}</span>
                    </div>
                  ))}
                </div>
                <div className="bg-[#121216] border border-zinc-800 p-5 rounded-2xl space-y-2">
                  <h3 className="font-black uppercase text-purple-400">👥 Ventas por Canal / Vendedor</h3>
                  {dashboard.por_vendedor.map((item) => (
                    <div key={item.etiqueta} className="flex justify-between border-b border-zinc-800/80 pb-1">
                      <span>{item.etiqueta} ({item.cantidad})</span>
                      <span className="font-bold">${item.ingresos_cop.toLocaleString("es-CO")}</span>
                    </div>
                  ))}
                </div>
                <div className="bg-[#121216] border border-zinc-800 p-5 rounded-2xl space-y-2">
                  <h3 className="font-black uppercase text-purple-400">📍 Ciudades Top</h3>
                  {dashboard.ciudades_top.map((item) => (
                    <div key={item.etiqueta} className="flex justify-between border-b border-zinc-800/80 pb-1">
                      <span>{item.etiqueta} ({item.cantidad})</span>
                      <span className="font-bold">${item.ingresos_cop.toLocaleString("es-CO")}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tabla de Facturas con Comprobante y Auditoría */}
              <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-5 overflow-x-auto">
                <h3 className="font-black uppercase text-sm mb-4">🧾 Registro Histórico de Facturas ({dashboard.facturas.length})</h3>
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-zinc-950 text-zinc-400 uppercase">
                    <tr>
                      <th className="p-2.5">Factura</th>
                      <th className="p-2.5">Cliente</th>
                      <th className="p-2.5">Vendedor / Canal</th>
                      <th className="p-2.5">Detalle</th>
                      <th className="p-2.5">Total</th>
                      <th className="p-2.5">Estado</th>
                      <th className="p-2.5">Comprobante</th>
                      <th className="p-2.5">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashboard.facturas.map((f) => (
                      <tr key={f.numero_factura} className="border-t border-zinc-800">
                        <td className="p-2.5 font-black text-purple-400">{f.numero_factura}<span className="block text-[10px] text-zinc-500 font-normal">{f.fecha_emision}</span></td>
                        <td className="p-2.5">{f.cliente_nombre}<span className="block text-[10px] text-zinc-500">{f.ciudad} • {f.cliente_whatsapp}</span></td>
                        <td className="p-2.5">{f.vendedor_nombre}<span className="block text-[10px] text-zinc-500">{f.metodo_pago}</span></td>
                        <td className="p-2.5 max-w-xs">{f.detalle_items}</td>
                        <td className="p-2.5 font-black">${f.total_pagado_cop.toLocaleString("es-CO")}</td>
                        <td className="p-2.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${f.estado_pago === "ANULADA" ? "bg-rose-950 text-rose-300" : "bg-emerald-950 text-emerald-300"}`}>
                            {f.estado_pago}
                          </span>
                        </td>
                        <td className="p-2.5">
                          {f.comprobante_url ? (
                            <button
                              onClick={() => setComprobanteModalUrl(f.comprobante_url || null)}
                              className="bg-purple-600/30 border border-purple-500 text-purple-300 px-2.5 py-1 rounded text-[10px] font-bold"
                            >
                              🧾 Ver Foto
                            </button>
                          ) : (
                            <span className="text-zinc-600 text-[10px]">—</span>
                          )}
                        </td>
                        <td className="p-2.5 space-x-1">
                          {!f.despachado && f.estado_pago !== "ANULADA" && (
                            <button onClick={() => marcarDespachado(f.numero_factura)} className="bg-emerald-600 px-2 py-1 rounded text-[10px] font-bold">
                              Despachar
                            </button>
                          )}
                          {f.estado_pago !== "ANULADA" && (
                            <button onClick={() => anularFactura(f.numero_factura)} className="bg-rose-600 px-2 py-1 rounded text-[10px] font-bold">
                              Anular
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: GESTOR VISUAL DE CATÁLOGO E INVENTARIO */}
          {tabAdmin === "catalogo" && (
            <div className="space-y-8">
              {/* Formulario Publicar Nueva Prenda */}
              <form onSubmit={crearProductoAdmin} className="bg-[#121216] border border-purple-500/40 rounded-2xl p-6 space-y-4">
                <h3 className="font-black uppercase text-base text-purple-400">➕ Publicar Nueva Prenda en el Catálogo</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <input required placeholder="Nombre de la prenda" value={prodNombre} onChange={(e) => setProdNombre(e.target.value)} className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5" />
                  <input required placeholder="Categoría (Hoodies, Cargos...)" value={prodCategoria} onChange={(e) => setProdCategoria(e.target.value)} className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5" />
                  <select value={prodGenero} onChange={(e) => setProdGenero(e.target.value)} className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5">
                    <option value="Unisex">Unisex</option>
                    <option value="Hombre">Hombre</option>
                    <option value="Mujer">Mujer</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <input required type="number" placeholder="Precio COP (Ej: 175000)" value={prodPrecio} onChange={(e) => setProdPrecio(e.target.value)} className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5" />
                  <input type="number" placeholder="Precio Oferta (Opcional)" value={prodDescuento} onChange={(e) => setProdDescuento(e.target.value)} className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5" />
                  <input required placeholder="Tallas y Stock (Ej: S:5, M:8, L:6)" value={prodTallasTexto} onChange={(e) => setProdTallasTexto(e.target.value)} className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5" />
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="flex items-center gap-2 font-bold">
                    <input type="checkbox" checked={prodDrop} onChange={(e) => setProdDrop(e.target.checked)} />
                    Etiqueta Drop Exclusivo
                  </label>
                  <label className="flex items-center gap-2 font-bold text-amber-400">
                    <input type="checkbox" checked={prodUltimas} onChange={(e) => setProdUltimas(e.target.checked)} />
                    🔥 Etiqueta Últimas Unidades
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-zinc-400">Foto de la prenda:</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => e.target.files?.[0] && subirArchivoAdmin(e.target.files[0], "producto")}
                      className="text-xs"
                    />
                    {subiendoMedia && <span className="text-purple-400 font-bold">Subiendo...</span>}
                    {prodImagenUrl && <span className="text-emerald-400 font-bold">✓ Foto lista</span>}
                  </div>
                </div>

                <button type="submit" className="bg-purple-600 hover:bg-purple-500 text-xs font-extrabold uppercase px-6 py-3 rounded-xl">
                  Publicar Prenda en Tienda →
                </button>
              </form>

              {/* Galería Visual de Control de Inventario */}
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="font-black uppercase text-lg">📸 Control Visual de Prendas e Inventario ({adminProductos.length})</h3>
                  <span className="text-xs text-zinc-400">Oculta prendas, activa alertas o actualiza unidades nuevas en tiempo real</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
                  {adminProductos.map((p) => {
                    const stockActualMap = stockEditado[p.id] || p.tallas_stock;
                    const totalUnidades = Object.values(stockActualMap).reduce((a, b) => a + b, 0);

                    return (
                      <div
                        key={p.id}
                        className={`bg-[#121216] border rounded-2xl overflow-hidden flex flex-col justify-between ${
                          !p.activo ? "border-zinc-700 opacity-75" : "border-zinc-800"
                        }`}
                      >
                        <div>
                          {/* Foto en tamaño/proporción original */}
                          <div className="relative bg-zinc-950 flex items-center justify-center min-h-[220px]">
                            <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 z-10">
                              <span
                                className={`px-2.5 py-0.5 rounded text-[10px] font-black uppercase ${
                                  p.activo ? "bg-emerald-600 text-white" : "bg-zinc-700 text-zinc-200"
                                }`}
                              >
                                {p.activo ? "👁️ Visible en Tienda" : "🙈 Oculta"}
                              </span>
                              {p.ultimas_unidades && (
                                <span className="bg-amber-500 text-black px-2.5 py-0.5 rounded text-[10px] font-black uppercase">
                                  🔥 Últimas Unidades
                                </span>
                              )}
                              {totalUnidades === 0 && (
                                <span className="bg-rose-600 text-white px-2.5 py-0.5 rounded text-[10px] font-black uppercase">
                                  🚫 Agotado
                                </span>
                              )}
                            </div>

                            {p.imagen_url ? (
                              <img src={p.imagen_url} alt={p.nombre} className="w-full h-auto max-h-[360px] object-contain" />
                            ) : (
                              <div className="p-10 text-center text-zinc-500 text-xs">Sin fotografía cargada</div>
                            )}
                          </div>

                          <div className="p-5 space-y-4">
                            <div>
                              <span className="text-[10px] font-bold uppercase text-purple-400">{p.id} • {p.categoria}</span>
                              <h4 className="font-black text-base">{p.nombre}</h4>
                              <p className="text-sm font-extrabold text-purple-400">
                                ${(p.precio_descuento ?? p.precio).toLocaleString("es-CO")} COP
                              </p>
                            </div>

                            {/* Botones Rápidos de Estado */}
                            <div className="grid grid-cols-3 gap-1.5 text-[10px] font-extrabold uppercase">
                              <button
                                type="button"
                                onClick={() => actualizarProductoAdmin(p.id, { activo: !p.activo })}
                                className={`py-2 px-2 rounded-lg border transition ${
                                  p.activo
                                    ? "bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-amber-400"
                                    : "bg-emerald-600 border-emerald-500 text-white"
                                }`}
                              >
                                {p.activo ? "🙈 Ocultar" : "👁️ Mostrar"}
                              </button>

                              <button
                                type="button"
                                onClick={() => actualizarProductoAdmin(p.id, { ultimas_unidades: !p.ultimas_unidades })}
                                className={`py-2 px-2 rounded-lg border transition ${
                                  p.ultimas_unidades
                                    ? "bg-amber-500 border-amber-400 text-black"
                                    : "bg-zinc-900 border-zinc-700 text-amber-400"
                                }`}
                              >
                                🔥 Últ. Unid.
                              </button>

                              <button
                                type="button"
                                onClick={() => marcarProductoAgotado(p)}
                                className="py-2 px-2 rounded-lg bg-rose-950/70 border border-rose-500/50 text-rose-300 hover:bg-rose-600 hover:text-white transition"
                              >
                                🚫 Agotado
                              </button>
                            </div>

                            {/* Actualizador de Unidades por Talla */}
                            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-2.5">
                              <span className="text-[11px] font-bold text-zinc-400 block">
                                📦 Unidades disponibles por talla (Total: {totalUnidades}):
                              </span>
                              <div className="grid grid-cols-2 gap-2">
                                {Object.entries(stockActualMap).map(([talla, cant]) => (
                                  <div key={talla} className="flex items-center justify-between bg-zinc-900 px-2.5 py-1.5 rounded-lg text-xs">
                                    <span className="font-extrabold text-purple-300">{talla}:</span>
                                    <input
                                      type="number"
                                      min={0}
                                      value={cant}
                                      onChange={(e) => {
                                        const val = Math.max(0, parseInt(e.target.value) || 0);
                                        setStockEditado((prev) => ({
                                          ...prev,
                                          [p.id]: { ...stockActualMap, [talla]: val },
                                        }));
                                      }}
                                      className="w-14 bg-zinc-950 border border-zinc-700 rounded px-1.5 py-0.5 text-center font-bold"
                                    />
                                  </div>
                                ))}
                              </div>
                              <button
                                type="button"
                                onClick={() => actualizarProductoAdmin(p.id, { tallas_stock: stockActualMap })}
                                className="w-full bg-purple-600 hover:bg-purple-500 text-white font-extrabold uppercase text-[11px] py-2 rounded-lg transition"
                              >
                                💾 Guardar Nuevas Unidades
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: NUEVA COLECCIÓN */}
          {tabAdmin === "coleccion" && coleccion && (
            <form onSubmit={guardarColeccion} className="bg-[#121216] border border-zinc-800 rounded-2xl p-6 space-y-4 max-w-2xl text-xs">
              <h3 className="font-black uppercase text-base text-purple-400">🔥 Configurar Banner / Lanzamiento Nueva Colección</h3>
              <input value={coleccion.titulo} onChange={(e) => setColeccion({ ...coleccion, titulo: e.target.value })} placeholder="Título" className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5" />
              <input value={coleccion.subtitulo} onChange={(e) => setColeccion({ ...coleccion, subtitulo: e.target.value })} placeholder="Subtítulo" className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5" />
              <textarea value={coleccion.descripcion} onChange={(e) => setColeccion({ ...coleccion, descripcion: e.target.value })} placeholder="Descripción" className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5" />
              <div>
                <label className="block text-zinc-400 mb-1">Subir Imagen o Video de Colección:</label>
                <input type="file" accept="image/*,video/*" onChange={(e) => e.target.files?.[0] && subirArchivoAdmin(e.target.files[0], "coleccion")} />
              </div>
              <button type="submit" className="bg-purple-600 font-extrabold uppercase px-6 py-3 rounded-xl">
                Guardar Colección →
              </button>
            </form>
          )}

          {/* TAB 4: DESCUENTOS */}
          {tabAdmin === "descuentos" && reglaDesc && (
            <form onSubmit={guardarDescuentos} className="bg-[#121216] border border-zinc-800 rounded-2xl p-6 space-y-4 max-w-2xl text-xs">
              <h3 className="font-black uppercase text-base text-purple-400">🎁 Reglas de Descuento y Envío Gratis</h3>
              <label className="flex items-center gap-2 font-bold">
                <input type="checkbox" checked={reglaDesc.activa} onChange={(e) => setReglaDesc({ ...reglaDesc, activa: e.target.checked })} />
                Promoción Activa
              </label>
              <div className="grid grid-cols-2 gap-3">
                <input value={reglaDesc.codigo_cupon} onChange={(e) => setReglaDesc({ ...reglaDesc, codigo_cupon: e.target.value })} placeholder="Código Cupón" className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2" />
                <input type="number" value={reglaDesc.valor_descuento} onChange={(e) => setReglaDesc({ ...reglaDesc, valor_descuento: parseInt(e.target.value) || 0 })} placeholder="% Descuento" className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2" />
              </div>
              <input value={reglaDesc.mensaje_promo} onChange={(e) => setReglaDesc({ ...reglaDesc, mensaje_promo: e.target.value })} placeholder="Mensaje promocional" className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2" />
              <button type="submit" className="bg-purple-600 font-extrabold uppercase px-6 py-3 rounded-xl">
                Guardar Reglas →
              </button>
            </form>
          )}

          {/* TAB 5: VENDEDORES */}
          {tabAdmin === "vendedores" && (
            <div className="space-y-6 max-w-2xl text-xs">
              <form onSubmit={crearVendedor} className="bg-[#121216] border border-zinc-800 rounded-2xl p-6 space-y-3">
                <h3 className="font-black uppercase text-base text-purple-400">➕ Crear Credencial de Vendedor</h3>
                <div className="grid grid-cols-2 gap-3">
                  <input required placeholder="Nombre del vendedor" value={vendNombre} onChange={(e) => setVendNombre(e.target.value)} className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2" />
                  <input required placeholder="Clave de acceso (Ej: VENDEDOR-02)" value={vendToken} onChange={(e) => setVendToken(e.target.value)} className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2" />
                </div>
                <button type="submit" className="bg-purple-600 font-extrabold uppercase px-5 py-2.5 rounded-xl">
                  Crear Vendedor
                </button>
              </form>

              <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-5 space-y-2">
                {staffLista.map((u) => (
                  <div key={u.id} className="flex justify-between items-center border-b border-zinc-800 pb-2">
                    <div>
                      <p className="font-bold">{u.nombre} ({u.rol})</p>
                      <p className="text-zinc-500">Clave: {u.token_acceso}</p>
                    </div>
                    {u.rol === "VENDEDOR" && (
                      <button onClick={() => eliminarVendedor(u.id)} className="text-rose-400 font-bold">
                        Eliminar
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 6: HOJAS DE VIDA */}
          {tabAdmin === "hojas_vida" && (
            <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-6 space-y-3 text-xs">
              <h3 className="font-black uppercase text-base text-purple-400">💼 Postulaciones Recibidas ({postulaciones.length})</h3>
              {postulaciones.length === 0 ? (
                <p className="text-zinc-500">Aún no hay hojas de vida radicadas.</p>
              ) : (
                postulaciones.map((cv) => (
                  <div key={cv.id} className="flex justify-between items-center border-b border-zinc-800 pb-2">
                    <div>
                      <p className="font-bold">{cv.nombre_completo} — {cv.ciudad}</p>
                      <p className="text-zinc-400">WhatsApp: {cv.whatsapp} • Radicado: {cv.id} ({cv.fecha})</p>
                    </div>
                    <a href={cv.cv_url} target="_blank" rel="noreferrer" className="bg-purple-600 px-3 py-1.5 rounded-lg font-bold">
                      📄 Descargar CV
                    </a>
                  </div>
                ))
              )}
            </div>
          )}
        </main>
      ) : (
        /* ========================================================
           VISTA EXCLUSIVA VENDEDOR (CATÁLOGO VISUAL + COMPROBANTE PAGO)
           ======================================================== */
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
          {/* Resumen Personal del Vendedor */}
          {misVentas && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-[#121216] border border-purple-500/40 p-4 rounded-2xl">
                <span className="text-[10px] uppercase text-zinc-400 font-bold">Mis Ventas Confirmadas</span>
                <p className="text-2xl font-black text-purple-400 mt-1">${misVentas.total_vendido_cop.toLocaleString("es-CO")} COP</p>
              </div>
              <div className="bg-[#121216] border border-zinc-800 p-4 rounded-2xl">
                <span className="text-[10px] uppercase text-zinc-400 font-bold">Pedidos Cerrados</span>
                <p className="text-2xl font-black text-emerald-400 mt-1">{misVentas.ventas_realizadas}</p>
              </div>
              <div className="bg-[#121216] border border-zinc-800 p-4 rounded-2xl">
                <span className="text-[10px] uppercase text-zinc-400 font-bold">Prendas Vendidas</span>
                <p className="text-2xl font-black mt-1">{misVentas.prendas_vendidas}</p>
              </div>
              <div className="bg-[#121216] border border-zinc-800 p-4 rounded-2xl">
                <span className="text-[10px] uppercase text-zinc-400 font-bold">Anuladas</span>
                <p className="text-2xl font-black text-rose-400 mt-1">{misVentas.ventas_anuladas}</p>
              </div>
            </div>
          )}

          {/* Catálogo Visual en Vivo para el Vendedor */}
          <section className="space-y-4">
            <h2 className="text-lg font-black uppercase text-purple-400">📸 Catálogo Disponible en Vivo (Precios y Unidades)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-start">
              {productosVendedor.map((p) => {
                const totalUnid = Object.values(p.tallas_stock).reduce((a, b) => a + b, 0);
                const precioReal = p.precio_descuento ?? p.precio;
                return (
                  <div key={p.id} className="bg-[#121216] border border-zinc-800 rounded-2xl overflow-hidden flex flex-col justify-between">
                    <div>
                      <div className="relative bg-zinc-950 flex items-center justify-center min-h-[180px]">
                        {p.ultimas_unidades && totalUnid > 0 && (
                          <span className="absolute top-2 left-2 bg-amber-500 text-black text-[9px] font-black uppercase px-2 py-0.5 rounded">
                            🔥 Últimas Unidades
                          </span>
                        )}
                        {totalUnid === 0 && (
                          <span className="absolute top-2 left-2 bg-rose-600 text-white text-[9px] font-black uppercase px-2 py-0.5 rounded">
                            Agotado
                          </span>
                        )}
                        {p.imagen_url ? (
                          <img src={p.imagen_url} alt={p.nombre} className="w-full h-auto max-h-[260px] object-contain" />
                        ) : (
                          <span className="text-4xl p-8">👕</span>
                        )}
                      </div>
                      <div className="p-4 space-y-2">
                        <h3 className="font-bold text-sm">{p.nombre}</h3>
                        <p className="text-base font-black text-purple-400">${precioReal.toLocaleString("es-CO")} COP</p>
                        <div className="flex flex-wrap gap-1 pt-1">
                          {Object.entries(p.tallas_stock).map(([t, c]) => (
                            <span
                              key={t}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                c > 0 ? "bg-zinc-900 text-emerald-400 border border-zinc-700" : "bg-zinc-950 text-zinc-600 line-through"
                              }`}
                            >
                              {t}: {c}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="p-4 pt-0">
                      <button
                        type="button"
                        disabled={totalUnid === 0}
                        onClick={() => {
                          setVProdId(p.id);
                          const disp = Object.entries(p.tallas_stock).find(([, c]) => c > 0);
                          if (disp) setVTalla(disp[0]);
                          notificar(`Seleccionado: ${p.nombre}`);
                        }}
                        className="w-full bg-purple-600 hover:bg-purple-500 disabled:bg-zinc-800 text-[11px] font-extrabold uppercase py-2 rounded-lg"
                      >
                        Seleccionar para Venta
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Formulario Registrar Venta WhatsApp con Comprobante de Pago */}
          <form onSubmit={registrarVentaWhatsApp} className="bg-[#121216] border border-purple-500/40 rounded-2xl p-6 space-y-4 text-xs">
            <h2 className="text-base font-black uppercase text-purple-400">📲 Registrar Venta Cerrada por WhatsApp</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={vProdId}
                onChange={(e) => {
                  const id = e.target.value;
                  setVProdId(id);
                  const found = productosVendedor.find((x) => x.id === id);
                  if (found) {
                    const t = Object.keys(found.tallas_stock)[0];
                    if (t) setVTalla(t);
                  }
                }}
                className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5"
              >
                {productosVendedor.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} (${(p.precio_descuento ?? p.precio).toLocaleString("es-CO")})
                  </option>
                ))}
              </select>

              <select value={vTalla} onChange={(e) => setVTalla(e.target.value)} className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5">
                {Object.entries(productosVendedor.find((x) => x.id === vProdId)?.tallas_stock || {}).map(([t, c]) => (
                  <option key={t} value={t}>
                    Talla {t} ({c} disp.)
                  </option>
                ))}
              </select>

              <input type="number" min={1} value={vCantidad} onChange={(e) => setVCantidad(parseInt(e.target.value) || 1)} className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input required placeholder="Nombre del cliente" value={vClienteNombre} onChange={(e) => setVClienteNombre(e.target.value)} className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5" />
              <input required placeholder="WhatsApp cliente" value={vClienteWhatsapp} onChange={(e) => setVClienteWhatsapp(e.target.value)} className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5" />
              <input required placeholder="Ciudad destino" value={vCiudad} onChange={(e) => setVCiudad(e.target.value)} className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5" />
              <input required placeholder="Dirección completa" value={vDireccion} onChange={(e) => setVDireccion(e.target.value)} className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
              <select value={vTipoEntrega} onChange={(e) => setVTipoEntrega(e.target.value)} className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5">
                <option value="Estándar Programado">🚚 Envío Estándar</option>
                <option value="Express Hoy Mismo">⚡ Express Hoy Mismo</option>
              </select>

              <select value={vMetodoPago} onChange={(e) => setVMetodoPago(e.target.value)} className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5 font-bold">
                <option value="TRANSFERENCIA_RECIBIDA">📲 Transferencia Recibida (Nequi / Bancolombia / Daviplata)</option>
                <option value="CONTRAENTREGA">💵 Pago Contraentrega</option>
              </select>

              <div className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 flex flex-col gap-1">
                <span className="text-[10px] font-bold text-purple-300">🧾 Foto del Comprobante de Pago (Nequi/Transferencia):</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => e.target.files?.[0] && subirComprobantePagoVendedor(e.target.files[0])}
                  className="text-[11px]"
                />
                {subiendoComprobante && <span className="text-[10px] text-amber-400">Subiendo comprobante...</span>}
                {vComprobanteUrl && <span className="text-[10px] text-emerald-400 font-bold">✓ Comprobante listo</span>}
              </div>
            </div>

            <button type="submit" className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold uppercase px-6 py-3 rounded-xl">
              ✅ Registrar Venta y Generar Factura
            </button>
          </form>

          {/* Pedidos Recientes y Despachos */}
          <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-5 overflow-x-auto text-xs">
            <h3 className="font-black uppercase text-sm mb-3">📦 Pedidos para Despacho y Control de Comprobantes</h3>
            <table className="w-full text-left border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 uppercase">
                <tr>
                  <th className="p-2">Factura</th>
                  <th className="p-2">Cliente / Destino</th>
                  <th className="p-2">Prendas</th>
                  <th className="p-2">Total</th>
                  <th className="p-2">Comprobante</th>
                  <th className="p-2">Estado</th>
                </tr>
              </thead>
              <tbody>
                {pedidosVendedor.map((f) => (
                  <tr key={f.numero_factura} className="border-t border-zinc-800">
                    <td className="p-2 font-black text-purple-400">{f.numero_factura}</td>
                    <td className="p-2">{f.cliente_nombre} — {f.ciudad} ({f.direccion_envio})</td>
                    <td className="p-2">{f.detalle_items}</td>
                    <td className="p-2 font-bold">${f.total_pagado_cop.toLocaleString("es-CO")}</td>
                    <td className="p-2">
                      {f.comprobante_url ? (
                        <button
                          onClick={() => setComprobanteModalUrl(f.comprobante_url || null)}
                          className="bg-purple-600/30 border border-purple-500 text-purple-300 px-2.5 py-1 rounded text-[10px] font-bold"
                        >
                          🧾 Ver Comprobante
                        </button>
                      ) : (
                        <span className="text-zinc-600 text-[10px]">Sin adjunto</span>
                      )}
                    </td>
                    <td className="p-2 space-x-1">
                      {f.despachado ? (
                        <span className="text-emerald-400 font-bold">✅ Despachado</span>
                      ) : f.estado_pago === "ANULADA" ? (
                        <span className="text-rose-400 font-bold">🚫 Anulada</span>
                      ) : (
                        <>
                          <button onClick={() => marcarDespachado(f.numero_factura)} className="bg-emerald-600 px-2.5 py-1 rounded text-[10px] font-bold">
                            Marcar Despachado
                          </button>
                          <button onClick={() => anularFactura(f.numero_factura)} className="bg-rose-600 px-2.5 py-1 rounded text-[10px] font-bold">
                            Anular
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </main>
      )}
    </div>
  );
}