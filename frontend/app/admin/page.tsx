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
  colores_stock?: Record<string, Record<string, number>>;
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
  departamento?: string;
  pais?: string;
  direccion: string;
  talla_preferida: string;
  notas: string;
  registrado_por: string;
  fecha_registro: string;
}

interface UsuarioStaff {
  id: string;
  nombre: string;
  cargo?: string;
  rol: "ADMIN" | "VENDEDOR" | string;
  token_acceso: string;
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
  cliente_correo?: string;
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
  estado_envio?: "POR_DESPACHAR" | "DESPACHADO" | "EN_CAMINO" | "ENTREGADO" | string;
  transportadora?: string | null;
  numero_guia?: string | null;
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

const EMPRESA_INFO = {
  nombre: "URBAN STREET",
  nit: "1014477147-3",
  ciudad: "Bogotá, Colombia",
  contacto: "311 348 9347",
};

const UBICACIONES_DISPONIBLES: Record<string, Record<string, string[]>> = {
  Colombia: {
    "Bogotá D.C.": ["Bogotá D.C."],
    Cundinamarca: ["Soacha", "Chía", "Cajicá", "Zipaquirá", "Funza", "Mosquera", "Madrid", "Fusagasugá"],
    Antioquia: ["Medellín", "Envigado", "Itagüí", "Bello", "Rionegro", "Sabaneta"],
    "Valle del Cauca": ["Cali", "Palmira", "Jamundí", "Yumbo", "Tuluá"],
    Atlántico: ["Barranquilla", "Soledad", "Puerto Colombia"],
    Santander: ["Bucaramanga", "Floridablanca", "Girón", "Piedecuesta"],
    Bolívar: ["Cartagena", "Turbaco"],
    Risaralda: ["Pereira", "Dosquebradas"],
    Caldas: ["Manizales", "Villamaría"],
    Quindío: ["Armenia", "Calarcá"],
    Tolima: ["Ibagué", "Espinal"],
    Huila: ["Neiva", "Pitalito"],
    Meta: ["Villavicencio", "Acacías"],
    "Norte de Santander": ["Cúcuta", "Villa del Rosario"],
    Magdalena: ["Santa Marta", "Ciénaga"],
    Boyacá: ["Tunja", "Duitama", "Sogamoso"],
    Nariño: ["Pasto", "Ipiales"],
    Cesar: ["Valledupar", "Aguachica"],
    Córdoba: ["Montería", "Cereté"],
  },
  "Estados Unidos": {
    Florida: ["Miami", "Orlando", "Tampa", "Fort Lauderdale"],
    "New York": ["New York City", "Brooklyn", "Queens"],
    California: ["Los Angeles", "San Diego", "San Francisco"],
    Texas: ["Houston", "Dallas", "Austin"],
  },
  España: {
    Madrid: ["Madrid", "Móstoles", "Alcalá de Henares"],
    Cataluña: ["Barcelona", "Hospitalet de Llobregat"],
    Valencia: ["Valencia", "Alicante"],
    Andalucía: ["Sevilla", "Málaga"],
  },
};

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

function escaparHtml(texto: string): string {
  return String(texto || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function extraerFechaISO(fechaStr?: string): string {
  if (!fechaStr) return "";
  const matchISO = fechaStr.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (matchISO) return `${matchISO[1]}-${matchISO[2]}-${matchISO[3]}`;
  const matchLatam = fechaStr.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (matchLatam) return `${matchLatam[3]}-${matchLatam[2]}-${matchLatam[1]}`;
  const d = new Date(fechaStr);
  if (!Number.isNaN(d.getTime())) {
    return d.toISOString().slice(0, 10);
  }
  return "";
}

function obtenerTextoEstadoLogistico(fac: FacturaAutomatica): {
  etiqueta: string;
  clase: string;
} {
  if (fac.estado_pago === "ANULADA") {
    return { etiqueta: "❌ ANULADA", clase: "bg-rose-600/20 text-rose-300" };
  }
  if (fac.estado_envio === "EN_CAMINO" || fac.numero_guia) {
    return {
      etiqueta: `🚚 EN CAMINO${fac.transportadora ? ` (${fac.transportadora})` : ""}`,
      clase: "bg-amber-500/20 text-amber-300 border border-amber-500/30",
    };
  }
  if (fac.estado_envio === "ENTREGADO") {
    return {
      etiqueta: "✅ ENTREGADO",
      clase: "bg-emerald-600/20 text-emerald-300",
    };
  }
  if (fac.despachado || fac.estado_envio === "DESPACHADO") {
    return {
      etiqueta: "📦 DESPACHADO",
      clase: "bg-sky-600/20 text-sky-300",
    };
  }
  return {
    etiqueta: "⏳ POR DESPACHAR",
    clase: "bg-zinc-800 text-zinc-300",
  };
}

function calcularTarifaDomicilioEstimada(
  pais: string,
  ciudad: string,
  tipoEntrega: string,
  subtotalNeto: number,
  regla: ReglaDescuento | null
): number {
  if (subtotalNeto <= 0) return 0;

  if (
    regla?.activa &&
    regla.envio_gratis_desde_cop > 0 &&
    subtotalNeto >= regla.envio_gratis_desde_cop
  ) {
    return 0;
  }

  const paisNorm = pais.trim().toLowerCase();
  if (paisNorm && paisNorm !== "colombia") {
    return 85000;
  }

  const ciudadNorm = ciudad
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const esBogota =
    ciudadNorm.includes("bogota") ||
    ciudadNorm.includes("soacha") ||
    ciudadNorm.includes("chia") ||
    ciudadNorm.includes("cajica") ||
    ciudadNorm.includes("funza") ||
    ciudadNorm.includes("mosquera") ||
    ciudadNorm.includes("madrid");

  if (tipoEntrega === "Express Hoy Mismo") {
    return esBogota ? 18000 : 28000;
  }

  return esBogota ? 9500 : 16000;
}

function imprimirFacturaPDF(fac: FacturaAutomatica, emailCliente = "") {
  if (typeof window === "undefined") return;
  const correoMostrar = emailCliente || fac.cliente_correo || "";

  const filasItemsHtml =
    Array.isArray(fac.items) && fac.items.length > 0
      ? fac.items
          .map((it, idx) => {
            const subtotalLinea = (it.precio_unitario || 0) * (it.cantidad || 1);
            return `
              <tr>
                <td>${idx + 1}</td>
                <td>
                  <strong>${escaparHtml(it.nombre)}</strong>
                  ${it.color ? `<span class="badge-color">Color: ${escaparHtml(it.color)}</span>` : ""}
                </td>
                <td class="center">${escaparHtml(it.talla)}</td>
                <td class="center">${it.cantidad}</td>
                <td class="right">$${Number(it.precio_unitario || 0).toLocaleString("es-CO")}</td>
                <td class="right"><strong>$${subtotalLinea.toLocaleString("es-CO")}</strong></td>
              </tr>
            `;
          })
          .join("")
      : `
        <tr>
          <td>1</td>
          <td>${escaparHtml(fac.detalle_items || "Prendas Urban Street")}</td>
          <td class="center">-</td>
          <td class="center">1</td>
          <td class="right">$${Number(fac.subtotal_prendas_cop || 0).toLocaleString("es-CO")}</td>
          <td class="right"><strong>$${Number(fac.subtotal_prendas_cop || 0).toLocaleString("es-CO")}</strong></td>
        </tr>
      `;

  const domicilioTexto =
    Number(fac.valor_domicilio_cop || 0) === 0
      ? '<span class="gratis">GRATIS ($0 COP)</span>'
      : `$${Number(fac.valor_domicilio_cop).toLocaleString("es-CO")} COP`;

  const guiaHtml =
    fac.transportadora || fac.numero_guia
      ? `<p><strong>Transportadora / Guía:</strong> ${escaparHtml(
          fac.transportadora || "Asignada"
        )} ${fac.numero_guia ? `• Guía #${escaparHtml(fac.numero_guia)}` : ""}</p>`
      : "";

  const htmlFactura = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Factura ${escaparHtml(fac.numero_factura)} - ${EMPRESA_INFO.nombre}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
      color: #111827;
      background: #ffffff;
      padding: 28px;
      font-size: 12px;
      line-height: 1.45;
    }
    .sheet {
      max-width: 800px;
      margin: 0 auto;
      border: 1.5px solid #e5e7eb;
      border-radius: 12px;
      overflow: hidden;
    }
    .header {
      background: #09090b;
      color: #ffffff;
      padding: 24px 28px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 4px solid #9333ea;
    }
    .brand h1 {
      font-size: 24px;
      font-weight: 900;
      letter-spacing: 1px;
      font-style: italic;
    }
    .brand h1 span { color: #a855f7; }
    .brand p { color: #d4d4d8; font-size: 11px; margin-top: 3px; }
    .doc-box {
      text-align: right;
      background: #18181b;
      border: 1px solid #3f3f46;
      padding: 12px 16px;
      border-radius: 8px;
    }
    .doc-box .label { font-size: 10px; text-transform: uppercase; color: #a1a1aa; letter-spacing: 1px; }
    .doc-box .num { font-size: 18px; font-weight: 900; color: #c084fc; margin: 2px 0; }
    .doc-box .fecha { font-size: 11px; color: #e4e4e7; }
    .grid-info {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      padding: 20px 28px;
      background: #fafafa;
      border-bottom: 1px solid #e5e7eb;
    }
    .card {
      background: #ffffff;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 12px 14px;
    }
    .card h3 {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      color: #7e22ce;
      margin-bottom: 6px;
      font-weight: 800;
    }
    .card p { font-size: 11.5px; color: #1f2937; margin-bottom: 2px; }
    .table-wrap { padding: 20px 28px 10px; }
    table { width: 100%; border-collapse: collapse; }
    th {
      background: #18181b;
      color: #ffffff;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      padding: 9px 10px;
      text-align: left;
    }
    td {
      padding: 10px;
      border-bottom: 1px solid #e5e7eb;
      font-size: 11.5px;
      vertical-align: middle;
    }
    .badge-color {
      display: inline-block;
      margin-left: 6px;
      padding: 1px 6px;
      font-size: 10px;
      background: #f3e8ff;
      color: #6b21a8;
      border-radius: 4px;
      font-weight: 700;
    }
    .center { text-align: center; }
    .right { text-align: right; }
    .totales-wrap {
      padding: 12px 28px 24px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 20px;
    }
    .notas-legales {
      max-width: 54%;
      font-size: 10.5px;
      color: #4b5563;
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 10px 12px;
    }
    .totales-box {
      width: 42%;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      overflow: hidden;
    }
    .tot-row {
      display: flex;
      justify-content: space-between;
      padding: 8px 12px;
      border-bottom: 1px solid #f3f4f6;
      font-size: 11.5px;
    }
    .tot-row.desc { color: #059669; font-weight: 700; }
    .tot-row.final {
      background: #09090b;
      color: #ffffff;
      font-size: 14px;
      font-weight: 900;
      border-bottom: none;
    }
    .tot-row.final span:last-child { color: #c084fc; }
    .gratis { color: #059669; font-weight: 800; }
    .footer {
      text-align: center;
      padding: 12px 20px;
      background: #f3f4f6;
      font-size: 10px;
      color: #6b7280;
      border-top: 1px solid #e5e7eb;
    }
    @media print {
      body { padding: 0; }
      .sheet { border: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div class="brand">
        <h1>URBAN <span>STREET</span></h1>
        <p><strong>NIT:</strong> ${EMPRESA_INFO.nit}</p>
        <p>${EMPRESA_INFO.ciudad} • <strong>Contacto / WhatsApp:</strong> ${EMPRESA_INFO.contacto}</p>
        <p>Moda Streetwear Exclusiva • Ventas Web y Asesoría Directa</p>
      </div>
      <div class="doc-box">
        <div class="label">Comprobante de Venta</div>
        <div class="num">${escaparHtml(fac.numero_factura)}</div>
        <div class="fecha">Fecha: ${escaparHtml(fac.fecha_emision)}</div>
        <div class="fecha">Estado: <strong>${escaparHtml(fac.estado_pago)}</strong></div>
      </div>
    </div>

    <div class="grid-info">
      <div class="card">
        <h3>Datos del Cliente</h3>
        <p><strong>Nombre:</strong> ${escaparHtml(fac.cliente_nombre)}</p>
        <p><strong>WhatsApp:</strong> ${escaparHtml(fac.cliente_whatsapp)}</p>
        ${correoMostrar ? `<p><strong>Correo:</strong> ${escaparHtml(correoMostrar)}</p>` : ""}
        <p><strong>Destino:</strong> ${escaparHtml(fac.ciudad)}, ${escaparHtml(fac.departamento)} (${escaparHtml(fac.pais)})</p>
        <p><strong>Dirección:</strong> ${escaparHtml(fac.direccion_envio)}</p>
      </div>
      <div class="card">
        <h3>Detalles de Operación y Entrega</h3>
        <p><strong>Canal:</strong> ${escaparHtml(fac.canal_venta)}</p>
        <p><strong>Asesor:</strong> ${escaparHtml(fac.vendedor_nombre)}</p>
        <p><strong>Método de Pago:</strong> ${escaparHtml(fac.metodo_pago)}</p>
        <p><strong>Tipo de Entrega:</strong> ${escaparHtml(fac.tipo_entrega)}</p>
        <p><strong>Programación:</strong> ${escaparHtml(fac.fecha_entrega_programada)}</p>
        ${guiaHtml}
      </div>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th style="width: 36px;">#</th>
            <th>Prenda / Descripción</th>
            <th class="center" style="width: 70px;">Talla</th>
            <th class="center" style="width: 65px;">Cant.</th>
            <th class="right" style="width: 115px;">Vr. Unitario</th>
            <th class="right" style="width: 120px;">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          ${filasItemsHtml}
        </tbody>
      </table>
    </div>

    <div class="totales-wrap">
      <div class="notas-legales">
        <strong>Condiciones y Garantía Urban Street:</strong><br/>
        • Cambios por talla dentro de los 5 días hábiles siguientes a la entrega con etiquetas originales y sin uso. <strong>En caso de realizarse un cambio de prenda, el cliente asume el valor total de los domicilios o envíos correspondientes.</strong><br/>
        • Documento emitido por <strong>${EMPRESA_INFO.nombre}</strong> (NIT ${EMPRESA_INFO.nit}) en ${EMPRESA_INFO.ciudad}.<br/>
        • Línea oficial de atención y soporte: <strong>${EMPRESA_INFO.contacto}</strong>.
      </div>

      <div class="totales-box">
        <div class="tot-row">
          <span>Subtotal Prendas:</span>
          <span>$${Number(fac.subtotal_prendas_cop || 0).toLocaleString("es-CO")} COP</span>
        </div>
        ${
          Number(fac.descuento_aplicado_cop || 0) > 0
            ? `<div class="tot-row desc">
                <span>Descuento Aplicado:</span>
                <span>-$${Number(fac.descuento_aplicado_cop).toLocaleString("es-CO")} COP</span>
              </div>`
            : ""
        }
        <div class="tot-row">
          <span>Domicilio / Envío:</span>
          <span>${domicilioTexto}</span>
        </div>
        <div class="tot-row final">
          <span>TOTAL PAGADO:</span>
          <span>$${Number(fac.total_pagado_cop || 0).toLocaleString("es-CO")} COP</span>
        </div>
      </div>
    </div>

    <div class="footer">
      ¡Gracias por vestir con URBAN STREET! • NIT ${EMPRESA_INFO.nit} • ${EMPRESA_INFO.ciudad} • Tel: ${EMPRESA_INFO.contacto}
    </div>
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 250);
    };
  </script>
</body>
</html>`;

  const ventana = window.open("", "_blank", "width=900,height=780");
  if (ventana) {
    ventana.document.open();
    ventana.document.write(htmlFactura);
    ventana.document.close();
  }
}

function imprimirReporteDashboardPDF(metricas: {
  rangoAplicado: string;
  totalVentasCop: number;
  ingresosConfirmados: number;
  ingresosPendientes: number;
  totalVentaConDomicilio: number;
  cantVentasConDomicilio: number;
  ingresosDomicilios: number;
  ingresosSoloPrendas: number;
  facturasPagadas: number;
  facturasPendientes: number;
  cantidadVentasValidas: number;
  facturasAnuladas: number;
  totalAnuladoCop: number;
  ticketPromedio: number;
  prendasVendidas: number;
  porVendedor: MetricaItem[];
  prendasTop: MetricaItem[];
  tallasTop: MetricaItem[];
  ciudadesTop: MetricaItem[];
}) {
  if (typeof window === "undefined") return;

  const renderTabla = (titulo: string, items: MetricaItem[]) => `
    <div class="box">
      <h3>${escaparHtml(titulo)}</h3>
      <table>
        <thead>
          <tr>
            <th>Concepto</th>
            <th class="center">Cant.</th>
            <th class="right">Ingresos COP</th>
          </tr>
        </thead>
        <tbody>
          ${
            items.length === 0
              ? '<tr><td colspan="3" class="center">Sin registros en este rango</td></tr>'
              : items
                  .slice(0, 12)
                  .map(
                    (it) => `
                  <tr>
                    <td>${escaparHtml(it.etiqueta)}</td>
                    <td class="center">${it.cantidad}</td>
                    <td class="right"><strong>$${Number(it.ingresos_cop || 0).toLocaleString("es-CO")}</strong></td>
                  </tr>`
                  )
                  .join("")
          }
        </tbody>
      </table>
    </div>
  `;

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Reporte Gerencial ${EMPRESA_INFO.nombre}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #111827; padding: 24px; font-size: 11.5px; }
    .header { background: #09090b; color: #fff; padding: 20px 24px; border-radius: 10px; border-bottom: 4px solid #9333ea; display: flex; justify-content: space-between; align-items: center; }
    .header h1 { font-size: 20px; font-weight: 900; font-style: italic; }
    .header h1 span { color: #a855f7; }
    .kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 18px 0; }
    .kpi { border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; background: #fafafa; }
    .kpi span { font-size: 10px; text-transform: uppercase; color: #6b7280; font-weight: 700; display: block; }
    .kpi strong { font-size: 16px; color: #111827; display: block; margin-top: 3px; }
    .kpi.highlight { border-color: #9333ea; background: #faf5ff; }
    .kpi.highlight strong { color: #7e22ce; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .box { border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; }
    .box h3 { font-size: 11px; text-transform: uppercase; color: #7e22ce; margin-bottom: 8px; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #18181b; color: #fff; padding: 6px 8px; font-size: 9.5px; text-transform: uppercase; text-align: left; }
    td { padding: 6px 8px; border-bottom: 1px solid #e5e7eb; font-size: 11px; }
    .center { text-align: center; }
    .right { text-align: right; }
    .footer { margin-top: 18px; text-align: center; font-size: 10px; color: #6b7280; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>URBAN <span>STREET</span> • REPORTE FINANCIERO</h1>
      <p>NIT ${EMPRESA_INFO.nit} • ${EMPRESA_INFO.ciudad}</p>
    </div>
    <div style="text-align:right">
      <div style="font-size:10px;color:#a1a1aa;text-transform:uppercase">Filtro Aplicado</div>
      <div style="font-size:13px;font-weight:900;color:#c084fc">${escaparHtml(metricas.rangoAplicado)}</div>
      <div style="font-size:10px;color:#d4d4d8">Generado: ${new Date().toLocaleString("es-CO")}</div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi highlight">
      <span>Total de Ventas (Ingresos Totales)</span>
      <strong>$${metricas.totalVentasCop.toLocaleString("es-CO")} COP</strong>
      <small>Confirmado: $${metricas.ingresosConfirmados.toLocaleString("es-CO")} | Pendiente: $${metricas.ingresosPendientes.toLocaleString("es-CO")}</small>
    </div>
    <div class="kpi">
      <span>Total Ventas con Domicilio</span>
      <strong>$${metricas.totalVentaConDomicilio.toLocaleString("es-CO")} COP</strong>
      <small>${metricas.cantVentasConDomicilio} pedido(s) con envío cobrado</small>
    </div>
    <div class="kpi">
      <span>Ingresos Solo Domicilio</span>
      <strong>$${metricas.ingresosDomicilios.toLocaleString("es-CO")} COP</strong>
      <small>Neto solo prendas: $${metricas.ingresosSoloPrendas.toLocaleString("es-CO")}</small>
    </div>
    <div class="kpi">
      <span>Cantidad de Ventas</span>
      <strong>${metricas.cantidadVentasValidas} venta(s)</strong>
      <small>${metricas.facturasPagadas} pagadas • ${metricas.facturasPendientes} pendientes • ${metricas.prendasVendidas} prendas</small>
    </div>
    <div class="kpi">
      <span>Ticket Promedio</span>
      <strong>$${metricas.ticketPromedio.toLocaleString("es-CO")} COP</strong>
    </div>
    <div class="kpi">
      <span>Facturas Anuladas</span>
      <strong>${metricas.facturasAnuladas} ($${metricas.totalAnuladoCop.toLocaleString("es-CO")})</strong>
    </div>
  </div>

  <div class="grid">
    ${renderTabla("Ventas por Asesor / Canal", metricas.porVendedor)}
    ${renderTabla("Prendas Más Vendidas", metricas.prendasTop)}
    ${renderTabla("Tallas Más Solicitadas", metricas.tallasTop)}
    ${renderTabla("Ciudades Principales", metricas.ciudadesTop)}
  </div>

  <div class="footer">
    Documento interno generado desde el Panel Gerencial ${EMPRESA_INFO.nombre}
  </div>
  <script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };</script>
</body>
</html>`;

  const w = window.open("", "_blank", "width=950,height=800");
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
  }
}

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
): Promise<{ url: string; tipo: "video" | "imagen" | "archivo" } | null> {
  const tipoMedia: "video" | "imagen" | "archivo" = file.type.startsWith("video/")
    ? "video"
    : file.type.startsWith("image/")
    ? "imagen"
    : "archivo";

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

async function sincronizarProductoSupabaseDirecto(prod: Partial<Producto> & { id: string }) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !prod.id) return;
  try {
    const resPatch = await fetch(
      `${SUPABASE_URL}/rest/v1/productos?id=eq.${encodeURIComponent(prod.id)}`,
      {
        method: "PATCH",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify(prod),
      }
    );

    if (resPatch.ok) {
      const filas = await resPatch.json().catch(() => []);
      if (Array.isArray(filas) && filas.length === 0) {
        await fetch(`${SUPABASE_URL}/rest/v1/productos`, {
          method: "POST",
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            "Content-Type": "application/json",
            Prefer: "resolution=merge-duplicates,return=minimal",
          },
          body: JSON.stringify(prod),
        });
      }
    }
  } catch {
    // Respaldo no bloqueante
  }
}

async function sincronizarFacturaSupabaseDirecto(
  fac: FacturaAutomatica
): Promise<{ ok: boolean; error?: string }> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return { ok: false, error: "Variables de Supabase no configuradas" };
  }

  const numFacturaSeguro =
    fac.numero_factura && fac.numero_factura.trim() !== ""
      ? fac.numero_factura.trim()
      : `FAC-WA-${Date.now()}`;

  const consecutivoSeguro =
    Number(fac.consecutivo) > 0 ? Number(fac.consecutivo) : Math.floor(Date.now() / 1000);

  const estadoEnvioSeguro =
    fac.estado_envio ||
    (fac.numero_guia ? "EN_CAMINO" : fac.despachado ? "DESPACHADO" : "POR_DESPACHAR");

  const facNormalizada: FacturaAutomatica = {
    ...fac,
    numero_factura: numFacturaSeguro,
    consecutivo: consecutivoSeguro,
    estado_envio: estadoEnvioSeguro,
  };

  const registroCompleto = {
    numero_factura: numFacturaSeguro,
    consecutivo: consecutivoSeguro,
    fecha_emision: fac.fecha_emision || new Date().toISOString().slice(0, 19).replace("T", " "),
    cliente_nombre: fac.cliente_nombre || "",
    cliente_whatsapp: fac.cliente_whatsapp || "",
    cliente_correo: fac.cliente_correo || "",
    pais: fac.pais || "Colombia",
    departamento: fac.departamento || "Bogotá D.C.",
    ciudad: fac.ciudad || "Bogotá D.C.",
    direccion_envio: fac.direccion_envio || "",
    tipo_entrega: fac.tipo_entrega || "Estándar Programado",
    fecha_entrega_programada: fac.fecha_entrega_programada || "",
    tiempo_estimado_entrega: fac.tiempo_estimado_entrega || "1 a 2 días hábiles",
    canal_venta: fac.canal_venta || "WHATSAPP_STAFF",
    vendedor_nombre: fac.vendedor_nombre || "Staff",
    metodo_pago: fac.metodo_pago || "TRANSFERENCIA_RECIBIDA",
    comprobante_url: fac.comprobante_url || null,
    items: fac.items || [],
    detalle_items: fac.detalle_items || "",
    subtotal_prendas_cop: Number(fac.subtotal_prendas_cop || 0),
    descuento_aplicado_cop: Number(fac.descuento_aplicado_cop || 0),
    valor_domicilio_cop: Number(fac.valor_domicilio_cop || 0),
    total_pagado_cop: Number(fac.total_pagado_cop || 0),
    estado_pago: fac.estado_pago || "PAGADO",
    despachado: Boolean(fac.despachado || estadoEnvioSeguro !== "POR_DESPACHAR"),
    estado_envio: estadoEnvioSeguro,
    transportadora: fac.transportadora || null,
    numero_guia: fac.numero_guia || null,
    es_combo_outfit: Boolean(fac.es_combo_outfit),
    motivo_anulacion: fac.motivo_anulacion || null,
    anulado_por: fac.anulado_por || null,
    datos_completos: facNormalizada,
  };

  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    "Content-Type": "application/json",
    Prefer: "resolution=merge-duplicates,return=minimal",
  };

  const guardarEnTabla = async (tabla: string): Promise<{ ok: boolean; error?: string }> => {
    const url = `${SUPABASE_URL}/rest/v1/${tabla}?on_conflict=numero_factura`;

    try {
      const completo = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(registroCompleto),
      });

      if (completo.ok) return { ok: true };

      // Compatibilidad con tablas que tengan columnas opcionales distintas.
      const minimo = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          numero_factura: numFacturaSeguro,
          consecutivo: consecutivoSeguro,
          fecha_emision: registroCompleto.fecha_emision,
          cliente_nombre: registroCompleto.cliente_nombre,
          cliente_whatsapp: registroCompleto.cliente_whatsapp,
          ciudad: registroCompleto.ciudad,
          vendedor_nombre: registroCompleto.vendedor_nombre,
          metodo_pago: registroCompleto.metodo_pago,
          detalle_items: registroCompleto.detalle_items,
          total_pagado_cop: registroCompleto.total_pagado_cop,
          estado_pago: registroCompleto.estado_pago,
          despachado: registroCompleto.despachado,
          motivo_anulacion: registroCompleto.motivo_anulacion,
          anulado_por: registroCompleto.anulado_por,
          datos_completos: facNormalizada,
        }),
      });

