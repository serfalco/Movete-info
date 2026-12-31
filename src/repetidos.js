// ¿Este evento que cargan en /sumar/ ya está en la agenda?
// Compara contra los eventos del mismo día y devuelve el que coincide, o null.
//
// Es la versión sensible de movete-scraper/core/repetidos.py: allá se junta
// sin preguntar y hay que estar seguro; acá se le muestra a la persona el que
// ya está y ella decide. Si se toca una lista de palabras, tocar la otra.

const RELLENO = new Set(`
a al ante bajo con de del desde e el en entre es la las lo los mas o para por
que se sin su sus un una y the and vs feat ft
plata city bell gonnet berisso ensenada tolosa hornos ringuelet villa elisa
argentina argentino buenos aires platense
entrada entradas libre gratis gratuita gratuito gorra evento eventos show shows
vivo funcion funciones gran grande presenta presentan presentacion edicion
festival festejo fiesta celebracion encuentro jornada ciclo especial noche
tarde dia feria paseo muestra exposicion taller clase curso seminario charla
teatro musica musical danza circo cine obra comedia concierto recital banda
bandas tributo homenaje stand up standup impro humor folklore folclore rock
jazz tango cumbia pena milonga navidad navidena navideno verano
infantil infantiles ninos ninas adultos familia familiar
lunes martes miercoles jueves viernes sabado domingo
`.trim().split(/\s+/));
const SINONIMOS = { muneco: "momo", munecos: "momo", momos: "momo" };
const SALA_COMUNES = new Set(`teatro de del la el los las y en centro cultural museo
plata sala club calle av avenida bar espacio asociacion casa plaza
varios varias barrios barrio ciudad lugares distintos distintas sedes puntos otros
confirmar circunvalacion region buenos aires`.split(/\s+/));
// "Fin de Año" o "Año Nuevo" solos no son un nombre: esa noche hay veinte.
const FESTEJO = new Set(["fin", "cierre", "ano", "nuevo", "brindis", "cena"]);
const TOLERANCIA_MIN = 15;

const palabras = (t) => String(t || "").toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").match(/[a-z0-9]+/g) || [];

function claves(titulo) {
  return new Set(palabras(titulo).map((p) => SINONIMOS[p] || p)
    .filter((p) => !RELLENO.has(p) && (p.length > 1 || /\d/.test(p)) && !/^(19|20)\d\d$/.test(p)));
}

const comunes = (a, b) => [...a].filter((p) => b.has(p));
const minutos = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

function mismaSala(a, b) {
  const pa = new Set(palabras(a).filter((p) => !SALA_COMUNES.has(p) && p.length > 1));
  const pb = new Set(palabras(b).filter((p) => !SALA_COMUNES.has(p) && p.length > 1));
  if (!pa.size || !pb.size) return false; // "La Plata" no dice dónde es
  return comunes(pa, pb).length === Math.min(pa.size, pb.size);
}

// 0 = nada que ver; más alto = más parecido.
export function parecido(nuevo, otro) {
  if (nuevo.fecha !== otro.fecha) return 0;
  const a = claves(nuevo.titulo), b = claves(otro.titulo);
  const chico = Math.min(a.size, b.size);
  const iguales = comunes(a, b), juntas = iguales.length;
  const soloFestejo = iguales.every((p) => FESTEJO.has(p));
  const sala = mismaSala(nuevo.lugar, otro.lugar);
  const hora = Math.abs(minutos(nuevo.hora) - minutos(otro.hora)) <= TOLERANCIA_MIN;
  const mismoTitulo = palabras(nuevo.titulo).join(" ") === palabras(otro.titulo).join(" ");

  if (mismoTitulo && (sala || hora)) return 4;
  if (juntas >= 2 && juntas === chico && !soloFestejo) return 3; // mismo nombre, donde sea
  if (sala && hora) return 2;                          // una sala, una cosa a la vez
  if (sala && juntas && juntas * 2 >= chico) return 2; // mismo lugar, nombre parecido
  return 0;
}

export function buscarRepetido(nuevo, agenda) {
  let mejor = null, puntos = 0;
  for (const otro of agenda) {
    const p = parecido(nuevo, otro);
    if (p > puntos) { mejor = otro; puntos = p; }
  }
  return mejor;
}
