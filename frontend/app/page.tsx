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
  items: ItemFactura[];
  detalle_items: string;
  subtotal_prendas_cop: number;
  descuento_aplicado_cop: number;
  valor_domicilio_cop: number;
  total_pagado_cop: number;
  estado_pago: string;
}

interface ItemCarrito {
  producto: Producto;
  talla: string;
  cantidad: number;
  precioUnitario: number;
  reservaId?: string;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
const WHATSAPP_TIENDA = "573000000000";
const TIKTOK_URL = "https://www.tiktok.com/@urban_streetfyc?_r=1&_t=ZS-9C3p04HQNls";

const GEOGRAFIA: Record<string, Record<string, string[]>> = {
  Colombia: {
    "Bogotá D.C.": ["Bogotá D.C."],
    Cundinamarca: ["Soacha", "Chía", "Mosquera", "Funza", "Madrid", "Facatativá", "Zipaquirá", "Cajicá", "Fusagasugá", "Girardot"],
    Antioquia: ["Medellín", "Envigado", "Itagüí", "Bello", "Sabaneta", "Rionegro"],
    "Valle del Cauca": ["Cali", "Palmira", "Jamundí", "Yumbo", "Buenaventura"],
    Atlántico: ["Barranquilla", "Soledad", "Malambo"],
    Santander: ["Bucaramanga", "Floridablanca", "Girón", "Piedecuesta"],
    Bolívar: ["Cartagena de Indias", "Turbaco"],
    Tolima: ["Ibagué", "Espinal", "Melgar"],
    Risaralda: ["Pereira", "Dosquebradas"],
    Caldas: ["Manizales", "La Dorada"],
    Quindío: ["Armenia", "Calarcá"],
    Huila: ["Neiva", "Pitalito"],
    Meta: ["Villavicencio", "Acacías"],
    "Norte de Santander": ["Cúcuta", "Ocaña"],
    Boyacá: ["Tunja", "Duitama", "Sogamoso"],
    Cesar: ["Valledupar"],
    Córdoba: ["Montería"],
    Magdalena: ["Santa Marta"],
    Sucre: ["Sincelejo"],
    Nariño: ["Pasto", "Ipiales"],
    Cauca: ["Popayán"],
    Casanare: ["Yopal"],
  },
  "Estados Unidos": {
    Florida: ["Miami", "Orlando", "Tampa"],
    California: ["Los Ángeles", "San Francisco"],
    "New York": ["New York City", "Brooklyn"],
  },
  España: {
    Madrid: ["Madrid", "Móstoles"],
    Cataluña: ["Barcelona"],
  },
};

export default function UrbanStreetPlatform() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [coleccion, setColeccion] = useState<NuevaColeccionConfig | null>(null);
  const [reglaDescuento, setReglaDescuento] = useState<ReglaDescuento | null>(null);
  const [categoriaActiva, setCategoriaActiva] = useState("Todas");
  const [generoFiltro, setGeneroFiltro] = useState("Todos");
  const [soloOfertas, setSoloOfertas] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [tallasSeleccionadas, setTallasSeleccionadas] = useState<Record<string, string>>({});

  // Modal flotante con Zoom 2.2x
  const [productoZoomModal, setProductoZoomModal] = useState<Producto | null>(null);
  const [zoomActivo, setZoomActivo] = useState(false);
  const [zoomCoords, setZoomCoords] = useState({ x: 50, y: 50 });

  const [countdown, setCountdown] = useState({ dias: 0, horas: 0, min: 0, seg: 0, lanzada: true });
  const [modoOutfit, setModoOutfit] = useState<"catalogo" | "carrito">("catalogo");
  const [seleccionComboIds, setSeleccionComboIds] = useState<string[]>([]);

  const [carritoAbierto, setCarritoAbierto] = useState(false);
  const [carrito, setCarrito] = useState<ItemCarrito[]>([]);
  const [cuponInput, setCuponInput] = useState("");
  const [notificacion, setNotificacion] = useState<string | null>(null);

  const [tablaTallasAbierta, setTablaTallasAbierta] = useState(false);
  const [privacidadAbierta, setPrivacidadAbierta] = useState(false);
  const [garantiasAbierta, setGarantiasAbierta] = useState(false);
  const [trabajaAbierto, setTrabajaAbierto] = useState(false);

  const [cvNombre, setCvNombre] = useState("");
  const [cvCiudad, setCvCiudad] = useState("");
  const [cvWhatsapp, setCvWhatsapp] = useState("");
  const [cvArchivo, setCvArchivo] = useState<File | null>(null);
  const [enviandoCv, setEnviandoCv] = useState(false);

  const [checkoutAbierto, setCheckoutAbierto] = useState(false);
  const [clienteNombre, setClienteNombre] = useState("");
  const [clienteWhatsapp, setClienteWhatsapp] = useState("");
  const [pais, setPais] = useState("Colombia");
  const [departamento, setDepartamento] = useState("Bogotá D.C.");
  const [ciudad, setCiudad] = useState("Bogotá D.C.");
  const [direccion, setDireccion] = useState("");
  const [tipoEntrega, setTipoEntrega] = useState("Estándar Programado");
  const [fechaEntrega, setFechaEntrega] = useState("Mañana | 2:00 PM - 6:00 PM");
  const [metodoPago, setMetodoPago] = useState("WOMPI");
  const [cotizacionEnvio, setCotizacionEnvio] = useState({
    express_habilitado: true,
    valor_domicilio_cop: 9500,
    tiempo_estimado: "1 a 2 días hábiles (Bogotá D.C.)",
    nota_tarifa: "Tarifa urbana estándar garantizada en Bogotá D.C.",
  });

  const [pasarelaPendiente, setPasarelaPendiente] = useState<FacturaAutomatica | null>(null);
  const [facturaFinal, setFacturaFinal] = useState<FacturaAutomatica | null>(null);

  const [chatAbierto, setChatAbierto] = useState(false);
  const [estatura, setEstatura] = useState("177");
  const [mensajeIA, setMensajeIA] = useState("");
  const [historialChat, setHistorialChat] = useState<{ autor: "ia" | "user"; texto: string }[]>([
    {
      autor: "ia",
      texto:
        "¡Qué más, parce! 👑 Soy Gilder, tu asesor de moda en Urban Street. Dime tu estatura o qué pinta estás buscando para darte la talla exacta según nuestro stock en vivo.",
    },
  ]);

  const mostrarAviso = (msg: string) => {
    setNotificacion(msg);
    setTimeout(() => setNotificacion(null), 5500);
  };

