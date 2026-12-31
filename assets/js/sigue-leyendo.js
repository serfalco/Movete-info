/* MoVeTe: "Sigue leyendo" en las fichas de /en-vivo/obra/.
   Al llegar al final de una ficha se carga abajo la siguiente relevante
   (primero las recomendadas de la propia ficha: mismo día, misma sala, cerca,
   mismo rubro; si no hay, las próximas del mismo rubro de /widget/eventos.json).
   SEO: cada ficha sigue teniendo su URL y su HTML completo; esto solo agrega
   contenido en el navegador. La barra de direcciones y el título se actualizan
   con history.replaceState según la ficha que se está leyendo, sin llenar el
   historial (el botón Atrás vuelve a donde estaba la persona).
   Escena independiente (16/12/2026, Tres: "que el caro traccione al barato";
   sin mostrar la palabra "under" en ningún lado): algunos lugares
   de la cadena son para shows del under (n=1 en /widget/eventos.json, criterio
   es_under de movete-espectaculos), del mismo rubro y lo más cerca posible
   en fecha y hora. Si la ficha de origen NO es del under (un
   show grande o caro), el 1.º, 3.º, 5.º y 7.º lugar van al under; si ya es del
   under, TODOS (Tres: "nunca al revés": lo chico no deriva a lo grande). El 2.º es un espacio promocional identificado de
   Tres Empanadas Comedia (DECISIONES.md: publicidad identificada). */
