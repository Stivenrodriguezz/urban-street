"use client";
import React, { useEffect, useState } from "react";

interface ColorProducto {
  nombre: string;
  hex?: string;
}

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
  colores?: (string | ColorProducto)[];
  colores_stock?: Record<string, Record<string, number>>;
  stock_por_color_talla?: Record<string, Record<string, number>>;
  imagen_url: string;
  imagenes?: string[];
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
  color?: string;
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
  color: string;
  cantidad: number;
  precioUnitario: number;
  reservaId?: string;
  venceEn?: number;
}

interface MensajeChat {
  autor: "ia" | "user";
  texto: string;
  productos?: Producto[];
  tallaCamisa?: string;
  tallaJean?: string;
}

const WOMPI_ACTIVO = process.env.NEXT_PUBLIC_WOMPI_ACTIVO === "true";
const RAW_API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080")
  .trim()
  .replace(/\/+$/, "");
const API_URL =
  RAW_API_URL.startsWith("http://") || RAW_API_URL.startsWith("https://")
    ? RAW_API_URL
    : `https://${RAW_API_URL}`;

const WHATSAPP_TIENDA = "573113489347";
const TIKTOK_URL = "https://www.tiktok.com/@urban_streetfyc?_r=1&_t=ZS-9C3p04HQNls";
const ORDEN_TALLAS_CAMISA = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL"];

const PALETA_COLORES_BASE: Record<string, string> = {
  negro: "#111113",
  black: "#111113",
  blanco: "#F4F4F6",
  white: "#F4F4F6",
  gris: "#71717A",
  gray: "#71717A",
  grey: "#71717A",
  azul: "#2563EB",
  blue: "#2563EB",
  "azul marino": "#1E3A8A",
  navy: "#1E3A8A",
  rojo: "#DC2626",
  red: "#DC2626",
  vino: "#7F1D1D",
  burgundy: "#7F1D1D",
  verde: "#16A34A",
  green: "#16A34A",
  "verde oliva": "#4D7C0F",
  olive: "#4D7C0F",
  beige: "#D6C7B2",
  crema: "#F3E8D2",
  cream: "#F3E8D2",
  morado: "#9333EA",
  purple: "#9333EA",
  lila: "#C084FC",
  cafe: "#78350F",
  café: "#78350F",
  marron: "#78350F",
  marrón: "#78350F",
  brown: "#78350F",
  rosa: "#EC4899",
  pink: "#EC4899",
  naranja: "#EA580C",
  orange: "#EA580C",
  amarillo: "#EAB308",
  yellow: "#EAB308",
  dorado: "#CA8A04",
  gold: "#CA8A04",
  plateado: "#CBD5E1",
  silver: "#CBD5E1",
};