  const sincronizarConRust = async () => {
    try {
      const [resProd, resDesc, resCol] = await Promise.all([
        fetch(`${API_URL}/api/productos`),
        fetch(`${API_URL}/api/regla-descuento`),
        fetch(`${API_URL}/api/coleccion`),
      ]);
      if (resProd.ok) {
        const lista: Producto[] = await resProd.json();
        setProductos(lista);
        setTallasSeleccionadas((prev) => {
          const copia = { ...prev };
          lista.forEach((p) => {
            if (!copia[p.id]) {
              const disp = Object.entries(p.tallas_stock).find(([, c]) => c > 0);
              const prim = Object.keys(p.tallas_stock)[0];
              if (disp) copia[p.id] = disp[0];
              else if (prim) copia[p.id] = prim;
            }
          });
          return copia;
        });
      }
      if (resDesc.ok) setReglaDescuento(await resDesc.json());
      if (resCol.ok) setColeccion(await resCol.json());
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    sincronizarConRust();

    const params = new URLSearchParams(window.location.search);
    const wompiTxId = params.get("id");
    if (wompiTxId) {
      fetch(`${API_URL}/api/pagos/wompi/verificar/${wompiTxId}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((fac: FacturaAutomatica | null) => {
          if (fac) {
            setFacturaFinal(fac);
            sincronizarConRust();
            window.history.replaceState({}, "", window.location.pathname);
          }
        });
    }
  }, []);

  useEffect(() => {
    if (!coleccion) return;
    const actualizarReloj = () => {
      const objetivo = new Date(coleccion.fecha_lanzamiento_iso).getTime();
      const diff = objetivo - Date.now();
      if (isNaN(objetivo) || diff <= 0) {
        setCountdown({ dias: 0, horas: 0, min: 0, seg: 0, lanzada: true });
      } else {
        setCountdown({
          dias: Math.floor(diff / (1000 * 60 * 60 * 24)),
          horas: Math.floor((diff / (1000 * 60 * 60)) % 24),
          min: Math.floor((diff / 1000 / 60) % 60),
          seg: Math.floor((diff / 1000) % 60),
          lanzada: false,
        });
      }
    };
    actualizarReloj();
    const timer = setInterval(actualizarReloj, 1000);
    return () => clearInterval(timer);
  }, [coleccion]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      const esExpress = tipoEntrega.toLowerCase().includes("express");
      try {
        const res = await fetch(`${API_URL}/api/calcular-envio`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pais, departamento, ciudad, direccion, es_express: esExpress }),
        });
        if (res.ok) {
          const data = await res.json();
          setCotizacionEnvio({
            express_habilitado: data.express_habilitado,
            valor_domicilio_cop: data.valor_domicilio_cop,
            tiempo_estimado: data.tiempo_estimado,
            nota_tarifa: data.nota_tarifa,
          });
          if (!data.express_habilitado && esExpress) setTipoEntrega("Estándar Programado");
        }
      } catch (e) {
        console.error(e);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [pais, departamento, ciudad, direccion, tipoEntrega]);

  const agregarAlCarrito = (producto: Producto, tallaForzada?: string) => {
    const talla = tallaForzada || tallasSeleccionadas[producto.id];
    if (!talla) return;
    const stock = producto.tallas_stock[talla] ?? 0;
    if (stock <= 0) {
      mostrarAviso(`❌ Agotado en talla ${talla}, parce.`);
      return;
    }

    const precioUnitario = producto.precio_descuento ?? producto.precio;
    setCarrito((prev) => {
      const idx = prev.findIndex((i) => i.producto.id === producto.id && i.talla === talla);
      if (idx > -1) {
        const copia = [...prev];
        if (copia[idx].cantidad < stock) copia[idx].cantidad += 1;
        else mostrarAviso(`⚠️ Solo quedan ${stock} unidades en talla ${talla}.`);
        return copia;
      }
      return [...prev, { producto, talla, cantidad: 1, precioUnitario }];
    });
    setCarritoAbierto(true);
  };

  const apartar10Min = async (producto: Producto) => {
    const talla = tallasSeleccionadas[producto.id];
    if (!talla) return;
    const res = await fetch(`${API_URL}/api/reservar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ producto_id: producto.id, talla, cantidad: 1 }),
    });
    if (res.ok) {
      const reserva = await res.json();
      setCarrito((prev) => [
        ...prev,
        {
          producto,
          talla,
          cantidad: 1,
          precioUnitario: producto.precio_descuento ?? producto.precio,
          reservaId: reserva.reserva_id,
        },
      ]);
      mostrarAviso(`⏳ ¡De una! Talla ${talla} separada por 10 min (${reserva.reserva_id}).`);
      setCarritoAbierto(true);
      sincronizarConRust();
    } else {
      mostrarAviso(`⚠️ ${await res.text()}`);
    }
  };

  const totalPrendasCarrito = carrito.reduce((acc, i) => acc + i.cantidad, 0);
  const subtotalCarrito = carrito.reduce((acc, i) => acc + i.precioUnitario * i.cantidad, 0);
  const cuponEsValido =
    reglaDescuento &&
    cuponInput.trim().length > 0 &&
    cuponInput.trim().toUpperCase() === reglaDescuento.codigo_cupon.toUpperCase();

  const aplicaPromoCarrito =
    reglaDescuento?.activa &&
    (cuponEsValido ||
      totalPrendasCarrito >= reglaDescuento.cantidad_minima_prendas ||
      subtotalCarrito >= reglaDescuento.monto_minimo_cop);

  const descuentoCarrito =
    aplicaPromoCarrito && reglaDescuento
      ? reglaDescuento.tipo_descuento === "MONTO_FIJO"
        ? Math.min(reglaDescuento.valor_descuento, subtotalCarrito)
        : Math.round((subtotalCarrito * reglaDescuento.valor_descuento) / 100)
      : 0;

  const envioEsGratis =
    reglaDescuento?.activa &&
    reglaDescuento.envio_gratis_desde_cop > 0 &&
    subtotalCarrito - descuentoCarrito >= reglaDescuento.envio_gratis_desde_cop &&
    !tipoEntrega.toLowerCase().includes("express");

  const valorDomicilioFinal = envioEsGratis ? 0 : cotizacionEnvio.valor_domicilio_cop;
  const totalConEnvio = subtotalCarrito - descuentoCarrito + valorDomicilioFinal;

  const procesarCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (carrito.length === 0) return;

    const res = await fetch(`${API_URL}/api/orden`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: carrito.map((i) => ({
          producto_id: i.producto.id,
          talla: i.talla,
          cantidad: i.cantidad,
        })),
        cliente_nombre: clienteNombre,
        cliente_whatsapp: clienteWhatsapp,
        pais,
        departamento,
        ciudad,
        direccion_envio: direccion,
        tipo_entrega: tipoEntrega,
        fecha_entrega_programada: fechaEntrega,
        canal: "WEB",
        metodo_pago: metodoPago,
        es_combo_outfit: Boolean(aplicaPromoCarrito),
        cupon_aplicado: cuponInput || null,
      }),
    });

    if (res.ok) {
      const factura: FacturaAutomatica = await res.json();
      setCarrito([]);
      setCheckoutAbierto(false);
      setCarritoAbierto(false);
      sincronizarConRust();

      if (metodoPago === "CONTRAENTREGA") {
        setFacturaFinal(factura);
      } else if (metodoPago === "WOMPI") {
        const resWompi = await fetch(`${API_URL}/api/pagos/wompi/iniciar`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ numero_factura: factura.numero_factura }),
        });
        if (resWompi.ok) {
          const wompiData = await resWompi.json();
          if (wompiData.modo_real && wompiData.checkout_url) {
            window.location.href = wompiData.checkout_url;
            return;
          }
        }
        setPasarelaPendiente(factura);
      } else {
        setPasarelaPendiente(factura);
      }
    } else {
      mostrarAviso(`⚠️ ${await res.text()}`);
    }
  };

  const responderPasarelaLocal = async (estadoTransaccion: "APPROVED" | "DECLINED") => {
    if (!pasarelaPendiente) return;
    const res = await fetch(`${API_URL}/api/webhook/pagos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        numero_factura: pasarelaPendiente.numero_factura,
        estado_transaccion: estadoTransaccion,
      }),
    });
    if (res.ok) {
      const actualizada: FacturaAutomatica = await res.json();
      setPasarelaPendiente(null);
      setFacturaFinal(actualizada);
      sincronizarConRust();
      if (estadoTransaccion === "APPROVED") {
        mostrarAviso(`✅ ¡Pago recibido! Factura ${actualizada.numero_factura} confirmada.`);
      } else {
        mostrarAviso(`❌ Pago rechazado. Las prendas volvieron al inventario.`);
      }
    }
  };

  const enviarPostulacionCV = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cvArchivo) return;
    setEnviandoCv(true);
    try {
      const fd = new FormData();
      fd.append("nombre_completo", cvNombre);
      fd.append("ciudad", cvCiudad);
      fd.append("whatsapp", cvWhatsapp);
      fd.append("cv", cvArchivo);

      const res = await fetch(`${API_URL}/api/trabaja-con-nosotros`, { method: "POST", body: fd });
      if (res.ok) {
        const data = await res.json();
        mostrarAviso(`👑 ¡Gracias ${cvNombre}! Tu hoja de vida (${data.radicado}) fue enviada.`);
        setTrabajaAbierto(false);
        setCvNombre("");
        setCvCiudad("");
        setCvWhatsapp("");
        setCvArchivo(null);
      }
    } finally {
      setEnviandoCv(false);
    }
  };

  const enviarMensajeIA = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = mensajeIA.trim() || `Mido ${estatura}cm, recomiéndame una pinta`;
    setHistorialChat((prev) => [...prev, { autor: "user", texto: msg }]);
    setMensajeIA("");
    const res = await fetch(`${API_URL}/api/bot/whatsapp-ia`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ telefono_cliente: "WEB", mensaje: msg, estatura_cm: parseInt(estatura) || 177 }),
    });
    if (res.ok) {
      const data = await res.json();
      setHistorialChat((prev) => [...prev, { autor: "ia", texto: data.respuesta_texto }]);
    }
  };

  const manejarMovimientoZoom = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomCoords({ x, y });
  };

  const categorias = ["Todas", ...Array.from(new Set(productos.map((p) => p.categoria)))];
  const productosFiltrados = productos.filter((p) => {
    const okCat = categoriaActiva === "Todas" || p.categoria === categoriaActiva;
    const okGen = generoFiltro === "Todos" || p.genero === generoFiltro;
    const okOferta = !soloOfertas || p.precio_descuento !== null;
    const okBusq = p.nombre.toLowerCase().includes(busqueda.toLowerCase());
    return okCat && okGen && okOferta && okBusq;
  });

  return (
    <div className="min-h-screen bg-[#09090B] text-white">
      <div className="bg-gradient-to-r from-purple-950 via-purple-600 to-purple-950 text-center text-[11px] sm:text-xs font-extrabold tracking-[0.16em] py-2 px-4 uppercase">
        ⚡ NUEVA COLECCIÓN • DESPACHOS DESDE BOGOTÁ D.C. A TODA COLOMBIA • PAGOS SEGUROS CON WOMPI ⚡
      </div>

      {notificacion && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-[#141418] border border-purple-500 text-purple-200 px-5 py-3 rounded-full shadow-2xl text-xs sm:text-sm font-bold flex items-center gap-3">
          <span>{notificacion}</span>
          <button onClick={() => setNotificacion(null)}>✕</button>
        </div>
      )}

      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-[#09090B]/95 backdrop-blur border-b border-zinc-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between gap-4">
          <a href="#" className="flex items-center gap-2.5">
            <span className="text-2xl">👑</span>
            <div className="leading-none">
              <span className="block text-lg sm:text-xl font-black uppercase italic tracking-wider">
                URBAN <span className="text-purple-500">STREET</span>
              </span>
              <span className="text-[9px] tracking-[0.25em] text-zinc-500 uppercase font-bold">
                Bogotá D.C. • Estatus Streetwear
              </span>
            </div>
          </a>

          <nav className="hidden lg:flex items-center gap-6 text-xs font-extrabold uppercase tracking-[0.14em] text-zinc-300">
            <a href="#nueva-coleccion" className="text-purple-400 hover:text-purple-300 transition">
              Nueva Colección
            </a>
            <a href="#catalogo" className="hover:text-white transition">
              Catálogo
            </a>
            <a href="#arma-pinta" className="hover:text-purple-400 transition">
              Arma tu Pinta
            </a>
            <button
              onClick={() => setTablaTallasAbierta(true)}
              className="hover:text-purple-300 transition underline underline-offset-4"
            >
              Guía Tallas USA
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="🔍 Buscar..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="hidden md:block bg-zinc-900 border border-zinc-800 focus:border-purple-500 rounded-lg px-3 py-1.5 text-xs w-36"
            />
            <a
              href="/admin"
              className="text-[11px] font-bold uppercase border border-zinc-700 hover:border-purple-500 bg-zinc-900 px-3 py-2 rounded-lg transition"
            >
              Staff
            </a>
            <button
              onClick={() => setCarritoAbierto(true)}
              className="bg-purple-600 hover:bg-purple-500 text-xs font-extrabold uppercase px-3.5 py-2 rounded-lg flex items-center gap-2 shadow-lg shadow-purple-700/30 transition"
            >
              <span>🛒</span>
              <span className="hidden sm:inline">Mi Bolsa</span>
              <span className="bg-black/40 px-1.5 py-0.5 rounded">{totalPrendasCarrito}</span>
            </button>
          </div>
        </div>
      </header>

      {/* NUEVA COLECCIÓN */}
      {coleccion?.activa && (
        <section
          id="nueva-coleccion"
          className="relative overflow-hidden border-b border-zinc-900 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-purple-900/35 via-[#09090B] to-[#09090B]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-5">
              <div className="flex flex-wrap gap-2">
                {coleccion.etiquetas.map((tag, i) => (
                  <span
                    key={i}
                    className="bg-purple-600/20 border border-purple-500/50 text-purple-300 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.18em] px-3 py-1 rounded-full"
                  >
                    ⚡ {tag}
                  </span>
                ))}
              </div>
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-purple-400">{coleccion.subtitulo}</p>
              <h1 style={{ color: coleccion.color_texto }} className={`text-4xl sm:text-6xl uppercase leading-[0.96] ${coleccion.tipografia}`}>
                {coleccion.titulo}
              </h1>
              <p className="text-zinc-300 text-sm sm:text-base max-w-xl leading-relaxed">{coleccion.descripcion}</p>
              {!countdown.lanzada ? (
                <div className="bg-[#121216] border border-purple-500/40 rounded-2xl p-5 max-w-md space-y-3">
                  <span className="text-xs font-extrabold uppercase tracking-widest text-purple-400 block">
                    ⏳ Lanzamiento Oficial en:
                  </span>
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {[
                      { l: "DÍAS", v: countdown.dias },
                      { l: "HRS", v: countdown.horas },
                      { l: "MIN", v: countdown.min },
                      { l: "SEG", v: countdown.seg },
                    ].map((c) => (
                      <div key={c.l} className="bg-zinc-950 border border-zinc-800 rounded-xl py-2.5">
                        <span className="block text-2xl font-black font-mono text-white">{String(c.v).padStart(2, "0")}</span>
                        <span className="text-[10px] font-bold text-purple-400">{c.l}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-3 pt-2">
                  <a href="#catalogo" className="bg-purple-600 hover:bg-purple-500 text-white font-extrabold uppercase tracking-widest text-xs px-7 py-4 rounded-xl transition shadow-xl shadow-purple-700/30">
                    Comprar Nueva Colección
                  </a>
                  <a href="#arma-pinta" className="bg-zinc-900 hover:bg-zinc-800 border border-purple-500/50 text-white font-extrabold uppercase tracking-widest text-xs px-6 py-4 rounded-xl transition">
                    🔥 Armar mi Pinta
                  </a>
                </div>
              )}
            </div>

            <div className="lg:col-span-6">
              <div className="relative rounded-2xl overflow-hidden border border-purple-500/40 bg-[#121216] shadow-2xl shadow-purple-950/40 min-h-[300px] sm:min-h-[380px] flex items-center justify-center">
                {countdown.lanzada && coleccion.media_url ? (
                  coleccion.media_tipo === "video" ? (
                    <video src={coleccion.media_url} autoPlay loop muted playsInline className="w-full h-auto max-h-[460px] object-contain" />
                  ) : (
                    <img src={coleccion.media_url} alt={coleccion.titulo} className="w-full h-auto max-h-[460px] object-contain" />
                  )
                ) : (
                  <div className="p-8 text-center space-y-3">
                    <span className="text-6xl block animate-bounce">👑</span>
                    <span className="inline-block bg-purple-600 text-[10px] font-black uppercase px-3 py-1 rounded-full">
                      COLECCIÓN ACTIVA
                    </span>
                    <h3 className="text-xl font-black uppercase">{coleccion.titulo}</h3>
                    <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                      Precios exclusivos de lanzamiento y despachos inmediatos desde Bogotá D.C.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* CATÁLOGO PRINCIPAL CON FOTOS EN TAMAÑO ORIGINAL Y MODAL FLOTANTE CON ZOOM */}
      <section id="catalogo" className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black uppercase">Catálogo Oficial</h2>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-xs text-zinc-400">Haz clic en cualquier fotografía para abrir vista ampliada con zoom</span>
              <button onClick={() => setTablaTallasAbierta(true)} className="text-xs text-purple-400 hover:text-purple-300 font-bold underline">
                📏 Tabla de Tallas USA / Colombia
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {["Todos", "Unisex", "Hombre", "Mujer"].map((gen) => (
              <button
                key={gen}
                onClick={() => setGeneroFiltro(gen)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase ${
                  generoFiltro === gen ? "bg-zinc-200 text-black" : "bg-zinc-900 text-zinc-400 border border-zinc-800"
                }`}
              >
                {gen}
              </button>
            ))}
            {categorias.map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  setCategoriaActiva(cat);
                  setSoloOfertas(false);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase transition ${
                  categoriaActiva === cat && !soloOfertas ? "bg-purple-600 text-white" : "bg-zinc-900 text-zinc-400 border border-zinc-800"
                }`}
              >
                {cat}
              </button>
            ))}
            <button
              onClick={() => setSoloOfertas(!soloOfertas)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase transition ${
                soloOfertas ? "bg-rose-600 text-white" : "bg-zinc-900 text-rose-400 border border-rose-500/30"
              }`}
            >
              🔥 Ofertas
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7 items-start">
          {productosFiltrados.map((prod) => {
            const tallaActual = tallasSeleccionadas[prod.id] || "";
            const stockTalla = prod.tallas_stock[tallaActual] ?? 0;
            const stockTotalProducto = Object.values(prod.tallas_stock).reduce((a, b) => a + b, 0);
            const precioFinal = prod.precio_descuento ?? prod.precio;

            return (
              <div key={prod.id} className="bg-[#121216] border border-zinc-800 hover:border-purple-500/70 rounded-2xl overflow-hidden flex flex-col justify-between transition group">
                <div>
                  {/* Contenedor que respeta la proporción y tamaño original de la fotografía */}
                  <div
                    onClick={() => {
                      setProductoZoomModal(prod);
                      setZoomActivo(false);
                    }}
                    className="relative bg-zinc-950 flex items-center justify-center overflow-hidden cursor-zoom-in min-h-[260px]"
                  >
                    <div className="absolute top-3 left-3 z-10 flex flex-col gap-1">
                      {prod.es_drop_exclusivo && (
                        <span className="bg-purple-600 text-[10px] font-black uppercase px-2.5 py-1 rounded shadow">Drop Top</span>
                      )}
                      {prod.ultimas_unidades && stockTotalProducto > 0 && (
                        <span className="bg-amber-500 text-black text-[10px] font-black uppercase px-2.5 py-1 rounded shadow">
                          🔥 Últimas Unidades
                        </span>
                      )}
                      {stockTotalProducto === 0 && (
                        <span className="bg-rose-600 text-white text-[10px] font-black uppercase px-2.5 py-1 rounded shadow">
                          Agotado
                        </span>
                      )}
                      <span className="bg-black/75 border border-zinc-700 text-[10px] font-bold uppercase px-2 py-0.5 rounded w-fit">
                        {prod.genero}
                      </span>
                    </div>

                    <span className="absolute bottom-3 right-3 z-10 bg-black/80 border border-purple-500/50 text-purple-300 text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full">
                      🔍 Ampliar / Zoom
                    </span>

                    {prod.precio_descuento && (
                      <span className="absolute top-3 right-3 z-10 bg-rose-600 text-[10px] font-black uppercase px-2.5 py-1 rounded shadow">
                        Oferta
                      </span>
                    )}

                    {prod.imagen_url ? (
                      <img
                        src={prod.imagen_url}
                        alt={prod.nombre}
                        className="w-full h-auto max-h-[460px] object-contain mx-auto group-hover:scale-[1.03] transition duration-300"
                      />
                    ) : (
                      <div className="text-center p-10">
                        <span className="text-6xl block mb-2">{prod.categoria.toLowerCase().includes("cargo") ? "👖" : "🧥"}</span>
                        <span className="text-xs font-extrabold uppercase tracking-widest text-purple-400">{prod.categoria}</span>
                      </div>
                    )}
                  </div>

                  <div className="p-5 space-y-4">
                    <div>
                      <h3
                        onClick={() => {
                          setProductoZoomModal(prod);
                          setZoomActivo(false);
                        }}
                        className="font-extrabold text-lg hover:text-purple-400 cursor-pointer transition"
                      >
                        {prod.nombre}
                      </h3>
                      <div className="flex items-baseline gap-2.5 mt-1">
                        <span className="text-xl font-black text-purple-400">${precioFinal.toLocaleString("es-CO")} COP</span>
                        {prod.precio_descuento && (
                          <span className="text-xs text-zinc-500 line-through">${prod.precio.toLocaleString("es-CO")}</span>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-2">
                        <span className="text-zinc-400">Talla ({prod.genero}):</span>
                        <span className={stockTalla > 0 ? "text-emerald-400 font-bold" : "text-rose-500 font-bold"}>
                          {stockTalla > 0 ? `${stockTalla} disponibles` : "Agotado"}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(prod.tallas_stock).map(([t, cant]) => (
                          <button
                            key={t}
                            onClick={() => setTallasSeleccionadas((prev) => ({ ...prev, [prod.id]: t }))}
                            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold border transition ${
                              tallaActual === t
                                ? "bg-purple-600 border-purple-500 text-white"
                                : cant > 0
                                ? "bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-purple-400"
                                : "bg-zinc-950 border-zinc-800 text-zinc-600 line-through"
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-5 pt-0 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      disabled={stockTalla === 0}
                      onClick={() => agregarAlCarrito(prod)}
                      className="bg-purple-600 hover:bg-purple-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-xs font-extrabold uppercase py-3 rounded-lg transition"
                    >
                      + Llevar Prenda
                    </button>
                    <a
                      href={`https://wa.me/${WHATSAPP_TIENDA}?text=${encodeURIComponent(
                        `¡Qué más Urban Street! 👑 Me interesa *${prod.nombre}* (${prod.genero}) en talla *${tallaActual}* ($${precioFinal.toLocaleString("es-CO")} COP).`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold uppercase py-3 rounded-lg text-center transition"
                    >
                      💬 WhatsApp
                    </a>
                  </div>
                  <button
                    disabled={stockTalla === 0}
                    onClick={() => apartar10Min(prod)}
                    className="w-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 hover:border-purple-500 disabled:opacity-40 text-zinc-300 text-[11px] font-bold uppercase py-2 rounded-lg transition"
                  >
                    ⏳ Separar Talla 10 Minutos
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* MODAL FLOTANTE CON ZOOM INTERACTIVO */}
      {productoZoomModal && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#141418] border border-purple-500/60 rounded-2xl max-w-4xl w-full overflow-hidden grid grid-cols-1 md:grid-cols-12 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="md:col-span-7 relative bg-zinc-950 flex items-center justify-center min-h-[340px] md:min-h-[500px] overflow-hidden select-none">
              <div
                onMouseMove={manejarMovimientoZoom}
                onMouseEnter={() => setZoomActivo(true)}
                onMouseLeave={() => setZoomActivo(false)}
                onClick={() => setZoomActivo(!zoomActivo)}
                className="w-full h-full flex items-center justify-center cursor-zoom-in overflow-hidden p-2"
              >
                {productoZoomModal.imagen_url ? (
                  <img
                    src={productoZoomModal.imagen_url}
                    alt={productoZoomModal.nombre}
                    style={
                      zoomActivo
                        ? { transform: "scale(2.2)", transformOrigin: `${zoomCoords.x}% ${zoomCoords.y}%` }
                        : { transform: "scale(1)" }
                    }
                    className="w-full h-auto max-h-[480px] object-contain transition-transform duration-150 ease-out"
                  />
                ) : (
                  <div className="text-center p-10">
                    <span className="text-8xl block mb-3">{productoZoomModal.categoria.toLowerCase().includes("cargo") ? "👖" : "🧥"}</span>
                    <p className="text-xs text-purple-400 font-bold uppercase">Vista Previa {productoZoomModal.categoria}</p>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setZoomActivo(!zoomActivo)}
                className="absolute bottom-4 left-4 bg-black/80 border border-purple-500/60 text-purple-300 text-xs font-extrabold px-3.5 py-1.5 rounded-full"
              >
                {zoomActivo ? "🔍 Alejar (1x)" : "🔎 Activar Zoom (2.2x)"}
              </button>
            </div>

            <div className="md:col-span-5 p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-purple-400">
                      {productoZoomModal.categoria} • {productoZoomModal.genero}
                    </span>
                    <h3 className="text-2xl font-black uppercase mt-1">{productoZoomModal.nombre}</h3>
                    {productoZoomModal.ultimas_unidades && (
                      <span className="inline-block mt-1 bg-amber-500 text-black text-[10px] font-black uppercase px-2.5 py-0.5 rounded">
                        🔥 Últimas Unidades
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => setProductoZoomModal(null)}
                    className="bg-zinc-900 hover:bg-zinc-800 w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-white"
                  >
                    ✕
                  </button>
                </div>

                <div className="flex items-baseline gap-3">
                  <span className="text-2xl font-black text-purple-400">
                    ${(productoZoomModal.precio_descuento ?? productoZoomModal.precio).toLocaleString("es-CO")} COP
                  </span>
                  {productoZoomModal.precio_descuento && (
                    <span className="text-sm text-zinc-500 line-through">${productoZoomModal.precio.toLocaleString("es-CO")}</span>
                  )}
                </div>

                <p className="text-xs text-zinc-400 leading-relaxed">
                  Mueve el cursor o toca la fotografía para inspeccionar costuras, tela y detalles con zoom de alta precisión.
                </p>

                <div>
                  <div className="flex justify-between text-xs mb-2">
                    <span className="font-bold text-zinc-300">Selecciona tu talla:</span>
                    <button
                      onClick={() => {
                        setProductoZoomModal(null);
                        setTablaTallasAbierta(true);
                      }}
                      className="text-purple-400 underline font-bold"
                    >
                      Guía de tallas
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(productoZoomModal.tallas_stock).map(([t, cant]) => {
                      const sel = tallasSeleccionadas[productoZoomModal.id] === t;
                      return (
                        <button
                          key={t}
                          onClick={() => setTallasSeleccionadas((prev) => ({ ...prev, [productoZoomModal.id]: t }))}
                          className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border transition ${
                            sel
                              ? "bg-purple-600 border-purple-400 text-white"
                              : cant > 0
                              ? "bg-zinc-900 border-zinc-700 text-zinc-300"
                              : "bg-zinc-950 border-zinc-800 text-zinc-600 line-through"
                          }`}
                        >
                          {t} ({cant})
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-zinc-800">
                <button
                  disabled={(productoZoomModal.tallas_stock[tallasSeleccionadas[productoZoomModal.id]] ?? 0) === 0}
                  onClick={() => {
                    agregarAlCarrito(productoZoomModal);
                    setProductoZoomModal(null);
                  }}
                  className="w-full bg-purple-600 hover:bg-purple-500 disabled:bg-zinc-800 text-white font-extrabold uppercase text-xs py-3.5 rounded-xl transition"
                >
                  🛒 Agregar a mi Bolsa
                </button>
                <a
                  href={`https://wa.me/${WHATSAPP_TIENDA}?text=${encodeURIComponent(
                    `¡Qué más Urban Street! 👑 Quiero pedir *${productoZoomModal.nombre}* en talla *${tallasSeleccionadas[productoZoomModal.id]}*.`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="block w-full bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold uppercase text-xs py-3.5 rounded-xl text-center transition"
                >
                  💬 Pedir por WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ARMA TU PINTA */}
      <section id="arma-pinta" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 border-t border-zinc-900">
        <div className="bg-gradient-to-br from-[#141418] via-[#1b122b] to-[#121216] border border-purple-500/40 rounded-2xl p-6 sm:p-10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-purple-400">Beneficios Exclusivos</span>
              <h2 className="text-2xl sm:text-4xl font-black uppercase mt-1">Arma tu Pinta o Combo</h2>
              {reglaDescuento?.activa && <p className="text-xs sm:text-sm text-emerald-400 font-bold mt-1">🎁 {reglaDescuento.mensaje_promo}</p>}
            </div>
            <div className="flex bg-zinc-950 border border-zinc-800 p-1 rounded-xl">
              <button
                onClick={() => setModoOutfit("catalogo")}
                className={`px-4 py-2 rounded-lg text-xs font-extrabold uppercase transition ${
                  modoOutfit === "catalogo" ? "bg-purple-600 text-white" : "text-zinc-400"
                }`}
              >
                Elegir del Catálogo
              </button>
              <button
                onClick={() => setModoOutfit("carrito")}
                className={`px-4 py-2 rounded-lg text-xs font-extrabold uppercase transition ${
                  modoOutfit === "carrito" ? "bg-purple-600 text-white" : "text-zinc-400"
                }`}
              >
                Prendas en mi Bolsa ({totalPrendasCarrito})
              </button>
            </div>
          </div>

          {modoOutfit === "catalogo" ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {productos.map((p) => {
                  const marcado = seleccionComboIds.includes(p.id);
                  return (
                    <div
                      key={p.id}
                      onClick={() =>
                        setSeleccionComboIds((prev) => (prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]))
                      }
                      className={`cursor-pointer p-4 rounded-xl border transition flex items-center justify-between gap-3 ${
                        marcado ? "bg-purple-950/50 border-purple-500" : "bg-zinc-950/80 border-zinc-800 hover:border-zinc-600"
                      }`}
                    >
                      <div>
                        <span className="text-[10px] font-bold uppercase text-purple-400">{p.categoria} • {p.genero}</span>
                        <h4 className="font-bold text-sm">{p.nombre}</h4>
                        <p className="text-xs text-zinc-300 font-bold mt-0.5">
                          ${(p.precio_descuento ?? p.precio).toLocaleString("es-CO")} COP • Talla {tallasSeleccionadas[p.id]}
                        </p>
                      </div>
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${marcado ? "bg-purple-600 text-white" : "border border-zinc-600 text-transparent"}`}>
                        ✓
                      </div>
                    </div>
                  );
                })}
              </div>
              {seleccionComboIds.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-4 bg-black/50 border border-purple-500/30 p-4 rounded-xl">
                  <span className="text-sm font-bold">Seleccionaste <strong className="text-purple-400">{seleccionComboIds.length} prendas</strong></span>
                  <button
                    onClick={() => {
                      productos.filter((p) => seleccionComboIds.includes(p.id)).forEach((p) => agregarAlCarrito(p));
                      setSeleccionComboIds([]);
                      mostrarAviso("🔥 ¡Combo añadido a tu bolsa!");
                    }}
                    className="bg-purple-600 hover:bg-purple-500 text-xs font-extrabold uppercase px-6 py-3 rounded-lg"
                  >
                    🟣 Agregar Combo a la Bolsa
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-zinc-950/80 border border-zinc-800 rounded-xl p-5 space-y-3 text-xs">
              {carrito.length === 0 ? (
                <p className="text-zinc-400">Tu bolsa está vacía.</p>
              ) : (
                carrito.map((item, idx) => (
                  <div key={idx} className="flex justify-between border-b border-zinc-800 pb-2">
                    <span>{item.producto.nombre} (Talla {item.talla}) x{item.cantidad}</span>
                    <span className="font-bold text-purple-400">${(item.precioUnitario * item.cantidad).toLocaleString("es-CO")} COP</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </section>

      {/* TABLA TALLAS USA */}
      {tablaTallasAbierta && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#141418] border border-purple-500/50 rounded-2xl max-w-3xl w-full p-6 sm:p-8 space-y-5 max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
              <h3 className="text-lg font-black uppercase text-purple-400">📏 Tabla de Conversión de Tallas (USA / Colombia)</h3>
              <button onClick={() => setTablaTallasAbierta(false)} className="text-zinc-400 hover:text-white text-base">✕</button>
            </div>
            <table className="w-full text-left border-collapse border border-zinc-800">
              <thead className="bg-zinc-900 text-purple-300">
                <tr>
                  <th className="p-2 border border-zinc-800">Talla COL</th>
                  <th className="p-2 border border-zinc-800">Equivalente USA</th>
                  <th className="p-2 border border-zinc-800">Pecho (cm)</th>
                  <th className="p-2 border border-zinc-800">Largo (cm)</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["XS", "USA 34 / XS", "96 - 100 cm", "66 cm"],
                  ["S", "USA 36 / S", "102 - 106 cm", "69 cm"],
                  ["M", "USA 38-40 / M", "108 - 112 cm", "72 cm"],
                  ["L", "USA 42 / L", "114 - 118 cm", "74 cm"],
                  ["XL", "USA 44 / XL", "120 - 124 cm", "76 cm"],
                  ["XXL", "USA 46 / 2XL", "126 - 130 cm", "78 cm"],
                ].map((row) => (
                  <tr key={row[0]}>
                    <td className="p-2 font-bold border border-zinc-800">{row[0]}</td>
                    <td className="p-2 text-purple-300 border border-zinc-800">{row[1]}</td>
                    <td className="p-2 border border-zinc-800">{row[2]}</td>
                    <td className="p-2 border border-zinc-800">{row[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CARRITO */}
      {carritoAbierto && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex justify-end">
          <div className="bg-[#121216] border-l border-zinc-800 w-full max-w-md h-full flex flex-col justify-between p-6">
            <div>
              <div className="flex justify-between items-center border-b border-zinc-800 pb-4">
                <h3 className="font-black uppercase text-lg">Tu Bolsa Urban Street</h3>
                <button onClick={() => setCarritoAbierto(false)}>✕</button>
              </div>
              {carrito.length === 0 ? (
                <p className="text-center text-zinc-500 text-sm py-20">Tu bolsa está vacía, parce.</p>
              ) : (
                <div className="mt-4 space-y-3 max-h-[46vh] overflow-y-auto">
                  {carrito.map((item, idx) => (
                    <div key={idx} className="bg-zinc-900 border border-zinc-800 p-3.5 rounded-xl flex justify-between items-center">
                      <div>
                        <p className="font-bold text-sm">{item.producto.nombre}</p>
                        <p className="text-xs text-zinc-400">Talla {item.talla} • Cant: {item.cantidad}</p>
                        <p className="text-sm font-black text-purple-400 mt-1">${(item.precioUnitario * item.cantidad).toLocaleString("es-CO")} COP</p>
                      </div>
                      <button onClick={() => setCarrito((prev) => prev.filter((_, i) => i !== idx))} className="text-xs text-rose-400 font-bold">
                        Quitar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {carrito.length > 0 && (
              <div className="border-t border-zinc-800 pt-4 space-y-2.5 text-xs">
                <input
                  placeholder="Código cupón (Ej: URBANVIP)"
                  value={cuponInput}
                  onChange={(e) => setCuponInput(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs uppercase"
                />
                <div className="flex justify-between text-zinc-400">
                  <span>Subtotal prendas:</span>
                  <span>${subtotalCarrito.toLocaleString("es-CO")} COP</span>
                </div>
                {descuentoCarrito > 0 && (
                  <div className="flex justify-between text-emerald-400 font-bold">
                    <span>Descuento aplicado:</span>
                    <span>-${descuentoCarrito.toLocaleString("es-CO")} COP</span>
                  </div>
                )}
                <div className="flex justify-between items-center text-base font-black pt-1">
                  <span>Total Prendas:</span>
                  <span className="text-purple-400">${(subtotalCarrito - descuentoCarrito).toLocaleString("es-CO")} COP</span>
                </div>
                <button onClick={() => setCheckoutAbierto(true)} className="w-full bg-purple-600 hover:bg-purple-500 text-white font-extrabold uppercase py-4 rounded-xl transition mt-2">
                  Continuar a Envío y Pago →
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CHECKOUT CON WOMPI */}
      {checkoutAbierto && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={procesarCheckout} className="bg-[#141418] border border-purple-500/50 rounded-2xl max-w-xl w-full p-6 sm:p-8 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
              <div>
                <h3 className="font-black uppercase text-lg">Despacho y Pago Seguro</h3>
                <p className="text-[11px] text-purple-400 font-bold">📍 Despacho directo desde Bogotá D.C.</p>
              </div>
              <button type="button" onClick={() => setCheckoutAbierto(false)}>✕</button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required placeholder="Tu nombre completo" value={clienteNombre} onChange={(e) => setClienteNombre(e.target.value)} className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 text-sm" />
              <input required placeholder="WhatsApp (Ej: 3001234567)" value={clienteWhatsapp} onChange={(e) => setClienteWhatsapp(e.target.value)} className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 text-sm" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={pais}
                onChange={(e) => {
                  const np = e.target.value;
                  setPais(np);
                  const pd = Object.keys(GEOGRAFIA[np])[0];
                  setDepartamento(pd);
                  setCiudad(GEOGRAFIA[np][pd][0]);
                }}
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-2 text-xs"
              >
                {Object.keys(GEOGRAFIA).map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <select
                value={departamento}
                onChange={(e) => {
                  const nd = e.target.value;
                  setDepartamento(nd);
                  setCiudad(GEOGRAFIA[pais][nd][0]);
                }}
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-2 text-xs"
              >
                {Object.keys(GEOGRAFIA[pais] || {}).map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <select value={ciudad} onChange={(e) => setCiudad(e.target.value)} className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-2 text-xs">
                {(GEOGRAFIA[pais]?.[departamento] || []).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <input required placeholder="Dirección exacta (Calle/Carrera, Barrio, Apto)" value={direccion} onChange={(e) => setDireccion(e.target.value)} className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 text-sm" />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select value={tipoEntrega} onChange={(e) => setTipoEntrega(e.target.value)} className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs">
                <option value="Estándar Programado">🚚 Estándar (Desde Bogotá)</option>
                {cotizacionEnvio.express_habilitado && <option value="Express Hoy Mismo">⚡ Express Hoy Mismo (Bogotá/Soacha)</option>}
              </select>
              <select value={fechaEntrega} onChange={(e) => setFechaEntrega(e.target.value)} className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs">
                <option value="Hoy | Franja Tarde">Hoy | Franja Tarde</option>
                <option value="Mañana | 9:00 AM - 1:00 PM">Mañana | 9:00 AM - 1:00 PM</option>
                <option value="Mañana | 2:00 PM - 6:00 PM">Mañana | 2:00 PM - 6:00 PM</option>
              </select>
            </div>

            <select value={metodoPago} onChange={(e) => setMetodoPago(e.target.value)} className="w-full bg-zinc-900 border border-purple-500/60 rounded-lg px-3 py-2.5 text-xs font-bold">
              <option value="WOMPI">💳 Pasarela Segura Wompi (PSE, Nequi, Tarjetas Débito/Crédito)</option>
              <option value="CONTRAENTREGA">💵 Pago Contraentrega al recibir</option>
            </select>

            <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-4 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span>Subtotal prendas:</span>
                <span>${subtotalCarrito.toLocaleString("es-CO")} COP</span>
              </div>
              {descuentoCarrito > 0 && (
                <div className="flex justify-between text-emerald-400 font-bold">
                  <span>Descuento aplicado:</span>
                  <span>-${descuentoCarrito.toLocaleString("es-CO")} COP</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Domicilio ({cotizacionEnvio.tiempo_estimado}):</span>
                <span className="font-bold text-purple-300">
                  {envioEsGratis ? "¡GRATIS!" : `$${valorDomicilioFinal.toLocaleString("es-CO")} COP`}
                </span>
              </div>
              <div className="flex justify-between text-base font-black text-purple-400 border-t border-zinc-800 pt-2">
                <span>TOTAL A PAGAR:</span>
                <span>${totalConEnvio.toLocaleString("es-CO")} COP</span>
              </div>
            </div>

            <button type="submit" className="w-full bg-purple-600 hover:bg-purple-500 font-extrabold uppercase py-4 rounded-xl text-xs">
              {metodoPago === "CONTRAENTREGA" ? "Confirmar Pedido Contraentrega →" : "Ir a Pagar con Wompi →"}
            </button>
          </form>
        </div>
      )}

      {/* SIMULADOR LOCAL DE PASARELA (MIENTRAS SE AGREGAN LLAVES DE WOMPI) */}
      {pasarelaPendiente && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
          <div className="bg-[#141418] border-2 border-purple-500 rounded-2xl max-w-md w-full p-7 space-y-5 text-center">
            <span className="text-4xl block">💳</span>
            <h3 className="text-xl font-black uppercase">Pasarela de Pago Wompi</h3>
            <p className="text-xs text-zinc-400">
              Orden <strong className="text-white">{pasarelaPendiente.numero_factura}</strong> por{" "}
              <strong className="text-purple-400">${pasarelaPendiente.total_pagado_cop.toLocaleString("es-CO")} COP</strong>.
              <br />
              <span className="text-[11px] text-amber-400">(Modo prueba activo mientras conectas tus llaves reales de Wompi)</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <button onClick={() => responderPasarelaLocal("APPROVED")} className="bg-emerald-600 hover:bg-emerald-500 text-xs font-extrabold uppercase py-3.5 rounded-xl">
                ✅ Simular Pago Aprobado
              </button>
              <button onClick={() => responderPasarelaLocal("DECLINED")} className="bg-rose-600 hover:bg-rose-500 text-xs font-extrabold uppercase py-3.5 rounded-xl">
                ❌ Simular Rechazo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FACTURA AUTOMÁTICA */}
      {facturaFinal && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
          <div className="bg-white text-zinc-950 rounded-2xl max-w-lg w-full p-6 sm:p-8 space-y-4 max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="flex justify-between items-start border-b-2 border-zinc-900 pb-3">
              <div>
                <h2 className="text-2xl font-black uppercase">URBAN STREET</h2>
                <p className="text-[11px] font-bold text-zinc-600">Comprobante Digital • Bogotá D.C.</p>
              </div>
              <div className="text-right">
                <span className="bg-purple-600 text-white text-xs font-black px-3 py-1 rounded">{facturaFinal.numero_factura}</span>
                <p className="text-[10px] text-zinc-500 mt-1">{facturaFinal.fecha_emision}</p>
              </div>
            </div>

            <div className="text-xs space-y-1 bg-zinc-100 p-3 rounded-xl">
              <p><strong>Cliente:</strong> {facturaFinal.cliente_nombre} ({facturaFinal.cliente_whatsapp})</p>
              <p><strong>Destino:</strong> {facturaFinal.direccion_envio} — {facturaFinal.ciudad}</p>
              <p><strong>Estado de Pago:</strong> {facturaFinal.estado_pago}</p>
            </div>

            <div className="space-y-1 text-xs">
              {facturaFinal.items.map((it, idx) => (
                <div key={idx} className="flex justify-between border-b border-zinc-200 py-1.5">
                  <span>{it.nombre} ({it.talla}) x{it.cantidad}</span>
                  <span className="font-bold">${(it.precio_unitario * it.cantidad).toLocaleString("es-CO")}</span>
                </div>
              ))}
            </div>

            <div className="text-xs space-y-1 border-t border-zinc-300 pt-2">
              <div className="flex justify-between"><span>Subtotal:</span><span>${facturaFinal.subtotal_prendas_cop.toLocaleString("es-CO")} COP</span></div>
              {facturaFinal.descuento_aplicado_cop > 0 && (
                <div className="flex justify-between text-emerald-700 font-bold"><span>Descuento:</span><span>-${facturaFinal.descuento_aplicado_cop.toLocaleString("es-CO")} COP</span></div>
              )}
              <div className="flex justify-between"><span>Domicilio:</span><span>${facturaFinal.valor_domicilio_cop.toLocaleString("es-CO")} COP</span></div>
              <div className="flex justify-between text-base font-black pt-1"><span>TOTAL:</span><span>${facturaFinal.total_pagado_cop.toLocaleString("es-CO")} COP</span></div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <a
                href={`https://wa.me/${WHATSAPP_TIENDA}?text=${encodeURIComponent(
                  `¡Hola Urban Street! Adjunto mi comprobante *${facturaFinal.numero_factura}* (${facturaFinal.estado_pago}) por $${facturaFinal.total_pagado_cop.toLocaleString("es-CO")} COP.`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="bg-emerald-600 text-white text-xs font-extrabold uppercase py-3 rounded-xl text-center"
              >
                📲 Enviar por WhatsApp
              </a>
              <button onClick={() => setFacturaFinal(null)} className="bg-zinc-900 text-white text-xs font-extrabold uppercase py-3 rounded-xl">
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TRABAJA CON NOSOTROS */}
      {trabajaAbierto && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <form onSubmit={enviarPostulacionCV} className="bg-[#141418] border border-purple-500/50 rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
              <h3 className="font-black uppercase text-base text-purple-400">💼 Trabaja en Urban Street</h3>
              <button type="button" onClick={() => setTrabajaAbierto(false)}>✕</button>
            </div>
            <input required placeholder="Nombre completo" value={cvNombre} onChange={(e) => setCvNombre(e.target.value)} className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm" />
            <input required placeholder="Ciudad de residencia" value={cvCiudad} onChange={(e) => setCvCiudad(e.target.value)} className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm" />
            <input required placeholder="WhatsApp de contacto" value={cvWhatsapp} onChange={(e) => setCvWhatsapp(e.target.value)} className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm" />
            <div>
              <label className="text-[11px] font-bold text-zinc-400 block mb-1">Adjunta tu Hoja de Vida (PDF o Word):</label>
              <input required type="file" accept=".pdf,.doc,.docx" onChange={(e) => setCvArchivo(e.target.files?.[0] || null)} className="w-full text-xs text-zinc-300" />
            </div>
            <button disabled={enviandoCv} type="submit" className="w-full bg-purple-600 hover:bg-purple-500 font-extrabold uppercase py-3 rounded-xl text-xs">
              {enviandoCv ? "Subiendo Hoja de Vida..." : "Enviar Postulación →"}
            </button>
          </form>
        </div>
      )}

      {/* MODAL PRIVACIDAD LEY 1581 */}
      {privacidadAbierta && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-[#141418] border border-zinc-700 rounded-2xl max-w-xl w-full p-6 space-y-4 text-xs text-zinc-300 leading-relaxed">
            <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
              <h3 className="font-black uppercase text-sm text-purple-400">🔒 Política de Privacidad y Tratamiento de Datos (Ley 1581 de 2012)</h3>
              <button onClick={() => setPrivacidadAbierta(false)}>✕</button>
            </div>
            <p>
              <strong>URBAN STREET BOGOTÁ D.C.</strong> garantiza la protección de tus datos personales conforme a la Ley Estatutaria 1581 de 2012 y el Decreto 1377 de 2013 de la República de Colombia.
            </p>
            <p>
              Los datos suministrados (nombre, teléfono WhatsApp, dirección de entrega y correo) se utilizan exclusivamente para procesar pedidos, emitir facturación digital, gestionar despachos y brindar atención al cliente.
            </p>
            <button onClick={() => setPrivacidadAbierta(false)} className="w-full bg-purple-600 text-white font-bold uppercase py-2.5 rounded-lg">
              Entendido
            </button>
          </div>
        </div>
      )}

      {/* MODAL CAMBIOS, GARANTÍAS Y DERECHO DE RETRACTO (LEY 1480) */}
      {garantiasAbierta && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-[#141418] border border-zinc-700 rounded-2xl max-w-xl w-full p-6 space-y-4 text-xs text-zinc-300 leading-relaxed">
            <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
              <h3 className="font-black uppercase text-sm text-purple-400">🔄 Cambios, Garantías y Derecho de Retracto (Ley 1480)</h3>
              <button onClick={() => setGarantiasAbierta(false)}>✕</button>
            </div>
            <p>
              <strong>1. Cambios de Talla:</strong> Puedes solicitar cambio de talla dentro de los <strong>15 días calendario</strong> siguientes a la entrega, siempre que la prenda conserve sus etiquetas originales, sin uso y en perfecto estado.
            </p>
            <p>
              <strong>2. Garantía de Calidad:</strong> Todas nuestras prendas cuentan con <strong>30 días de garantía</strong> por defectos de confección, costuras o estampado.
            </p>
            <p>
              <strong>3. Derecho de Retracto (Estatuto del Consumidor):</strong> En compras realizadas por canales no presenciales, dispones de <strong>5 días hábiles</strong> contados a partir de la entrega del producto para ejercer el derecho de retracto y solicitar la devolución del dinero.
            </p>
            <button onClick={() => setGarantiasAbierta(false)} className="w-full bg-purple-600 text-white font-bold uppercase py-2.5 rounded-lg">
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* ASISTENTE IA FLOTANTE "GILDER" */}
      <div className="fixed bottom-5 right-5 z-40">
        {chatAbierto ? (
          <div className="bg-[#141418] border border-purple-500 rounded-2xl w-80 sm:w-96 shadow-2xl overflow-hidden">
            <div className="bg-purple-600 px-4 py-3 flex justify-between items-center">
              <span className="font-black text-xs uppercase">👑 Gilder • Asesor IA Urban Street</span>
              <button onClick={() => setChatAbierto(false)} className="text-xs font-bold">✕</button>
            </div>
            <div className="p-3 h-64 overflow-y-auto space-y-2.5 text-xs">
              {historialChat.map((m, i) => (
                <div
                  key={i}
                  className={`p-2.5 rounded-xl max-w-[85%] ${
                    m.autor === "ia" ? "bg-zinc-900 text-zinc-200" : "bg-purple-600 text-white ml-auto"
                  }`}
                >
                  {m.texto}
                </div>
              ))}
            </div>
            <form onSubmit={enviarMensajeIA} className="p-2.5 border-t border-zinc-800 space-y-2">
              <div className="flex gap-1.5">
                <input
                  type="number"
                  value={estatura}
                  onChange={(e) => setEstatura(e.target.value)}
                  placeholder="cm"
                  className="w-16 bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1.5 text-xs text-center"
                />
                <input
                  value={mensajeIA}
                  onChange={(e) => setMensajeIA(e.target.value)}
                  placeholder="Pregunta talla o pinta..."
                  className="flex-1 bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs"
                />
                <button type="submit" className="bg-purple-600 px-3 rounded-lg text-xs font-bold">
                  →
                </button>
              </div>
            </form>
          </div>
        ) : (
          <button
            onClick={() => setChatAbierto(true)}
            className="bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-xs uppercase px-4 py-3.5 rounded-full shadow-2xl shadow-purple-700/50 flex items-center gap-2 transition"
          >
            <span>👑</span>
            <span>Asesor IA Gilder</span>
          </button>
        )}
      </div>

      {/* FOOTER CON MEDIOS DE PAGO Y LOGOS */}
      <footer className="border-t border-zinc-900 bg-[#070709] py-12 px-4 text-xs text-zinc-400">
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Franja de Medios de Pago Aceptados con Logos */}
          <div className="bg-[#111115] border border-zinc-800/90 rounded-2xl p-5 sm:p-6">
            <p className="text-center text-[11px] font-black uppercase tracking-[0.2em] text-zinc-300 mb-4">
              💳 Medios de Pago Aceptados • Compra 100% Segura
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
              {/* Tarjeta Débito */}
              <div className="bg-zinc-950 border border-zinc-800 px-3.5 py-2 rounded-xl flex items-center gap-2.5 shadow-sm">
                <svg className="w-7 h-5" viewBox="0 0 36 24" fill="none">
                  <rect width="36" height="24" rx="4" fill="#1E293B" />
                  <rect y="5" width="36" height="4" fill="#38BDF8" />
                  <rect x="4" y="14" width="10" height="3" rx="1" fill="#94A3B8" />
                </svg>
                <span className="font-extrabold text-[11px] text-zinc-200 uppercase">Tarjeta Débito</span>
              </div>

              {/* Tarjeta Crédito (Visa / Mastercard) */}
              <div className="bg-zinc-950 border border-zinc-800 px-3.5 py-2 rounded-xl flex items-center gap-2.5 shadow-sm">
                <svg className="w-8 h-5" viewBox="0 0 38 24" fill="none">
                  <rect width="38" height="24" rx="4" fill="#18181B" />
                  <circle cx="15" cy="12" r="6.5" fill="#EB001B" />
                  <circle cx="23" cy="12" r="6.5" fill="#F79E1B" fillOpacity="0.9" />
                </svg>
                <span className="font-extrabold text-[11px] text-zinc-200 uppercase">Tarjeta Crédito</span>
              </div>

              {/* PSE */}
              <div className="bg-zinc-950 border border-zinc-800 px-3.5 py-2 rounded-xl flex items-center gap-2.5 shadow-sm">
                <svg className="w-7 h-5" viewBox="0 0 36 24" fill="none">
                  <rect width="36" height="24" rx="4" fill="#0F172A" />
                  <circle cx="18" cy="12" r="8" fill="#1D4ED8" stroke="#FACC15" strokeWidth="1.5" />
                  <text x="18" y="15" textAnchor="middle" fill="#FFFFFF" fontSize="7.5" fontWeight="900" fontFamily="sans-serif">
                    PSE
                  </text>
                </svg>
                <span className="font-extrabold text-[11px] text-zinc-200 uppercase">PSE</span>
              </div>

              {/* PayPal */}
              <div className="bg-zinc-950 border border-zinc-800 px-3.5 py-2 rounded-xl flex items-center gap-2.5 shadow-sm">
                <svg className="w-7 h-5" viewBox="0 0 36 24" fill="none">
                  <rect width="36" height="24" rx="4" fill="#003087" />
                  <text x="18" y="16" textAnchor="middle" fill="#009CDE" fontSize="13" fontWeight="900" fontStyle="italic" fontFamily="sans-serif">
                    P
                  </text>
                  <text x="21" y="17" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="900" fontStyle="italic" fontFamily="sans-serif">
                    P
                  </text>
                </svg>
                <span className="font-extrabold text-[11px] text-zinc-200 uppercase">PayPal</span>
              </div>

              {/* Addi */}
              <div className="bg-zinc-950 border border-zinc-800 px-3.5 py-2 rounded-xl flex items-center gap-2.5 shadow-sm">
                <svg className="w-8 h-5" viewBox="0 0 38 24" fill="none">
                  <rect width="38" height="24" rx="4" fill="#0052FF" />
                  <text x="19" y="15.5" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="900" fontFamily="sans-serif">
                    addi
                  </text>
                </svg>
                <span className="font-extrabold text-[11px] text-zinc-200 uppercase">Addi</span>
              </div>

              {/* Sistecrédito */}
              <div className="bg-zinc-950 border border-zinc-800 px-3.5 py-2 rounded-xl flex items-center gap-2.5 shadow-sm">
                <svg className="w-8 h-5" viewBox="0 0 38 24" fill="none">
                  <rect width="38" height="24" rx="4" fill="#047857" />
                  <circle cx="10" cy="12" r="4" fill="#34D399" />
                  <text x="24" y="15" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="900" fontFamily="sans-serif">
                    SC
                  </text>
                </svg>
                <span className="font-extrabold text-[11px] text-zinc-200 uppercase">Sistecrédito</span>
              </div>

              {/* Codensa */}
              <div className="bg-zinc-950 border border-zinc-800 px-3.5 py-2 rounded-xl flex items-center gap-2.5 shadow-sm">
                <svg className="w-8 h-5" viewBox="0 0 38 24" fill="none">
                  <rect width="38" height="24" rx="4" fill="#FACC15" />
                  <text x="19" y="15" textAnchor="middle" fill="#18181B" fontSize="7.5" fontWeight="900" fontFamily="sans-serif">
                    COD
                  </text>
                </svg>
                <span className="font-extrabold text-[11px] text-zinc-200 uppercase">Codensa</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <div>
              <p className="font-black text-white uppercase text-sm">👑 URBAN STREET BOGOTÁ D.C.</p>
              <p className="text-[11px] text-zinc-500 mt-0.5">Streetwear Exclusivo • Despachos Nacionales e Internacionales</p>
            </div>
            <div className="flex flex-wrap justify-center gap-5 font-bold">
              <a href={TIKTOK_URL} target="_blank" rel="noreferrer" className="hover:text-purple-400">
                🎵 TikTok Oficial
              </a>
              <button onClick={() => setGarantiasAbierta(true)} className="hover:text-purple-400">
                🔄 Cambios y Garantías
              </button>
              <button onClick={() => setTrabajaAbierto(true)} className="hover:text-purple-400">
                💼 Trabaja con Nosotros
              </button>
              <button onClick={() => setPrivacidadAbierta(true)} className="hover:text-purple-400">
                🔒 Privacidad (Ley 1581)
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}