(function () {
  var main = document.querySelector("main");
  if (!main || !window.fetch || !window.IntersectionObserver || !window.DOMParser) return;

  var MAXIMO = 8; // fichas extra por visita
  var mostradas = {}; // rutas ya en la página
  var cola = []; // rutas candidatas, en orden de preferencia
  var cargadas = 0, cargando = false, terminado = false, jsonPedido = null;
  var medir = window.moveteMedir || function () {};
  var PROMO = "tres-empanadas-comedia";
  var hoyIso = new Date().toLocaleString("sv-SE", { timeZone: "America/Argentina/Buenos_Aires" }).slice(0, 10);
  function masDias(n) { var d = new Date(hoyIso + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
  function datosSitio() {
    if (!jsonPedido) {
      jsonPedido = fetch("/widget/eventos.json").then(function (r) { return r.ok ? r.json() : { eventos: [] }; })
        .catch(function () { return { eventos: [] }; })
        .then(function (d) {
          return (d.eventos || []).filter(function (e) { return e.u && e.f && e.f.slice(0, 10) >= hoyIso; });
        });
    }
    return jsonPedido;
  }

  function ruta(href) {
    try {
      var u = new URL(href, location.href);
      if (u.origin !== location.origin || !/^\/en-vivo\/obra\/[^/]+\/$/.test(u.pathname)) return "";
      return u.pathname;
    } catch (e) { return ""; }
  }
  var rutaOrigen = location.pathname; // la URL cambia con replaceState al leer
  mostradas[rutaOrigen] = true;

  function datosFicha(raiz, doc) {
    var card = raiz.querySelector(".event-card[data-category]");
    var cat = card ? card.dataset.category : "", dia = card ? card.dataset.dia || "" : "";
    if (!cat) {
      var m = (doc || document).querySelector('meta[name="movete-ultima"]');
      try { cat = JSON.parse(m.content).categoria || ""; } catch (e) {}
    }
    return { cat: cat, dia: dia };
  }

  function sumarRecos(raiz) {
    raiz.querySelectorAll("a[data-reco], .obra-parecidos a").forEach(function (a) {
      var r = ruta(a.getAttribute("href"));
      if (r && !mostradas[r] && cola.indexOf(r) < 0) cola.push(r);
    });
  }

  // Respaldo: próximas funciones del sitio, mismo día y rubro primero.
  function sumarDelSitio(info) {
    return datosSitio().then(function (evs) {
      evs = evs.slice();
      evs.forEach(function (e) {
        e._p = (info.dia && e.f.slice(0, 10) === info.dia ? 0 : 2) + (info.cat && e.c === info.cat ? 0 : 1);
      });
      evs.sort(function (a, b) { return a._p - b._p || (a.f < b.f ? -1 : a.f > b.f ? 1 : 0); });
      evs.forEach(function (e) {
        var r = ruta(e.u);
        if (r && !mostradas[r] && cola.indexOf(r) < 0) cola.push(r);
      });
    });
  }

  var css = document.createElement("style");
  css.textContent =
    ".sigue-item{border-top:1px solid var(--line-strong);margin-top:36px;padding-top:8px}" +
    ".sigue-rotulo{margin:0 0 -8px;font-size:.8rem;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}" +
    ".sigue-estado{text-align:center;color:var(--muted);font-size:.9rem;min-height:1px;margin:24px 0}";
  document.head.appendChild(css);

  var contenedor = document.createElement("div");
  contenedor.className = "sigue-leyendo";
  contenedor.setAttribute("aria-label", "Sigue leyendo");
  var estado = document.createElement("p");
  estado.className = "sigue-estado";
  main.appendChild(contenedor);
  main.appendChild(estado);

  // Ficha que se está leyendo -> URL y título.
  var items = [{ el: main, url: location.pathname + location.search + location.hash, titulo: document.title }];
  var actual = 0, pendiente = false;
  function actualizar() {
    pendiente = false;
    var limite = window.innerHeight * 0.4, i = 0;
    for (var k = 1; k < items.length; k++) if (items[k].el.getBoundingClientRect().top < limite) i = k;
    if (i === actual) return;
    actual = i;
    try { history.replaceState(history.state, "", items[i].url); } catch (e) {}
    document.title = items[i].titulo;
  }
  window.addEventListener("scroll", function () {
    if (!pendiente) { pendiente = true; requestAnimationFrame(actualizar); }
  }, { passive: true });

  // ¿La ficha de origen es del under? La tarjeta lo dice (data-under) o, si
  // no, el JSON del sitio.
  var origenVisto = false;
  var origenUnder = !!main.querySelector(".event-card[data-under]");
  var origen = datosFicha(main);
  var tarjeta = main.querySelector(".event-card[data-lugar]");
  var lugarOrigen = tarjeta ? tarjeta.dataset.lugar : "";

  // Show independiente para un lugar reservado, lo más parecido posible al
  // de origen (Tres: "música con música, fecha con fecha, hora con hora"):
  // primero mismo rubro, después mismo día, después la hora más cercana
  // (o el día más cercano). Rubros vecinos (stand up/humor/impro) cuentan
  // como el mismo.
  var familia = { "stand-up": "comedia", humor: "comedia", impro: "comedia" };
  function fam(c) { return familia[c] || c || ""; }
  var inicioOrigen = tarjeta ? tarjeta.dataset.inicio || "" : "";
  function minutos(f) { var t = Date.parse(f + ":00"); return isNaN(t) ? NaN : t / 60000; }
  function elegirUnder() {
    return datosSitio().then(function (evs) {
      var cand = evs.filter(function (e) { var r = ruta(e.u); return e.n === 1 && r && !mostradas[r]; });
      var m0 = minutos(inicioOrigen || (origen.dia ? origen.dia + "T21:00" : hoyIso + "T21:00"));
      cand.forEach(function (e) {
        var dist = Math.abs(minutos(e.f) - m0);
        e._k = [fam(e.c) === fam(origen.cat) ? 0 : 1, origen.dia && e.f.slice(0, 10) === origen.dia ? 0 : 1,
                isNaN(dist) ? 1e9 : dist];
      });
      cand.sort(function (a, b) { return a._k[0] - b._k[0] || a._k[1] - b._k[1] || a._k[2] - b._k[2]; });
      return cand.length ? ruta(cand[0].u) : "";
    });
  }
  function elegirPromo() {
    return datosSitio().then(function (evs) {
      for (var i = 0; i < evs.length; i++) {
        var r = ruta(evs[i].u);
        if (evs[i].ss === PROMO && r && !mostradas[r]) return r;
      }
      return "";
    });
  }
  function tipoLugar(k) { // k: 0 = primera ficha agregada
    // En celular ya está el banner de pie de Tres Empanadas: no se repite acá.
    if (k === 1 && !/tres empanadas/i.test(lugarOrigen) && !window.matchMedia("(max-width: 720px)").matches) return "promo";
    if (origenUnder || k % 2 === 0) return "under";
    return "";
  }
  // Sin rótulo "under": Tres pidió no mencionarlo, solo derivarle público.
  var rotulos = { "": "Sigue leyendo", under: "Sigue leyendo", promo: "Espacio promocional · Tres Empanadas Comedia" };

  function siguiente() {
    // Si la tarjeta no trae data-under, se mira el JSON del sitio.
    return datosSitio().then(function (evs) {
      if (!origenUnder && !origenVisto) origenUnder = evs.some(function (e) { return e.n === 1 && ruta(e.u) === rutaOrigen; });
      origenVisto = true;
      return siguienteTipo();
    });
  }
  function siguienteTipo() {
    var tipo = tipoLugar(cargadas);
    var especial = tipo === "promo" ? elegirPromo() : tipo === "under" ? elegirUnder() : Promise.resolve("");
    return especial.then(function (r) {
      if (r) return { r: r, tipo: tipo };
      // "Nunca al revés": desde una ficha independiente no se cae a shows grandes.
      if (origenUnder) return { r: "", tipo: "" };
      return comun().then(function (r2) { return { r: r2, tipo: "" }; });
    });
  }

  function comun() {
    while (cola.length && mostradas[cola[0]]) cola.shift();
    if (cola.length) return Promise.resolve(cola.shift());
    return sumarDelSitio(datosFicha(main)).then(function () {
      while (cola.length && mostradas[cola[0]]) cola.shift();
      return cola.shift() || "";
    });
  }

  function cargar() {
    if (cargando || terminado) return;
    if (cargadas >= MAXIMO) { fin(); return; }
    cargando = true;
    siguiente().then(function (sig) {
      var r = sig.r, tipo = sig.tipo;
      if (!r) { fin(); return null; }
      mostradas[r] = true;
      return fetch(r, { credentials: "same-origin" }).then(function (resp) {
        if (!resp.ok) return null;
        var final = ruta(resp.url) || r;
        mostradas[final] = true;
        return resp.text().then(function (html) { return { r: final, html: html, tipo: tipo }; });
      });
    }).then(function (res) {
      cargando = false;
      if (res) pintar(res.r, res.html, res.tipo);
      if (!terminado) revisar();
    }).catch(function () { cargando = false; });
  }

  function pintar(r, html, tipo) {
    var doc = new DOMParser().parseFromString(html, "text/html");
    if (doc.querySelector('meta[http-equiv="refresh"]')) return;
    var m = doc.querySelector("main"), hero = m && m.querySelector(".hero"), h1 = hero && hero.querySelector("h1");
    if (!h1) return;
    var item = document.createElement("article");
    item.className = "sigue-item";
    item.dataset.url = r;
    var rotulo = document.createElement("p");
    rotulo.className = "sigue-rotulo";
    rotulo.textContent = rotulos[tipo || ""];
    if (tipo) item.dataset.lugar = tipo;
    item.appendChild(rotulo);
    // La invitación al newsletter ya está en la primera ficha: no se repite.
    m.querySelectorAll(".nl-linea").forEach(function (n) { n.remove(); });
    var cuerpo = m.querySelector(".section");
    [hero, cuerpo].forEach(function (s) {
      if (!s || s.querySelector("form")) return;
      s.querySelectorAll("[id]").forEach(function (n) { n.removeAttribute("id"); });
      s.querySelectorAll("img[fetchpriority]").forEach(function (n) { n.removeAttribute("fetchpriority"); n.setAttribute("loading", "lazy"); });
      item.appendChild(document.importNode(s, true));
    });
    // El título de la ficha pasa a ser un enlace a su página, para abrirla sola.
    var t = item.querySelector("h1");
    if (t) {
      var h = document.createElement("h2");
      h.className = t.className;
      h.style.cssText = "font-size:clamp(1.8rem,5vw,2.6rem);margin:.2em 0";
      var a = document.createElement("a");
      a.href = r; a.textContent = t.textContent; a.style.color = "inherit"; a.style.textDecoration = "none";
      h.appendChild(a);
      t.replaceWith(h);
    }
    contenedor.appendChild(item);
    items.push({ el: item, url: r, titulo: doc.title || h1.textContent });
    cargadas++;
    sumarRecos(item);
    medir("sigue", (tipo ? tipo + ":" : "") + r.replace(/^\/en-vivo\/obra\//, "").replace(/\/$/, ""));
  }

  function fin() { terminado = true; obs.disconnect(); }

  // Carga la próxima cuando el final de lo que hay está a ~1 pantalla de distancia.
  var cerca = false;
  var obs = new IntersectionObserver(function (es) {
    cerca = es[0].isIntersecting;
    if (cerca) cargar();
  }, { rootMargin: "0px 0px 900px 0px" });
  function revisar() {
    // Si después de cargar una ficha el final sigue a la vista, pedir otra.
    obs.unobserve(estado); obs.observe(estado);
  }

  sumarRecos(main);
  obs.observe(estado);
})();
