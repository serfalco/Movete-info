// Worker de movete.info.
// Todo el sitio son archivos estáticos (los sirve Cloudflare sin pasar por acá).
// Este código solo atiende lo que no es un archivo:
//   POST /api/sumar           -> guarda un evento cargado desde /sumar/
//   GET  /api/comunidad.csv   -> lista los eventos futuros; la lee movete-scraper
//   POST /api/m               -> suma 1 a un contador de uso o de visitas (ver medir())
// Los eventos se guardan en la base D1 "movete-comunidad" (binding DB).

import { buscarRepetido } from "./repetidos.js";
// Lo que ya está en la agenda; lo escribe movete-scraper en cada pasada y
// viaja adentro del Worker con cada publicación.
import agenda from "../data/scraper-cache/_agenda.json";

const CATEGORIAS = new Set([
  "teatro", "musica", "stand-up", "danza", "infantil",
  "humor", "impro", "taller", "a-plasticas", "otros",
]);
const LOCALIDADES = new Set([
  "La Plata", "City Bell", "Gonnet", "Villa Elisa", "Tolosa", "Ringuelet",
  "Los Hornos", "Berisso", "Ensenada",
]);
const MAX_POR_DIA = 8;        // cargas por persona (IP) cada 24 h
const DIAS_ADELANTE = 180;    // no se aceptan fechas más lejanas

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/sumar") {
      if (request.method !== "POST") return new Response("Método no permitido", { status: 405 });
      return sumar(request, env);
    }
    if (url.pathname === "/api/comunidad.csv") return listarCsv(env);
    if (url.pathname === "/api/resumen") return resumen(url, env);
    if (url.pathname === "/api/m") {
      if (request.method !== "POST") return new Response("Método no permitido", { status: 405 });
      return medir(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};

function limpiar(v, max) {
  return String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

// La página manda el formulario con fetch y espera JSON; sin JavaScript (o si
// lo manda un programa) se redirige como siempre.
function volver(request, error, repetido) {
  if ((request.headers.get("accept") || "").includes("application/json")) {
    return Response.json(error ? { ok: false, error, repetido } : { ok: true },
      { status: error ? 409 : 200, headers: { "cache-control": "no-store" } });
  }
  const destino = new URL(error ? `/sumar/?error=${encodeURIComponent(error)}` : "/sumar/gracias/", request.url);
  return Response.redirect(destino.toString(), 303);
}

async function hashIp(ip) {
  const data = new TextEncoder().encode("movete|" + ip);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(buf)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function hoyAR() {
  // Fecha de hoy en Argentina (UTC-3), como YYYY-MM-DD.
  return new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);
}

async function sumar(request, env) {
  let form;
  try {
    form = await request.formData();
  } catch {
    return volver(request, "formulario");
  }

  // Campo trampa: las personas no lo ven; si viene lleno es un bot. Se le
  // responde "gracias" para que no insista, pero no se guarda nada.
  if (limpiar(form.get("no_completar"), 50)) return volver(request);

  const ev = {
    titulo: limpiar(form.get("titulo"), 120),
    fecha: limpiar(form.get("fecha"), 10),
    hora: limpiar(form.get("hora"), 5),
    lugar: limpiar(form.get("lugar"), 80),
    direccion: limpiar(form.get("direccion"), 100),
    localidad: limpiar(form.get("localidad"), 30),
    categoria: limpiar(form.get("categoria"), 20),
    url: limpiar(form.get("url"), 300),
    contacto: limpiar(form.get("contacto"), 100),
  };

  if (ev.titulo.length < 3 || !ev.lugar) return volver(request, "faltan");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ev.fecha)) return volver(request, "fecha");
  const hoy = hoyAR();
  const tope = new Date(Date.now() + DIAS_ADELANTE * 86400 * 1000).toISOString().slice(0, 10);
  if (ev.fecha < hoy || ev.fecha > tope) return volver(request, "fecha");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(ev.hora)) return volver(request, "hora");
  if (!LOCALIDADES.has(ev.localidad)) ev.localidad = "La Plata";
  if (!CATEGORIAS.has(ev.categoria)) ev.categoria = "";
  if (ev.url) {
    if (!/^https?:\/\//i.test(ev.url)) ev.url = "https://" + ev.url;
    try { new URL(ev.url); } catch { return volver(request, "link"); }
  }
  if (/https?:\/\/|www\./i.test(ev.titulo + " " + ev.lugar)) return volver(request, "faltan");

  const ip = request.headers.get("CF-Connecting-IP") || "";
  const ipHash = await hashIp(ip);
  const { n } = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM eventos WHERE ip_hash = ? AND creado > datetime('now', '-1 day')"
  ).bind(ipHash).first();
  if (n >= MAX_POR_DIA) return volver(request, "limite");

  // Idéntico a uno ya cargado (aunque esté oculto): no se duplica.
  const dup = await env.DB.prepare(
    "SELECT id FROM eventos WHERE lower(titulo) = lower(?) AND fecha = ? AND hora = ? AND lower(lugar) = lower(?)"
  ).bind(ev.titulo, ev.fecha, ev.hora, ev.lugar).first();
  if (dup) return volver(request, "ya_cargado");

  // Parecido a uno de la agenda o a otro cargado acá: se le muestra a la
  // persona, que puede confirmar que es otro.
  if (limpiar(form.get("es_otro"), 5) !== "si") {
    const { results } = await env.DB.prepare(
      "SELECT titulo, fecha, hora, lugar FROM eventos WHERE oculto = 0 AND fecha = ?"
    ).bind(ev.fecha).all();
    const r = buscarRepetido(ev, [...agenda, ...results]);
    if (r) {
      return volver(request, "repetido",
        { titulo: r.titulo, fecha: r.fecha, hora: r.hora, lugar: r.lugar });
    }
  }

  await env.DB.prepare(
    `INSERT INTO eventos (titulo, fecha, hora, lugar, direccion, localidad, categoria, url, contacto, ip_hash)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(ev.titulo, ev.fecha, ev.hora, ev.lugar, ev.direccion, ev.localidad,
         ev.categoria, ev.url, ev.contacto, ipHash).run();

  return volver(request);
}

function celda(v) {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

async function listarCsv(env) {
  const { results } = await env.DB.prepare(
    `SELECT titulo, fecha, hora, lugar, direccion, localidad, categoria, url
     FROM eventos WHERE oculto = 0 AND fecha >= ? ORDER BY fecha, hora`
  ).bind(hoyAR()).all();

  const filas = [["titulo", "fecha", "hora", "lugar", "direccion", "categoria", "url"]];
  for (const r of results) {
    // La localidad va pegada a la dirección: el scraper la usa para
    // confirmar que el evento es del Gran La Plata.
    const dir = [r.direccion, r.localidad].filter(Boolean).join(", ");
    filas.push([r.titulo, r.fecha, r.hora, r.lugar, dir, r.categoria, r.url]);
  }
  const csv = filas.map((f) => f.map(celda).join(",")).join("\n") + "\n";
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  });
}

// ---- Medición de uso ---------------------------------------------------
// Contadores por día, sin cookies, sin IP y sin nada que identifique a nadie:
// solo "qué se usó, cuántas veces". Tabla metricas(dia, tipo, clave, n).
// Sirve para decidir dónde trabajar y para mostrar números a anunciantes.
const TIPOS_METRICA = new Set([
  "busqueda", "busqueda_vacia", "entradas", "plan", "agendar", "whatsapp",
  "mapa", "filtro", "visita", "origen", "llegada", "widget", "sigue", "banner",
  "newsletter", "favoritos", "finde",
]);
// Robots que ejecutan JavaScript (Googlebot, Bing, vistas previas): no cuentan.
const ES_ROBOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp/i;

async function medir(request, env) {
  const vacio = new Response(null, { status: 204 });
  let datos;
  try {
    const texto = await request.text();
    if (texto.length > 500) return vacio;
    datos = JSON.parse(texto);
  } catch {
    return vacio;
  }
  const tipo = limpiar(datos && datos.t, 20);
  if (!TIPOS_METRICA.has(tipo)) return vacio;
  if (ES_ROBOT.test(request.headers.get("user-agent") || "")) return vacio;
  // Hay robots que se hacen pasar por un Chrome común en el user-agent, pero
  // sec-ch-ua los delata ("HeadlessChrome"). Uno sumó unas 90 visitas falsas
  // entre el 19 y el 22/12/2026.
  if (/headless/i.test(request.headers.get("sec-ch-ua") || "")) return vacio;
  const clave = limpiar(datos.k, 80).toLowerCase();
  const sql = `INSERT INTO metricas (dia, tipo, clave, n) VALUES (?1, ?2, ?3, 1)
               ON CONFLICT (dia, tipo, clave) DO UPDATE SET n = n + 1`;
  try {
    await env.DB.prepare(sql).bind(hoyAR(), tipo, clave).run();
  } catch (e) {
    if (!String(e).includes("no such table")) return vacio;
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS metricas (
      dia TEXT NOT NULL, tipo TEXT NOT NULL, clave TEXT NOT NULL, n INTEGER NOT NULL,
      PRIMARY KEY (dia, tipo, clave))`).run();
    await env.DB.prepare(sql).bind(hoyAR(), tipo, clave).run();
  }
  return vacio;
}