function normalizarHexColor(valor?: string, nombreColor?: string): string {
  const candidato = (valor || nombreColor || "").trim();
  if (/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(candidato)) {
    return candidato;
  }
  const key = (nombreColor || candidato).toLowerCase().trim();
  if (PALETA_COLORES_BASE[key]) return PALETA_COLORES_BASE[key];

  // Si es un color personalizado sin hex, generar un tono consistente a partir del nombre
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = key.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 55%, 48%)`;
}

function obtenerColoresProducto(prod: Producto): { nombre: string; hex: string }[] {
  const resultado: { nombre: string; hex: string }[] = [];
  const agregar = (nombreRaw?: string, hexRaw?: string) => {
    const nombre = (nombreRaw || "").trim();
    if (!nombre) return;
    if (resultado.some((c) => c.nombre.toLowerCase() === nombre.toLowerCase())) return;
    resultado.push({
      nombre,
      hex: normalizarHexColor(hexRaw, nombre),
    });
  };

  if (Array.isArray(prod.colores)) {
    prod.colores.forEach((c) => {
      if (typeof c === "string") {
        agregar(c);
      } else if (c && typeof c === "object") {
        agregar(c.nombre, c.hex);
      }
    });
  }

  if (prod.stock_por_color_talla && typeof prod.stock_por_color_talla === "object") {
    Object.keys(prod.stock_por_color_talla).forEach((nombreColor) => {
      agregar(nombreColor);
    });
  }

  if (resultado.length === 0) {
    agregar("Único");
  }

  return resultado;
}

function obtenerMapaTallasPorColor(prod: Producto, colorNombre: string): Record<string, number> {
  const mapa = prod.colores_stock ?? prod.stock_por_color_talla ?? {};
  const clave = Object.keys(mapa).find(k => k.toLowerCase()===colorNombre.toLowerCase());
  if (!clave) return Object.keys(mapa).length || prod.colores?.length ? {} : prod.tallas_stock;
  const resultado: Record<string,number> = {};
  for (const [talla,n] of Object.entries(mapa[clave])) {
    resultado[talla] = Math.max(0, Math.min(n,prod.tallas_stock[talla] ?? 0));
  }
  return resultado;
}

function reservaVigente(i: ItemCarrito, ahora: number) {
  return !!i.reservaId && Number.isFinite(i.venceEn) && (i.venceEn ?? 0)>ahora;
}

function lineaOrden(i: ItemCarrito) {
  return {producto_id:i.producto.id, talla:i.talla, color:i.color, cantidad:i.cantidad,
    ...(i.reservaId ? {reserva_id:i.reservaId} : {})};
}

function normalizarCatalogo(lista: Producto[]) {
  return lista.filter(p=>p.activo).map(p=>({...p,stock_por_color_talla:p.colores_stock ?? p.stock_por_color_talla}));
}

function revisarBolsa(items:ItemCarrito[], lista:Producto[], ahora:number) {
  const usados=new Map<string,number>();
  for(const i of items) {
    const p=lista.find(p=>p.id===i.producto.id && p.activo);
    if(!p) return "Un producto dejó de estar disponible. Retíralo de tu bolsa.";
    if(!Number.isSafeInteger(i.cantidad) || i.cantidad<1) return "Revisa las cantidades de tu bolsa.";
    if(i.precioUnitario!==(p.precio_descuento ?? p.precio)) return "El precio cambió. Revisa el nuevo total antes de continuar.";
    if(i.reservaId) {
      if(!reservaVigente(i,ahora)) return "Una reserva venció. Retira esa línea y vuelve a elegir la prenda.";
      continue;
    }
    const clave=JSON.stringify([p.id,i.color,i.talla]);
    const n=(usados.get(clave)??0)+i.cantidad;
    usados.set(clave,n);
    if(n>(obtenerMapaTallasPorColor(p,i.color)[i.talla]??0))
      return `Revisa las unidades de ${p.nombre} · ${i.color} · talla ${i.talla}.`;
  }
  return "";
}

function validarDestinoPago(url:string, factura:FacturaAutomatica) {
  const destino=new URL(url);
  if(destino.origin!=="https://checkout.wompi.co" ||
    destino.searchParams.get("reference")!==factura.numero_factura ||
    destino.searchParams.get("currency")!=="COP" ||
    Number(destino.searchParams.get("amount-in-cents"))!==factura.total_pagado_cop*100)
    throw new Error("Enlace de pago incompatible");
  return destino.href;
}

function resolverUrlMedia(url?: string | null): string {
  if (!url) return "";
  const limpia = url.trim();
  if (limpia.startsWith("http://localhost:8080")) {
    return limpia.replace("http://localhost:8080", API_URL);
  }
  if (limpia.startsWith("http://127.0.0.1:8080")) {
    return limpia.replace("http://127.0.0.1:8080", API_URL);
  }
  if (limpia.startsWith("/")) {
    return `${API_URL}${limpia}`;
  }
  return limpia;
}

function obtenerGaleriaProducto(prod: Producto): string[] {
  const lista = Array.isArray(prod.imagenes) ? prod.imagenes.filter(Boolean) : [];
  if (prod.imagen_url && !lista.includes(prod.imagen_url)) {
    return [prod.imagen_url, ...lista];
  }
  return lista;
}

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

function esPrendaJean(categoria: string, nombre: string): boolean {
  const txt = `${categoria} ${nombre}`.toLowerCase();
  return (
    txt.includes("jean") ||
    txt.includes("pantal") ||
    txt.includes("cargo") ||
    txt.includes("denim") ||
    txt.includes("jogger") ||
    txt.includes("bermuda")
  );
}

function obtenerTallasOrdenadasDesdeMapa(
  prod: Producto,
  mapaTallas: Record<string, number>
): [string, number][] {
  const entradas = Object.entries(mapaTallas || {});
  const esJean = esPrendaJean(prod.categoria, prod.nombre);
  return entradas.sort(([a], [b]) => {
    if (esJean) {
      const na = parseInt(a, 10);
      const nb = parseInt(b, 10);
      if (!isNaN(na) && !isNaN(nb)) return na - nb;
    }
    const ia = ORDEN_TALLAS_CAMISA.indexOf(a.toUpperCase());
    const ib = ORDEN_TALLAS_CAMISA.indexOf(b.toUpperCase());
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });
}

function obtenerStockTotalProducto(prod: Producto): number {
  if (prod.stock_por_color_talla && Object.keys(prod.stock_por_color_talla).length > 0) {
    return Object.values(prod.stock_por_color_talla).reduce((sumColor, tallasObj) => {
      if (!tallasObj || typeof tallasObj !== "object") return sumColor;
      return sumColor + Object.values(tallasObj).reduce((acc, n) => acc + (Number(n) || 0), 0);
    }, 0);
  }
  return Object.values(prod.tallas_stock || {}).reduce((a, b) => a + (Number(b) || 0), 0);
}

function obtenerStockPorColor(prod: Producto, colorNombre: string): number {
  const mapa = obtenerMapaTallasPorColor(prod, colorNombre);
  return Object.values(mapa).reduce((acc, n) => acc + (Number(n) || 0), 0);
}

function obtenerTallaIdealProducto(
  prod: Producto,
  colorNombre: string,
  tallaCamisaSugerida?: string,
  tallaJeanSugerida?: string
): string {
  const esJean = esPrendaJean(prod.categoria, prod.nombre);
  const ideal = esJean ? tallaJeanSugerida : tallaCamisaSugerida;
  const mapa = obtenerMapaTallasPorColor(prod, colorNombre);
  const tallasOrdenadas = obtenerTallasOrdenadasDesdeMapa(prod, mapa);

  if (ideal && (mapa[ideal] ?? 0) > 0) {
    return ideal;
  }
  const disponible = tallasOrdenadas.find(([, c]) => c > 0);
  if (disponible) return disponible[0];
  return tallasOrdenadas[0]?.[0] || (esJean ? "32" : "M");
}

export default function UrbanStreetPlatform() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [coleccion, setColeccion] = useState<NuevaColeccionConfig | null>(null);
  const [reglaDescuento, setReglaDescuento] = useState<ReglaDescuento | null>(null);
  const [cargandoCatalogo, setCargandoCatalogo] = useState(true);
  const [errorConexion, setErrorConexion] = useState<string | null>(null);

  const [categoriaActiva, setCategoriaActiva] = useState("Todas");
  const [generoFiltro, setGeneroFiltro] = useState("Todos");
  const [colorFiltro, setColorFiltro] = useState("Todos");
  const [soloOfertas, setSoloOfertas] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [coloresSeleccionados, setColoresSeleccionados] = useState<Record<string, string>>({});
  const [tallasSeleccionadas, setTallasSeleccionadas] = useState<Record<string, string>>({});
  const [cantidadesSeleccionadas, setCantidadesSeleccionadas] = useState<Record<string, number>>({});

  // Modal flotante con Zoom 2.2x y galería múltiple
  const [productoZoomModal, setProductoZoomModal] = useState<Producto | null>(null);
  const [fotoZoomIdx, setFotoZoomIdx] = useState(0);
  const [zoomActivo, setZoomActivo] = useState(false);
  const [zoomCoords, setZoomCoords] = useState({ x: 50, y: 50 });

  const [countdown, setCountdown] = useState({ dias: 0, horas: 0, min: 0, seg: 0, lanzada: true });
  const [modoOutfit, setModoOutfit] = useState<"catalogo" | "carrito">("catalogo");
  const [seleccionComboIds, setSeleccionComboIds] = useState<string[]>([]);
  const [carritoAbierto, setCarritoAbierto] = useState(false);
  const [carrito, setCarrito] = useState<ItemCarrito[]>([]);
  const ordenEnCurso=React.useRef(false);
  const reservaEnCurso=React.useRef(false);
  const [procesando,setProcesando]=useState(false);
  const [reservando,setReservando]=useState(false);
  const [ahoraReserva,setAhoraReserva]=useState(0);
  const coloresActuales = React.useRef(coloresSeleccionados);
  useEffect(()=>{coloresActuales.current=coloresSeleccionados;},[coloresSeleccionados]);
  const [cotizada,setCotizada]=useState(false);
  const [errorTarifa,setErrorTarifa]=useState(false);
  const [reintentoTarifa,setReintentoTarifa]=useState(0);
  const [errorOrden,setErrorOrden]=useState("");
  const [carritoCargado, setCarritoCargado] = useState(false);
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

  // Modal Club VIP sincronizado con CRM Admin
  const [clubVipAbierto, setClubVipAbierto] = useState(false);
  const [vipNombre, setVipNombre] = useState("");
  const [vipWhatsapp, setVipWhatsapp] = useState("");
  const [vipEmail, setVipEmail] = useState("");
  const [vipCiudad, setVipCiudad] = useState("Bogotá D.C.");
  const [vipDireccion, setVipDireccion] = useState("");
  const [vipTalla, setVipTalla] = useState("M");
  const [vipNotas, setVipNotas] = useState("");
  const [enviandoVip, setEnviandoVip] = useState(false);
  const [buscandoVip, setBuscandoVip] = useState(false);

  const [checkoutAbierto, setCheckoutAbierto] = useState(false);
  const [clienteNombre, setClienteNombre] = useState("");
  const [clienteWhatsapp, setClienteWhatsapp] = useState("");
  const [clienteCorreo, setClienteCorreo] = useState("");
  const [pais, setPais] = useState("Colombia");
  const [departamento, setDepartamento] = useState("Bogotá D.C.");
  const [ciudad, setCiudad] = useState("Bogotá D.C.");
  const [direccion, setDireccion] = useState("");
  const [tipoEntrega, setTipoEntrega] = useState("Estándar Programado");
  const [fechaEntrega, setFechaEntrega] = useState("Mañana | 2:00 PM - 6:00 PM");
  const [metodoPago, setMetodoPago] = useState(WOMPI_ACTIVO ? "WOMPI" : "CONTRAENTREGA");
  const [cotizacionEnvio, setCotizacionEnvio] = useState({
    express_habilitado: true,
    valor_domicilio_cop: 9500,
    tiempo_estimado: "1 a 2 días hábiles (Bogotá D.C.)",
    nota_tarifa: "Tarifa urbana estándar garantizada en Bogotá D.C.",
  });
  const [abriendoPago,setAbriendoPago]=useState(false);
  const [pasarelaPendiente, setPasarelaPendiente] = useState<FacturaAutomatica | null>(null);
  const [facturaFinal, setFacturaFinal] = useState<FacturaAutomatica | null>(null);

  // Estado Asesor IA Gilder Avanzado
  const [chatAbierto, setChatAbierto] = useState(false);
  const [estatura, setEstatura] = useState("175");
  const [contexturaIA, setContexturaIA] = useState("atletico");
  const [generoIA, setGeneroIA] = useState("Todos");
  const [colorIA, setColorIA] = useState("");
  const [mensajeIA, setMensajeIA] = useState("");
  const [cargandoIA, setCargandoIA] = useState(false);
  const [outfitChatSeleccionado, setOutfitChatSeleccionado] = useState<
    { producto: Producto; talla: string; color: string }[]
  >([]);
  const [chatClienteNombre, setChatClienteNombre] = useState("");
  const [chatClienteCiudad, setChatClienteCiudad] = useState("");
  const [historialChat, setHistorialChat] = useState<MensajeChat[]>([
    {
      autor: "ia",
      texto:
        "¡Qué más, parce! 👑 Soy Gilder, tu asesor personal de estilo en Urban Street. Cuéntame tu estatura, contextura, género o qué colores te gustan y te armo tu pinta con fotos reales de tienda y tu talla exacta en camisa o jean.",
    },
  ]);

  const mostrarAviso = (msg: string) => {
    setNotificacion(msg);
    setTimeout(() => setNotificacion(null), 5500);
  };

  const abrirModalZoom = (prod: Producto) => {
    setProductoZoomModal(prod);
    setFotoZoomIdx(0);
    setZoomActivo(false);
  };

  const seleccionarColorProducto = (prod: Producto, nombreColor: string) => {
    setColoresSeleccionados((prev) => ({ ...prev, [prod.id]: nombreColor }));
    const mapa = obtenerMapaTallasPorColor(prod, nombreColor);
    const tallasOrd = obtenerTallasOrdenadasDesdeMapa(prod, mapa);
    const disp = tallasOrd.find(([, c]) => c > 0);
    const elegida = disp ? disp[0] : tallasOrd[0]?.[0] || "";
    setTallasSeleccionadas((prev) => ({ ...prev, [prod.id]: elegida }));
    setCantidadesSeleccionadas((prev) => ({ ...prev, [prod.id]: 1 }));
  };

  // Cargar carrito guardado en navegador
  useEffect(() => {
    try {
      const guardado = localStorage.getItem("urban_street_carrito_v1");
      if (guardado) {
        const parsed = JSON.parse(guardado);
        if (Array.isArray(parsed)) {
          const normalizado: ItemCarrito[] = parsed.filter(i=>i?.producto?.id && i.producto.tallas_stock && Number.isSafeInteger(i.cantidad) && i.cantidad>0 && typeof i.talla==="string").map((item: ItemCarrito) => ({
            ...item,
            color:
              item.color ||
              obtenerColoresProducto(item.producto)[0]?.nombre ||
              "Único",
          }));
          setCarrito(normalizado);
        }
      }
    } catch {
      // ignorar si localStorage no está disponible
    } finally {
      setCarritoCargado(true);
    }
  }, []);

  // Guardar carrito en navegador cada vez que cambie
  useEffect(() => {
    if (!carritoCargado) return;
    try {
      localStorage.setItem("urban_street_carrito_v1", JSON.stringify(carrito));
    } catch {
      // ignorar si localStorage no está disponible
    }
  }, [carrito, carritoCargado]);

  const conReservas=carrito.some(i=>!!i.reservaId);
  useEffect(()=>{
    if(!conReservas) return;
    setAhoraReserva(Date.now());
    const timer=window.setInterval(()=>setAhoraReserva(Date.now()),1000);
    return ()=>window.clearInterval(timer);
  },[conReservas]);

  useEffect(()=>{
    if(cargandoCatalogo || !carritoCargado) return;
    setCarrito(prev=>prev.map(i=>{
      const p=productos.find(p=>p.id===i.producto.id);
      return p ? {...i,producto:p,precioUnitario:p.precio_descuento ?? p.precio} : i;
    }));
    setProductoZoomModal(prev=>prev ? productos.find(p=>p.id===prev.id) ?? null : null);
  },[productos,carritoCargado,cargandoCatalogo]);

  const sincronizarConRust = async (intento = 1) => {
    try {
      const ts = Date.now();
      const [resProd, resDesc, resCol] = await Promise.all([
        fetch(`${API_URL}/api/productos?t=${ts}`, { cache: "no-store" }),
        fetch(`${API_URL}/api/descuentos?t=${ts}`, { cache: "no-store" }).catch(
          () => new Response(null, { status: 500 })
        ),
        fetch(`${API_URL}/api/nueva-coleccion?t=${ts}`, { cache: "no-store" }).catch(
          () => new Response(null, { status: 500 })
        ),
      ]);

      if (resProd.ok) {
        const lista: Producto[] = normalizarCatalogo(await resProd.json());
        setProductos(lista);

        setColoresSeleccionados((prev) => {
          const copia = { ...prev };
          lista.forEach((p) => {
            const cols = obtenerColoresProducto(p);
            const actual = copia[p.id];
            const sigueValido =
              actual && cols.some((c) => c.nombre.toLowerCase() === actual.toLowerCase());
            if (!sigueValido) {
              const conStock = cols.find((c) => obtenerStockPorColor(p, c.nombre) > 0);
              copia[p.id] = (conStock || cols[0])?.nombre || "Único";
            }
          });
          return copia;
        });

        setTallasSeleccionadas((prev) => {
          const copia = { ...prev };
          lista.forEach((p) => {
            const cols = obtenerColoresProducto(p);
            const colActual =
              coloresActuales.current[p.id] ||
              cols.find((c) => obtenerStockPorColor(p, c.nombre) > 0)?.nombre ||
              cols[0]?.nombre ||
              "Único";
            const mapa = obtenerMapaTallasPorColor(p, colActual);
            const tallasOrd = obtenerTallasOrdenadasDesdeMapa(p, mapa);
            if (!copia[p.id] || !(copia[p.id] in mapa)) {
              const disp = tallasOrd.find(([, c]) => c > 0);
              const prim = tallasOrd[0]?.[0];
              if (disp) copia[p.id] = disp[0];
              else if (prim) copia[p.id] = prim;
            }
          });
          return copia;
        });

        setCantidadesSeleccionadas((prev) => {
          const copia = { ...prev };
          lista.forEach((p) => {
            if (!copia[p.id]) copia[p.id] = 1;
          });
          return copia;
        });
        setErrorConexion(null);
        setCargandoCatalogo(false);
      } else if (intento < 3) {
        setTimeout(() => sincronizarConRust(intento + 1), 4000);
        return;
      } else {
        setErrorConexion(
          `El servidor respondió con estado ${resProd.status} desde ${API_URL}.`
        );
        setCargandoCatalogo(false);
      }
      if (resDesc.ok) setReglaDescuento(await resDesc.json());
      if (resCol.ok) setColeccion(await resCol.json());
    } catch (e) {
      console.error("Error conectando con API_URL:", API_URL, e);
      if (intento < 3) {
        setTimeout(() => sincronizarConRust(intento + 1), 4000);
        return;
      }
      setErrorConexion(
        `No se pudo conectar con el backend (${API_URL}). Si Render estaba en reposo, espera 30 segundos y pulsa Reintentar.`
      );
      setCargandoCatalogo(false);
    }
  };

  useEffect(() => {
    sincronizarConRust();

    const refresco=window.setInterval(()=>{
      if(document.visibilityState==="visible" && !ordenEnCurso.current) void sincronizarConRust();
    },60000);
    const alVolverPestana = () => {
      if (document.visibilityState === "visible") {
        sincronizarConRust();
      }
    };
    const alEnfocarVentana = () => sincronizarConRust();

    document.addEventListener("visibilitychange", alVolverPestana);
    window.addEventListener("focus", alEnfocarVentana);

    const params = new URLSearchParams(window.location.search);
    const wompiTxId = params.get("id");
    if (wompiTxId) {
      mostrarAviso("⏳ Verificando estado de tu pago con Wompi...");
      fetch(`${API_URL}/api/pagos/wompi/verificar/${encodeURIComponent(wompiTxId)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((fac: FacturaAutomatica | null) => {
          if (fac?.numero_factura && fac.estado_pago && Array.isArray(fac.items)) {
            setFacturaFinal(fac);
            sincronizarConRust();
            if (!fac.estado_pago.startsWith("PENDIENTE")) {
              params.delete("id");
              window.history.replaceState({}, "", window.location.pathname + (params.toString() ? "?" + params.toString() : ""));
            } else mostrarAviso("Pago pendiente de confirmación. Actualiza esta página para consultar de nuevo.");
          } else {
            mostrarAviso("⚠️ No pudimos validar el comprobante automáticamente. Contáctanos por WhatsApp.");
          }
        })
        .catch(() => {
          mostrarAviso("⚠️ Error de red validando el pago con Wompi. Contáctanos por WhatsApp.");
        });
    }

    return () => {
      window.clearInterval(refresco);
      document.removeEventListener("visibilitychange", alVolverPestana);
      window.removeEventListener("focus", alEnfocarVentana);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    let actual=true;
    setCotizada(false);
    setErrorTarifa(false);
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
          if (!actual) return;
          if (!Number.isSafeInteger(data.valor_domicilio_cop) || data.valor_domicilio_cop<0) throw new Error("Tarifa inválida");
          setCotizada(!esExpress || !!data.express_habilitado);
          setCotizacionEnvio({
            express_habilitado: data.express_habilitado,
            valor_domicilio_cop: data.valor_domicilio_cop,
            tiempo_estimado: data.tiempo_estimado,
            nota_tarifa: data.nota_tarifa,
          });
          if (!data.express_habilitado && esExpress) setTipoEntrega("Estándar Programado");
        } else if(actual) setErrorTarifa(true);
      } catch { if(actual) setErrorTarifa(true); }
    },250);
    return ()=>{actual=false;clearTimeout(timer);};
  },[pais,departamento,ciudad,direccion,tipoEntrega,reintentoTarifa]);

  // Autocompletar datos de cliente VIP desde Rust / Supabase
  const buscarClienteVipPorWhatsApp = async (whatsappInput: string, destino: "CHECKOUT" | "VIP") => {
    const digitos = whatsappInput.replace(/\D/g, "");
    if (digitos.length < 7) {
      mostrarAviso("⚠️ Escribe un WhatsApp válido de al menos 7 dígitos.");
      return;
    }
    setBuscandoVip(true);
    try {
      const res = await fetch(`${API_URL}/api/clientes/buscar/${encodeURIComponent(digitos)}?t=${Date.now()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const cli = await res.json();
        if (destino === "CHECKOUT") {
          if (cli.nombre) setClienteNombre(cli.nombre);
          if (cli.email) setClienteCorreo(cli.email);
          if (cli.pais && GEOGRAFIA[cli.pais]) setPais(cli.pais);
          if (cli.departamento) setDepartamento(cli.departamento);
          if (cli.ciudad) setCiudad(cli.ciudad);
          if (cli.direccion) setDireccion(cli.direccion);
        } else {
          if (cli.nombre) setVipNombre(cli.nombre);
          if (cli.email) setVipEmail(cli.email);
          if (cli.ciudad) setVipCiudad(cli.ciudad);
          if (cli.direccion) setVipDireccion(cli.direccion);
          if (cli.talla_preferida) setVipTalla(cli.talla_preferida);
          if (cli.notas) setVipNotas(cli.notas);
        }
        mostrarAviso(`👑 ¡Qué más, ${cli.nombre}! Tus datos VIP fueron cargados.`);
      } else {
        mostrarAviso("ℹ️ Aún no estás en el Club VIP. Completa tus datos para quedar registrado.");
      }
    } catch {
      mostrarAviso("⚠️ No se pudo verificar en este momento.");
    } finally {
      setBuscandoVip(false);
    }
  };

  const registrarClienteClubVip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vipNombre.trim() || !vipWhatsapp.trim()) return;
    setEnviandoVip(true);
    try {
      const res = await fetch(`${API_URL}/api/clientes/registro`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: vipNombre.trim(),
          whatsapp: vipWhatsapp.trim(),
          email: vipEmail.trim(),
          ciudad: vipCiudad.trim() || "Bogotá D.C.",
          direccion: vipDireccion.trim(),
          talla_preferida: vipTalla.trim().toUpperCase(),
          notas: vipNotas.trim() || "Registrado desde Tienda Web Club VIP",
          registrado_por: "Tienda Web VIP",
        }),
      });
      if (res.ok) {
        setClienteNombre(vipNombre.trim());
        setClienteWhatsapp(vipWhatsapp.trim());
        setClienteCorreo(vipEmail.trim());
        if (vipCiudad.trim()) setCiudad(vipCiudad.trim());
        if (vipDireccion.trim()) setDireccion(vipDireccion.trim());
        mostrarAviso(`👑 ¡Bienvenido al Club VIP Urban Street, ${vipNombre.trim()}!`);
        setClubVipAbierto(false);
      } else {
        mostrarAviso(`⚠️ ${await res.text()}`);
      }
    } catch {
      mostrarAviso("⚠️ Error de red al registrar tu perfil VIP.");
    } finally {
      setEnviandoVip(false);
    }
  };

  const cambiarCantidadCatalogo = (producto: Producto, delta: number) => {
    const color = coloresSeleccionados[producto.id] || obtenerColoresProducto(producto)[0]?.nombre || "Único";
    const mapa = obtenerMapaTallasPorColor(producto, color);
    const talla = tallasSeleccionadas[producto.id] || "";
    const stockMax = mapa[talla] ?? 1;
    setCantidadesSeleccionadas((prev) => {
      const actual = prev[producto.id] || 1;
      const nueva = Math.max(1, Math.min(stockMax > 0 ? stockMax : 1, actual + delta));
      return { ...prev, [producto.id]: nueva };
    });
  };

  const agregarAlCarrito = (
    producto: Producto,
    tallaForzada?: string,
    cantidadForzada?: number,
    colorForzado?: string
  ) => {
    const color = colorForzado || coloresSeleccionados[producto.id] || obtenerColoresProducto(producto)[0]?.nombre || "Único";
    const mapa = obtenerMapaTallasPorColor(producto, color);
    const talla = tallaForzada || tallasSeleccionadas[producto.id];
    if (!talla) return;
    const stock = mapa[talla] ?? 0;
    if (stock <= 0) {
      mostrarAviso(`❌ Agotado en color ${color} • talla ${talla}, parce.`);
      return;
    }
    const cantAgregar = Math.max(
      1,
      Math.min(stock, cantidadForzada ?? cantidadesSeleccionadas[producto.id] ?? 1)
    );
    const precioUnitario = producto.precio_descuento ?? producto.precio;

    if(carrito.some(i=>i.reservaId && i.producto.id===producto.id && i.talla===talla && i.color===color)){
      mostrarAviso("Ya reservaste esta combinación. Termina tu compra o espera a que venza la reserva.");
      return;
    }
    setCarrito((prev) => {
      const idx = prev.findIndex(
        (i) => !i.reservaId && i.producto.id === producto.id && i.talla === talla && i.color === color
      );
      if (idx > -1) {
        const copia = [...prev];
        const nuevaCant = Math.min(stock, copia[idx].cantidad + cantAgregar);
        if (copia[idx].cantidad + cantAgregar > stock) {
          mostrarAviso(`⚠️ Máximo ${stock} unidades en ${color} • talla ${talla}.`);
        }
        copia[idx] = { ...copia[idx], cantidad: nuevaCant };
        return copia;
      }
      return [...prev, { producto, talla, color, cantidad: cantAgregar, precioUnitario }];
    });
    setCarritoAbierto(true);
  };

  const actualizarCantidadCarrito = (idx: number, delta: number) => {
    setCarrito((prev) => {
      const copia = [...prev];
      const item = copia[idx];
      if (!item || item.reservaId) return prev;
      const mapa = obtenerMapaTallasPorColor(item.producto, item.color);
      const stockMax = mapa[item.talla] ?? 0;
      const nueva = item.cantidad + delta;
      if (nueva <= 0) {
        copia.splice(idx, 1);
        return copia;
      }
      if (delta>0 && nueva > stockMax) {
        mostrarAviso(`⚠️ Solo quedan ${stockMax} unidades en ${item.color} • talla ${item.talla}.`);
        return prev;
      }
      copia[idx] = { ...item, cantidad: nueva };
      return copia;
    });
  };

  const apartar10Min = async (producto: Producto) => {
    const color = coloresSeleccionados[producto.id] || obtenerColoresProducto(producto)[0]?.nombre || "Único";
    const talla = tallasSeleccionadas[producto.id];
    if (!talla) return;
    const cant = cantidadesSeleccionadas[producto.id] || 1;
    if(reservaEnCurso.current || ordenEnCurso.current) return;
    if(carrito.some(i=>i.producto.id===producto.id && i.color===color && i.talla===talla)){
      mostrarAviso("Esta combinación ya está en tu bolsa. Revisa la cantidad antes de reservar.");
      return;
    }
    reservaEnCurso.current=true;
    setReservando(true);
    const inicio=Date.now();
    try {
      const res = await fetch(`${API_URL}/api/reservar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ producto_id: producto.id, talla, color, cantidad: cant }),
      });
      if (res.ok) {
        const reserva = await res.json();
        if(!reserva.reserva_id) throw new Error("Reserva sin identificador");
        setAhoraReserva(Date.now());
        setCarrito((prev) => [
          ...prev,
          {
            producto,
            talla,
            color,
            cantidad: cant,
            precioUnitario: producto.precio_descuento ?? producto.precio,
            reservaId: reserva.reserva_id,
            venceEn: inicio + 600000,
          },
        ]);
        mostrarAviso(
          `⏳ ¡De una! ${cant} unid. (${color} • talla ${talla}) separadas por 10 min.`
        );
        setCarritoAbierto(true);
        sincronizarConRust();
      } else {
        mostrarAviso(`⚠️ ${await res.text()}`);
      }
    } catch {
      mostrarAviso("No se pudo confirmar la reserva. Revisa la disponibilidad antes de repetir.");
    } finally {
      reservaEnCurso.current=false;
      setReservando(false);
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
        : Math.floor((subtotalCarrito * reglaDescuento.valor_descuento) / 100)
      : 0;
  const envioEsGratis =
    reglaDescuento?.activa &&
    reglaDescuento.envio_gratis_desde_cop > 0 &&
    subtotalCarrito - descuentoCarrito >= reglaDescuento.envio_gratis_desde_cop &&
    !tipoEntrega.toLowerCase().includes("express");
  const valorDomicilioFinal = envioEsGratis ? 0 : cotizacionEnvio.valor_domicilio_cop;
  const totalConEnvio = subtotalCarrito - descuentoCarrito + valorDomicilioFinal;

  const problemaBolsa = carrito.length && !cargandoCatalogo
    ? revisarBolsa(carrito,productos,ahoraReserva) : "";
  const iniciarPago = async (factura:FacturaAutomatica) => {
    if(abriendoPago) return;
    setAbriendoPago(true);
    try {
      const res=await fetch(API_URL+"/api/pagos/wompi/iniciar",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({numero_factura:factura.numero_factura})
      });
      if(!res.ok) throw new Error();
      const data=await res.json();
      if(data.modo_real!==true || !data.checkout_url) throw new Error();
      window.location.assign(validarDestinoPago(data.checkout_url,factura));
    } catch { setPasarelaPendiente(factura); }
    finally { setAbriendoPago(false); }
  };

  const procesarCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if(!carrito.length || ordenEnCurso.current || !cotizada || reservaEnCurso.current) return;
    ordenEnCurso.current=true;
    setProcesando(true);
    setErrorOrden("");
    let enviada=false;
    try {
      const [salud,catalogo,promos]=await Promise.all(
        ["/api/health","/api/productos","/api/descuentos"].map(path=>fetch(API_URL+path,{cache:"no-store"}))
      );
      if(!salud.ok || !catalogo.ok || !promos.ok) throw new Error();
      const backend=await salud.json();
      if(backend.version_backend!=="urban-sin-semillas-01" || !backend.supabase_configurado){
        setErrorOrden("La tienda está en mantenimiento. Tu bolsa se conserva.");
        return;
      }
      const lista=normalizarCatalogo(await catalogo.json());
      const promo: ReglaDescuento=await promos.json();
      const problema=revisarBolsa(carrito,lista,Date.now());
      setProductos(lista);
      if(problema || JSON.stringify(promo)!==JSON.stringify(reglaDescuento)){
        setReglaDescuento(promo);
        setCheckoutAbierto(false);
        mostrarAviso(problema || "Actualizamos las promociones. Revisa el total antes de confirmar.");
        return;
      }
      enviada=true;
      const res = await fetch(`${API_URL}/api/orden`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [...carrito].sort((a,b)=>Number(!!b.reservaId)-Number(!!a.reservaId)).map(lineaOrden),
          cliente_nombre: clienteNombre,
          cliente_whatsapp: clienteWhatsapp,
          cliente_correo: clienteCorreo,
          pais,
          departamento,
          ciudad,
          direccion_envio: direccion,
          tipo_entrega: tipoEntrega,
          fecha_entrega_programada: tipoEntrega.includes("Express") ? "Hoy | Express" : fechaEntrega,
          canal: "WEB",
          metodo_pago: metodoPago,
          es_combo_outfit: Boolean(aplicaPromoCarrito),
          cupon_aplicado: cuponInput || null,
        }),
      });
      if(!res.ok && res.status<500){
        setErrorOrden(res.status===409 ? "La reserva cambió o venció. Revisa la bolsa antes de continuar." :
          res.status===400 || res.status===404 ? "Revisa el producto, la talla y las unidades disponibles." :
          "No se pudo registrar la orden. Revisa los datos de entrega.");
        void sincronizarConRust();
        return;
      }
      if(res.status!==201) throw new Error();
      const factura:FacturaAutomatica=await res.json();
      if(!factura.numero_factura || !factura.estado_pago || !Array.isArray(factura.items) ||
         !Number.isSafeInteger(factura.total_pagado_cop)) throw new Error();
      setCarrito([]);
      try {localStorage.removeItem("urban_street_carrito_v1");} catch {}
      setCheckoutAbierto(false);
      setCarritoAbierto(false);
      void sincronizarConRust();
      if(metodoPago==="WOMPI" && factura.total_pagado_cop===totalConEnvio) await iniciarPago(factura);
      else {
        setFacturaFinal(factura);
        if(factura.total_pagado_cop!==totalConEnvio) mostrarAviso("El total cambió. Comprueba el pedido con la tienda antes de pagar.");
      }
    } catch {
      setErrorOrden(enviada ? "No recibimos confirmación. Consulta a la tienda antes de repetir el pedido." :
        "No se pudo verificar el catálogo. Tu pedido todavía no se envió.");
    } finally {
      ordenEnCurso.current=false;
      setProcesando(false);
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
      } else {
        mostrarAviso(`⚠️ ${await res.text()}`);
      }
    } catch {
      mostrarAviso("⚠️ Error de conexión al subir tu hoja de vida.");
    } finally {
      setEnviandoCv(false);
    }
  };

  const consultarGilderIA = async (consultaDirecta?: string) => {
    const textoUsuario =
      (consultaDirecta ?? mensajeIA).trim() ||
      `Mido ${estatura}cm, contextura ${contexturaIA}${generoIA !== "Todos" ? `, género ${generoIA}` : ""}${
        colorIA ? `, color ${colorIA}` : ""
      }. Ármame una pinta.`;
    setHistorialChat((prev) => [...prev, { autor: "user", texto: textoUsuario }]);
    if (!consultaDirecta) setMensajeIA("");
    setCargandoIA(true);

    try {
      const res = await fetch(`${API_URL}/api/bot/whatsapp-ia`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          telefono_cliente: "WEB",
          mensaje: textoUsuario,
          estatura_cm: parseInt(estatura, 10) || 175,
          contextura: contexturaIA,
          genero: generoIA,
          color_preferido: colorIA,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setHistorialChat((prev) => [
          ...prev,
          {
            autor: "ia",
            texto: data.respuesta_texto,
            productos: Array.isArray(data.productos_recomendados) ? data.productos_recomendados : [],
            tallaCamisa: data.talla_camisa_sugerida || data.talla_sugerida || "M",
            tallaJean: data.talla_jean_sugerida || "32",
          },
        ]);
      } else {
        setHistorialChat((prev) => [
          ...prev,
          {
            autor: "ia",
            texto: "⚠️ No pude consultar el catálogo en este momento. Intenta de nuevo en unos segundos o escríbenos por WhatsApp.",
          },
        ]);
      }
    } catch {
      setHistorialChat((prev) => [
        ...prev,
        {
          autor: "ia",
          texto: "⚠️ Hubo un fallo de conexión con el servidor. Intenta de nuevo o escríbenos directo por WhatsApp.",
        },
      ]);
    } finally {
      setCargandoIA(false);
    }
  };

  const enviarMensajeIA = async (e: React.FormEvent) => {
    e.preventDefault();
    await consultarGilderIA();
  };

  const togglePrendaOutfitChat = (producto: Producto, talla: string, color: string) => {
    setOutfitChatSeleccionado((prev) => {
      const existe = prev.some((x) => x.producto.id === producto.id);
      if (existe) return prev.filter((x) => x.producto.id !== producto.id);
      return [...prev, { producto, talla, color }];
    });
  };

  const pasarOutfitChatABolsa = () => {
    if (outfitChatSeleccionado.length === 0) return;
    outfitChatSeleccionado.forEach(({ producto, talla, color }) => {
      setColoresSeleccionados((prev) => ({ ...prev, [producto.id]: color }));
      setTallasSeleccionadas((prev) => ({ ...prev, [producto.id]: talla }));
      agregarAlCarrito(producto, talla, 1, color);
    });
    mostrarAviso(`👑 ¡Pinta de ${outfitChatSeleccionado.length} prenda(s) agregada a tu bolsa!`);
    setOutfitChatSeleccionado([]);
    setChatAbierto(false);
  };

  const generarEnlaceWhatsAppOutfit = () => {
    const nombre = chatClienteNombre.trim() || "Cliente Web";
    const ciudadDestino = chatClienteCiudad.trim() || "Colombia";
    const detallePrendas = outfitChatSeleccionado
      .map(
        ({ producto, talla, color }, idx) =>
          `${idx + 1}. *${producto.nombre}* (${producto.categoria} - ${producto.genero}) | Color: *${color}* | Talla: *${talla}* | $${(
            producto.precio_descuento ?? producto.precio
          ).toLocaleString("es-CO")} COP`
      )
      .join("\n");
    const totalOutfit = outfitChatSeleccionado.reduce(
      (acc, x) => acc + (x.producto.precio_descuento ?? x.producto.precio),
      0
    );
    const mensaje = `¡Hola Urban Street! 👑 Vengo asesorado por *Gilder IA*.\n\n👤 *Nombre:* ${nombre}\n📍 *Ciudad:* ${ciudadDestino}\n📏 *Perfil:* Estatura ${estatura}cm • Contextura ${contexturaIA}\n\n🛍️ *Prendas seleccionadas para mi pinta:*\n${detallePrendas}\n\n💰 *Total estimado prendas:* $${totalOutfit.toLocaleString(
      "es-CO"
    )} COP\n\n¿Me ayudas a confirmar disponibilidad y envío?`;
    return `https://wa.me/${WHATSAPP_TIENDA}?text=${encodeURIComponent(mensaje)}`;
  };

  const manejarMovimientoZoom = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomCoords({ x, y });
  };

  const categorias = ["Todas", ...Array.from(new Set(productos.map((p) => p.categoria)))];
  const coloresDisponiblesCatalogo = Array.from(
    new Map(
      productos.flatMap((p) =>
        obtenerColoresProducto(p).map((c) => [c.nombre.toLowerCase(), c])
      )
    ).values()
  );

  const productosFiltrados = productos.filter((p) => {
    const okCat = categoriaActiva === "Todas" || p.categoria === categoriaActiva;
    const okGen = generoFiltro === "Todos" || p.genero === generoFiltro;
    const okOferta = !soloOfertas || p.precio_descuento !== null;
    const colsProd = obtenerColoresProducto(p);
    const okColor =
      colorFiltro === "Todos" ||
      colsProd.some((c) => c.nombre.toLowerCase() === colorFiltro.toLowerCase());
    const q = busqueda.toLowerCase();
    const okBusq =
      p.nombre.toLowerCase().includes(q) ||
      p.categoria.toLowerCase().includes(q) ||
      (p.descripcion || "").toLowerCase().includes(q) ||
      colsProd.some((c) => c.nombre.toLowerCase().includes(q));
    return okCat && okGen && okOferta && okColor && okBusq;
  });

  const galeriaZoomModal = productoZoomModal ? obtenerGaleriaProducto(productoZoomModal) : [];

  return (
    <div className="min-h-screen bg-[#09090B] text-white">
      <div className="bg-gradient-to-r from-purple-950 via-purple-600 to-purple-950 text-center text-[10px] sm:text-xs font-extrabold tracking-[0.14em] sm:tracking-[0.16em] py-2 px-3 uppercase">
        ⚡ NUEVA COLECCIÓN • DESPACHOS DESDE BOGOTÁ D.C. A TODA COLOMBIA {WOMPI_ACTIVO ? "• PAGOS CON WOMPI" : "• PAGO CONTRAENTREGA"} ⚡
      </div>

      {notificacion && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[120] w-[92vw] sm:w-auto max-w-lg bg-[#141418] border border-purple-500 text-purple-200 px-4 py-3 rounded-2xl sm:rounded-full shadow-2xl text-xs sm:text-sm font-bold flex items-center justify-between gap-3">
          <span>{notificacion}</span>
          <button onClick={() => setNotificacion(null)} className="shrink-0">✕</button>
        </div>
      )}

      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-[#09090B]/95 backdrop-blur border-b border-zinc-800/80">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-4">
          <a href="#" className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <span className="text-xl sm:text-2xl shrink-0">👑</span>
            <div className="leading-none truncate">
              <span className="block text-base sm:text-xl font-black uppercase italic tracking-wider truncate">
                URBAN <span className="text-purple-500">STREET</span>
              </span>
              <span className="text-[8px] sm:text-[9px] tracking-[0.2em] sm:tracking-[0.25em] text-zinc-500 uppercase font-bold block truncate">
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

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <input
              type="text"
              placeholder="🔍 Buscar..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="hidden md:block bg-zinc-900 border border-zinc-800 focus:border-purple-500 rounded-lg px-3 py-1.5 text-xs w-36"
            />
            <button
              type="button"
              onClick={() => setClubVipAbierto(true)}
              className="text-[11px] font-extrabold uppercase border border-purple-500/50 hover:bg-purple-600/20 text-purple-300 bg-zinc-900 px-2.5 sm:px-3 py-2 rounded-lg transition"
            >
              👑 VIP
            </button>
            <a
              href="/admin"
              className="text-[11px] font-bold uppercase border border-zinc-700 hover:border-purple-500 bg-zinc-900 px-2.5 sm:px-3 py-2 rounded-lg transition"
            >
              Staff
            </a>
            <button
              onClick={() => setCarritoAbierto(true)}
              className="bg-purple-600 hover:bg-purple-500 text-xs font-extrabold uppercase px-3 sm:px-3.5 py-2 rounded-lg flex items-center gap-1.5 sm:gap-2 shadow-lg shadow-purple-700/30 transition"
            >
              <span>🛒</span>
              <span className="hidden sm:inline">Mi Bolsa</span>
              <span className="bg-black/40 px-1.5 py-0.5 rounded">{totalPrendasCarrito}</span>
            </button>
          </div>
        </div>

        {/* Barra de búsqueda rápida en celular */}
        <div className="md:hidden px-3 pb-2.5 flex items-center gap-2">
          <input
            type="text"
            placeholder="🔍 Buscar hoodies, jeans, camisas..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="flex-1 bg-zinc-900 border border-zinc-800 focus:border-purple-500 rounded-lg px-3 py-1.5 text-xs"
          />
          <button
            onClick={() => setTablaTallasAbierta(true)}
            className="bg-zinc-900 border border-zinc-700 text-purple-300 text-[10px] font-extrabold uppercase px-2.5 py-1.5 rounded-lg shrink-0"
          >
            📏 Tallas
          </button>
        </div>
      </header>

      {/* NUEVA COLECCIÓN */}
      {coleccion?.activa && (
        <section
          id="nueva-coleccion"
          className="relative overflow-hidden border-b border-zinc-900 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-purple-900/35 via-[#09090B] to-[#09090B]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-8 items-center">
            <div className="lg:col-span-6 space-y-4 sm:space-y-5">
              <div className="flex flex-wrap gap-2">
                {coleccion.etiquetas.map((tag, i) => (
                  <span
                    key={i}
                    className="bg-purple-600/20 border border-purple-500/50 text-purple-300 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.16em] px-3 py-1 rounded-full"
                  >
                    ⚡ {tag}
                  </span>
                ))}
              </div>
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.22em] text-purple-400">
                {coleccion.subtitulo}
              </p>
              <h1
                style={{ color: coleccion.color_texto }}
                className={`text-3xl sm:text-6xl uppercase leading-[0.98] ${coleccion.tipografia}`}
              >
                {coleccion.titulo}
              </h1>
              <p className="text-zinc-300 text-sm sm:text-base max-w-xl leading-relaxed">{coleccion.descripcion}</p>
              {!countdown.lanzada ? (
                <div className="bg-[#121216] border border-purple-500/40 rounded-2xl p-4 sm:p-5 max-w-md space-y-3">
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
                        <span className="block text-xl sm:text-2xl font-black font-mono text-white">
                          {String(c.v).padStart(2, "0")}
                        </span>
                        <span className="text-[10px] font-bold text-purple-400">{c.l}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-2">
                  <a
                    href="#catalogo"
                    className="bg-purple-600 hover:bg-purple-500 text-white font-extrabold uppercase tracking-widest text-xs px-7 py-4 rounded-xl transition shadow-xl shadow-purple-700/30 text-center"
                  >
                    Comprar Nueva Colección
                  </a>
                  <a
                    href="#arma-pinta"
                    className="bg-zinc-900 hover:bg-zinc-800 border border-purple-500/50 text-white font-extrabold uppercase tracking-widest text-xs px-6 py-4 rounded-xl transition text-center"
                  >
                    🔥 Armar mi Pinta
                  </a>
                </div>
              )}
            </div>
            <div className="lg:col-span-6">
              <div className="relative rounded-2xl overflow-hidden border border-purple-500/40 bg-[#121216] shadow-2xl shadow-purple-950/40 min-h-[260px] sm:min-h-[380px] flex items-center justify-center">
                {countdown.lanzada && coleccion.media_url ? (
                  coleccion.media_tipo === "video" ? (
                    <video
                      key={coleccion.media_url}
                      src={resolverUrlMedia(coleccion.media_url)}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="w-full h-auto max-h-[460px] object-contain"
                    />
                  ) : (
                    <img
                      key={coleccion.media_url}
                      src={resolverUrlMedia(coleccion.media_url)}
                      alt={coleccion.titulo}
                      className="w-full h-auto max-h-[460px] object-contain"
                    />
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

      {/* CATÁLOGO PRINCIPAL */}
      <section id="catalogo" className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black uppercase">Catálogo Oficial</h2>
            <div className="flex flex-wrap items-center gap-3 mt-1">
              <span className="text-xs text-zinc-400">
                Elige color y talla para ver el stock real • Toca la foto para zoom
              </span>
              <button
                onClick={() => setTablaTallasAbierta(true)}
                className="text-xs text-purple-400 hover:text-purple-300 font-bold underline"
              >
                📏 Guía Tallas Camisas y Jeans (USA / COL)
              </button>
            </div>
          </div>

          <div className="space-y-2.5 max-w-full">
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {["Todos", "Unisex", "Hombre", "Mujer"].map((gen) => (
                <button
                  key={gen}
                  onClick={() => setGeneroFiltro(gen)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition ${
                    generoFiltro === gen
                      ? "bg-zinc-200 text-black"
                      : "bg-zinc-900 text-zinc-400 border border-zinc-800"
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
                    categoriaActiva === cat && !soloOfertas
                      ? "bg-purple-600 text-white"
                      : "bg-zinc-900 text-zinc-400 border border-zinc-800"
                  }`}
                >
                  {cat}
                </button>
              ))}
              <button
                onClick={() => setSoloOfertas(!soloOfertas)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase transition ${
                  soloOfertas
                    ? "bg-rose-600 text-white"
                    : "bg-zinc-900 text-rose-400 border border-rose-500/30"
                }`}
              >
                🔥 Ofertas
              </button>
            </div>

            {/* Filtro rápido por Color */}
            {coloresDisponiblesCatalogo.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-extrabold uppercase text-zinc-500 mr-1">
                  Color:
                </span>
                <button
                  type="button"
                  onClick={() => setColorFiltro("Todos")}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                    colorFiltro === "Todos"
                      ? "bg-purple-600 border-purple-400 text-white"
                      : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-600"
                  }`}
                >
                  Todos
                </button>
                {coloresDisponiblesCatalogo.map((c) => {
                  const activo = colorFiltro.toLowerCase() === c.nombre.toLowerCase();
                  return (
                    <button
                      key={c.nombre}
                      type="button"
                      onClick={() => setColorFiltro(activo ? "Todos" : c.nombre)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border flex items-center gap-1.5 transition ${
                        activo
                          ? "bg-purple-950/80 border-purple-400 text-white"
                          : "bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-600"
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.nombre}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {!cargandoCatalogo && !errorConexion && productos.length===0 && (
          <div className="rounded-2xl border border-zinc-800 bg-[#121216] p-8 text-center">
            <h3 className="font-black uppercase">Próximamente</h3>
            <p className="mt-2 text-sm text-zinc-400">Estamos preparando nuevas prendas para la tienda.</p>
            <button type="button" className="mt-4 text-purple-300" onClick={()=>void sincronizarConRust()}>Actualizar catálogo</button>
          </div>
        )}
        {cargandoCatalogo && productos.length === 0 && (
          <div className="bg-[#121216] border border-purple-500/40 rounded-2xl p-8 text-center space-y-2 mb-6">
            <p className="text-sm font-extrabold text-purple-300 animate-pulse">
              ⏳ Conectando con el catálogo oficial de Urban Street...
            </p>
            <p className="text-xs text-zinc-400">
              Si el servidor en Render estaba en reposo, puede tardar hasta 50 segundos en despertar.
            </p>
          </div>
        )}

        {errorConexion && productos.length === 0 && (
          <div className="bg-rose-950/40 border border-rose-500/50 rounded-2xl p-6 text-center space-y-3 mb-6">
            <p className="text-xs sm:text-sm font-bold text-rose-200">⚠️ {errorConexion}</p>
            <button
              type="button"
              onClick={() => sincronizarConRust(1)}
              className="bg-purple-600 hover:bg-purple-500 text-white text-xs font-extrabold uppercase px-5 py-2.5 rounded-xl transition"
            >
              🔄 Reintentar conexión
            </button>
          </div>
        )}

        {productos.length>0 && !productosFiltrados.length && <p role="status" className="text-sm py-8 text-center text-zinc-400">No encontramos prendas con estos filtros. Prueba otra categoría o talla.</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7 items-start">
          {productosFiltrados.map((prod) => {
            const coloresProd = obtenerColoresProducto(prod);
            const colorActual =
              coloresSeleccionados[prod.id] ||
              coloresProd.find((c) => obtenerStockPorColor(prod, c.nombre) > 0)?.nombre ||
              coloresProd[0]?.nombre ||
              "Único";
            const mapaTallasColor = obtenerMapaTallasPorColor(prod, colorActual);
            const tallasOrdenadas = obtenerTallasOrdenadasDesdeMapa(prod, mapaTallasColor);
            const tallaActual = tallasSeleccionadas[prod.id] || tallasOrdenadas[0]?.[0] || "";
            const stockTalla = mapaTallasColor[tallaActual] ?? 0;
            const stockTotalProducto = obtenerStockTotalProducto(prod);
            const precioFinal = prod.precio_descuento ?? prod.precio;
            const cantidadActual = cantidadesSeleccionadas[prod.id] || 1;
            const esJean = esPrendaJean(prod.categoria, prod.nombre);
            const galeria = obtenerGaleriaProducto(prod);

            return (
              <div
                key={prod.id}
                className="bg-[#121216] border border-zinc-800 hover:border-purple-500/70 rounded-2xl overflow-hidden flex flex-col justify-between transition group"
              >
                <div>
                  <div
                    onClick={() => abrirModalZoom(prod)}
                    className="relative bg-zinc-950 flex items-center justify-center overflow-hidden cursor-zoom-in min-h-[250px] sm:min-h-[270px]"
                  >
                    <div className="absolute top-3 left-3 z-10 flex flex-col gap-1">
                      {prod.es_drop_exclusivo && (
                        <span className="bg-purple-600 text-[10px] font-black uppercase px-2.5 py-1 rounded shadow">
                          Drop Top
                        </span>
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
                        {prod.genero} • {esJean ? "Talla Jean" : "Talla Camisa"} • {stockTotalProducto} total
                      </span>
                    </div>

                    {galeria.length > 1 && (
                      <span className="absolute bottom-3 left-3 z-10 bg-black/80 border border-zinc-700 text-zinc-200 text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full">
                        📸 {galeria.length} fotos
                      </span>
                    )}

                    <span className="absolute bottom-3 right-3 z-10 bg-black/80 border border-purple-500/50 text-purple-300 text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full">
                      🔍 Zoom
                    </span>

                    {prod.precio_descuento && (
                      <span className="absolute top-3 right-3 z-10 bg-rose-600 text-[10px] font-black uppercase px-2.5 py-1 rounded shadow">
                        Oferta
                      </span>
                    )}

                    {galeria[0] ? (
                      <img
                        src={resolverUrlMedia(galeria[0])}
                        alt={prod.nombre}
                        className="w-full h-auto max-h-[440px] object-contain mx-auto group-hover:scale-[1.03] transition duration-300"
                      />
                    ) : (
                      <div className="text-center p-10">
                        <span className="text-6xl block mb-2">{esJean ? "👖" : "🧥"}</span>
                        <span className="text-xs font-extrabold uppercase tracking-widest text-purple-400">
                          {prod.categoria}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-4 sm:p-5 space-y-4">
                    <div>
                      <h3
                        onClick={() => abrirModalZoom(prod)}
                        className="font-extrabold text-base sm:text-lg hover:text-purple-400 cursor-pointer transition"
                      >
                        {prod.nombre}
                      </h3>
                      {prod.descripcion && (
                        <p className="text-xs text-zinc-400 line-clamp-2 mt-1 leading-relaxed">
                          {prod.descripcion}
                        </p>
                      )}
                      <div className="flex items-baseline gap-2.5 mt-1">
                        <span className="text-lg sm:text-xl font-black text-purple-400">
                          ${precioFinal.toLocaleString("es-CO")} COP
                        </span>
                        {prod.precio_descuento && (
                          <span className="text-xs text-zinc-500 line-through">
                            ${prod.precio.toLocaleString("es-CO")}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Selector de Color con muestra visual */}
                    <div>
                      <div className="flex justify-between text-xs mb-2">
                        <span className="text-zinc-400">
                          Color: <strong className="text-white">{colorActual}</strong>
                        </span>
                        <span className="text-zinc-500 text-[11px]">
                          {obtenerStockPorColor(prod, colorActual)} unid. en color
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {coloresProd.map((col) => {
                          const activo = col.nombre.toLowerCase() === colorActual.toLowerCase();
                          const stockCol = obtenerStockPorColor(prod, col.nombre);
                          return (
                            <button
                              key={col.nombre}
                              type="button"
                              onClick={() => seleccionarColorProducto(prod, col.nombre)}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition ${
                                activo
                                  ? "bg-purple-600/25 border-purple-400 text-white ring-1 ring-purple-400/50"
                                  : stockCol > 0
                                  ? "bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-purple-400"
                                  : "bg-zinc-950 border-zinc-800 text-zinc-500"
                              }`}
                            >
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-white/35 shrink-0"
                                style={{ backgroundColor: col.hex }}
                              />
                              <span>{col.nombre}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Selector de Tallas según tipo de prenda y color elegido */}
                    <div>
                      <div className="flex justify-between text-xs mb-2">
                        <span className="text-zinc-400">
                          {esJean ? `Talla Jean (${prod.genero}):` : `Talla Camisa/Hoodie (${prod.genero}):`}
                        </span>
                        <span className={stockTalla > 0 ? "text-emerald-400 font-bold" : "text-rose-500 font-bold"}>
                          {stockTalla > 0 ? `${stockTalla} disponibles` : "Agotado"}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {tallasOrdenadas.map(([t, cant]) => (
                          <button
                            key={t}
                            onClick={() => {
                              setTallasSeleccionadas((prev) => ({ ...prev, [prod.id]: t }));
                              setCantidadesSeleccionadas((prev) => ({ ...prev, [prod.id]: 1 }));
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold border transition ${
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

                    {/* Selector de Cantidad antes de agregar */}
                    {stockTalla > 0 && (
                      <div className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2">
                        <span className="text-xs font-bold text-zinc-400">Cantidad a llevar:</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => cambiarCantidadCatalogo(prod, -1)}
                            disabled={cantidadActual <= 1}
                            className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-purple-500 disabled:opacity-40 font-black text-sm flex items-center justify-center"
                          >
                            −
                          </button>
                          <span className="w-7 text-center text-sm font-black text-white">
                            {cantidadActual}
                          </span>
                          <button
                            type="button"
                            onClick={() => cambiarCantidadCatalogo(prod, 1)}
                            disabled={cantidadActual >= stockTalla}
                            className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-purple-500 disabled:opacity-40 font-black text-sm flex items-center justify-center"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-4 sm:p-5 pt-0 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      disabled={stockTalla === 0}
                      onClick={() => agregarAlCarrito(prod)}
                      className="bg-purple-600 hover:bg-purple-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-xs font-extrabold uppercase py-3 rounded-lg transition"
                    >
                      + Agregar ({cantidadActual})
                    </button>
                    <a
                      href={`https://wa.me/${WHATSAPP_TIENDA}?text=${encodeURIComponent(
                        `¡Qué más Urban Street! 👑 Me interesa *${prod.nombre}* (${prod.genero}) en color *${colorActual}*, talla *${tallaActual}* (Cantidad: ${cantidadActual} unid. - $${(
                          precioFinal * cantidadActual
                        ).toLocaleString("es-CO")} COP).`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold uppercase py-3 rounded-lg text-center transition flex items-center justify-center gap-1"
                    >
                      💬 WhatsApp
                    </a>
                  </div>
                  <button
                    disabled={stockTalla === 0 || reservando || procesando}
                    onClick={() => apartar10Min(prod)}
                    className="w-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 hover:border-purple-500 disabled:opacity-40 text-zinc-300 text-[11px] font-bold uppercase py-2 rounded-lg transition"
                  >
                    ⏳ Separar ({colorActual} • {tallaActual}) 10 Min ({cantidadActual} unid.)
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* MODAL FLOTANTE CON ZOOM INTERACTIVO Y GALERÍA DE FOTOS */}
      {productoZoomModal && (() => {
        const colsModal = obtenerColoresProducto(productoZoomModal);
        const colorModal =
          coloresSeleccionados[productoZoomModal.id] || colsModal[0]?.nombre || "Único";
        const mapaModal = obtenerMapaTallasPorColor(productoZoomModal, colorModal);
        const tallaModal = tallasSeleccionadas[productoZoomModal.id] || "";
        const stockTallaModal = mapaModal[tallaModal] ?? 0;

        return (
          <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
            <div className="bg-[#141418] border border-purple-500/60 rounded-2xl max-w-4xl w-full overflow-hidden grid grid-cols-1 md:grid-cols-12 shadow-2xl max-h-[92vh] overflow-y-auto">
              <div className="md:col-span-7 relative bg-zinc-950 flex flex-col justify-between min-h-[300px] md:min-h-[500px] overflow-hidden select-none">
                <div
                  onMouseMove={manejarMovimientoZoom}
                  onMouseEnter={() => setZoomActivo(true)}
                  onMouseLeave={() => setZoomActivo(false)}
                  onClick={() => setZoomActivo(!zoomActivo)}
                  className="relative flex-1 w-full flex items-center justify-center cursor-zoom-in overflow-hidden p-2"
                >
                  {galeriaZoomModal[fotoZoomIdx] ? (
                    <img
                      src={resolverUrlMedia(galeriaZoomModal[fotoZoomIdx])}
                      alt={productoZoomModal.nombre}
                      style={
                        zoomActivo
                          ? { transform: "scale(2.2)", transformOrigin: `${zoomCoords.x}% ${zoomCoords.y}%` }
                          : { transform: "scale(1)" }
                      }
                      className="w-full h-auto max-h-[430px] object-contain transition-transform duration-150 ease-out"
                    />
                  ) : (
                    <div className="text-center p-10">
                      <span className="text-8xl block mb-3">
                        {esPrendaJean(productoZoomModal.categoria, productoZoomModal.nombre) ? "👖" : "🧥"}
                      </span>
                      <p className="text-xs text-purple-400 font-bold uppercase">
                        Vista Previa {productoZoomModal.categoria}
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setZoomActivo(!zoomActivo);
                    }}
                    className="absolute bottom-3 left-3 bg-black/80 border border-purple-500/60 text-purple-300 text-xs font-extrabold px-3.5 py-1.5 rounded-full"
                  >
                    {zoomActivo ? "🔍 Alejar (1x)" : "🔎 Activar Zoom (2.2x)"}
                  </button>
                </div>

                {galeriaZoomModal.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto p-3 border-t border-zinc-800 bg-zinc-900/70">
                    {galeriaZoomModal.map((fotoUrl, idx) => (
                      <button
                        key={`${fotoUrl}-${idx}`}
                        type="button"
                        onClick={() => {
                          setFotoZoomIdx(idx);
                          setZoomActivo(false);
                        }}
                        className={`w-16 h-16 rounded-xl border p-1 bg-zinc-950 shrink-0 transition ${
                          fotoZoomIdx === idx
                            ? "border-purple-500 ring-2 ring-purple-500/40"
                            : "border-zinc-800 opacity-75 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={resolverUrlMedia(fotoUrl)}
                          alt={`Vista ${idx + 1}`}
                          className="w-full h-full object-contain"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="md:col-span-5 p-5 sm:p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-widest text-purple-400">
                        {productoZoomModal.categoria} • {productoZoomModal.genero}
                      </span>
                      <h3 className="text-xl sm:text-2xl font-black uppercase mt-1">
                        {productoZoomModal.nombre}
                      </h3>
                      {productoZoomModal.ultimas_unidades && (
                        <span className="inline-block mt-1 bg-amber-500 text-black text-[10px] font-black uppercase px-2.5 py-0.5 rounded">
                          🔥 Últimas Unidades
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => setProductoZoomModal(null)}
                      className="bg-zinc-900 hover:bg-zinc-800 w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-white shrink-0"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="flex items-baseline gap-3">
                    <span className="text-2xl font-black text-purple-400">
                      ${(productoZoomModal.precio_descuento ?? productoZoomModal.precio).toLocaleString("es-CO")} COP
                    </span>
                    {productoZoomModal.precio_descuento && (
                      <span className="text-sm text-zinc-500 line-through">
                        ${productoZoomModal.precio.toLocaleString("es-CO")}
                      </span>
                    )}
                  </div>

                  {productoZoomModal.descripcion && (
                    <p className="text-xs text-zinc-200 bg-zinc-950 border border-zinc-800 rounded-xl p-3 leading-relaxed">
                      {productoZoomModal.descripcion}
                    </p>
                  )}

                  {/* Color en modal */}
                  <div>
                    <span className="text-xs font-bold text-zinc-300 block mb-2">
                      Color: <strong className="text-purple-300">{colorModal}</strong>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {colsModal.map((col) => {
                        const sel = col.nombre.toLowerCase() === colorModal.toLowerCase();
                        return (
                          <button
                            key={col.nombre}
                            type="button"
                            onClick={() => seleccionarColorProducto(productoZoomModal, col.nombre)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition ${
                              sel
                                ? "bg-purple-600/25 border-purple-400 text-white"
                                : "bg-zinc-900 border-zinc-700 text-zinc-300"
                            }`}
                          >
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/35"
                              style={{ backgroundColor: col.hex }}
                            />
                            <span>{col.nombre}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-2">
                      <span className="font-bold text-zinc-300">
                        {esPrendaJean(productoZoomModal.categoria, productoZoomModal.nombre)
                          ? "Selecciona talla de Jean:"
                          : "Selecciona talla de Camisa/Hoodie:"}
                      </span>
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
                      {obtenerTallasOrdenadasDesdeMapa(productoZoomModal, mapaModal).map(([t, cant]) => {
                        const sel = tallaModal === t;
                        return (
                          <button
                            key={t}
                            onClick={() => {
                              setTallasSeleccionadas((prev) => ({ ...prev, [productoZoomModal.id]: t }));
                              setCantidadesSeleccionadas((prev) => ({ ...prev, [productoZoomModal.id]: 1 }));
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border transition ${
                              sel
                                ? "bg-purple-600 border-purple-400 text-white"
                                : cant > 0
                                ? "bg-zinc-900 border-zinc-700 text-zinc-300"
                                : "bg-zinc-950 border-zinc-800 text-zinc-600 line-through"
                            }`}
                          >
                            {t} ({cant} disp.)
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Cantidad en modal */}
                  {stockTallaModal > 0 && (
                    <div className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2">
                      <span className="text-xs font-bold text-zinc-300">Unidades:</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => cambiarCantidadCatalogo(productoZoomModal, -1)}
                          className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-700 font-black"
                        >
                          −
                        </button>
                        <span className="w-7 text-center text-sm font-black">
                          {cantidadesSeleccionadas[productoZoomModal.id] || 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => cambiarCantidadCatalogo(productoZoomModal, 1)}
                          className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-700 font-black"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 pt-4 border-t border-zinc-800">
                  <button
                    disabled={stockTallaModal === 0}
                    onClick={() => {
                      agregarAlCarrito(productoZoomModal, tallaModal, undefined, colorModal);
                      setProductoZoomModal(null);
                    }}
                    className="w-full bg-purple-600 hover:bg-purple-500 disabled:bg-zinc-800 text-white font-extrabold uppercase text-xs py-3.5 rounded-xl transition"
                  >
                    🛒 Agregar {cantidadesSeleccionadas[productoZoomModal.id] || 1} ({colorModal} • {tallaModal})
                  </button>
                  <a
                    href={`https://wa.me/${WHATSAPP_TIENDA}?text=${encodeURIComponent(
                      `¡Qué más Urban Street! 👑 Quiero pedir *${productoZoomModal.nombre}* en color *${colorModal}*, talla *${tallaModal}* (Cantidad: ${
                        cantidadesSeleccionadas[productoZoomModal.id] || 1
                      }).`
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
        );
      })()}

      {/* ARMA TU PINTA */}
      <section id="arma-pinta" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-14 border-t border-zinc-900">
        <div className="bg-gradient-to-br from-[#141418] via-[#1b122b] to-[#121216] border border-purple-500/40 rounded-2xl p-5 sm:p-10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-purple-400">
                Beneficios Exclusivos
              </span>
              <h2 className="text-2xl sm:text-4xl font-black uppercase mt-1">Arma tu Pinta o Combo</h2>
              {reglaDescuento?.activa && (
                <p className="text-xs sm:text-sm text-emerald-400 font-bold mt-1">
                  🎁 {reglaDescuento.mensaje_promo}
                </p>
              )}
            </div>
            <div className="flex bg-zinc-950 border border-zinc-800 p-1 rounded-xl w-full sm:w-auto">
              <button
                onClick={() => setModoOutfit("catalogo")}
                className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs font-extrabold uppercase transition ${
                  modoOutfit === "catalogo" ? "bg-purple-600 text-white" : "text-zinc-400"
                }`}
              >
                Elegir del Catálogo
              </button>
              <button
                onClick={() => setModoOutfit("carrito")}
                className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs font-extrabold uppercase transition ${
                  modoOutfit === "carrito" ? "bg-purple-600 text-white" : "text-zinc-400"
                }`}
              >
                Mi Bolsa ({totalPrendasCarrito})
              </button>
            </div>
          </div>

          {modoOutfit === "catalogo" ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {productos.map((p) => {
                  const marcado = seleccionComboIds.includes(p.id);
                  const colCombo =
                    coloresSeleccionados[p.id] || obtenerColoresProducto(p)[0]?.nombre || "Único";
                  return (
                    <div
                      key={p.id}
                      onClick={() =>
                        setSeleccionComboIds((prev) =>
                          prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                        )
                      }
                      className={`cursor-pointer p-4 rounded-xl border transition flex items-center justify-between gap-3 ${
                        marcado
                          ? "bg-purple-950/50 border-purple-500"
                          : "bg-zinc-950/80 border-zinc-800 hover:border-zinc-600"
                      }`}
                    >
                      <div>
                        <span className="text-[10px] font-bold uppercase text-purple-400">
                          {p.categoria} • {p.genero}
                        </span>
                        <h4 className="font-bold text-sm">{p.nombre}</h4>
                        <p className="text-xs text-zinc-300 font-bold mt-0.5">
                          ${(p.precio_descuento ?? p.precio).toLocaleString("es-CO")} COP • {colCombo} • Talla{" "}
                          {tallasSeleccionadas[p.id]}
                        </p>
                      </div>
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                          marcado ? "bg-purple-600 text-white" : "border border-zinc-600 text-transparent"
                        }`}
                      >
                        ✓
                      </div>
                    </div>
                  );
                })}
              </div>

              {seleccionComboIds.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-4 bg-black/50 border border-purple-500/30 p-4 rounded-xl">
                  <span className="text-sm font-bold">
                    Seleccionaste <strong className="text-purple-400">{seleccionComboIds.length} prendas</strong>
                  </span>
                  <button
                    onClick={() => {
                      productos
                        .filter((p) => seleccionComboIds.includes(p.id))
                        .forEach((p) =>
                          agregarAlCarrito(
                            p,
                            tallasSeleccionadas[p.id],
                            1,
                            coloresSeleccionados[p.id]
                          )
                        );
                      setSeleccionComboIds([]);
                      mostrarAviso("🔥 ¡Combo añadido a tu bolsa!");
                    }}
                    className="w-full sm:w-auto bg-purple-600 hover:bg-purple-500 text-xs font-extrabold uppercase px-6 py-3 rounded-lg"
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
                    <span>
                      {item.producto.nombre} ({item.color} • Talla {item.talla}) x{item.cantidad}
                    </span>
                    <span className="font-bold text-purple-400">
                      ${(item.precioUnitario * item.cantidad).toLocaleString("es-CO")} COP
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </section>

      {/* TABLA TALLAS DUAL (CAMISAS/HOODIES + JEANS HOMBRE/MUJER) */}
      {tablaTallasAbierta && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-[#141418] border border-purple-500/50 rounded-2xl max-w-3xl w-full p-5 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
              <h3 className="text-base sm:text-lg font-black uppercase text-purple-400">
                📏 Guía Oficial de Tallas (USA / Colombia)
              </h3>
              <button onClick={() => setTablaTallasAbierta(false)} className="text-zinc-400 hover:text-white text-base">
                ✕
              </button>
            </div>

            <div className="space-y-2">
              <h4 className="font-black uppercase text-purple-300">👕 Camisas, Camisetas y Hoodies (Hombre / Mujer / Unisex)</h4>
              <div className="overflow-x-auto">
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

            <div className="space-y-2">
              <h4 className="font-black uppercase text-emerald-400">👖 Jeans, Cargos y Pantalones (Hombre / Mujer / Unisex)</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse border border-zinc-800">
                  <thead className="bg-zinc-900 text-emerald-300">
                    <tr>
                      <th className="p-2 border border-zinc-800">Talla Jean</th>
                      <th className="p-2 border border-zinc-800">Equiv. Dama COL</th>
                      <th className="p-2 border border-zinc-800">Cintura (cm)</th>
                      <th className="p-2 border border-zinc-800">Cadera (cm)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ["28", "Talla 6 - 8", "72 - 76 cm", "92 - 96 cm"],
                      ["30", "Talla 10", "77 - 81 cm", "97 - 101 cm"],
                      ["32", "Talla 12", "82 - 86 cm", "102 - 106 cm"],
                      ["34", "Talla 14", "87 - 91 cm", "107 - 111 cm"],
                      ["36", "Talla 16", "92 - 96 cm", "112 - 116 cm"],
                    ].map((row) => (
                      <tr key={row[0]}>
                        <td className="p-2 font-bold border border-zinc-800">{row[0]}</td>
                        <td className="p-2 text-emerald-300 border border-zinc-800">{row[1]}</td>
                        <td className="p-2 border border-zinc-800">{row[2]}</td>
                        <td className="p-2 border border-zinc-800">{row[3]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CARRITO LATERAL CON CONTROL DE CANTIDADES Y ENVÍO A WHATSAPP */}
      {carritoAbierto && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex justify-end">
          <div className="bg-[#121216] border-l border-zinc-800 w-full max-w-md h-full overflow-y-auto flex flex-col justify-between p-4 sm:p-6">
            <div>
              <div className="flex justify-between items-center border-b border-zinc-800 pb-4">
                <h3 className="font-black uppercase text-base sm:text-lg">Tu Bolsa Urban Street</h3>
                <button onClick={() => setCarritoAbierto(false)} className="text-lg">✕</button>
              </div>
              {carrito.length === 0 ? (
                <p className="text-center text-zinc-500 text-sm py-20">Tu bolsa está vacía, parce.</p>
              ) : (
                <div className="mt-4 space-y-3 max-h-[44vh] overflow-y-auto pr-1">
                  {carrito.map((item, idx) => (
                    <div
                      key={idx}
                      className="bg-zinc-900 border border-zinc-800 p-3 rounded-xl flex justify-between items-center gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-sm truncate">{item.producto.nombre}</p>
                        {item.reservaId && (
                          <p className="text-xs font-bold text-amber-300 tabular-nums mt-1">
                            {reservaVigente(item,ahoraReserva) && ahoraReserva ?
                              "Reserva · " + new Date(Math.max(0,(item.venceEn ?? 0)-ahoraReserva)).toISOString().slice(14,19) :
                              "Reserva vencida · retira esta línea"}
                          </p>
                        )}
                        <p className="text-xs text-zinc-400">
                          {item.color} • Talla {item.talla} • ${item.precioUnitario.toLocaleString("es-CO")} c/u
                        </p>
                        <p className="text-sm font-black text-purple-400 mt-1">
                          ${(item.precioUnitario * item.cantidad).toLocaleString("es-CO")} COP
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <div className="flex items-center gap-1.5 bg-zinc-950 border border-zinc-700 rounded-lg px-1.5 py-1">
                          <button
                            type="button"
                            disabled={!!item.reservaId} aria-label="Restar unidad" onClick={() => actualizarCantidadCarrito(idx, -1)}
                            className="w-6 h-6 rounded bg-zinc-800 text-xs font-black"
                          >
                            −
                          </button>
                          <span className="w-5 text-center text-xs font-black">{item.cantidad}</span>
                          <button
                            type="button"
                            disabled={!!item.reservaId} aria-label="Sumar unidad" onClick={() => actualizarCantidadCarrito(idx, 1)}
                            className="w-6 h-6 rounded bg-zinc-800 text-xs font-black"
                          >
                            +
                          </button>
                        </div>
                        <button
                          onClick={() => setCarrito((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-[11px] text-rose-400 font-bold"
                        >
                          Quitar
                        </button>
                      </div>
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
                  <span>Subtotal prendas ({totalPrendasCarrito}):</span>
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
                  <span className="text-purple-400">
                    ${(subtotalCarrito - descuentoCarrito).toLocaleString("es-CO")} COP
                  </span>
                </div>

                {conReservas && <p className="text-xs text-zinc-400">Las cantidades reservadas son fijas. Si retiras una reserva, las unidades se liberan al vencer el plazo.</p>}
                {problemaBolsa && <p role="alert" className="text-xs text-amber-300">{problemaBolsa}</p>}
                <button
                  disabled={!!problemaBolsa || cargandoCatalogo || procesando || reservando}
                  onClick={() => {setErrorOrden("");setCheckoutAbierto(true);}}
                  className="w-full bg-purple-600 hover:bg-purple-500 text-white font-extrabold uppercase py-3.5 rounded-xl transition mt-1"
                >
                  Continuar a Envío y Pago →
                </button>
                <a
                  href={`https://wa.me/${WHATSAPP_TIENDA}?text=${encodeURIComponent(
                    `¡Hola Urban Street! 👑 Quiero confirmar este pedido de mi bolsa:\n\n${carrito
                      .map(
                        (i) =>
                          `• ${i.producto.nombre} (${i.color} • Talla ${i.talla}) x${i.cantidad} = $${(
                            i.precioUnitario * i.cantidad
                          ).toLocaleString("es-CO")} COP`
                      )
                      .join("\n")}\n\n💰 *Total:* $${(subtotalCarrito - descuentoCarrito).toLocaleString(
                      "es-CO"
                    )} COP`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="block w-full bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold uppercase py-3 rounded-xl text-center transition"
                >
                  💬 Finalizar Pedido por WhatsApp
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CHECKOUT CON WOMPI + AUTOCOMPLETADO VIP */}
      {checkoutAbierto && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <form
            onSubmit={procesarCheckout}
            className="bg-[#141418] border border-purple-500/50 rounded-2xl max-w-xl w-full p-5 sm:p-8 space-y-4 max-h-[92vh] overflow-y-auto"
          >
            <fieldset disabled={procesando} className="min-w-0 space-y-4">
            <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
              <div>
                <h3 className="font-black uppercase text-base sm:text-lg">Despacho y Pago Seguro</h3>
                <p className="text-[11px] text-purple-400 font-bold">📍 Despacho directo desde Bogotá D.C.</p>
              </div>
              <div className="flex items-center gap-2">
                {clienteWhatsapp.replace(/\D/g, "").length >= 7 && (
                  <button
                    type="button"
                    disabled={buscandoVip}
                    onClick={() => buscarClienteVipPorWhatsApp(clienteWhatsapp, "CHECKOUT")}
                    className="bg-emerald-600/20 border border-emerald-500/50 text-emerald-300 text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-lg"
                  >
                    {buscandoVip ? "..." : "👑 Autocompletar VIP"}
                  </button>
                )}
                <button type="button" onClick={() => setCheckoutAbierto(false)}>✕</button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="WhatsApp (Ej: 3113489347)"
                value={clienteWhatsapp}
                onChange={(e) => setClienteWhatsapp(e.target.value)}
                className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 text-sm"
              />
              <input
                required
                placeholder="Tu nombre completo"
                value={clienteNombre}
                onChange={(e) => setClienteNombre(e.target.value)}
                className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 text-sm"
              />
            </div>
            <input
              type="email"
              placeholder="Correo electrónico para recibo (opcional)"
              value={clienteCorreo}
              onChange={(e) => setClienteCorreo(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={pais}
                onChange={(e) => {
                  const np = e.target.value;
                  setPais(np);
                  const pd = Object.keys(GEOGRAFIA[np] || {})[0] || "";
                  setDepartamento(pd);
                  setCiudad(GEOGRAFIA[np]?.[pd]?.[0] || "");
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
                  setCiudad(GEOGRAFIA[pais]?.[nd]?.[0] || "");
                }}
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-2 text-xs"
              >
                {Object.keys(GEOGRAFIA[pais] || {}).map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <select
                value={ciudad}
                onChange={(e) => setCiudad(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-2 text-xs"
              >
                {(GEOGRAFIA[pais]?.[departamento] || []).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <input
              required
              placeholder="Dirección exacta (Calle/Carrera, Barrio, Apto)"
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={tipoEntrega}
                onChange={(e) => setTipoEntrega(e.target.value)}
                className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs"
              >
                <option value="Estándar Programado">🚚 Estándar (Desde Bogotá)</option>
                {cotizacionEnvio.express_habilitado && (
                  <option value="Express Hoy Mismo">⚡ Express Hoy Mismo (Bogotá/Soacha)</option>
                )}
              </select>
              <select
                disabled={tipoEntrega.includes("Express")}
                value={tipoEntrega.includes("Express") ? "Hoy | Express" : fechaEntrega}
                onChange={(e) => setFechaEntrega(e.target.value)}
                className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs"
              >
                {tipoEntrega.includes("Express") && <option value="Hoy | Express">Hoy · Express</option>}
                <option value="Mañana | 9:00 AM - 1:00 PM">Mañana | 9:00 AM - 1:00 PM</option>
                <option value="Mañana | 2:00 PM - 6:00 PM">Mañana | 2:00 PM - 6:00 PM</option>
              </select>
            </div>
            <select
              value={metodoPago}
              onChange={(e) => setMetodoPago(e.target.value)}
              className="w-full bg-zinc-900 border border-purple-500/60 rounded-lg px-3 py-2.5 text-xs font-bold"
            >
              {WOMPI_ACTIVO && <option value="WOMPI">Wompi · PSE, Nequi y tarjetas</option>}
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
            {errorTarifa && <button type="button" className="text-amber-300 text-sm" onClick={()=>setReintentoTarifa(n=>n+1)}>No se pudo cotizar. Reintentar envío</button>}
            {(problemaBolsa || errorOrden) && <p role="alert" className="text-sm text-amber-300">{problemaBolsa || errorOrden}</p>}
            <button type="submit" disabled={!cotizada || procesando || !!problemaBolsa || !carrito.length}
              className="w-full bg-purple-600 hover:bg-purple-500 disabled:opacity-50 font-extrabold uppercase py-4 rounded-xl text-xs">
              {procesando ? "Verificando pedido…" : !cotizada ? "Esperando tarifa de envío" :
                metodoPago === "CONTRAENTREGA" ? "Confirmar pedido contraentrega →" : "Ir a pagar con Wompi →"}
            </button>
            </fieldset>
          </form>
        </div>
      )}

      {/* MODAL CLUB VIP URBAN STREET (SINCRONIZADO CON CRM ADMIN) */}
      {clubVipAbierto && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={registrarClienteClubVip}
            className="bg-[#141418] border border-purple-500/50 rounded-2xl max-w-md w-full p-6 space-y-3.5 text-xs"
          >
            <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
              <div>
                <h3 className="font-black uppercase text-base text-purple-400">👑 Club VIP Urban Street</h3>
                <p className="text-[11px] text-zinc-400">
                  Regístrate o verifica tu WhatsApp para autocompletar pedidos y acumular estatus VIP
                </p>
              </div>
              <button type="button" onClick={() => setClubVipAbierto(false)}>✕</button>
            </div>

            <div className="flex gap-2">
              <input
                required
                placeholder="WhatsApp (Ej: 3113489347) *"
                value={vipWhatsapp}
                onChange={(e) => setVipWhatsapp(e.target.value)}
                className="flex-1 bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
              />
              <button
                type="button"
                disabled={buscandoVip}
                onClick={() => buscarClienteVipPorWhatsApp(vipWhatsapp, "VIP")}
                className="bg-zinc-800 hover:bg-purple-600 px-3 rounded-lg font-extrabold uppercase"
              >
                {buscandoVip ? "..." : "Verificar"}
              </button>
            </div>

            <input
              required
              placeholder="Nombre completo *"
              value={vipNombre}
              onChange={(e) => setVipNombre(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
            />
            <input
              type="email"
              placeholder="Correo electrónico (opcional)"
              value={vipEmail}
              onChange={(e) => setVipEmail(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                placeholder="Ciudad (Ej: Bogotá D.C.)"
                value={vipCiudad}
                onChange={(e) => setVipCiudad(e.target.value)}
                className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
              />
              <input
                placeholder="Talla habitual (Ej: L / 32)"
                value={vipTalla}
                onChange={(e) => setVipTalla(e.target.value.toUpperCase())}
                className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <input
              placeholder="Dirección habitual de entrega"
              value={vipDireccion}
              onChange={(e) => setVipDireccion(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
            />
            <input
              placeholder="Prendas o colores favoritos"
              value={vipNotas}
              onChange={(e) => setVipNotas(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
            />

            <button
              disabled={enviandoVip}
              type="submit"
              className="w-full bg-purple-600 hover:bg-purple-500 font-extrabold uppercase py-3 rounded-xl text-xs"
            >
              {enviandoVip ? "Guardando perfil..." : "👑 Guardar Perfil Club VIP"}
            </button>
          </form>
        </div>
      )}

      {pasarelaPendiente && (
        <div className="fixed inset-0 z-[90] bg-black/90 flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" aria-label="Pago pendiente" className="bg-[#141418] border border-purple-500 rounded-2xl max-w-md p-6 space-y-4">
            <p className="text-xs uppercase tracking-widest text-amber-300">Pago pendiente</p>
            <h3 className="font-black text-xl">Pedido {pasarelaPendiente.numero_factura}</h3>
            <p className="text-sm">Tu pedido ya está registrado. No se pudo abrir Wompi. No crees otra orden.</p>
            <button type="button" disabled={abriendoPago} className="bg-purple-600 p-3 rounded-xl font-bold w-full"
              onClick={()=>void iniciarPago(pasarelaPendiente)}>{abriendoPago ? "Abriendo…" : "Reintentar con el mismo pedido"}</button>
            <button type="button" className="w-full py-2 text-zinc-300" onClick={()=>{setFacturaFinal(pasarelaPendiente);setPasarelaPendiente(null);}}>Ver comprobante del pedido</button>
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
                <span className="bg-purple-600 text-white text-xs font-black px-3 py-1 rounded">
                  {facturaFinal.numero_factura}
                </span>
                <p className="text-[10px] text-zinc-500 mt-1">{facturaFinal.fecha_emision}</p>
              </div>
            </div>
            <div className="text-xs space-y-1 bg-zinc-100 p-3 rounded-xl">
              <p><strong>Cliente:</strong> {facturaFinal.cliente_nombre} ({facturaFinal.cliente_whatsapp})</p>
              <p><strong>Destino:</strong> {facturaFinal.direccion_envio} — {facturaFinal.ciudad}</p>
              <p><strong>Estado de pago:</strong> {facturaFinal.estado_pago}</p>
              {facturaFinal.estado_pago.startsWith("PENDIENTE") && <p className="text-amber-800 font-bold">El pedido está registrado. El recaudo sigue pendiente de confirmación.</p>}
              {facturaFinal.estado_pago==="CONFIRMADO_CONTRAENTREGA" && <p className="font-bold">Paga al recibir tu pedido.</p>}
            </div>
            <div className="space-y-1 text-xs">
              {facturaFinal.items.map((it, idx) => (
                <div key={idx} className="flex justify-between border-b border-zinc-200 py-1.5">
                  <span>
                    {it.nombre} ({it.color ? `${it.color} • ` : ""}{it.talla}) x{it.cantidad}
                  </span>
                  <span className="font-bold">${(it.precio_unitario * it.cantidad).toLocaleString("es-CO")}</span>
                </div>
              ))}
            </div>
            <div className="text-xs space-y-1 border-t border-zinc-300 pt-2">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>${facturaFinal.subtotal_prendas_cop.toLocaleString("es-CO")} COP</span>
              </div>
              {facturaFinal.descuento_aplicado_cop > 0 && (
                <div className="flex justify-between text-emerald-700 font-bold">
                  <span>Descuento:</span>
                  <span>-${facturaFinal.descuento_aplicado_cop.toLocaleString("es-CO")} COP</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Domicilio:</span>
                <span>${facturaFinal.valor_domicilio_cop.toLocaleString("es-CO")} COP</span>
              </div>
              <div className="flex justify-between text-base font-black pt-1">
                <span>TOTAL:</span>
                <span>${facturaFinal.total_pagado_cop.toLocaleString("es-CO")} COP</span>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
              <a
                href={`https://wa.me/${WHATSAPP_TIENDA}?text=${encodeURIComponent(
                  `¡Hola Urban Street! Quiero consultar mi pedido *${facturaFinal.numero_factura}* (${facturaFinal.estado_pago}) por $${facturaFinal.total_pagado_cop.toLocaleString("es-CO")} COP.`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="bg-emerald-600 text-white text-xs font-extrabold uppercase py-3 rounded-xl text-center"
              >
                📲 Enviar por WhatsApp
              </a>
              <button
                onClick={() => setFacturaFinal(null)}
                className="bg-zinc-900 text-white text-xs font-extrabold uppercase py-3 rounded-xl"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TRABAJA CON NOSOTROS */}
      {trabajaAbierto && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <form
            onSubmit={enviarPostulacionCV}
            className="bg-[#141418] border border-purple-500/50 rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
              <h3 className="font-black uppercase text-base text-purple-400">💼 Trabaja en Urban Street</h3>
              <button type="button" onClick={() => setTrabajaAbierto(false)}>✕</button>
            </div>
            <input
              required
              placeholder="Nombre completo"
              value={cvNombre}
              onChange={(e) => setCvNombre(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Ciudad de residencia"
              value={cvCiudad}
              onChange={(e) => setCvCiudad(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="WhatsApp de contacto"
              value={cvWhatsapp}
              onChange={(e) => setCvWhatsapp(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
            />
            <div>
              <label className="text-[11px] font-bold text-zinc-400 block mb-1">
                Adjunta tu Hoja de Vida (PDF o Word):
              </label>
              <input
                required
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(e) => setCvArchivo(e.target.files?.[0] || null)}
                className="w-full text-xs text-zinc-300"
              />
            </div>
            <button
              disabled={enviandoCv}
              type="submit"
              className="w-full bg-purple-600 hover:bg-purple-500 font-extrabold uppercase py-3 rounded-xl text-xs"
            >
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
              <h3 className="font-black uppercase text-sm text-purple-400">
                🔒 Política de Privacidad y Tratamiento de Datos (Ley 1581 de 2012)
              </h3>
              <button onClick={() => setPrivacidadAbierta(false)}>✕</button>
            </div>
            <p>
              <strong>URBAN STREET BOGOTÁ D.C.</strong> garantiza la protección de tus datos personales conforme a la Ley Estatutaria 1581 de 2012 y el Decreto 1377 de 2013 de la República de Colombia.
            </p>
            <p>
              Los datos suministrados (nombre, teléfono WhatsApp, dirección de entrega y correo) se utilizan exclusivamente para procesar pedidos, emitir facturación digital, gestionar despachos y brindar atención al cliente.
            </p>
            <button
              onClick={() => setPrivacidadAbierta(false)}
              className="w-full bg-purple-600 text-white font-bold uppercase py-2.5 rounded-lg"
            >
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
              <h3 className="font-black uppercase text-sm text-purple-400">
                🔄 Cambios, Garantías y Derecho de Retracto (Ley 1480)
              </h3>
              <button onClick={() => setGarantiasAbierta(false)}>✕</button>
            </div>
            <p>
              <strong>1. Cambios de Talla:</strong> Puedes solicitar cambio de talla dentro de los{" "}
              <strong>15 días calendario</strong> siguientes a la entrega, siempre que la prenda conserve sus etiquetas originales, sin uso y en perfecto estado.
            </p>
            <p>
              <strong>2. Garantía de Calidad:</strong> Todas nuestras prendas cuentan con{" "}
              <strong>30 días de garantía</strong> por defectos de confección, costuras o estampado.
            </p>
            <p>
              <strong>3. Derecho de Retracto (Estatuto del Consumidor):</strong> En compras realizadas por canales no presenciales, dispones de{" "}
              <strong>5 días hábiles</strong> contados a partir de la entrega del producto para ejercer el derecho de retracto y solicitar la devolución del dinero.
            </p>
            <button
              onClick={() => setGarantiasAbierta(false)}
              className="w-full bg-purple-600 text-white font-bold uppercase py-2.5 rounded-lg"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* BOTÓN WHATSAPP FLOTANTE + ASISTENTE IA INTERACTIVO "GILDER" */}
      <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-2.5">
        {/* Botón WhatsApp Oficial SIEMPRE arriba de Gilder */}
        <a
          href={`https://wa.me/${WHATSAPP_TIENDA}?text=${encodeURIComponent(
            "¡Hola Urban Street! 👑 Quisiera recibir asesoría personalizada sobre sus prendas."
          )}`}
          target="_blank"
          rel="noreferrer"
          aria-label="Contactar por WhatsApp"
          className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs uppercase px-4 py-3 rounded-full shadow-2xl shadow-emerald-900/50 flex items-center gap-2 transition hover:scale-105"
        >
          <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
            <path d="M20.52 3.48A11.86 11.86 0 0 0 12.07 0C5.5 0 .16 5.34.16 11.91c0 2.1.55 4.15 1.59 5.95L0 24l6.32-1.66a11.87 11.87 0 0 0 5.75 1.47h.01c6.57 0 11.91-5.34 11.91-11.91 0-3.18-1.24-6.17-3.47-8.42zM12.08 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.75.98 1-3.66-.24-.37a9.85 9.85 0 0 1-1.51-5.25c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.82 9.82 0 0 1 2.89 7c0 5.45-4.44 9.88-9.89 9.88zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35z" />
          </svg>
          <span>WhatsApp</span>
        </a>

        {/* Chat Interactivo IA Gilder */}
        {chatAbierto ? (
          <div className="bg-[#141418] border border-purple-500 rounded-2xl w-[calc(100vw-2rem)] sm:w-[410px] shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
            <div className="bg-purple-600 px-4 py-3 flex justify-between items-center shrink-0">
              <div>
                <span className="font-black text-xs uppercase block">👑 Gilder • Estilista IA Urban Street</span>
                <span className="text-[10px] text-purple-100">Asesoría de tallas, colores y outfits en vivo</span>
              </div>
              <button onClick={() => setChatAbierto(false)} className="text-sm font-bold px-1.5">
                ✕
              </button>
            </div>

            {/* Perfil rápido del cliente para precisión de talla y estilo */}
            <div className="bg-zinc-950 border-b border-zinc-800 p-2.5 space-y-2 text-[11px] shrink-0">
              <div className="grid grid-cols-3 gap-1.5">
                <div>
                  <label className="text-[9px] text-zinc-400 uppercase font-bold block">Estatura (cm)</label>
                  <input
                    type="number"
                    value={estatura}
                    onChange={(e) => setEstatura(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-[9px] text-zinc-400 uppercase font-bold block">Contextura</label>
                  <select
                    value={contexturaIA}
                    onChange={(e) => setContexturaIA(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded px-1.5 py-1 text-xs"
                  >
                    <option value="delgado">Delgado/a</option>
                    <option value="atletico">Atlético/a</option>
                    <option value="robusto">Robusto/a</option>
                  </select>
                </div>
                <div>
                  <label className="text-[9px] text-zinc-400 uppercase font-bold block">Género</label>
                  <select
                    value={generoIA}
                    onChange={(e) => setGeneroIA(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded px-1.5 py-1 text-xs"
                  >
                    <option value="Todos">Todos</option>
                    <option value="Hombre">Hombre</option>
                    <option value="Mujer">Mujer</option>
                    <option value="Unisex">Unisex</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {[
                  { label: "🔥 Outfit Completo", prompt: "Ármame un outfit completo con lo mejor del catálogo" },
                  { label: "🖤 Look Negro", prompt: "Busco combinar prendas en color negro" },
                  { label: "👖 Jeans / Cargos", prompt: "Muéstrame jeans o cargos en mi talla" },
                  { label: "🧥 Hoodies / Camisas", prompt: "Quiero ver hoodies o camisas oversize en mi talla" },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => consultarGilderIA(chip.prompt)}
                    className="bg-zinc-900 hover:bg-purple-600/30 border border-zinc-700 hover:border-purple-500 text-zinc-200 px-2 py-0.5 rounded-full text-[10px] font-bold transition"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Historial de mensajes + tarjetas visuales de prendas */}
            <div className="p-3 flex-1 overflow-y-auto space-y-3 text-xs min-h-[210px]">
              {historialChat.map((m, i) => (
                <div key={i} className="space-y-2">
                  <div
                    className={`p-2.5 rounded-xl max-w-[88%] leading-relaxed ${
                      m.autor === "ia" ? "bg-zinc-900 text-zinc-200" : "bg-purple-600 text-white ml-auto"
                    }`}
                  >
                    {m.texto}
                  </div>

                  {/* Tarjetas visuales de productos recomendados dentro del chat */}
                  {m.autor === "ia" && m.productos && m.productos.length > 0 && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      {m.productos.map((prod) => {
                        const colsProdChat = obtenerColoresProducto(prod);
                        const colorMatch =
                          colsProdChat.find((c) => obtenerStockPorColor(prod, c.nombre) > 0)?.nombre ||
                          colsProdChat[0]?.nombre ||
                          "Único";
                        const tallaMatch = obtenerTallaIdealProducto(
                          prod,
                          colorMatch,
                          m.tallaCamisa,
                          m.tallaJean
                        );
                        const seleccionado = outfitChatSeleccionado.some((x) => x.producto.id === prod.id);
                        const precio = prod.precio_descuento ?? prod.precio;
                        const esJean = esPrendaJean(prod.categoria, prod.nombre);
                        const imgChat = obtenerGaleriaProducto(prod)[0];

                        return (
                          <div
                            key={prod.id}
                            className={`rounded-xl border p-2 flex flex-col justify-between transition ${
                              seleccionado
                                ? "bg-purple-950/60 border-purple-400"
                                : "bg-zinc-950 border-zinc-800"
                            }`}
                          >
                            <div>
                              <div className="bg-zinc-900 rounded-lg h-24 flex items-center justify-center overflow-hidden mb-1.5">
                                {imgChat ? (
                                  <img
                                    src={resolverUrlMedia(imgChat)}
                                    alt={prod.nombre}
                                    className="w-full h-full object-contain"
                                  />
                                ) : (
                                  <span className="text-3xl">{esJean ? "👖" : "🧥"}</span>
                                )}
                              </div>
                              <p className="font-bold text-[11px] leading-tight line-clamp-2">{prod.nombre}</p>
                              <p className="text-purple-400 font-black text-[11px] mt-0.5">
                                ${precio.toLocaleString("es-CO")}
                              </p>
                              <span className="inline-block mt-1 bg-zinc-900 border border-zinc-700 text-emerald-400 text-[9px] font-extrabold px-1.5 py-0.5 rounded">
                                {colorMatch} • {esJean ? `Jean: ${tallaMatch}` : `Talla: ${tallaMatch}`}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => togglePrendaOutfitChat(prod, tallaMatch, colorMatch)}
                              className={`mt-2 w-full py-1.5 rounded-lg text-[10px] font-extrabold uppercase transition ${
                                seleccionado
                                  ? "bg-emerald-600 text-white"
                                  : "bg-purple-600 hover:bg-purple-500 text-white"
                              }`}
                            >
                              {seleccionado ? "✓ En mi Outfit" : "+ Elegir Prenda"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
              {cargandoIA && (
                <div className="bg-zinc-900 text-purple-300 p-2.5 rounded-xl w-fit text-[11px] font-bold animate-pulse">
                  👑 Gilder está armando tu combinación...
                </div>
              )}
            </div>

            {/* Panel de cierre de Outfit seleccionado (Bolsa o WhatsApp con Nombre y Ciudad) */}
            {outfitChatSeleccionado.length > 0 && (
              <div className="bg-purple-950/50 border-t border-purple-500/40 p-2.5 space-y-2 text-[11px] shrink-0">
                <div className="flex justify-between items-center">
                  <span className="font-black text-purple-300">
                    🔥 Outfit seleccionado ({outfitChatSeleccionado.length} prenda/s)
                  </span>
                  <button
                    type="button"
                    onClick={() => setOutfitChatSeleccionado([])}
                    className="text-[10px] text-zinc-400 underline"
                  >
                    Limpiar
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    placeholder="Tu nombre"
                    value={chatClienteNombre}
                    onChange={(e) => setChatClienteNombre(e.target.value)}
                    className="bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1 text-xs"
                  />
                  <input
                    placeholder="Tu ciudad"
                    value={chatClienteCiudad}
                    onChange={(e) => setChatClienteCiudad(e.target.value)}
                    className="bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={pasarOutfitChatABolsa}
                    className="bg-purple-600 hover:bg-purple-500 text-white font-extrabold uppercase py-2 rounded-lg text-[10px]"
                  >
                    🛒 Llevar en Catálogo
                  </button>
                  <a
                    href={generarEnlaceWhatsAppOutfit()}
                    target="_blank"
                    rel="noreferrer"
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold uppercase py-2 rounded-lg text-[10px] text-center"
                  >
                    📲 Asesor WhatsApp
                  </a>
                </div>
              </div>
            )}

            <form onSubmit={enviarMensajeIA} className="p-2.5 border-t border-zinc-800 space-y-2 shrink-0 bg-[#141418]">
              <div className="flex gap-1.5">
                <input
                  value={colorIA}
                  onChange={(e) => setColorIA(e.target.value)}
                  placeholder="Color"
                  className="w-20 bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1.5 text-xs"
                />
                <input
                  value={mensajeIA}
                  onChange={(e) => setMensajeIA(e.target.value)}
                  placeholder="Ej: Qué combino con hoodie negro..."
                  className="flex-1 bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  disabled={cargandoIA}
                  className="bg-purple-600 hover:bg-purple-500 px-3 rounded-lg text-xs font-bold"
                >
                  →
                </button>
              </div>
            </form>
          </div>
        ) : (
          <button
            onClick={() => setChatAbierto(true)}
            className="bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-xs uppercase px-4 py-3.5 rounded-full shadow-2xl shadow-purple-700/50 flex items-center gap-2 transition hover:scale-105"
          >
            <span>👑</span>
            <span>Asesor IA Gilder</span>
          </button>
        )}
      </div>

      {/* FOOTER CON MEDIOS DE PAGO Y LOGOS */}
      <footer className="border-t border-zinc-900 bg-[#070709] py-12 px-4 text-xs text-zinc-400">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="bg-[#111115] border border-zinc-800/90 rounded-2xl p-5 sm:p-6">
            <p className="text-center text-[11px] font-black uppercase tracking-[0.2em] text-zinc-300 mb-4">
              💳 Medios de Pago Aceptados • Compra 100% Segura
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-4">
              <div className="bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-xl flex items-center gap-2 shadow-sm">
                <svg className="w-7 h-5" viewBox="0 0 36 24" fill="none">
                  <rect width="36" height="24" rx="4" fill="#1E293B" />
                  <rect y="5" width="36" height="4" fill="#38BDF8" />
                  <rect x="4" y="14" width="10" height="3" rx="1" fill="#94A3B8" />
                </svg>
                <span className="font-extrabold text-[10px] sm:text-[11px] text-zinc-200 uppercase">Tarjeta Débito</span>
              </div>

              <div className="bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-xl flex items-center gap-2 shadow-sm">
                <svg className="w-8 h-5" viewBox="0 0 38 24" fill="none">
                  <rect width="38" height="24" rx="4" fill="#18181B" />
                  <circle cx="15" cy="12" r="6.5" fill="#EB001B" />
                  <circle cx="23" cy="12" r="6.5" fill="#F79E1B" fillOpacity="0.9" />
                </svg>
                <span className="font-extrabold text-[10px] sm:text-[11px] text-zinc-200 uppercase">Tarjeta Crédito</span>
              </div>

              <div className="bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-xl flex items-center gap-2 shadow-sm">
                <svg className="w-7 h-5" viewBox="0 0 36 24" fill="none">
                  <rect width="36" height="24" rx="4" fill="#0F172A" />
                  <circle cx="18" cy="12" r="8" fill="#1D4ED8" stroke="#FACC15" strokeWidth="1.5" />
                  <text x="18" y="15" textAnchor="middle" fill="#FFFFFF" fontSize="7.5" fontWeight="900" fontFamily="sans-serif">
                    PSE
                  </text>
                </svg>
                <span className="font-extrabold text-[10px] sm:text-[11px] text-zinc-200 uppercase">PSE</span>
              </div>

              <div className="bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-xl flex items-center gap-2 shadow-sm">
                <svg className="w-7 h-5" viewBox="0 0 36 24" fill="none">
                  <rect width="36" height="24" rx="4" fill="#003087" />
                  <text x="18" y="16" textAnchor="middle" fill="#009CDE" fontSize="13" fontWeight="900" fontStyle="italic" fontFamily="sans-serif">
                    P
                  </text>
                  <text x="21" y="17" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="900" fontStyle="italic" fontFamily="sans-serif">
                    P
                  </text>
                </svg>
                <span className="font-extrabold text-[10px] sm:text-[11px] text-zinc-200 uppercase">PayPal</span>
              </div>

              <div className="bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-xl flex items-center gap-2 shadow-sm">
                <svg className="w-8 h-5" viewBox="0 0 38 24" fill="none">
                  <rect width="38" height="24" rx="4" fill="#0052FF" />
                  <text x="19" y="15.5" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="900" fontFamily="sans-serif">
                    addi
                  </text>
                </svg>
                <span className="font-extrabold text-[10px] sm:text-[11px] text-zinc-200 uppercase">Addi</span>
              </div>

              <div className="bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-xl flex items-center gap-2 shadow-sm">
                <svg className="w-8 h-5" viewBox="0 0 38 24" fill="none">
                  <rect width="38" height="24" rx="4" fill="#047857" />
                  <circle cx="10" cy="12" r="4" fill="#34D399" />
                  <text x="24" y="15" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="900" fontFamily="sans-serif">
                    SC
                  </text>
                </svg>
                <span className="font-extrabold text-[10px] sm:text-[11px] text-zinc-200 uppercase">Sistecrédito</span>
              </div>

              <div className="bg-zinc-950 border border-zinc-800 px-3 py-2 rounded-xl flex items-center gap-2 shadow-sm">
                <svg className="w-8 h-5" viewBox="0 0 38 24" fill="none">
                  <rect width="38" height="24" rx="4" fill="#FACC15" />
                  <text x="19" y="15" textAnchor="middle" fill="#18181B" fontSize="7.5" fontWeight="900" fontFamily="sans-serif">
                    COD
                  </text>
                </svg>
                <span className="font-extrabold text-[10px] sm:text-[11px] text-zinc-200 uppercase">Codensa</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 text-center sm:text-left">
            <div>
              <p className="font-black text-white uppercase text-sm">👑 URBAN STREET BOGOTÁ D.C.</p>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Streetwear Exclusivo • Despachos Nacionales e Internacionales
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-4 sm:gap-5 font-bold">
              <button onClick={() => setClubVipAbierto(true)} className="text-purple-400 hover:text-purple-300">
                👑 Club VIP
              </button>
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