      if (!minimo.ok) return { ok: false, error: await minimo.text() };
      return { ok: true };
    } catch (error) {
      return { ok: false, error: String(error) };
    }
  };

  const esVentaWhatsApp = String(registroCompleto.canal_venta || "")
    .toUpperCase()
    .includes("WHATSAPP");

  // Se conserva la tabla histórica para no afectar los procesos que ya dependen de ella.
  const resultadoTablaOriginal = await guardarEnTabla("urban_street_facturas");

  if (esVentaWhatsApp) {
    // La tabla independiente es el respaldo principal para todas las ventas asistidas,
    // tanto las registradas por ADMIN como por VENDEDOR.
    const resultadoWhatsApp = await guardarEnTabla("urban_street_facturas_whatsapp");

    if (!resultadoWhatsApp.ok) {
      console.error(
        "Error guardando venta WhatsApp en su tabla independiente:",
        resultadoWhatsApp.error
      );
      return {
        ok: false,
        error: `No se pudo guardar en urban_street_facturas_whatsapp: ${resultadoWhatsApp.error || "Error desconocido"}`,
      };
    }

    if (!resultadoTablaOriginal.ok) {
      console.warn(
        "La venta WhatsApp quedó guardada en la tabla independiente, pero no en la tabla histórica:",
        resultadoTablaOriginal.error
      );
    }

    return { ok: true };
  }

  if (!resultadoTablaOriginal.ok) {
    console.error("Error guardando factura en Supabase:", resultadoTablaOriginal.error);
    return { ok: false, error: resultadoTablaOriginal.error };
  }

  return { ok: true };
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

  // Modal detalle pedido + logística (guía / transportadora / comprobante)
  const [pedidoSeleccionadoModal, setPedidoSeleccionadoModal] = useState<FacturaAutomatica | null>(
    null
  );
  const [guiaModalTransportadora, setGuiaModalTransportadora] = useState("Interrapidísimo");
  const [guiaModalNumero, setGuiaModalNumero] = useState("");
  const [subiendoCompPedido, setSubiendoCompPedido] = useState(false);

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
  const [clienteEditandoModal, setClienteEditandoModal] = useState<ClienteFidelizacion | null>(null);

  const [periodoDash, setPeriodoDash] = useState("todo");
  const [fechaIniDash, setFechaIniDash] = useState("");
  const [fechaFinDash, setFechaFinDash] = useState("");
  const [filtroPedidos, setFiltroPedidos] = useState<
    "TODOS" | "PENDIENTE_DESPACHO" | "EN_CAMINO" | "DESPACHADOS" | "ANULADOS"
  >("TODOS");
  const [busquedaPedido, setBusquedaPedido] = useState("");

  // Formulario Nueva Prenda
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

  // Edición de catálogo existente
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

  // Equipo Staff y Ascensos
  const [staffNombre, setStaffNombre] = useState("");
  const [staffCargo, setStaffCargo] = useState("Asesor Comercial");
  const [staffRol, setStaffRol] = useState<"VENDEDOR" | "ADMIN">("VENDEDOR");
  const [staffToken, setStaffToken] = useState("");
  const [staffEditandoModal, setStaffEditandoModal] = useState<UsuarioStaff | null>(null);

  // Venta Asistida WhatsApp / POS
  const [ventaItems, setVentaItems] = useState<
    { producto_id: string; talla: string; color: string; cantidad: number }[]
  >([]);
  const [selProdId, setSelProdId] = useState("");
  const [selColor, setSelColor] = useState("");
  const [selTalla, setSelTalla] = useState("");
  const [selCant, setSelCant] = useState(1);
  const [busquedaClienteVenta, setBusquedaClienteVenta] = useState("");
  const [vClienteNombre, setVClienteNombre] = useState("");
  const [vClienteWa, setVClienteWa] = useState("");
  const [vClienteEmail, setVClienteEmail] = useState("");
  const [vPais, setVPais] = useState("Colombia");
  const [vDepto, setVDepto] = useState("Bogotá D.C.");
  const [vCiudad, setVCiudad] = useState("Bogotá D.C.");
  const [vDireccion, setVDireccion] = useState("");
  const [vTipoEntrega, setVTipoEntrega] = useState("Estándar Programado");
  const [vFechaEntrega, setVFechaEntrega] = useState("Mañana | 2:00 PM - 6:00 PM");
  const [vMetodoPago, setVMetodoPago] = useState("TRANSFERENCIA_RECIBIDA");
  const [vComprobanteUrl, setVComprobanteUrl] = useState("");
  const [vComprobanteNombre, setVComprobanteNombre] = useState("");
  const [vDomicilioManual, setVDomicilioManual] = useState<string>("");
  const [subiendoComprobante, setSubiendoComprobante] = useState(false);

  const [facturaAnularModal, setFacturaAnularModal] = useState<string | null>(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState("");
  const [etiquetasTexto, setEtiquetasTexto] = useState("");

  const mostrarAviso = (msg: string) => {
    setAviso(msg);
    setTimeout(() => setAviso(null), 5500);
  };

  const abrirModalPedido = (fac: FacturaAutomatica) => {
    setPedidoSeleccionadoModal(fac);
    setGuiaModalTransportadora(fac.transportadora || "Interrapidísimo");
    setGuiaModalNumero(fac.numero_guia || "");
  };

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

  const cargarFacturasDesdeSupabase = async (): Promise<FacturaAutomatica[]> => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return [];

    const cargarTabla = async (tabla: string): Promise<any[]> => {
      try {
        const res = await fetch(
          `${SUPABASE_URL}/rest/v1/${tabla}?select=*&order=consecutivo.desc`,
          {
            headers: {
              apikey: SUPABASE_ANON_KEY,
              Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            },
          }
        );
        if (!res.ok) {
          console.error(`No se pudieron cargar facturas desde ${tabla}:`, await res.text());
          return [];
        }
        const filas = await res.json();
        return Array.isArray(filas) ? filas : [];
      } catch (error) {
        console.error(`Error consultando ${tabla}:`, error);
        return [];
      }
    };

    const [facturasOriginales, facturasWhatsApp] = await Promise.all([
      cargarTabla("urban_street_facturas"),
      cargarTabla("urban_street_facturas_whatsapp"),
    ]);

    const normalizarFila = (r: any): FacturaAutomatica => {
      const dc = r.datos_completos && typeof r.datos_completos === "object" ? r.datos_completos : {};
      return {
        consecutivo: r.consecutivo ?? dc.consecutivo ?? 0,
        numero_factura: r.numero_factura || dc.numero_factura || "",
        fecha_emision: r.fecha_emision || dc.fecha_emision || "",
        cliente_nombre: r.cliente_nombre || dc.cliente_nombre || "",
        cliente_whatsapp: r.cliente_whatsapp || dc.cliente_whatsapp || "",
        cliente_correo: r.cliente_correo || dc.cliente_correo || "",
        pais: r.pais || dc.pais || "Colombia",
        departamento: r.departamento || dc.departamento || "Bogotá D.C.",
        ciudad: r.ciudad || dc.ciudad || "Bogotá D.C.",
        direccion_envio: r.direccion_envio || dc.direccion_envio || "",
        tipo_entrega: r.tipo_entrega || dc.tipo_entrega || "Estándar Programado",
        fecha_entrega_programada: r.fecha_entrega_programada || dc.fecha_entrega_programada || "",
        tiempo_estimado_entrega: r.tiempo_estimado_entrega || dc.tiempo_estimado_entrega || "",
        canal_venta: r.canal_venta || dc.canal_venta || "WEB",
        vendedor_nombre: r.vendedor_nombre || dc.vendedor_nombre || "Tienda Web",
        metodo_pago: r.metodo_pago || dc.metodo_pago || "",
        comprobante_url: r.comprobante_url ?? dc.comprobante_url ?? null,
        items: Array.isArray(r.items) ? r.items : Array.isArray(dc.items) ? dc.items : [],
        detalle_items: r.detalle_items || dc.detalle_items || "",
        subtotal_prendas_cop: Number(r.subtotal_prendas_cop ?? dc.subtotal_prendas_cop ?? 0),
        descuento_aplicado_cop: Number(r.descuento_aplicado_cop ?? dc.descuento_aplicado_cop ?? 0),
        valor_domicilio_cop: Number(r.valor_domicilio_cop ?? dc.valor_domicilio_cop ?? 0),
        total_pagado_cop: Number(r.total_pagado_cop ?? dc.total_pagado_cop ?? 0),
        estado_pago: r.estado_pago || dc.estado_pago || "PAGADO",
        despachado: Boolean(r.despachado ?? dc.despachado),
        estado_envio: r.estado_envio || dc.estado_envio || (r.despachado ? "DESPACHADO" : "POR_DESPACHAR"),
        transportadora: r.transportadora ?? dc.transportadora ?? null,
        numero_guia: r.numero_guia ?? dc.numero_guia ?? null,
        es_combo_outfit: Boolean(r.es_combo_outfit ?? dc.es_combo_outfit),
        motivo_anulacion: r.motivo_anulacion ?? dc.motivo_anulacion ?? null,
        anulado_por: r.anulado_por ?? dc.anulado_por ?? null,
      } as FacturaAutomatica;
    };

    // Se fusionan por número de factura. La tabla WhatsApp tiene prioridad para
    // sus registros, mientras la tabla histórica conserva las ventas de la página web.
    const mapa = new Map<string, FacturaAutomatica>();
    facturasOriginales.forEach((fila) => {
      const factura = normalizarFila(fila);
      if (factura.numero_factura) mapa.set(factura.numero_factura, factura);
    });
    facturasWhatsApp.forEach((fila) => {
      const factura = normalizarFila(fila);
      if (factura.numero_factura) {
        mapa.set(factura.numero_factura, {
          ...(mapa.get(factura.numero_factura) || {}),
          ...factura,
          canal_venta: String(factura.canal_venta || "").toUpperCase().includes("WHATSAPP")
            ? factura.canal_venta
            : "WHATSAPP_STAFF",
        });
      }
    });

    return Array.from(mapa.values()).sort(
      (a, b) => (Number(b.consecutivo) || 0) - (Number(a.consecutivo) || 0)
    );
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

      const [resPedidos, resMisVentas, resProdsPub, facturasSupa, resDescPub] = await Promise.all([
        fetch(`${API_URL}/api/staff/pedidos`, { headers }),
        fetch(`${API_URL}/api/staff/mis-ventas`, { headers }),
        fetch(`${API_URL}/api/productos`),
        cargarFacturasDesdeSupabase(),
        fetch(`${API_URL}/api/regla-descuento`).catch(() => fetch(`${API_URL}/api/descuentos`)),
      ]);

      if (resDescPub && resDescPub.ok && !silencioso) {
        setReglaDescuento(await resDescPub.json());
      }

      const pedidosRust: FacturaAutomatica[] = resPedidos.ok ? await resPedidos.json() : [];
      const mapaPedidos = new Map<string, FacturaAutomatica>();
      pedidosRust.forEach((f) => mapaPedidos.set(f.numero_factura, f));
      // Priorizar campos logísticos y comprobantes actualizados en Supabase
      facturasSupa.forEach((fSupa) => {
        const previa = mapaPedidos.get(fSupa.numero_factura);
        if (previa) {
          mapaPedidos.set(fSupa.numero_factura, {
            ...previa,
            ...fSupa,
            comprobante_url: fSupa.comprobante_url || previa.comprobante_url || null,
            transportadora: fSupa.transportadora || previa.transportadora || null,
            numero_guia: fSupa.numero_guia || previa.numero_guia || null,
            estado_envio: fSupa.estado_envio || previa.estado_envio,
            despachado: Boolean(fSupa.despachado || previa.despachado),
            estado_pago:
              fSupa.estado_pago === "ANULADA" || previa.estado_pago === "ANULADA"
                ? "ANULADA"
                : fSupa.estado_pago || previa.estado_pago,
          });
        } else {
          mapaPedidos.set(fSupa.numero_factura, fSupa);
        }
      });

      const pedidosFusionados = Array.from(mapaPedidos.values()).sort(
        (a, b) => (b.consecutivo || 0) - (a.consecutivo || 0)
      );
      setPedidos(pedidosFusionados);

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

        const [resDash, resProdsAdmin, resStaff, resCol, resPost] = await Promise.all([
          fetch(`${API_URL}/api/admin/dashboard?${params.toString()}`, { headers }),
          fetch(`${API_URL}/api/admin/productos`, { headers }),
          fetch(`${API_URL}/api/admin/vendedores`, { headers }),
          fetch(`${API_URL}/api/coleccion`).catch(() => fetch(`${API_URL}/api/nueva-coleccion`)),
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
              const matrizOrigen = p.colores_stock || p.stock_por_color_talla;
              mapaStock[p.id] = { ...p.tallas_stock };
              mapaColores[p.id] = cols;
              mapaMatriz[p.id] = construirMatrizInicial(cols, p.tallas_stock, matrizOrigen);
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
        if (resStaff.ok) {
          const listaS: UsuarioStaff[] = await resStaff.json();
          try {
            const cargosGuardados = JSON.parse(
              localStorage.getItem("urban_street_staff_cargos") || "{}"
            );
            setStaffLista(
              listaS.map((u) => ({
                ...u,
                cargo:
                  u.cargo ||
                  cargosGuardados[u.id] ||
                  (u.rol === "ADMIN" ? "Administrador General" : "Asesor Comercial"),
              }))
            );
          } catch {
            setStaffLista(listaS);
          }
        }
        if (resCol && resCol.ok && !silencioso) {
          const colData: NuevaColeccionConfig = await resCol.json();
          setColeccion(colData);
          setEtiquetasTexto(colData.etiquetas.join(", "));
        }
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
      const primerColor = primero.colores?.[0] || "Negro Carbón";
      setSelColor(primerColor);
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
        mostrarAviso(`✅ ${nuevasUrls.length} foto(s) guardada(s) permanentemente en la nube.`);
      } else {
        mostrarAviso(
          "⚠️ No se pudieron subir las fotos. Verifica los permisos del bucket en Supabase."
        );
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
          colores_stock: matrizStockForm,
          imagen_url: fotoPortada,
          imagenes: prodImagenes,
        }),
      });

      if (res.ok) {
        const creado: Producto | null = await res.json().catch(() => null);
        if (creado?.id) {
          await sincronizarProductoSupabaseDirecto({
            id: creado.id,
            nombre: prodNombre,
            descripcion: prodDescripcion.trim(),
            categoria: prodCategoria,
            genero: prodGenero,
            precio: precioNum,
            precio_descuento: precioDescNum,
            es_drop_exclusivo: prodDrop,
            activo: true,
            ultimas_unidades: prodUltimas,
            tallas_stock: tallasFinales,
            colores: coloresForm,
            colores_stock: matrizStockForm,
            imagen_url: fotoPortada,
            imagenes: prodImagenes,
          });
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
        const prodActualizado: Producto | null = await res.json().catch(() => null);
        if (prodActualizado) {
          await sincronizarProductoSupabaseDirecto(prodActualizado);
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

  const guardarOActualizarClienteSupabase = async (cliente: ClienteFidelizacion) => {
    if (SUPABASE_URL && SUPABASE_ANON_KEY) {
      await fetch(`${SUPABASE_URL}/rest/v1/clientes?on_conflict=id`, {
        method: "POST",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify(cliente),
      }).catch(() => null);
    }

    await fetch(`${API_URL}/api/staff/clientes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-staff-token": tokenActivo,
      },
      body: JSON.stringify(cliente),
    }).catch(() => null);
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
      await guardarOActualizarClienteSupabase(nuevoCliente);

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

  const guardarEdicionCliente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteEditandoModal) return;
    setGuardandoCliente(true);
    try {
      await guardarOActualizarClienteSupabase(clienteEditandoModal);
      const actualizada = clientesLista.map((c) =>
        c.id === clienteEditandoModal.id ? clienteEditandoModal : c
      );
      setClientesLista(actualizada);
      localStorage.setItem("urban_street_clientes_v1", JSON.stringify(actualizada));
      mostrarAviso(`✅ Datos de ${clienteEditandoModal.nombre} actualizados correctamente.`);
      setClienteEditandoModal(null);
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
          email: f.cliente_correo || "",
          ciudad: f.ciudad || "Bogotá D.C.",
          departamento: f.departamento || "Bogotá D.C.",
          pais: f.pais || "Colombia",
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
    const cargoLimpio =
      staffCargo.trim() || (staffRol === "ADMIN" ? "Administrador General" : "Asesor Comercial");
    try {
      const res = await fetch(`${API_URL}/api/admin/vendedores`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-staff-token": tokenActivo,
        },
        body: JSON.stringify({
          nombre: staffNombre,
          cargo: cargoLimpio,
          rol: staffRol,
          token_acceso: staffToken,
        }),
      });
      if (res.ok) {
        const creado: UsuarioStaff | null = await res.json().catch(() => null);
        if (creado?.id) {
          try {
            const cargos = JSON.parse(localStorage.getItem("urban_street_staff_cargos") || "{}");
            cargos[creado.id] = cargoLimpio;
            localStorage.setItem("urban_street_staff_cargos", JSON.stringify(cargos));
          } catch {
            // ignorar
          }
        }
        mostrarAviso(`✅ Perfil "${cargoLimpio}" (${staffRol}) creado para ${staffNombre}.`);
        setStaffNombre("");
        setStaffCargo("Asesor Comercial");
        setStaffToken("");
        await cargarTodo(tokenActivo, "ADMIN");
      } else {
        mostrarAviso(`⚠️ ${await res.text()}`);
      }
    } catch {
      mostrarAviso("⚠️ Error de red al crear el usuario.");
    }
  };

  const guardarAscensoOEdicionStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffEditandoModal) return;
    const cargoFinal =
      staffEditandoModal.cargo?.trim() ||
      (staffEditandoModal.rol === "ADMIN" ? "Administrador" : "Asesor Comercial");

    try {
      const resPut = await fetch(`${API_URL}/api/admin/vendedores/${staffEditandoModal.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-staff-token": tokenActivo,
        },
        body: JSON.stringify({
          id: staffEditandoModal.id,
          nombre: staffEditandoModal.nombre,
          cargo: cargoFinal,
          rol: staffEditandoModal.rol,
          token_acceso: staffEditandoModal.token_acceso,
        }),
      });

      if (!resPut.ok) {
        await fetch(`${API_URL}/api/admin/vendedores/${staffEditandoModal.id}`, {
          method: "DELETE",
          headers: { "x-staff-token": tokenActivo },
        }).catch(() => null);

        await fetch(`${API_URL}/api/admin/vendedores`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-staff-token": tokenActivo,
          },
          body: JSON.stringify({
            id: staffEditandoModal.id,
            nombre: staffEditandoModal.nombre,
            cargo: cargoFinal,
            rol: staffEditandoModal.rol,
            token_acceso: staffEditandoModal.token_acceso,
          }),
        });
      }

      try {
        const cargos = JSON.parse(localStorage.getItem("urban_street_staff_cargos") || "{}");
        cargos[staffEditandoModal.id] = cargoFinal;
        localStorage.setItem("urban_street_staff_cargos", JSON.stringify(cargos));
      } catch {
        // ignorar
      }

      mostrarAviso(
        `🚀 Cargo y permisos actualizados para ${staffEditandoModal.nombre} (${cargoFinal} • ${staffEditandoModal.rol}). Su historial de ventas sigue intacto.`
      );
      setStaffEditandoModal(null);
      await cargarTodo(tokenActivo, "ADMIN");
    } catch {
      mostrarAviso("⚠️ Error de red al actualizar el cargo del integrante.");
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
      const pedidoActual = pedidos.find((p) => p.numero_factura === numFactura);
      const facBackend: FacturaAutomatica | null = res.ok ? await res.json().catch(() => null) : null;

      const facActualizada: FacturaAutomatica | null = facBackend
        ? {
            ...pedidoActual,
            ...facBackend,
            despachado: true,
            estado_envio: "DESPACHADO",
          }
        : pedidoActual
        ? {
            ...pedidoActual,
            despachado: true,
            estado_envio: "DESPACHADO",
          }
        : null;

      if (facActualizada) {
        await sincronizarFacturaSupabaseDirecto(facActualizada);
        setPedidos((prev) =>
          prev.map((p) => (p.numero_factura === numFactura ? facActualizada : p))
        );
        if (pedidoSeleccionadoModal?.numero_factura === numFactura) {
          setPedidoSeleccionadoModal(facActualizada);
        }
        mostrarAviso(`📦 Pedido ${numFactura} marcado como DESPACHADO.`);
      } else {
        mostrarAviso(`⚠️ No se pudo actualizar el despacho del pedido ${numFactura}.`);
      }
    } catch {
      mostrarAviso("⚠️ Error de conexión al despachar el pedido.");
    }
  };

  const guardarGuiaEnCaminoPedido = async (fac: FacturaAutomatica) => {
    const guiaLimpia = guiaModalNumero.trim();
    const transpLimpia = guiaModalTransportadora.trim() || "Transportadora";
    if (!guiaLimpia) {
      mostrarAviso("⚠️ Escribe el número de guía de la transportadora.");
      return;
    }

    const facActualizada: FacturaAutomatica = {
      ...fac,
      despachado: true,
      estado_envio: "EN_CAMINO",
      transportadora: transpLimpia,
      numero_guia: guiaLimpia,
    };

    // Notificar despacho al backend si aún no estaba despachado
    if (!fac.despachado) {
      await fetch(`${API_URL}/api/staff/despachar/${fac.numero_factura}`, {
        method: "PUT",
        headers: { "x-staff-token": tokenActivo },
      }).catch(() => null);
    }

    const sync = await sincronizarFacturaSupabaseDirecto(facActualizada);
    setPedidos((prev) =>
      prev.map((p) => (p.numero_factura === fac.numero_factura ? facActualizada : p))
    );
    setPedidoSeleccionadoModal(facActualizada);

    if (sync.ok) {
      mostrarAviso(
        `🚚 Pedido ${fac.numero_factura} actualizado a EN CAMINO (${transpLimpia} • Guía #${guiaLimpia}).`
      );
    } else {
      mostrarAviso(`⚠️ Guardado en pantalla, revisa columna en Supabase: ${sync.error}`);
    }
  };

  const adjuntarComprobanteAPedidoExistente = async (fac: FacturaAutomatica, file: File) => {
    setSubiendoCompPedido(true);
    try {
      const subida = await subirArchivoStorage(file, "comprobantes", tokenActivo);
      if (!subida) {
        mostrarAviso("⚠️ No se pudo subir el comprobante a Supabase.");
        return;
      }

      const facActualizada: FacturaAutomatica = {
        ...fac,
        comprobante_url: subida.url,
        estado_pago: fac.estado_pago.includes("PENDIENTE") ? "PAGADO" : fac.estado_pago,
      };

      const sync = await sincronizarFacturaSupabaseDirecto(facActualizada);
      setPedidos((prev) =>
        prev.map((p) => (p.numero_factura === fac.numero_factura ? facActualizada : p))
      );
      if (pedidoSeleccionadoModal?.numero_factura === fac.numero_factura) {
        setPedidoSeleccionadoModal(facActualizada);
      }

      if (sync.ok) {
        mostrarAviso(`📎 Comprobante adjuntado a la factura ${fac.numero_factura} en Supabase.`);
      } else {
        mostrarAviso(`⚠️ Comprobante subido, pero revisa Supabase: ${sync.error}`);
      }
    } finally {
      setSubiendoCompPedido(false);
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

      const pedidoActual = pedidos.find((p) => p.numero_factura === facturaAnularModal);
      const facBackend: FacturaAutomatica | null = res.ok ? await res.json().catch(() => null) : null;

      const facAnulada: FacturaAutomatica | null = facBackend
        ? {
            ...pedidoActual,
            ...facBackend,
            estado_pago: "ANULADA",
            estado_envio: "ANULADA",
            motivo_anulacion: motivoAnulacion,
            anulado_por: usuarioActual?.nombre || "Staff",
          }
        : pedidoActual
        ? {
            ...pedidoActual,
            estado_pago: "ANULADA",
            estado_envio: "ANULADA",
            motivo_anulacion: motivoAnulacion,
            anulado_por: usuarioActual?.nombre || "Staff",
          }
        : null;

      if (facAnulada) {
        await sincronizarFacturaSupabaseDirecto(facAnulada);
        setPedidos((prev) =>
          prev.map((p) => (p.numero_factura === facturaAnularModal ? facAnulada : p))
        );
        if (pedidoSeleccionadoModal?.numero_factura === facturaAnularModal) {
          setPedidoSeleccionadoModal(facAnulada);
        }
        mostrarAviso(`❌ Factura ${facturaAnularModal} anulada y stock reintegrado.`);
        setFacturaAnularModal(null);
        setMotivoAnulacion("");
        await cargarTodo(tokenActivo, usuarioActual?.rol || "VENDEDOR");
      } else {
        mostrarAviso(`⚠️ No se pudo anular la factura ${facturaAnularModal}.`);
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
        setVComprobanteNombre(file.name);
        mostrarAviso(`📎 Archivo "${file.name}" guardado automáticamente en Supabase.`);
      } else {
        mostrarAviso("⚠️ No se pudo cargar el comprobante en Supabase.");
      }
    } catch {
      mostrarAviso("⚠️ Error de red al subir el comprobante.");
    } finally {
      setSubiendoComprobante(false);
    }
  };

  const agregarItemVentaAsistida = () => {
    if (!selProdId || !selTalla) return;
    const prod = productos.find((x) => x.id === selProdId);
    const colorEfectivo = selColor || prod?.colores?.[0] || "";
    setVentaItems((prev) => {
      const idx = prev.findIndex(
        (x) =>
          x.producto_id === selProdId &&
          x.talla === selTalla &&
          (x.color || "") === colorEfectivo
      );
      if (idx > -1) {
        const copia = [...prev];
        copia[idx] = { ...copia[idx], cantidad: copia[idx].cantidad + selCant };
        return copia;
      }
      return [
        ...prev,
        { producto_id: selProdId, talla: selTalla, color: colorEfectivo, cantidad: selCant },
      ];
    });
    setSelCant(1);
  };

  // Cálculo en tiempo real del resumen de Venta WhatsApp (igual que interfaz cliente)
  const subtotalPrendasVenta = ventaItems.reduce((acc, it) => {
    const p = productos.find((x) => x.id === it.producto_id);
    const precioUnit = p ? (p.precio_descuento ?? p.precio) : 0;
    return acc + precioUnit * it.cantidad;
  }, 0);

  const totalPrendasVenta = ventaItems.reduce((acc, it) => acc + it.cantidad, 0);

  const descuentoCalculadoVenta = (() => {
    if (!reglaDescuento?.activa || subtotalPrendasVenta <= 0) return 0;
    if (totalPrendasVenta < (reglaDescuento.cantidad_minima_prendas || 2)) return 0;
    if (subtotalPrendasVenta < (reglaDescuento.monto_minimo_cop || 0)) return 0;
    if (reglaDescuento.tipo_descuento === "PORCENTAJE") {
      return Math.round((subtotalPrendasVenta * reglaDescuento.valor_descuento) / 100);
    }
    return Math.min(subtotalPrendasVenta, reglaDescuento.valor_descuento);
  })();

  const subtotalConDescuentoVenta = Math.max(0, subtotalPrendasVenta - descuentoCalculadoVenta);

  const domicilioSugeridoVenta = calcularTarifaDomicilioEstimada(
    vPais,
    vCiudad,
    vTipoEntrega,
    subtotalConDescuentoVenta,
    reglaDescuento
  );

  const domicilioFinalVenta =
    vDomicilioManual.trim() !== ""
      ? Math.max(0, parseInt(vDomicilioManual, 10) || 0)
      : domicilioSugeridoVenta;

  const totalFinalVenta = subtotalConDescuentoVenta + domicilioFinalVenta;

  const registrarVentaAsistida = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ventaItems.length === 0) {
      mostrarAviso("⚠️ Agrega al menos una prenda a la venta.");
      return;
    }

    const itemsDetalladosLocales: ItemFactura[] = ventaItems.map((it) => {
      const p = productos.find((x) => x.id === it.producto_id);
      return {
        producto_id: it.producto_id,
        nombre: p?.nombre || "Prenda Urban Street",
        categoria: p?.categoria || "Streetwear",
        talla: it.talla,
        color: it.color,
        cantidad: it.cantidad,
        precio_unitario: p ? (p.precio_descuento ?? p.precio) : 0,
      };
    });

    const resumenDetalleLocal = itemsDetalladosLocales
      .map((it) => `${it.nombre}${it.color ? ` (${it.color})` : ""} [${it.talla}] x${it.cantidad}`)
      .join(" | ");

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
          cliente_correo: vClienteEmail,
          pais: vPais,
          departamento: vDepto,
          ciudad: vCiudad,
          direccion_envio: vDireccion,
          tipo_entrega: vTipoEntrega,
          fecha_entrega_programada: vFechaEntrega,
          valor_domicilio_cop: domicilioFinalVenta,
          canal: "WHATSAPP_STAFF",
          metodo_pago: vMetodoPago,
          comprobante_url: vComprobanteUrl || null,
          es_combo_outfit: totalPrendasVenta >= 2,
        }),
      });

      const facBackend: Partial<FacturaAutomatica> = res.ok
        ? await res.json().catch(() => ({}))
        : {};

      const maxConsecutivoActual = pedidos.reduce(
        (max, p) => Math.max(max, Number(p.consecutivo) || 0),
        1000
      );
      const nuevoConsecutivo =
        Number(facBackend.consecutivo) > 0
          ? Number(facBackend.consecutivo)
          : maxConsecutivoActual + 1;

      const numeroFacturaFinal =
        facBackend.numero_factura && facBackend.numero_factura.trim() !== ""
          ? facBackend.numero_factura.trim()
          : `FAC-${String(nuevoConsecutivo).padStart(4, "0")}`;

      const fechaEmisionFinal =
        facBackend.fecha_emision && facBackend.fecha_emision.trim() !== ""
          ? facBackend.fecha_emision
          : new Date().toISOString().slice(0, 19).replace("T", " ");

      const facCompleta: FacturaAutomatica = {
        consecutivo: nuevoConsecutivo,
        numero_factura: numeroFacturaFinal,
        fecha_emision: fechaEmisionFinal,
        cliente_nombre: vClienteNombre.trim(),
        cliente_whatsapp: vClienteWa.trim(),
        cliente_correo: vClienteEmail.trim() || facBackend.cliente_correo || "",
        pais: vPais,
        departamento: vDepto,
        ciudad: vCiudad,
        direccion_envio: vDireccion.trim(),
        tipo_entrega: vTipoEntrega,
        fecha_entrega_programada: vFechaEntrega,
        tiempo_estimado_entrega:
          facBackend.tiempo_estimado_entrega ||
          (vCiudad.toLowerCase().includes("bogot") ? "1 a 2 días hábiles" : "2 a 4 días hábiles"),
        canal_venta: "WHATSAPP_STAFF",
        vendedor_nombre: usuarioActual?.nombre || facBackend.vendedor_nombre || "Staff",
        metodo_pago: vMetodoPago,
        comprobante_url: vComprobanteUrl || facBackend.comprobante_url || null,
        items:
          Array.isArray(facBackend.items) && facBackend.items.length > 0
            ? facBackend.items
            : itemsDetalladosLocales,
        detalle_items: facBackend.detalle_items || resumenDetalleLocal,
        subtotal_prendas_cop:
          Number(facBackend.subtotal_prendas_cop) > 0
            ? Number(facBackend.subtotal_prendas_cop)
            : subtotalPrendasVenta,
        descuento_aplicado_cop:
          facBackend.descuento_aplicado_cop !== undefined
            ? Number(facBackend.descuento_aplicado_cop)
            : descuentoCalculadoVenta,
        valor_domicilio_cop: domicilioFinalVenta,
        total_pagado_cop: totalFinalVenta,
        estado_pago:
          facBackend.estado_pago ||
          (vMetodoPago === "CONTRAENTREGA" ? "PENDIENTE_CONTRAENTREGA" : "PAGADO"),
        despachado: false,
        estado_envio: "POR_DESPACHAR",
        transportadora: null,
        numero_guia: null,
        es_combo_outfit: totalPrendasVenta >= 2,
        motivo_anulacion: null,
        anulado_por: null,
      };

      const syncRes = await sincronizarFacturaSupabaseDirecto(facCompleta);

      // Registrar o actualizar cliente automáticamente si no existía
      const telNorm = normalizarTelefono(vClienteWa);
      if (telNorm && !clientesLista.some((c) => normalizarTelefono(c.whatsapp) === telNorm)) {
        const nuevoCli: ClienteFidelizacion = {
          id: `CLI-${Date.now().toString().slice(-6)}`,
          nombre: vClienteNombre.trim(),
          whatsapp: vClienteWa.trim(),
          email: vClienteEmail.trim(),
          ciudad: vCiudad.trim() || "Bogotá D.C.",
          departamento: vDepto.trim() || "Bogotá D.C.",
          pais: vPais.trim() || "Colombia",
          direccion: vDireccion.trim(),
          talla_preferida: ventaItems[0]?.talla || "",
          notas: "Registrado automáticamente al facturar venta WhatsApp",
          registrado_por: usuarioActual?.nombre || "Staff",
          fecha_registro: new Date().toISOString().slice(0, 10),
        };
        await guardarOActualizarClienteSupabase(nuevoCli);
      }

      // Actualizar estado local inmediatamente
      setPedidos((prev) => [
        facCompleta,
        ...prev.filter((p) => p.numero_factura !== facCompleta.numero_factura),
      ]);

      imprimirFacturaPDF(facCompleta, vClienteEmail);

      if (syncRes.ok) {
        mostrarAviso(
          `👑 Factura ${facCompleta.numero_factura} guardada en Supabase por $${facCompleta.total_pagado_cop.toLocaleString("es-CO")} COP.`
        );
      } else {
        mostrarAviso(
          `⚠️ Factura ${facCompleta.numero_factura} emitida, pero revisa RLS/columnas en Supabase: ${syncRes.error}`
        );
      }

      setVentaItems([]);
      setBusquedaClienteVenta("");
      setVClienteNombre("");
      setVClienteWa("");
      setVClienteEmail("");
      setVDireccion("");
      setVComprobanteUrl("");
      setVComprobanteNombre("");
      setVDomicilioManual("");
      await cargarTodo(tokenActivo, usuarioActual?.rol || "VENDEDOR");
    } catch {
      mostrarAviso("⚠️ Error de conexión al emitir la factura.");
    }
  };

  const descargarRegistroVentasCSV = () => {
    if (pedidos.length === 0) {
      mostrarAviso("⚠️ No hay ventas registradas para exportar.");
      return;
    }

    const limpiarCelda = (val: unknown) =>
      `"${String(val ?? "").replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;

    const encabezados = [
      "Consecutivo",
      "Numero Factura",
      "Fecha Emision",
      "Cliente Nombre",
      "Cliente WhatsApp",
      "Cliente Correo",
      "Pais",
      "Departamento",
      "Ciudad",
      "Direccion Envio",
      "Tipo Entrega",
      "Franja Entrega",
      "Canal Venta",
      "Asesor / Vendedor",
      "Metodo Pago",
      "Detalle Prendas",
      "Subtotal Prendas COP",
      "Descuento Aplicado COP",
      "Valor Domicilio COP",
      "Total Factura COP",
      "Estado Pago",
      "Estado Envio",
      "Transportadora",
      "Numero Guia",
      "Es Combo Outfit",
      "URL Comprobante",
      "Motivo Anulacion",
      "Anulado Por",
    ];

    const filas = pedidos.map((f) => {
      const logistica = obtenerTextoEstadoLogistico(f).etiqueta;
      return [
        limpiarCelda(f.consecutivo),
        limpiarCelda(f.numero_factura),
        limpiarCelda(f.fecha_emision),
        limpiarCelda(f.cliente_nombre),
        limpiarCelda(f.cliente_whatsapp),
        limpiarCelda(f.cliente_correo || ""),
        limpiarCelda(f.pais),
        limpiarCelda(f.departamento),
        limpiarCelda(f.ciudad),
        limpiarCelda(f.direccion_envio),
        limpiarCelda(f.tipo_entrega),
        limpiarCelda(f.fecha_entrega_programada),
        limpiarCelda(
          String(f.canal_venta || "").toUpperCase().includes("WHATSAPP")
            ? "WHATSAPP"
            : "PAGINA WEB"
        ),
        limpiarCelda(f.vendedor_nombre),
        limpiarCelda(f.metodo_pago),
        limpiarCelda(f.detalle_items),
        limpiarCelda(Number(f.subtotal_prendas_cop || 0)),
        limpiarCelda(Number(f.descuento_aplicado_cop || 0)),
        limpiarCelda(Number(f.valor_domicilio_cop || 0)),
        limpiarCelda(Number(f.total_pagado_cop || 0)),
        limpiarCelda(f.estado_pago),
        limpiarCelda(logistica),
        limpiarCelda(f.transportadora || ""),
        limpiarCelda(f.numero_guia || ""),
        limpiarCelda(f.es_combo_outfit ? "SI" : "NO"),
        limpiarCelda(f.comprobante_url ? resolverUrlMedia(f.comprobante_url) : ""),
        limpiarCelda(f.motivo_anulacion || ""),
        limpiarCelda(f.anulado_por || ""),
      ];
    });

    const contenidoCsv =
      "\uFEFF" + [encabezados.join(";"), ...filas.map((f) => f.join(";"))].join("\n");

    const blob = new Blob([contenidoCsv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Registro_Ventas_UrbanStreet_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    mostrarAviso(`📊 CSV de ventas descargado con ${pedidos.length} registro(s).`);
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
  const coloresProdVenta = productoSeleccionadoVenta?.colores || [];
  const matrizProdVenta =
    productoSeleccionadoVenta?.colores_stock || productoSeleccionadoVenta?.stock_por_color_talla;
  const tallasDisponiblesVenta =
    selColor && matrizProdVenta?.[selColor]
      ? matrizProdVenta[selColor]
      : productoSeleccionadoVenta?.tallas_stock || {};

  const departamentosDisponiblesVenta = Object.keys(UBICACIONES_DISPONIBLES[vPais] || {});
  const ciudadesDisponiblesVenta =
    UBICACIONES_DISPONIBLES[vPais]?.[vDepto] ||
    (departamentosDisponiblesVenta[0]
      ? UBICACIONES_DISPONIBLES[vPais][departamentosDisponiblesVenta[0]]
      : ["Bogotá D.C."]);

  const clientesSugeridosVenta = clientesLista.filter((c) => {
    const q = busquedaClienteVenta.trim().toLowerCase();
    if (!q) return true;
    const digitosQ = q.replace(/\D/g, "");
    return (
      c.nombre.toLowerCase().includes(q) ||
      c.whatsapp.toLowerCase().includes(q) ||
      (digitosQ.length > 0 && c.whatsapp.replace(/\D/g, "").includes(digitosQ)) ||
      (c.email || "").toLowerCase().includes(q)
    );
  });

  // =========================================================================
  // CÁLCULO DINÁMICO DEL DASHBOARD SEGÚN FILTRO DE FECHAS / PERÍODO
  // =========================================================================
  const hoyISO = new Date().toISOString().slice(0, 10);
  const facturasFiltradasDash = pedidos.filter((f) => {
    const fISO = extraerFechaISO(f.fecha_emision);
    if (!fISO) return periodoDash === "todo" && !fechaIniDash && !fechaFinDash;

    if (fechaIniDash || fechaFinDash) {
      if (fechaIniDash && fISO < fechaIniDash) return false;
      if (fechaFinDash && fISO > fechaFinDash) return false;
      return true;
    }

    if (periodoDash === "todo") return true;
    if (periodoDash === "dia") return fISO === hoyISO;

    const fechaObj = new Date(`${fISO}T00:00:00`);
    const hoyObj = new Date(`${hoyISO}T00:00:00`);
    const diffDias = Math.floor((hoyObj.getTime() - fechaObj.getTime()) / (1000 * 60 * 60 * 24));

    if (periodoDash === "semana") return diffDias >= 0 && diffDias <= 7;
    if (periodoDash === "mes") return diffDias >= 0 && diffDias <= 30;
    if (periodoDash === "anual") return fISO.slice(0, 4) === hoyISO.slice(0, 4);
    return true;
  });

  const facturasAnuladasDash = facturasFiltradasDash.filter((f) => f.estado_pago === "ANULADA");
  const facturasValidasDash = facturasFiltradasDash.filter((f) => f.estado_pago !== "ANULADA");

  const facturasPagadasDash = facturasValidasDash.filter(
    (f) => !f.estado_pago.toUpperCase().includes("PENDIENTE")
  );
  const facturasPendientesDash = facturasValidasDash.filter((f) =>
    f.estado_pago.toUpperCase().includes("PENDIENTE")
  );

  // Total de ventas (todas las ventas válidas en el filtro)
  const totalVentasCopDash = facturasValidasDash.reduce(
    (acc, f) => acc + Number(f.total_pagado_cop || 0),
    0
  );
  const ingresosConfirmadosDash = facturasPagadasDash.reduce(
    (acc, f) => acc + Number(f.total_pagado_cop || 0),
    0
  );
  const ingresosPendientesDash = facturasPendientesDash.reduce(
    (acc, f) => acc + Number(f.total_pagado_cop || 0),
    0
  );

  // Ventas que incluyeron cobro de domicilio
  const ventasConDomicilioDash = facturasValidasDash.filter(
    (f) => Number(f.valor_domicilio_cop || 0) > 0
  );
  const totalVentaConDomicilioDash = ventasConDomicilioDash.reduce(
    (acc, f) => acc + Number(f.total_pagado_cop || 0),
    0
  );

  // Ingresos solo tarifa domicilio vs neto prendas
  const ingresosDomiciliosDash = facturasValidasDash.reduce(
    (acc, f) => acc + Number(f.valor_domicilio_cop || 0),
    0
  );
  const ingresosSoloPrendasDash = Math.max(0, totalVentasCopDash - ingresosDomiciliosDash);

  // Facturas anuladas (cantidad y valor)
  const totalAnuladoCopDash = facturasAnuladasDash.reduce(
    (acc, f) => acc + Number(f.total_pagado_cop || 0),
    0
  );

  const ticketPromedioDash =
    facturasValidasDash.length > 0
      ? Math.round(totalVentasCopDash / facturasValidasDash.length)
      : 0;

  // Agregaciones dinámicas: Prendas más vendidas, Ventas por asesor, Tallas más solicitadas, Ciudades
  const mapaAsesores = new Map<string, MetricaItem>();
  const mapaPrendas = new Map<string, MetricaItem>();
  const mapaTallas = new Map<string, MetricaItem>();
  const mapaCiudades = new Map<string, MetricaItem>();
  let totalPrendasVendidasDash = 0;

  facturasValidasDash.forEach((f) => {
    const asesor = f.vendedor_nombre || f.canal_venta || "Tienda Web";
    const prevAsesor = mapaAsesores.get(asesor) || { etiqueta: asesor, cantidad: 0, ingresos_cop: 0 };
    prevAsesor.cantidad += 1;
    prevAsesor.ingresos_cop += Number(f.total_pagado_cop || 0);
    mapaAsesores.set(asesor, prevAsesor);

    const ciudad = f.ciudad || "Bogotá D.C.";
    const prevCiudad = mapaCiudades.get(ciudad) || { etiqueta: ciudad, cantidad: 0, ingresos_cop: 0 };
    prevCiudad.cantidad += 1;
    prevCiudad.ingresos_cop += Number(f.total_pagado_cop || 0);
    mapaCiudades.set(ciudad, prevCiudad);

    if (Array.isArray(f.items) && f.items.length > 0) {
      f.items.forEach((it) => {
        const cant = Number(it.cantidad || 1);
        const montoItem = Number(it.precio_unitario || 0) * cant;
        totalPrendasVendidasDash += cant;

        const nombrePrenda = it.nombre || "Prenda Urban Street";
        const prevPrenda = mapaPrendas.get(nombrePrenda) || {
          etiqueta: nombrePrenda,
          cantidad: 0,
          ingresos_cop: 0,
        };
        prevPrenda.cantidad += cant;
        prevPrenda.ingresos_cop += montoItem;
        mapaPrendas.set(nombrePrenda, prevPrenda);

        const talla = (it.talla || "ÚNICA").toUpperCase();
        const prevTalla = mapaTallas.get(talla) || { etiqueta: talla, cantidad: 0, ingresos_cop: 0 };
        prevTalla.cantidad += cant;
        prevTalla.ingresos_cop += montoItem;
        mapaTallas.set(talla, prevTalla);
      });
    } else if (f.detalle_items) {
      totalPrendasVendidasDash += 1;
      const prevPrenda = mapaPrendas.get(f.detalle_items) || {
        etiqueta: f.detalle_items,
        cantidad: 0,
        ingresos_cop: 0,
      };
      prevPrenda.cantidad += 1;
      prevPrenda.ingresos_cop += Number(f.subtotal_prendas_cop || f.total_pagado_cop || 0);
      mapaPrendas.set(f.detalle_items, prevPrenda);
    }
  });

  const ordenarMetrica = (mapa: Map<string, MetricaItem>) =>
    Array.from(mapa.values()).sort(
      (a, b) => b.cantidad - a.cantidad || b.ingresos_cop - a.ingresos_cop
    );

  const porVendedorDash = ordenarMetrica(mapaAsesores);
  const prendasTopDash = ordenarMetrica(mapaPrendas);
  const tallasTopDash = ordenarMetrica(mapaTallas);
  const ciudadesTopDash = ordenarMetrica(mapaCiudades);

  const textoRangoDash =
    fechaIniDash || fechaFinDash
      ? `Del ${fechaIniDash || "inicio"} al ${fechaFinDash || "hoy"}`
      : periodoDash === "dia"
      ? `Hoy (${hoyISO})`
      : periodoDash === "semana"
      ? "Últimos 7 días"
      : periodoDash === "mes"
      ? "Últimos 30 días"
      : periodoDash === "anual"
      ? `Año ${hoyISO.slice(0, 4)}`
      : dashboard?.rango_aplicado || "Histórico Completo";

  const pedidosFiltrados = pedidos.filter((f) => {
    const esEnCamino = f.estado_envio === "EN_CAMINO" || Boolean(f.numero_guia);
    const matchEstado =
      filtroPedidos === "TODOS" ||
      (filtroPedidos === "PENDIENTE_DESPACHO" &&
        !f.despachado &&
        !esEnCamino &&
        f.estado_pago !== "ANULADA") ||
      (filtroPedidos === "EN_CAMINO" && esEnCamino && f.estado_pago !== "ANULADA") ||
      (filtroPedidos === "DESPACHADOS" &&
        (f.despachado || f.estado_envio === "DESPACHADO") &&
        f.estado_pago !== "ANULADA") ||
      (filtroPedidos === "ANULADOS" && f.estado_pago === "ANULADA");
    const q = busquedaPedido.toLowerCase();
    const matchTexto =
      !q ||
      f.numero_factura.toLowerCase().includes(q) ||
      f.cliente_nombre.toLowerCase().includes(q) ||
      f.cliente_whatsapp.includes(q) ||
      f.ciudad.toLowerCase().includes(q) ||
      (f.numero_guia || "").toLowerCase().includes(q);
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
        {/* DASHBOARD ADMIN MEJORADO Y DINÁMICO POR FECHAS */}
        {tabActiva === "dashboard" && esAdmin && (
          <div className="space-y-6">
            <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1">
                <span className="text-[10px] font-black uppercase tracking-widest text-purple-400">
                  Reporte Financiero y Operativo
                </span>
                <h2 className="text-xl font-black uppercase">{textoRangoDash}</h2>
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
                      periodoDash === p.id && !fechaIniDash && !fechaFinDash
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
                <button
                  type="button"
                  onClick={descargarRegistroVentasCSV}
                  className="bg-sky-600/20 hover:bg-sky-600 border border-sky-500/40 text-sky-300 hover:text-white text-xs font-extrabold uppercase px-3 py-1.5 rounded-lg transition"
                >
                  📊 CSV Ventas
                </button>
                <button
                  type="button"
                  onClick={() =>
                    imprimirReporteDashboardPDF({
                      rangoAplicado: textoRangoDash,
                      totalVentasCop: totalVentasCopDash,
                      ingresosConfirmados: ingresosConfirmadosDash,
                      ingresosPendientes: ingresosPendientesDash,
                      totalVentaConDomicilio: totalVentaConDomicilioDash,
                      cantVentasConDomicilio: ventasConDomicilioDash.length,
                      ingresosDomicilios: ingresosDomiciliosDash,
                      ingresosSoloPrendas: ingresosSoloPrendasDash,
                      facturasPagadas: facturasPagadasDash.length,
                      facturasPendientes: facturasPendientesDash.length,
                      cantidadVentasValidas: facturasValidasDash.length,
                      facturasAnuladas: facturasAnuladasDash.length,
                      totalAnuladoCop: totalAnuladoCopDash,
                      ticketPromedio: ticketPromedioDash,
                      prendasVendidas: totalPrendasVendidasDash,
                      porVendedor: porVendedorDash,
                      prendasTop: prendasTopDash,
                      tallasTop: tallasTopDash,
                      ciudadesTop: ciudadesTopDash,
                    })
                  }
                  className="bg-emerald-600/20 hover:bg-emerald-600 border border-emerald-500/40 text-emerald-300 hover:text-white text-xs font-extrabold uppercase px-3 py-1.5 rounded-lg transition"
                >
                  📄 Descargar PDF
                </button>
              </div>
            </div>

            {/* BLOQUE INGRESOS DISCRIMINADOS */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-[#121216] border border-purple-500/50 rounded-2xl p-5">
                <span className="text-[11px] font-bold text-zinc-400 uppercase">
                  Total de Ventas
                </span>
                <p className="text-2xl sm:text-3xl font-black text-purple-400 mt-1">
                  ${totalVentasCopDash.toLocaleString("es-CO")}
                </p>
                <span className="text-[11px] text-emerald-400 font-bold block mt-0.5">
                  Confirmado: ${ingresosConfirmadosDash.toLocaleString("es-CO")} • Pendiente: $
                  {ingresosPendientesDash.toLocaleString("es-CO")}
                </span>
              </div>

              <div className="bg-[#121216] border border-emerald-500/40 rounded-2xl p-5">
                <span className="text-[11px] font-bold text-zinc-400 uppercase">
                  Total Venta con Domicilio
                </span>
                <p className="text-2xl sm:text-3xl font-black text-emerald-400 mt-1">
                  ${totalVentaConDomicilioDash.toLocaleString("es-CO")}
                </p>
                <span className="text-[11px] text-zinc-400 block mt-0.5">
                  {ventasConDomicilioDash.length} pedido(s) con envío • Neto solo prendas: $
                  {ingresosSoloPrendasDash.toLocaleString("es-CO")}
                </span>
              </div>

              <div className="bg-[#121216] border border-sky-500/40 rounded-2xl p-5">
                <span className="text-[11px] font-bold text-zinc-400 uppercase">
                  Ingresos Solo Domicilio
                </span>
                <p className="text-2xl sm:text-3xl font-black text-sky-400 mt-1">
                  ${ingresosDomiciliosDash.toLocaleString("es-CO")}
                </p>
                <span className="text-[11px] text-zinc-400 block mt-0.5">
                  Recaudo exclusivo por tarifas de envío
                </span>
              </div>
            </div>

            {/* BLOQUE CANTIDAD DE VENTAS, TICKET Y FACTURAS ANULADAS */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-5">
                <span className="text-[11px] font-bold text-zinc-400 uppercase">
                  Cantidad de Ventas
                </span>
                <p className="text-2xl sm:text-3xl font-black text-white mt-1">
                  {facturasValidasDash.length}
                </p>
                <span className="text-[11px] text-zinc-400 block mt-0.5">
                  {facturasPagadasDash.length} pagadas • {facturasPendientesDash.length} pendientes •{" "}
                  {totalPrendasVendidasDash} prendas
                </span>
              </div>

              <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-5">
                <span className="text-[11px] font-bold text-zinc-400 uppercase">Ticket Promedio</span>
                <p className="text-2xl sm:text-3xl font-black text-amber-400 mt-1">
                  ${ticketPromedioDash.toLocaleString("es-CO")}
                </p>
                <span className="text-[11px] text-zinc-400 block mt-0.5">
                  Promedio por factura válida en el período
                </span>
              </div>

              <div className="bg-[#121216] border border-rose-500/40 rounded-2xl p-5">
                <span className="text-[11px] font-bold text-zinc-400 uppercase">
                  Facturas Anuladas
                </span>
                <p className="text-2xl sm:text-3xl font-black text-rose-400 mt-1">
                  {facturasAnuladasDash.length}
                </p>
                <span className="text-[11px] text-rose-300 font-bold block mt-0.5">
                  Valor anulado: ${totalAnuladoCopDash.toLocaleString("es-CO")} COP
                </span>
              </div>
            </div>

            {/* RANKINGS DINÁMICOS */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              {[
                { titulo: "🏆 Ventas por Asesor", items: porVendedorDash },
                { titulo: "🔥 Prendas Más Vendidas", items: prendasTopDash },
                { titulo: "📏 Tallas Más Solicitadas", items: tallasTopDash },
              ].map((bloque) => (
                <div
                  key={bloque.titulo}
                  className="bg-[#121216] border border-zinc-800 rounded-2xl p-5 space-y-3"
                >
                  <h3 className="font-black uppercase text-purple-300">{bloque.titulo}</h3>
                  {bloque.items.length === 0 ? (
                    <p className="text-zinc-500">Sin datos en este período.</p>
                  ) : (
                    bloque.items.slice(0, 8).map((it) => (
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

        {/* PEDIDOS CON MODAL FLOTANTE, GUÍA TRANSPORTADORA, COMPROBANTE, PDF Y CSV DE VENTAS */}
        {tabActiva === "pedidos" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {(
                  ["TODOS", "PENDIENTE_DESPACHO", "EN_CAMINO", "DESPACHADOS", "ANULADOS"] as const
                ).map((est) => (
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

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <input
                  placeholder="🔍 Buscar factura, cliente, guía, WhatsApp o ciudad..."
                  value={busquedaPedido}
                  onChange={(e) => setBusquedaPedido(e.target.value)}
                  className="w-full sm:w-72 bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={descargarRegistroVentasCSV}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold uppercase px-3.5 py-2 rounded-xl text-xs transition shrink-0"
                >
                  📊 Exportar CSV Ventas ({pedidos.length})
                </button>
              </div>
            </div>

            <p className="text-[11px] text-zinc-400">
              💡 Haz clic en cualquier pedido para abrir el modal flotante con detalles, cargar
              comprobante de pago, asignar guía de transportadora o descargar la factura en PDF.
            </p>

            <div className="space-y-3">
              {pedidosFiltrados.length === 0 ? (
                <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-10 text-center text-sm text-zinc-500">
                  No hay pedidos que coincidan con el filtro actual.
                </div>
              ) : (
                pedidosFiltrados.map((f) => {
                  const cliMatch = clientesLista.find(
                    (c) => normalizarTelefono(c.whatsapp) === normalizarTelefono(f.cliente_whatsapp)
                  );
                  const estadoLog = obtenerTextoEstadoLogistico(f);

                  return (
                    <div
                      key={f.numero_factura}
                      onClick={() => abrirModalPedido(f)}
                      className="cursor-pointer bg-[#121216] hover:bg-[#17171d] border border-zinc-800 hover:border-purple-500/50 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs transition"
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
                          <span className={`font-black px-2 py-0.5 rounded ${estadoLog.clase}`}>
                            {estadoLog.etiqueta}
                          </span>
                          {f.numero_guia && (
                            <span className="bg-zinc-900 border border-amber-500/40 text-amber-200 font-mono px-2 py-0.5 rounded">
                              Guía: {f.numero_guia}
                            </span>
                          )}
                        </div>

                        <p className="text-sm font-bold">
                          {f.cliente_nombre} •{" "}
                          <a
                            href={`https://wa.me/57${f.cliente_whatsapp.replace(/\D/g, "")}`}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="text-emerald-400 underline"
                          >
                            {f.cliente_whatsapp}
                          </a>
                        </p>
                        <p className="text-zinc-400">
                          📍 {f.direccion_envio} — <strong>{f.ciudad}</strong> ({f.tipo_entrega})
                        </p>
                        <p className="text-zinc-200 font-semibold">🛍️ {f.detalle_items}</p>
                        <p className="text-zinc-400">
                          Prendas: ${Number(f.subtotal_prendas_cop || 0).toLocaleString("es-CO")} •
                          Domicilio:{" "}
                          <strong
                            className={
                              Number(f.valor_domicilio_cop || 0) === 0
                                ? "text-emerald-400"
                                : "text-zinc-200"
                            }
                          >
                            {Number(f.valor_domicilio_cop || 0) === 0
                              ? "GRATIS"
                              : `$${Number(f.valor_domicilio_cop).toLocaleString("es-CO")}`}
                          </strong>
                        </p>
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

                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3 shrink-0"
                      >
                        <div className="lg:text-right space-y-1">
                          <span className="text-lg font-black text-purple-400 block">
                            ${f.total_pagado_cop.toLocaleString("es-CO")} COP
                          </span>
                          {f.comprobante_url ? (
                            <a
                              href={resolverUrlMedia(f.comprobante_url)}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] text-sky-400 underline font-bold block"
                            >
                              📎 Ver Comprobante Adjunto
                            </a>
                          ) : (
                            <label className="cursor-pointer text-[11px] text-amber-300 hover:text-amber-200 underline font-bold block">
                              + Adjuntar Comprobante
                              <input
                                type="file"
                                accept="*/*"
                                disabled={subiendoCompPedido}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) adjuntarComprobanteAPedidoExistente(f, file);
                                }}
                                className="hidden"
                              />
                            </label>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => abrirModalPedido(f)}
                            className="bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 font-extrabold uppercase px-3 py-2 rounded-lg transition"
                          >
                            🔍 Detalle / Guía
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              imprimirFacturaPDF(f, cliMatch?.email || f.cliente_correo || "")
                            }
                            className="bg-purple-600/25 hover:bg-purple-600 border border-purple-500/40 text-purple-200 hover:text-white font-extrabold uppercase px-3 py-2 rounded-lg transition"
                          >
                            📄 PDF
                          </button>

                          {f.estado_pago !== "ANULADA" && (
                            <>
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
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* VENTA ASISTIDA WHATSAPP / POS (FORMATO EXACTO INTERFAZ CLIENTE + GUARDADO SUPABASE) */}
        {tabActiva === "venta_asistida" && (
          <form
            onSubmit={registrarVentaAsistida}
            className="bg-[#121216] border border-purple-500/40 rounded-2xl p-5 sm:p-8 max-w-3xl mx-auto space-y-5"
          >
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-purple-400">
                Despacho directo desde Bogotá D.C. • Asesor: {usuarioActual.nombre}
              </span>
              <h2 className="text-xl font-black uppercase mt-1">
                🛍️ Despacho y Pago Seguro (Venta WhatsApp)
              </h2>
            </div>

            {clientesLista.length > 0 && (
              <div className="bg-purple-950/30 border border-purple-500/30 rounded-xl p-3.5 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-purple-300">
                    👤 Buscar cliente registrado (por nombre, WhatsApp o correo):
                  </span>
                  <span className="text-[10px] text-zinc-400">
                    {clientesSugeridosVenta.length} coincidencia(s)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="🔍 Escribe nombre, celular o correo..."
                    value={busquedaClienteVenta}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBusquedaClienteVenta(val);
                      const q = val.trim().toLowerCase();
                      if (q.length >= 4) {
                        const exacto = clientesLista.find(
                          (c) =>
                            c.nombre.toLowerCase() === q ||
                            normalizarTelefono(c.whatsapp) === normalizarTelefono(val) ||
                            (c.email && c.email.toLowerCase() === q)
                        );
                        if (exacto) {
                          setVClienteNombre(exacto.nombre);
                          setVClienteWa(exacto.whatsapp);
                          setVClienteEmail(exacto.email || "");
                          if (exacto.pais && UBICACIONES_DISPONIBLES[exacto.pais]) {
                            setVPais(exacto.pais);
                          }
                          if (exacto.departamento) setVDepto(exacto.departamento);
                          if (exacto.ciudad) setVCiudad(exacto.ciudad);
                          if (exacto.direccion) setVDireccion(exacto.direccion);
                        }
                      }
                    }}
                    className="bg-zinc-900 border border-zinc-700 focus:border-purple-500 rounded-lg px-3 py-2 text-xs"
                  />

                  <select
                    value=""
                    onChange={(e) => {
                      const cli = clientesLista.find((c) => c.id === e.target.value);
                      if (cli) {
                        setVClienteNombre(cli.nombre);
                        setVClienteWa(cli.whatsapp);
                        setVClienteEmail(cli.email || "");
                        if (cli.pais && UBICACIONES_DISPONIBLES[cli.pais]) setVPais(cli.pais);
                        if (cli.departamento) setVDepto(cli.departamento);
                        if (cli.ciudad) setVCiudad(cli.ciudad);
                        if (cli.direccion) setVDireccion(cli.direccion);
                        mostrarAviso(`👤 Formulario autocompletado con ${cli.nombre}.`);
                      }
                    }}
                    className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs"
                  >
                    <option value="">
                      -- Seleccionar cliente ({clientesSugeridosVenta.length}) --
                    </option>
                    {clientesSugeridosVenta.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre} • {c.whatsapp}
                        {c.email ? ` • ${c.email}` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 space-y-3">
              <label className="text-xs font-extrabold uppercase text-purple-300 block">
                1. Seleccionar prendas del pedido:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <select
                  value={selProdId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setSelProdId(pid);
                    const p = productos.find((x) => x.id === pid);
                    if (p) {
                      setSelColor(p.colores?.[0] || "Negro Carbón");
                      setSelTalla(Object.keys(p.tallas_stock)[0] || "M");
                    }
                  }}
                  className={`${
                    coloresProdVenta.length > 0 ? "sm:col-span-4" : "sm:col-span-6"
                  } bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs`}
                >
                  {productos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre} (${(p.precio_descuento ?? p.precio).toLocaleString("es-CO")})
                    </option>
                  ))}
                </select>

                {coloresProdVenta.length > 0 && (
                  <select
                    value={selColor}
                    onChange={(e) => setSelColor(e.target.value)}
                    className="sm:col-span-3 bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-2 text-xs"
                  >
                    {coloresProdVenta.map((col) => (
                      <option key={col} value={col}>
                        {col}
                      </option>
                    ))}
                  </select>
                )}

                <select
                  value={selTalla}
                  onChange={(e) => setSelTalla(e.target.value)}
                  className={`${
                    coloresProdVenta.length > 0 ? "sm:col-span-2" : "sm:col-span-3"
                  } bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-2 text-xs`}
                >
                  {Object.entries(tallasDisponiblesVenta).map(([t, st]) => (
                    <option key={t} value={t}>
                      {t} ({st})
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
                    const unit = p ? (p.precio_descuento ?? p.precio) : 0;
                    return (
                      <div
                        key={idx}
                        className="flex justify-between items-center bg-zinc-900 px-3 py-2 rounded-lg"
                      >
                        <span>
                          <strong>{p?.nombre}</strong>
                          {it.color ? ` [${it.color}]` : ""} • Talla {it.talla} x{it.cantidad}{" "}
                          <span className="text-purple-400 font-bold">
                            (${(unit * it.cantidad).toLocaleString("es-CO")})
                          </span>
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

            {/* BLOQUE DATOS DE ENVÍO CON SELECTORES IGUAL QUE INTERFAZ CLIENTE */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  placeholder="WhatsApp (Ej: 3113489347)"
                  value={vClienteWa}
                  onChange={(e) => setVClienteWa(e.target.value)}
                  className="bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs"
                />
                <input
                  required
                  placeholder="Nombre completo del cliente"
                  value={vClienteNombre}
                  onChange={(e) => setVClienteNombre(e.target.value)}
                  className="bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs"
                />
              </div>

              <input
                type="email"
                placeholder="Correo electrónico para recibo (opcional)"
                value={vClienteEmail}
                onChange={(e) => setVClienteEmail(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs"
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={vPais}
                  onChange={(e) => {
                    const nuevoPais = e.target.value;
                    setVPais(nuevoPais);
                    const primerDepto = Object.keys(UBICACIONES_DISPONIBLES[nuevoPais] || {})[0] || "";
                    setVDepto(primerDepto);
                    const primeraCiudad =
                      UBICACIONES_DISPONIBLES[nuevoPais]?.[primerDepto]?.[0] || "";
                    setVCiudad(primeraCiudad);
                  }}
                  className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2.5 text-xs font-bold"
                >
                  {Object.keys(UBICACIONES_DISPONIBLES).map((pais) => (
                    <option key={pais} value={pais}>
                      {pais}
                    </option>
                  ))}
                </select>

                <select
                  value={vDepto}
                  onChange={(e) => {
                    const nuevoDepto = e.target.value;
                    setVDepto(nuevoDepto);
                    const primeraCiudad =
                      UBICACIONES_DISPONIBLES[vPais]?.[nuevoDepto]?.[0] || nuevoDepto;
                    setVCiudad(primeraCiudad);
                  }}
                  className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2.5 text-xs font-bold"
                >
                  {departamentosDisponiblesVenta.map((dep) => (
                    <option key={dep} value={dep}>
                      {dep}
                    </option>
                  ))}
                </select>

                <select
                  value={vCiudad}
                  onChange={(e) => setVCiudad(e.target.value)}
                  className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2.5 text-xs font-bold"
                >
                  {ciudadesDisponiblesVenta.map((ciu) => (
                    <option key={ciu} value={ciu}>
                      {ciu}
                    </option>
                  ))}
                </select>
              </div>

              <input
                required
                placeholder="Dirección completa (Calle/Carrera, Barrio, Apto)"
                value={vDireccion}
                onChange={(e) => setVDireccion(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={vTipoEntrega}
                  onChange={(e) => setVTipoEntrega(e.target.value)}
                  className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2.5 text-xs"
                >
                  <option value="Estándar Programado">🚚 Estándar (Desde Bogotá)</option>
                  <option value="Express Hoy Mismo">⚡ Express Hoy Mismo</option>
                </select>
                <input
                  value={vFechaEntrega}
                  onChange={(e) => setVFechaEntrega(e.target.value)}
                  placeholder="Franja de entrega"
                  className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2.5 text-xs"
                />
              </div>

              <select
                value={vMetodoPago}
                onChange={(e) => setVMetodoPago(e.target.value)}
                className="w-full bg-zinc-900 border border-purple-500/60 rounded-xl px-3.5 py-2.5 text-xs font-bold"
              >
                <option value="TRANSFERENCIA_RECIBIDA">📲 Transferencia Nequi / Bancolombia</option>
                <option value="WOMPI">💳 Pasarela Segura Wompi (PSE, Nequi, Tarjetas)</option>
                <option value="CONTRAENTREGA">💵 Pago Contraentrega</option>
              </select>
            </div>

            {/* RESUMEN EN VIVO IDENTICO A LA INTERFAZ DEL CLIENTE */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between pb-1 border-b border-zinc-800/70">
                <span className="text-[10px] font-black uppercase text-purple-400">
                  Resumen de Facturación
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-zinc-400">Editar domicilio COP:</span>
                  <input
                    type="number"
                    min={0}
                    placeholder={String(domicilioSugeridoVenta)}
                    value={vDomicilioManual}
                    onChange={(e) => setVDomicilioManual(e.target.value)}
                    className="w-24 bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-right font-bold"
                  />
                </div>
              </div>

              <div className="flex justify-between text-zinc-300">
                <span>Subtotal prendas ({totalPrendasVenta} unid.):</span>
                <span className="font-bold">
                  ${subtotalPrendasVenta.toLocaleString("es-CO")} COP
                </span>
              </div>

              {descuentoCalculadoVenta > 0 && (
                <div className="flex justify-between text-emerald-400 font-bold">
                  <span>Descuento Combo / Promo:</span>
                  <span>-${descuentoCalculadoVenta.toLocaleString("es-CO")} COP</span>
                </div>
              )}

              <div className="flex justify-between text-zinc-300">
                <span>
                  Domicilio (
                  {vPais !== "Colombia"
                    ? `Envío Internacional ${vPais}`
                    : vCiudad.toLowerCase().includes("bogot")
                    ? `1 a 2 días hábiles (${vCiudad})`
                    : `2 a 4 días hábiles (${vCiudad})`}
                  ):
                </span>
                <span
                  className={
                    domicilioFinalVenta === 0
                      ? "text-emerald-400 font-black"
                      : "text-purple-400 font-black"
                  }
                >
                  {domicilioFinalVenta === 0
                    ? "GRATIS ($0 COP)"
                    : `$${domicilioFinalVenta.toLocaleString("es-CO")} COP`}
                </span>
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-zinc-800 text-sm font-black">
                <span className="uppercase">TOTAL A PAGAR:</span>
                <span className="text-lg text-purple-400">
                  ${totalFinalVenta.toLocaleString("es-CO")} COP
                </span>
              </div>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <span className="font-bold text-zinc-300 block">
                  📎 Adjuntar comprobante de pago (opcional o desde Pedidos):
                </span>
                {vComprobanteUrl && (
                  <a
                    href={resolverUrlMedia(vComprobanteUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-400 text-[11px] underline font-bold"
                  >
                    ✓ {vComprobanteNombre || "Comprobante guardado en Supabase"}
                  </a>
                )}
              </div>
              <input
                type="file"
                accept="*/*"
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
              disabled={subiendoComprobante}
              className="w-full bg-purple-600 hover:bg-purple-500 text-white font-extrabold uppercase py-3.5 rounded-xl text-xs shadow-lg shadow-purple-700/30"
            >
              Generar factura
            </button>
          </form>
        )}

        {/* MÓDULO DE CLIENTES Y FIDELIZACIÓN CON EDICIÓN */}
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
                      onClick={() => setClienteEditandoModal(c)}
                      className="cursor-pointer bg-[#121216] hover:bg-[#17171d] border border-zinc-800 hover:border-purple-500/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition"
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
                            onClick={(e) => e.stopPropagation()}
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

                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-zinc-800"
                      >
                        <div className="sm:text-right">
                          <span className="text-base font-black text-purple-400 block">
                            {c.totalCompras} {c.totalCompras === 1 ? "compra" : "compras"}
                          </span>
                          <span className="text-[11px] font-bold text-emerald-400 block">
                            ${c.totalInvertido.toLocaleString("es-CO")} COP ({c.totalPrendas}{" "}
                            prendas)
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => setClienteEditandoModal(c)}
                            className="bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 font-extrabold uppercase px-2.5 py-1.5 rounded-lg text-[10px] transition"
                          >
                            ✏️ Editar
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setVClienteNombre(c.nombre);
                              setVClienteWa(c.whatsapp);
                              setVClienteEmail(c.email || "");
                              if (c.pais && UBICACIONES_DISPONIBLES[c.pais]) setVPais(c.pais);
                              if (c.departamento) setVDepto(c.departamento);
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

        {/* CATÁLOGO ADMIN */}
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

                {coloresForm.some((c) => !CATALOGO_COLORES.some((base) => base.nombre === c)) && (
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

              {/* Matriz Color x Talla */}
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
                const matrizOrigen = p.colores_stock || p.stock_por_color_talla;
                const matrizProd =
                  matrizEditando[p.id] ||
                  construirMatrizInicial(coloresProd, stockMapProd, matrizOrigen);
                const totalStockProd =
                  matrizEditando[p.id] || matrizOrigen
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
                          {subiendoExtraProdId === p.id ? "⏳ Subiendo..." : "+ Añadir más fotos"}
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
                                colores_stock: matrizProd,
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

        {/* EQUIPO STAFF CON CARGOS PERSONALIZADOS Y ASCENSOS SIN PERDER TRAYECTORIA */}
        {tabActiva === "staff" && esAdmin && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={crearUsuarioStaff}
              className="lg:col-span-5 bg-[#121216] border border-purple-500/40 rounded-2xl p-6 space-y-4 text-xs"
            >
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-purple-400">
                  Control de Accesos y Cargos
                </span>
                <h2 className="text-lg font-black uppercase mt-0.5">
                  ➕ Agregar Integrante al Equipo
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
                <label className="text-zinc-400 font-bold block mb-1">
                  Cargo personalizado (Ej: Asesor Senior, Líder Comercial, Bodega):
                </label>
                <input
                  required
                  placeholder="Escribe el cargo exacto..."
                  value={staffCargo}
                  onChange={(e) => setStaffCargo(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5"
                />
              </div>

              <div>
                <label className="text-zinc-400 font-bold block mb-1">
                  Nivel de permisos en plataforma:
                </label>
                <select
                  value={staffRol}
                  onChange={(e) => setStaffRol(e.target.value as "VENDEDOR" | "ADMIN")}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2.5 font-bold"
                >
                  <option value="VENDEDOR">
                    🛍️ PERMISOS VENDEDOR (Ventas WhatsApp, Clientes, Pedidos y Mis Ventas)
                  </option>
                  <option value="ADMIN">
                    👑 PERMISOS ADMINISTRADOR (Acceso Total, Catálogo, Dashboard y Equipo)
                  </option>
                </select>
              </div>

              <div>
                <label className="text-zinc-400 font-bold block mb-1">
                  Clave / Token de acceso personal:
                </label>
                <input
                  required
                  placeholder="Ej: VENDEDOR-LAURA-2026"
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
              {staffLista.map((u) => {
                const ventasAsesor = pedidos.filter(
                  (f) =>
                    f.estado_pago !== "ANULADA" &&
                    f.vendedor_nombre.trim().toLowerCase() === u.nombre.trim().toLowerCase()
                );
                const totalVentasAsesor = ventasAsesor.reduce(
                  (acc, f) => acc + Number(f.total_pagado_cop || 0),
                  0
                );

                return (
                  <div
                    key={u.id}
                    className="bg-[#121216] border border-zinc-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded font-black text-[10px] uppercase ${
                            u.rol === "ADMIN"
                              ? "bg-purple-600 text-white"
                              : "bg-emerald-600/20 text-emerald-300 border border-emerald-500/40"
                          }`}
                        >
                          {u.rol === "ADMIN" ? "👑 PERMISOS ADMIN" : "🛍️ PERMISOS VENDEDOR"}
                        </span>
                        <span className="bg-zinc-900 border border-zinc-700 text-purple-300 px-2 py-0.5 rounded text-[10px] font-bold">
                          {u.cargo ||
                            (u.rol === "ADMIN" ? "Administrador General" : "Asesor Comercial")}
                        </span>
                        <span className="text-zinc-500 font-mono">{u.id}</span>
                      </div>
                      <h3 className="text-sm font-black">{u.nombre}</h3>
                      <p className="text-zinc-400 font-mono">
                        Clave: <strong className="text-zinc-200">{u.token_acceso}</strong>
                      </p>
                      <p className="text-[11px] text-emerald-400 font-bold">
                        📈 Trayectoria acumulada: {ventasAsesor.length} venta(s) • $
                        {totalVentasAsesor.toLocaleString("es-CO")} COP
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setStaffEditandoModal({
                            ...u,
                            cargo:
                              u.cargo ||
                              (u.rol === "ADMIN" ? "Administrador General" : "Asesor Comercial"),
                          })
                        }
                        className="bg-purple-600/20 hover:bg-purple-600 border border-purple-500/40 text-purple-200 hover:text-white font-extrabold uppercase px-3 py-2 rounded-lg transition"
                      >
                        🚀 Ascender / Editar Cargo
                      </button>

                      {u.id !== "STF-001" && (
                        <button
                          onClick={() => eliminarUsuarioStaff(u.id, u.nombre)}
                          className="bg-rose-600/20 hover:bg-rose-600 border border-rose-500/40 text-rose-200 hover:text-white font-extrabold uppercase px-3 py-2 rounded-lg transition"
                        >
                          Eliminar
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* POSTULACIONES CVS (SIN BOTÓN CSV DE CANDIDATOS) */}
        {tabActiva === "postulaciones" && esAdmin && (
          <div className="space-y-4 text-xs">
            <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black uppercase text-purple-400">
                  💼 Base de Candidatos ({postulaciones.length})
                </h2>
                <p className="text-zinc-400 text-[11px]">
                  Hojas de vida recibidas desde la sección Trabaja con Nosotros.
                </p>
              </div>
            </div>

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

      {/* MODAL FLOTANTE DETALLE DE VENTA + LOGÍSTICA (DESPACHADO / EN CAMINO CON GUÍA) + COMPROBANTE + PDF */}
      {pedidoSeleccionadoModal && (
        <div
          onClick={() => setPedidoSeleccionadoModal(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#141418] border border-purple-500/50 rounded-2xl max-w-2xl w-full p-6 space-y-5 text-xs shadow-2xl my-auto"
          >
            <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="bg-purple-600 text-white font-black px-2.5 py-0.5 rounded text-sm">
                    {pedidoSeleccionadoModal.numero_factura}
                  </span>
                  <span className="text-zinc-400">{pedidoSeleccionadoModal.fecha_emision}</span>
                  <span
                    className={`font-black px-2 py-0.5 rounded ${
                      pedidoSeleccionadoModal.estado_pago === "ANULADA"
                        ? "bg-rose-600/30 text-rose-300"
                        : pedidoSeleccionadoModal.estado_pago.includes("PENDIENTE")
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-emerald-600/20 text-emerald-300"
                    }`}
                  >
                    {pedidoSeleccionadoModal.estado_pago}
                  </span>
                  <span
                    className={`font-black px-2 py-0.5 rounded ${
                      obtenerTextoEstadoLogistico(pedidoSeleccionadoModal).clase
                    }`}
                  >
                    {obtenerTextoEstadoLogistico(pedidoSeleccionadoModal).etiqueta}
                  </span>
                </div>
                <h3 className="text-lg font-black uppercase mt-1.5">
                  Detalle Completo de la Venta
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPedidoSeleccionadoModal(null)}
                className="bg-zinc-800 hover:bg-zinc-700 w-8 h-8 rounded-lg font-black"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-1">
                <span className="text-[10px] font-black uppercase text-purple-400 block">
                  👤 Información del Cliente
                </span>
                <p className="font-bold text-sm">{pedidoSeleccionadoModal.cliente_nombre}</p>
                <p className="text-zinc-300">
                  📱 WhatsApp: {pedidoSeleccionadoModal.cliente_whatsapp}
                </p>
                {pedidoSeleccionadoModal.cliente_correo && (
                  <p className="text-zinc-300">
                    ✉️ Correo: {pedidoSeleccionadoModal.cliente_correo}
                  </p>
                )}
                <p className="text-zinc-400">
                  📍 {pedidoSeleccionadoModal.ciudad}, {pedidoSeleccionadoModal.departamento} (
                  {pedidoSeleccionadoModal.pais})
                </p>
                <p className="text-zinc-400">🏠 {pedidoSeleccionadoModal.direccion_envio}</p>
              </div>

              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-1">
                <span className="text-[10px] font-black uppercase text-purple-400 block">
                  🚚 Logística y Canal
                </span>
                <p className="text-zinc-300">
                  <strong>Asesor:</strong> {pedidoSeleccionadoModal.vendedor_nombre}
                </p>
                <p className="text-zinc-300">
                  <strong>Canal:</strong> {pedidoSeleccionadoModal.canal_venta}
                </p>
                <p className="text-zinc-300">
                  <strong>Método Pago:</strong> {pedidoSeleccionadoModal.metodo_pago}
                </p>
                <p className="text-zinc-300">
                  <strong>Entrega:</strong> {pedidoSeleccionadoModal.tipo_entrega}
                </p>
                <p className="text-zinc-400">
                  <strong>Programación:</strong> {pedidoSeleccionadoModal.fecha_entrega_programada}
                </p>
                {pedidoSeleccionadoModal.numero_guia && (
                  <p className="text-amber-300 font-bold pt-1">
                    📦 {pedidoSeleccionadoModal.transportadora || "Transportadora"} • Guía #
                    {pedidoSeleccionadoModal.numero_guia}
                  </p>
                )}
              </div>
            </div>

            {/* CONTROL LOGÍSTICO Y COMPROBANTE DENTRO DEL MODAL */}
            {pedidoSeleccionadoModal.estado_pago !== "ANULADA" && (
              <div className="bg-zinc-950 border border-amber-500/30 rounded-xl p-3.5 space-y-3">
                <span className="text-[10px] font-black uppercase text-amber-300 block">
                  🚚 Gestión de Despacho, Transportadora y Guía
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <select
                    value={guiaModalTransportadora}
                    onChange={(e) => setGuiaModalTransportadora(e.target.value)}
                    className="sm:col-span-4 bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-2 text-xs font-bold"
                  >
                    <option value="Interrapidísimo">Interrapidísimo</option>
                    <option value="Servientrega">Servientrega</option>
                    <option value="Coordinadora">Coordinadora</option>
                    <option value="Envía">Envía</option>
                    <option value="TCC">TCC</option>
                    <option value="Domiciliario Propio Bogotá">Domiciliario Propio Bogotá</option>
                    <option value="DHL / FedEx Internacional">DHL / FedEx Internacional</option>
                  </select>

                  <input
                    type="text"
                    placeholder="Número de guía / rastreo..."
                    value={guiaModalNumero}
                    onChange={(e) => setGuiaModalNumero(e.target.value)}
                    className="sm:col-span-4 bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs font-mono"
                  />

                  <button
                    type="button"
                    onClick={() => guardarGuiaEnCaminoPedido(pedidoSeleccionadoModal)}
                    className="sm:col-span-4 bg-amber-500 hover:bg-amber-400 text-black font-extrabold uppercase px-3 py-2 rounded-lg text-[11px] transition"
                  >
                    🚚 En Camino / Guardar Guía
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
                  <div className="flex flex-wrap items-center gap-2">
                    {!pedidoSeleccionadoModal.despachado && (
                      <button
                        type="button"
                        onClick={() => despacharPedido(pedidoSeleccionadoModal.numero_factura)}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold uppercase px-3 py-1.5 rounded-lg text-[11px]"
                      >
                        ✓ Marcar Despachado
                      </button>
                    )}

                    <label className="cursor-pointer bg-sky-600/20 hover:bg-sky-600 border border-sky-500/40 text-sky-300 hover:text-white font-extrabold uppercase px-3 py-1.5 rounded-lg text-[11px] transition">
                      {subiendoCompPedido
                        ? "⏳ Subiendo comprobante..."
                        : pedidoSeleccionadoModal.comprobante_url
                        ? "🔄 Reemplazar Comprobante"
                        : "📎 Subir Comprobante de Pago"}
                      <input
                        type="file"
                        accept="*/*"
                        disabled={subiendoCompPedido}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) adjuntarComprobanteAPedidoExistente(pedidoSeleccionadoModal, file);
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={() => setFacturaAnularModal(pedidoSeleccionadoModal.numero_factura)}
                    className="bg-rose-600/20 hover:bg-rose-600 border border-rose-500/40 text-rose-300 hover:text-white font-extrabold uppercase px-3 py-1.5 rounded-lg text-[11px] transition"
                  >
                    ❌ Anular Venta
                  </button>
                </div>
              </div>
            )}

            {pedidoSeleccionadoModal.motivo_anulacion && (
              <div className="bg-rose-950/40 border border-rose-500/40 rounded-xl p-3 text-rose-200">
                <strong>Factura Anulada ({pedidoSeleccionadoModal.anulado_por}):</strong>{" "}
                {pedidoSeleccionadoModal.motivo_anulacion}
              </div>
            )}

            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-2">
              <span className="text-[10px] font-black uppercase text-purple-400 block">
                🛍️ Prendas Facturadas
              </span>
              {Array.isArray(pedidoSeleccionadoModal.items) &&
              pedidoSeleccionadoModal.items.length > 0 ? (
                <div className="space-y-1.5">
                  {pedidoSeleccionadoModal.items.map((it, idx) => (
                    <div
                      key={idx}
                      className="flex justify-between items-center bg-zinc-900 px-3 py-2 rounded-lg"
                    >
                      <div>
                        <strong className="text-white">{it.nombre}</strong>
                        <span className="text-zinc-400 block text-[11px]">
                          Talla: {it.talla} {it.color ? `• Color: ${it.color}` : ""} • Cant:{" "}
                          {it.cantidad} x ${Number(it.precio_unitario || 0).toLocaleString("es-CO")}
                        </span>
                      </div>
                      <span className="font-black text-purple-300">
                        $
                        {(
                          Number(it.precio_unitario || 0) * Number(it.cantidad || 1)
                        ).toLocaleString("es-CO")}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-zinc-200">{pedidoSeleccionadoModal.detalle_items}</p>
              )}
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-1.5">
              <div className="flex justify-between text-zinc-400">
                <span>Subtotal Prendas:</span>
                <span>
                  ${Number(pedidoSeleccionadoModal.subtotal_prendas_cop || 0).toLocaleString("es-CO")}{" "}
                  COP
                </span>
              </div>
              {Number(pedidoSeleccionadoModal.descuento_aplicado_cop || 0) > 0 && (
                <div className="flex justify-between text-emerald-400 font-bold">
                  <span>Descuento Aplicado:</span>
                  <span>
                    -$
                    {Number(pedidoSeleccionadoModal.descuento_aplicado_cop).toLocaleString("es-CO")}{" "}
                    COP
                  </span>
                </div>
              )}
              <div className="flex justify-between text-zinc-300">
                <span>Tarifa Domicilio:</span>
                <span className="font-bold">
                  {Number(pedidoSeleccionadoModal.valor_domicilio_cop || 0) === 0
                    ? "GRATIS ($0 COP)"
                    : `$${Number(pedidoSeleccionadoModal.valor_domicilio_cop).toLocaleString("es-CO")} COP`}
                </span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-zinc-800 text-sm font-black">
                <span>TOTAL FACTURA:</span>
                <span className="text-lg text-purple-400">
                  ${Number(pedidoSeleccionadoModal.total_pagado_cop || 0).toLocaleString("es-CO")}{" "}
                  COP
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div>
                {pedidoSeleccionadoModal.comprobante_url && (
                  <a
                    href={resolverUrlMedia(pedidoSeleccionadoModal.comprobante_url)}
                    target="_blank"
                    rel="noreferrer"
                    className="bg-sky-600/20 hover:bg-sky-600 border border-sky-500/40 text-sky-300 hover:text-white font-extrabold uppercase px-3 py-2 rounded-lg inline-block transition"
                  >
                    📎 Ver Comprobante Adjunto
                  </a>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  const cliMatch = clientesLista.find(
                    (c) =>
                      normalizarTelefono(c.whatsapp) ===
                      normalizarTelefono(pedidoSeleccionadoModal.cliente_whatsapp)
                  );
                  imprimirFacturaPDF(
                    pedidoSeleccionadoModal,
                    cliMatch?.email || pedidoSeleccionadoModal.cliente_correo || ""
                  );
                }}
                className="bg-purple-600 hover:bg-purple-500 text-white font-extrabold uppercase px-4 py-2 rounded-lg"
              >
                📄 Descargar Factura PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDITAR DATOS DEL CLIENTE */}
      {clienteEditandoModal && (
        <div
          onClick={() => setClienteEditandoModal(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={guardarEdicionCliente}
            className="bg-[#141418] border border-purple-500/50 rounded-2xl max-w-md w-full p-6 space-y-3.5 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase text-purple-400">
                  Ficha CRM • {clienteEditandoModal.id}
                </span>
                <h3 className="text-base font-black uppercase">✏️ Editar Información Cliente</h3>
              </div>
              <button
                type="button"
                onClick={() => setClienteEditandoModal(null)}
                className="bg-zinc-800 w-7 h-7 rounded-lg font-black"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="text-zinc-400 font-bold block mb-1">Nombre completo:</label>
              <input
                required
                value={clienteEditandoModal.nombre}
                onChange={(e) =>
                  setClienteEditandoModal({ ...clienteEditandoModal, nombre: e.target.value })
                }
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-zinc-400 font-bold block mb-1">WhatsApp / Celular:</label>
                <input
                  required
                  value={clienteEditandoModal.whatsapp}
                  onChange={(e) =>
                    setClienteEditandoModal({ ...clienteEditandoModal, whatsapp: e.target.value })
                  }
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="text-zinc-400 font-bold block mb-1">Talla habitual:</label>
                <input
                  value={clienteEditandoModal.talla_preferida}
                  onChange={(e) =>
                    setClienteEditandoModal({
                      ...clienteEditandoModal,
                      talla_preferida: e.target.value.toUpperCase(),
                    })
                  }
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
                />
              </div>
            </div>

            <div>
              <label className="text-zinc-400 font-bold block mb-1">Correo electrónico:</label>
              <input
                type="email"
                value={clienteEditandoModal.email || ""}
                onChange={(e) =>
                  setClienteEditandoModal({ ...clienteEditandoModal, email: e.target.value })
                }
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
              />
            </div>

            <div>
              <label className="text-zinc-400 font-bold block mb-1">Ciudad:</label>
              <input
                value={clienteEditandoModal.ciudad}
                onChange={(e) =>
                  setClienteEditandoModal({ ...clienteEditandoModal, ciudad: e.target.value })
                }
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
              />
            </div>

            <div>
              <label className="text-zinc-400 font-bold block mb-1">Dirección de entrega:</label>
              <input
                value={clienteEditandoModal.direccion || ""}
                onChange={(e) =>
                  setClienteEditandoModal({ ...clienteEditandoModal, direccion: e.target.value })
                }
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
              />
            </div>

            <div>
              <label className="text-zinc-400 font-bold block mb-1">Notas y preferencias:</label>
              <textarea
                rows={2}
                value={clienteEditandoModal.notas || ""}
                onChange={(e) =>
                  setClienteEditandoModal({ ...clienteEditandoModal, notas: e.target.value })
                }
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
              />
            </div>

            <div className="flex gap-2 justify-end pt-2">
              <button
                type="button"
                onClick={() => setClienteEditandoModal(null)}
                className="bg-zinc-800 px-4 py-2 rounded-lg font-bold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardandoCliente}
                className="bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded-lg font-extrabold uppercase"
              >
                {guardandoCliente ? "Guardando..." : "Guardar Cambios"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL ASCENSO / EDICIÓN DE CARGO EQUIPO STAFF */}
      {staffEditandoModal && (
        <div
          onClick={() => setStaffEditandoModal(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={guardarAscensoOEdicionStaff}
            className="bg-[#141418] border border-purple-500/50 rounded-2xl max-w-md w-full p-6 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase text-purple-400">
                  Gestión de Talento • {staffEditandoModal.id}
                </span>
                <h3 className="text-base font-black uppercase">🚀 Ascender o Editar Cargo</h3>
              </div>
              <button
                type="button"
                onClick={() => setStaffEditandoModal(null)}
                className="bg-zinc-800 w-7 h-7 rounded-lg font-black"
              >
                ✕
              </button>
            </div>

            <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-xl p-3 text-[11px] text-emerald-200">
              ✅ Al cambiar el cargo o ascender a <strong>{staffEditandoModal.nombre}</strong>,
              todas sus facturas y trayectoria comercial permanecen vinculadas intactas.
            </div>

            <div>
              <label className="text-zinc-400 font-bold block mb-1">Nombre del integrante:</label>
              <input
                required
                value={staffEditandoModal.nombre}
                onChange={(e) =>
                  setStaffEditandoModal({ ...staffEditandoModal, nombre: e.target.value })
                }
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 font-bold"
              />
            </div>

            <div>
              <label className="text-zinc-400 font-bold block mb-1">
                Nuevo Cargo / Título (Ej: Supervisor de Tienda, Gerente Comercial):
              </label>
              <input
                required
                value={staffEditandoModal.cargo || ""}
                onChange={(e) =>
                  setStaffEditandoModal({ ...staffEditandoModal, cargo: e.target.value })
                }
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2"
              />
            </div>

            <div>
              <label className="text-zinc-400 font-bold block mb-1">
                Nivel de permisos en el sistema:
              </label>
              <select
                value={staffEditandoModal.rol}
                onChange={(e) =>
                  setStaffEditandoModal({ ...staffEditandoModal, rol: e.target.value })
                }
                className="w-full bg-zinc-900 border border-purple-500/50 rounded-lg px-3 py-2 font-bold"
              >
                <option value="VENDEDOR">🛍️ VENDEDOR (Ventas, Clientes y Pedidos)</option>
                <option value="ADMIN">👑 ADMINISTRADOR (Acceso Total al Sistema)</option>
              </select>
            </div>

            <div>
              <label className="text-zinc-400 font-bold block mb-1">Token de acceso:</label>
              <input
                required
                value={staffEditandoModal.token_acceso}
                onChange={(e) =>
                  setStaffEditandoModal({ ...staffEditandoModal, token_acceso: e.target.value })
                }
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 font-mono"
              />
            </div>

            <div className="flex gap-2 justify-end pt-2">
              <button
                type="button"
                onClick={() => setStaffEditandoModal(null)}
                className="bg-zinc-800 px-4 py-2 rounded-lg font-bold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded-lg font-extrabold uppercase"
              >
                Confirmar Actualización
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL ANULACIÓN */}
      {facturaAnularModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={confirmarAnulacionFactura}
            className="bg-[#141418] border border-rose-500/50 rounded-2xl max-w-md w-full p-6 space-y-4 text-xs"
          >
            <h3 className="text-base font-black uppercase text-rose-400">
              ❌ Anular Factura {facturaAnularModal}
            </h3>
            <p className="text-zinc-400">
              Al anular la factura, el inventario de las prendas se reintegrará automáticamente.
            </p>
            <textarea
              required
              rows={3}
              placeholder="Escribe el motivo obligatorio de anulación..."
              value={motivoAnulacion}
              onChange={(e) => setMotivoAnulacion(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-xl p-3"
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
                className="bg-rose-600 hover:bg-rose-500 text-white px-4 py-2 rounded-lg font-extrabold uppercase"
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