// ---- Resumen semanal (privado) -------------------------------------------
// Lo lee el chequeo de los martes. No está enlazado en ningún lado y pide una
// clave: acá solo se guarda su SHA-256, la clave la tiene el chequeo.
const CLAVE_RESUMEN_SHA256 = "1b15ebc412940cebcd2706c015595df084be441b26212557e289840d3d8dcba1";

async function sha256hex(texto) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function diaMenos(dia, n) {
  const d = new Date(dia + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

async function resumen(url, env) {
  const noEncontrado = new Response("No encontrado", { status: 404 });
  if ((await sha256hex(url.searchParams.get("k") || "")) !== CLAVE_RESUMEN_SHA256) return noEncontrado;
  const hoy = hoyAR();
  const desde = diaMenos(hoy, 7), antes = diaMenos(hoy, 14);
  const q = (sql, ...b) => env.DB.prepare(sql).bind(...b).all().then((r) => r.results || []);
  const porTipo = (d, h) => q(`SELECT tipo, SUM(n) AS n FROM metricas WHERE dia >= ?1 AND dia < ?2 GROUP BY tipo`, d, h);
  const [esta, previa, dias, paginas, origenes, busquedas] = await Promise.all([
    porTipo(desde, hoy), porTipo(antes, desde),
    q(`SELECT dia, SUM(n) AS n FROM metricas WHERE tipo = 'visita' AND dia >= ?1 AND dia < ?2 GROUP BY dia ORDER BY dia`, desde, hoy),
    q(`SELECT clave, SUM(n) AS n FROM metricas WHERE tipo = 'visita' AND dia >= ?1 AND dia < ?2 GROUP BY clave ORDER BY n DESC LIMIT 10`, desde, hoy),
    q(`SELECT clave, SUM(n) AS n FROM metricas WHERE tipo = 'origen' AND dia >= ?1 AND dia < ?2 GROUP BY clave ORDER BY n DESC LIMIT 15`, desde, hoy),
    q(`SELECT clave, SUM(n) AS n FROM metricas WHERE tipo = 'busqueda' AND dia >= ?1 AND dia < ?2 GROUP BY clave ORDER BY n DESC LIMIT 8`, desde, hoy),
  ]);
  const mapa = (filas) => Object.fromEntries(filas.map((f) => [f.tipo, f.n]));
  const json = {
    periodo: { desde, hasta: diaMenos(hoy, 1) },
    totales: mapa(esta), semana_anterior: mapa(previa),
    visitas_por_dia: dias, paginas_top: paginas, origenes_top: origenes, busquedas_top: busquedas,
  };
  return new Response(JSON.stringify(json, null, 1), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" },
  });
}
