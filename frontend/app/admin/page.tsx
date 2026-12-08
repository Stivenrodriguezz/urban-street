"use client";
import React, { useEffect, useState } from "react";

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

const RAW_API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080")
  .trim()
  .replace(/\/+$/, "");
const API_URL =
  RAW_API_URL.startsWith("http://") || RAW_API_URL.startsWith("https://")
    ? RAW_API_URL
    : `https://${RAW_API_URL}`;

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

const PRESET_TALLAS_CAMISA: Record<string, number> = {
  S: 5,
  M: 8,
  L: 8,
  XL: 4,
};

const PRESET_TALLAS_JEAN: Record<string, number> = {
  "28": 4,
  "30": 6,
  "32": 8,
  "34": 5,
  "36": 3,
};

export default function UrbanStreetAdminPanel() {
  const [tokenInput, setTokenInput] = useState("");
  const [tokenActivo, setTokenActivo] = useState("");
  const [usuarioActual, setUsuarioActual] = useState<UsuarioStaff | null>(null);
  const [errorLogin, setErrorLogin] = useState("");
  const [cargandoLogin, setCargandoLogin] = useState(false);

  const [tabActiva, setTabActiva] = useState<string>("dashboard");
  const [aviso, setAviso] = useState<string | null>(null);

  // Datos principales
  const [dashboard, setDashboard] = useState<ReporteDashboard | null>(null);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [pedidos, setPedidos] = useState<FacturaAutomatica[]>([]);
  const [misVentas, setMisVentas] = useState<ReporteVendedorPersonal | null>(null);
  const [staffLista, setStaffLista] = useState<UsuarioStaff[]>([]);
  const [coleccion, setColeccion] = useState<NuevaColeccionConfig | null>(null);
  const [reglaDescuento, setReglaDescuento] = useState<ReglaDescuento | null>(null);
  const [postulaciones, setPostulaciones] = useState<PostulacionEmpleo[]>([]);

  // Filtros Dashboard y Pedidos
  const [periodoDash, setPeriodoDash] = useState("todo");
  const [fechaIniDash, setFechaIniDash] = useState("");
  const [fechaFinDash, setFechaFinDash] = useState("");
  const [filtroPedidos, setFiltroPedidos] = useState<"TODOS" | "PENDIENTE_DESPACHO" | "DESPACHADOS" | "ANULADOS">("TODOS");
  const [busquedaPedido, setBusquedaPedido] = useState("");

  // Formulario Nuevo Producto
  const [prodNombre, setProdNombre] = useState("");
  const [prodCategoria, setProdCategoria] = useState("Hoodies");
  const [prodGenero, setProdGenero] = useState("Unisex");
  const [prodPrecio, setProdPrecio] = useState("");
  const [prodPrecioDesc, setProdPrecioDesc] = useState("");
  const [prodDrop, setProdDrop] = useState(true);
  const [prodUltimas, setProdUltimas] = useState(false);
  const [prodImagenUrl, setProdImagenUrl] = useState("");
  const [tallasForm, setTallasForm] = useState<Record<string, number>>(PRESET_TALLAS_CAMISA);
  const [nuevaTallaKey, setNuevaTallaKey] = useState("");
  const [nuevaTallaCant, setNuevaTallaCant] = useState("5");
  const [subiendoMediaProd, setSubiendoMediaProd] = useState(false);

  // Edición rápida de stock por producto
  const [stockEditando, setStockEditando] = useState<Record<string, Record<string, number>>>({});

  // Formulario Multi-Admin y Vendedores
  const [staffNombre, setStaffNombre] = useState("");
  const [staffRol, setStaffRol] = useState<"VENDEDOR" | "ADMIN">("VENDEDOR");
  const [staffToken, setStaffToken] = useState("");

  // Formulario Venta Asistida (WhatsApp / POS)
  const [ventaItems, setVentaItems] = useState<{ producto_id: string; talla: string; cantidad: number }[]>([]);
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

  // Modal Anulación Factura
  const [facturaAnularModal, setFacturaAnularModal] = useState<string | null>(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState("");

  // Etiquetas de colección en texto editable
  const [etiquetasTexto, setEtiquetasTexto] = useState("");

  const mostrarAviso = (msg: string) => {
    setAviso(msg);
    setTimeout(() => setAviso(null), 5000);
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
  }, []);

  const cargarTodo = async (token: string, rol: string) => {
    const headers = { "x-staff-token": token };

    // Pedidos y productos públicos/staff disponibles para ambos roles
    const [resPedidos, resMisVentas, resProdsPub] = await Promise.all([
      fetch(`${API_URL}/api/staff/pedidos`, { headers }),
      fetch(`${API_URL}/api/staff/mis-ventas`, { headers }),
      fetch(`${API_URL}/api/productos`),
    ]);

    if (resPedidos.ok) setPedidos(await resPedidos.json());
    if (resMisVentas.ok) setMisVentas(await resMisVentas.json());

    if (rol === "ADMIN") {
      const params = new URLSearchParams();
      if (fechaIniDash || fechaFinDash) {
        if (fechaIniDash) params.set("fecha_inicio", fechaIniDash);
        if (fechaFinDash) params.set("fecha_fin", fechaFinDash);
      } else {
        params.set("periodo", periodoDash);
      }

      const [resDash, resProdsAdmin, resStaff, resCol, resDesc, resPost] = await Promise.all([
        fetch(`${API_URL}/api/admin/dashboard?${params.toString()}`, { headers }),
        fetch(`${API_URL}/api/admin/productos`, { headers }),
        fetch(`${API_URL}/api/admin/vendedores`, { headers }),
        fetch(`${API_URL}/api/coleccion`),
        fetch(`${API_URL}/api/regla-descuento`),
        fetch(`${API_URL}/api/admin/postulaciones`, { headers }),
      ]);

      if (resDash.ok) setDashboard(await resDash.json());
      if (resProdsAdmin.ok) {
        const listaP: Producto[] = await resProdsAdmin.json();
        setProductos(listaP);
        inicializarSelectoresVenta(listaP);
        const mapaStock: Record<string, Record<string, number>> = {};
        listaP.forEach((p) => {
          mapaStock[p.id] = { ...p.tallas_stock };
        });
        setStockEditando(mapaStock);
      }
      if (resStaff.ok) setStaffLista(await resStaff.json());
      if (resCol.ok) {
        const colData: NuevaColeccionConfig = await resCol.json();
        setColeccion(colData);
        setEtiquetasTexto(colData.etiquetas.join(", "));
      }
      if (resDesc.ok) setReglaDescuento(await resDesc.json());
      if (resPost.ok) setPostulaciones(await resPost.json());
    } else if (resProdsPub.ok) {
      const listaP: Producto[] = await resProdsPub.json();
      setProductos(listaP);
      inicializarSelectoresVenta(listaP);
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

  // ==========================================================================
  // ACCIONES DE CATÁLOGO E INVENTARIO
  // ==========================================================================
  const subirImagenProducto = async (file: File) => {
    setSubiendoMediaProd(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`${API_URL}/api/admin/upload`, {
        method: "POST",
        headers: { "x-staff-token": tokenActivo },
        body: fd,
      });
      if (res.ok) {
        const data = await res.json();
        setProdImagenUrl(data.url);
        mostrarAviso("✅ Imagen subida correctamente.");
      } else {
        mostrarAviso("⚠️ No se pudo subir la imagen.");
      }
    } finally {
      setSubiendoMediaProd(false);
    }
  };

  const crearProducto = async (e: React.FormEvent) => {
    e.preventDefault();
    const precioNum = parseInt(prodPrecio, 10);
    if (isNaN(precioNum) || precioNum <= 0) {
      mostrarAviso("⚠️ Ingresa un precio válido en COP.");
      return;
    }
    const precioDescNum = prodPrecioDesc.trim() ? parseInt(prodPrecioDesc, 10) : null;

    const res = await fetch(`${API_URL}/api/admin/productos`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-staff-token": tokenActivo,
      },
      body: JSON.stringify({
        nombre: prodNombre,
        categoria: prodCategoria,
        genero: prodGenero,
        precio: precioNum,
        precio_descuento: precioDescNum,
        es_drop_exclusivo: prodDrop,
        ultimas_unidades: prodUltimas,
        tallas_stock: tallasForm,
        imagen_url: prodImagenUrl,
      }),
    });

    if (res.ok) {
      mostrarAviso(`👑 Prenda "${prodNombre}" publicada en el catálogo.`);
      setProdNombre("");
      setProdPrecio("");
      setProdPrecioDesc("");
      setProdImagenUrl("");
      setProdUltimas(false);
      await cargarTodo(tokenActivo, usuarioActual?.rol || "ADMIN");
    } else {
      mostrarAviso(`⚠️ ${await res.text()}`);
    }
  };

  const actualizarProductoParcial = async (id: string, payload: Record<string, unknown>, msgOk: string) => {
    const res = await fetch(`${API_URL}/api/admin/productos/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "x-staff-token": tokenActivo,
      },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      mostrarAviso(msgOk);
      await cargarTodo(tokenActivo, usuarioActual?.rol || "ADMIN");
    } else {
      mostrarAviso("⚠️ Error actualizando producto.");
    }
  };

  // ==========================================================================
  // ACCIONES DE EQUIPO STAFF (MULTI-ADMIN Y VENDEDORES)
  // ==========================================================================
  const crearUsuarioStaff = async (e: React.FormEvent) => {
    e.preventDefault();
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
  };

  const eliminarUsuarioStaff = async (id: string, nombre: string) => {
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
  };

  // ==========================================================================
  // ACCIONES DE PEDIDOS Y VENTA ASISTIDA WHATSAPP
  // ==========================================================================
  const despacharPedido = async (numFactura: string) => {
    const res = await fetch(`${API_URL}/api/staff/despachar/${numFactura}`, {
      method: "PUT",
      headers: { "x-staff-token": tokenActivo },
    });
    if (res.ok) {
      mostrarAviso(`🚚 Pedido ${numFactura} marcado como DESPACHADO.`);
      await cargarTodo(tokenActivo, usuarioActual?.rol || "VENDEDOR");
    }
  };

  const confirmarAnulacionFactura = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!facturaAnularModal) return;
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
    }
  };

  const subirComprobanteVenta = async (file: File) => {
    setSubiendoComprobante(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`${API_URL}/api/staff/upload-comprobante`, {
        method: "POST",
        headers: { "x-staff-token": tokenActivo },
        body: fd,
      });
      if (res.ok) {
        const data = await res.json();
        setVComprobanteUrl(data.url);
        mostrarAviso("📎 Comprobante cargado.");
      }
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
      mostrarAviso(`👑 Factura ${fac.numero_factura} generada por $${fac.total_pagado_cop.toLocaleString("es-CO")} COP.`);
      setVentaItems([]);
      setVClienteNombre("");
      setVClienteWa("");
      setVDireccion("");
      setVComprobanteUrl("");
      await cargarTodo(tokenActivo, usuarioActual?.rol || "VENDEDOR");
    } else {
      mostrarAviso(`⚠️ ${await res.text()}`);
    }
  };

  // ==========================================================================
  // ACCIONES DE COLECCIÓN Y PROMOCIONES
  // ==========================================================================
  const subirMediaColeccion = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`${API_URL}/api/admin/upload`, {
      method: "POST",
      headers: { "x-staff-token": tokenActivo },
      body: fd,
    });
    if (res.ok && coleccion) {
      const data = await res.json();
      setColeccion({ ...coleccion, media_url: data.url, media_tipo: data.tipo });
      mostrarAviso("✅ Banner multimedia cargado. Guarda cambios para aplicar.");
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
    }
  };

  const guardarReglaDescuento = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reglaDescuento) return;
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
    }
  };

  // ==========================================================================
  // PANTALLA DE LOGIN STAFF
  // ==========================================================================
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

  const tabsDisponibles = esAdmin
    ? [
        { id: "dashboard", label: "📊 Dashboard" },
        { id: "pedidos", label: `📦 Pedidos (${pedidos.length})` },
        { id: "venta_asistida", label: "🛍️ Venta WhatsApp" },
        { id: "catalogo", label: `👕 Catálogo (${productos.length})` },
        { id: "coleccion", label: "🔥 Colección & Promos" },
        { id: "staff", label: `👥 Equipo (${staffLista.length})` },
        { id: "postulaciones", label: `💼 CVs (${postulaciones.length})` },
      ]
    : [
        { id: "venta_asistida", label: "🛍️ Registrar Venta" },
        { id: "pedidos", label: `📦 Pedidos (${pedidos.length})` },
        { id: "mis_ventas", label: "💰 Mis Ventas" },
      ];

  return (
    <div className="min-h-screen bg-[#09090B] text-white">
      {aviso && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-[#141418] border border-purple-500 text-purple-200 px-5 py-3 rounded-full shadow-2xl text-xs font-bold flex items-center gap-3">
          <span>{aviso}</span>
          <button onClick={() => setAviso(null)}>✕</button>
        </div>
      )}

      {/* HEADER PANEL STAFF */}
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

        {/* NAVEGACIÓN POR PESTAÑAS */}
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
        {/* ====================================================================
            TAB 1: DASHBOARD ANALÍTICO (SOLO ADMIN)
           ==================================================================== */}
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
                      setTimeout(() => cargarTodo(tokenActivo, "ADMIN"), 50);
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
                  onClick={() => cargarTodo(tokenActivo, "ADMIN")}
                  className="bg-purple-600 hover:bg-purple-500 text-xs font-extrabold uppercase px-3 py-1.5 rounded-lg"
                >
                  Filtrar
                </button>
              </div>
            </div>

            {/* KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#121216] border border-purple-500/40 rounded-2xl p-5">
                <span className="text-[11px] font-bold text-zinc-400 uppercase">Ingresos Confirmados</span>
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
                <span className="text-[11px] text-zinc-400">{dashboard.prendas_vendidas} prendas vendidas</span>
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

            {/* Rankings */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              {[
                { titulo: "🏆 Ventas por Asesor / Canal", items: dashboard.por_vendedor },
                { titulo: "🔥 Prendas Más Vendidas", items: dashboard.prendas_top },
                { titulo: "📏 Tallas Más Pedidas", items: dashboard.tallas_top },
              ].map((bloque) => (
                <div key={bloque.titulo} className="bg-[#121216] border border-zinc-800 rounded-2xl p-5 space-y-3">
                  <h3 className="font-black uppercase text-purple-300">{bloque.titulo}</h3>
                  {bloque.items.length === 0 ? (
                    <p className="text-zinc-500">Sin datos en este período.</p>
                  ) : (
                    bloque.items.slice(0, 6).map((it) => (
                      <div key={it.etiqueta} className="flex justify-between border-b border-zinc-800/80 pb-1.5">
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

        {/* ====================================================================
            TAB 2: PEDIDOS, DESPACHOS Y ANULACIONES (ADMIN Y VENDEDORES)
           ==================================================================== */}
        {tabActiva === "pedidos" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {(["TODOS", "PENDIENTE_DESPACHO", "DESPACHADOS", "ANULADOS"] as const).map((est) => (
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
                ))}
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
                            f.despachado ? "bg-sky-600/20 text-sky-300" : "bg-zinc-800 text-zinc-300"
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
                        Asesor: <strong className="text-zinc-300">{f.vendedor_nombre}</strong> • Canal:{" "}
                        {f.canal_venta}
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

        {/* ====================================================================
            TAB 3: VENTA ASISTIDA POR WHATSAPP / POS (ADMIN Y VENDEDORES)
           ==================================================================== */}
        {tabActiva === "venta_asistida" && (
          <form
            onSubmit={registrarVentaAsistida}
            className="bg-[#121216] border border-purple-500/40 rounded-2xl p-5 sm:p-8 max-w-3xl mx-auto space-y-5"
          >
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-purple-400">
                Facturación Directa a nombre de {usuarioActual.nombre}
              </span>
              <h2 className="text-xl font-black uppercase mt-1">🛍️ Registrar Venta WhatsApp / POS</h2>
            </div>

            {/* Selector de prendas */}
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
                      <div key={idx} className="flex justify-between items-center bg-zinc-900 px-3 py-2 rounded-lg">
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

            {/* Datos del cliente */}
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
                <span className="font-bold text-zinc-300 block">Comprobante de transferencia (opcional):</span>
                {vComprobanteUrl && <span className="text-emerald-400 text-[11px]">✓ Archivo listo</span>}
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

        {/* ====================================================================
            TAB VENDEDOR: MIS VENTAS PERSONALES
           ==================================================================== */}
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
                <p className="text-2xl font-black text-emerald-400 mt-1">{misVentas.ventas_realizadas}</p>
              </div>
              <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-5">
                <span className="text-xs text-zinc-400 uppercase font-bold">Prendas Colocadas</span>
                <p className="text-2xl font-black text-white mt-1">{misVentas.prendas_vendidas}</p>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            TAB 4: CATÁLOGO E INVENTARIO CON PRESETS DE TALLAS (SOLO ADMIN)
           ==================================================================== */}
        {tabActiva === "catalogo" && esAdmin && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Formulario crear prenda */}
            <form
              onSubmit={crearProducto}
              className="lg:col-span-5 bg-[#121216] border border-purple-500/40 rounded-2xl p-5 sm:p-6 space-y-4"
            >
              <h2 className="text-lg font-black uppercase text-purple-400">➕ Publicar Nueva Prenda</h2>

              <input
                required
                placeholder="Nombre de la prenda (Ej: Jean Cargo Imperial)"
                value={prodNombre}
                onChange={(e) => setProdNombre(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 text-xs"
              />

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1">Categoría</label>
                  <select
                    value={prodCategoria}
                    onChange={(e) => {
                      const cat = e.target.value;
                      setProdCategoria(cat);
                      if (cat === "Jeans" || cat === "Pantalones" || cat === "Cargos") {
                        setTallasForm(PRESET_TALLAS_JEAN);
                      } else {
                        setTallasForm(PRESET_TALLAS_CAMISA);
                      }
                    }}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs"
                  >
                    <option value="Hoodies">Hoodies</option>
                    <option value="Camisas">Camisas</option>
                    <option value="Camisetas">Camisetas</option>
                    <option value="Chaquetas">Chaquetas</option>
                    <option value="Jeans">Jeans</option>
                    <option value="Cargos">Cargos / Pantalones</option>
                    <option value="Accesorios">Accesorios</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1">Género</label>
                  <select
                    value={prodGenero}
                    onChange={(e) => setProdGenero(e.target.value)}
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

              {/* Foto del producto */}
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-2 text-xs">
                <label className="font-bold text-zinc-300 block">Fotografía de la prenda:</label>
                <input
                  type="file"
                  accept="image/*"
                  disabled={subiendoMediaProd}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) subirImagenProducto(f);
                  }}
                  className="text-xs text-zinc-400 w-full"
                />
                {prodImagenUrl && (
                  <img
                    src={resolverUrlMedia(prodImagenUrl)}
                    alt="Vista previa"
                    className="h-28 w-auto object-contain rounded-lg border border-zinc-800"
                  />
                )}
              </div>

              {/* Presets rápidos de Tallas: Camisas vs Jeans */}
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold uppercase text-purple-300">Tallas y Stock Inicial:</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTallasForm(PRESET_TALLAS_CAMISA)}
                      className="bg-zinc-800 hover:bg-purple-600 text-[10px] font-extrabold uppercase px-2.5 py-1 rounded"
                    >
                      👕 Camisas (S-XL)
                    </button>
                    <button
                      type="button"
                      onClick={() => setTallasForm(PRESET_TALLAS_JEAN)}
                      className="bg-zinc-800 hover:bg-emerald-600 text-[10px] font-extrabold uppercase px-2.5 py-1 rounded"
                    >
                      👖 Jeans (28-36)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(tallasForm).map(([talla, cant]) => (
                    <div
                      key={talla}
                      className="flex items-center justify-between bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5"
                    >
                      <span className="font-black text-purple-300">{talla}</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          value={cant}
                          onChange={(e) =>
                            setTallasForm((prev) => ({
                              ...prev,
                              [talla]: Math.max(0, parseInt(e.target.value, 10) || 0),
                            }))
                          }
                          className="w-14 bg-zinc-950 border border-zinc-700 rounded px-1.5 py-0.5 text-center font-bold"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setTallasForm((prev) => {
                              const copia = { ...prev };
                              delete copia[talla];
                              return copia;
                            })
                          }
                          className="text-rose-400 font-bold"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Añadir talla personalizada */}
                <div className="flex gap-1.5 pt-1">
                  <input
                    placeholder="Otra talla (Ej: XXL o 38)"
                    value={nuevaTallaKey}
                    onChange={(e) => setNuevaTallaKey(e.target.value.toUpperCase())}
                    className="flex-1 bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    value={nuevaTallaCant}
                    onChange={(e) => setNuevaTallaCant(e.target.value)}
                    className="w-16 bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-xs text-center"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!nuevaTallaKey.trim()) return;
                      setTallasForm((prev) => ({
                        ...prev,
                        [nuevaTallaKey.trim()]: Math.max(0, parseInt(nuevaTallaCant, 10) || 0),
                      }));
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
                  <input type="checkbox" checked={prodDrop} onChange={(e) => setProdDrop(e.target.checked)} />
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
                Publicar Prenda en Tienda →
              </button>
            </form>

            {/* Lista de prendas e inventario editable */}
            <div className="lg:col-span-7 space-y-4">
              {productos.map((p) => (
                <div
                  key={p.id}
                  className="bg-[#121216] border border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap justify-between items-start gap-3">
                    <div className="flex items-center gap-3">
                      {p.imagen_url ? (
                        <img
                          src={resolverUrlMedia(p.imagen_url)}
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
                          {p.id} • {p.categoria} • {p.genero}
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
                            p.activo ? "Prenda ocultada de la tienda." : "Prenda activada en tienda."
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg font-extrabold uppercase ${
                          p.activo ? "bg-emerald-600/20 text-emerald-300" : "bg-rose-600/20 text-rose-300"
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
                    </div>
                  </div>

                  {/* Ajuste rápido de stock por talla */}
                  <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-2">
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(stockEditando[p.id] || p.tallas_stock).map(([talla, cant]) => (
                        <div
                          key={talla}
                          className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 px-2.5 py-1 rounded-lg"
                        >
                          <span className="font-black text-purple-300">{talla}:</span>
                          <input
                            type="number"
                            min={0}
                            value={cant}
                            onChange={(e) =>
                              setStockEditando((prev) => ({
                                ...prev,
                                [p.id]: {
                                  ...(prev[p.id] || p.tallas_stock),
                                  [talla]: Math.max(0, parseInt(e.target.value, 10) || 0),
                                },
                              }))
                            }
                            className="w-12 bg-zinc-950 border border-zinc-700 rounded px-1 py-0.5 text-center font-bold"
                          />
                        </div>
                      ))}
                    </div>
                    <button
                      onClick={() =>
                        actualizarProductoParcial(
                          p.id,
                          { tallas_stock: stockEditando[p.id] || p.tallas_stock },
                          `✅ Stock actualizado para ${p.nombre}.`
                        )
                      }
                      className="bg-purple-600/30 hover:bg-purple-600 border border-purple-500/40 text-purple-200 hover:text-white font-extrabold uppercase px-3 py-1.5 rounded-lg transition"
                    >
                      Guardar Stock
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ====================================================================
            TAB 5: COLECCIÓN Y REGLAS DE DESCUENTO (SOLO ADMIN)
           ==================================================================== */}
        {tabActiva === "coleccion" && esAdmin && coleccion && reglaDescuento && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={guardarColeccion}
              className="bg-[#121216] border border-zinc-800 rounded-2xl p-6 space-y-4 text-xs"
            >
              <h2 className="text-lg font-black uppercase text-purple-400">🔥 Banner Nueva Colección</h2>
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
                <label className="font-bold text-zinc-400 block mb-1">Imagen o Video del Banner:</label>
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
              <h2 className="text-lg font-black uppercase text-emerald-400">🎁 Cupones, Combos y Envío Gratis</h2>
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
                    onChange={(e) => setReglaDescuento({ ...reglaDescuento, tipo_descuento: e.target.value })}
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
                      setReglaDescuento({ ...reglaDescuento, valor_descuento: Number(e.target.value) })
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
                      setReglaDescuento({ ...reglaDescuento, cantidad_minima_prendas: Number(e.target.value) })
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
                      setReglaDescuento({ ...reglaDescuento, envio_gratis_desde_cop: Number(e.target.value) })
                    }
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
                  />
                </div>
              </div>
              <input
                value={reglaDescuento.codigo_cupon}
                onChange={(e) => setReglaDescuento({ ...reglaDescuento, codigo_cupon: e.target.value.toUpperCase() })}
                placeholder="Código cupón (Ej: URBANVIP)"
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 uppercase font-bold"
              />
              <input
                value={reglaDescuento.mensaje_promo}
                onChange={(e) => setReglaDescuento({ ...reglaDescuento, mensaje_promo: e.target.value })}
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

        {/* ====================================================================
            TAB 6: EQUIPO STAFF — MULTI-ADMINISTRADOR Y VENDEDORES (SOLO ADMIN)
           ==================================================================== */}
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
                <h2 className="text-lg font-black uppercase mt-0.5">➕ Crear Administrador o Vendedor</h2>
              </div>

              <div>
                <label className="text-zinc-400 font-bold block mb-1">Nombre completo del integrante:</label>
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
                  <option value="VENDEDOR">🛍️ VENDEDOR (Ventas WhatsApp, Pedidos y Mis Ventas)</option>
                  <option value="ADMIN">👑 ADMINISTRADOR (Acceso Total, Catálogo, Dashboard y Equipo)</option>
                </select>
              </div>

              <div>
                <label className="text-zinc-400 font-bold block mb-1">Clave / Token de acceso personal:</label>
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

        {/* ====================================================================
            TAB 7: POSTULACIONES / HOJAS DE VIDA (SOLO ADMIN)
           ==================================================================== */}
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

      {/* MODAL ANULAR FACTURA */}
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
              <button type="submit" className="bg-rose-600 px-4 py-2 rounded-lg font-extrabold uppercase">
                Confirmar Anulación
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}