/* MoVeTe: "Sigue leyendo" en las fichas de /en-vivo/obra/.
   Al llegar al final de una ficha se carga abajo la siguiente relevante
   (primero las recomendadas de la propia ficha: mismo día, misma sala, cerca,
   mismo rubro; si no hay, las próximas del mismo rubro de /widget/eventos.json).
   SEO: cada ficha sigue teniendo su URL y su HTML completo; esto solo agrega
   contenido en el navegador. La barra de direcciones y el título se actualizan
   con history.replaceState según la ficha que se está leyendo, sin llenar el
   historial (el botón Atrás vuelve a donde estaba la persona). */
(function () {
  var main = document.querySelector("main");
  if (!main || !window.fetch || !window.IntersectionObserver || !window.DOMParser) return;

  var MAXIMO = 8; // fichas extra por visita
  var mostradas = {}; // rutas ya en la página
  var cola = []; // rutas candidatas, en orden de preferencia
  var cargadas = 0, cargando = false, terminado = false, jsonPedido = null;
  var medir = window.moveteMedir || function () {};

  function ruta(href) {
    try {
      var u = new URL(href, location.href);
      if (u.origin !== location.origin || !/^\/en-vivo\/obra\/[^/]+\/$/.test(u.pathname)) return "";
      return u.pathname;
    } catch (e) { return ""; }
  }
  mostradas[location.pathname] = true;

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
    if (!jsonPedido) {
      jsonPedido = fetch("/widget/eventos.json").then(function (r) { return r.ok ? r.json() : { eventos: [] }; })
        .catch(function () { return { eventos: [] }; });
    }
    return jsonPedido.then(function (d) {
      var hoy = new Date().toLocaleString("sv-SE", { timeZone: "America/Argentina/Buenos_Aires" }).slice(0, 10);
      var evs = (d.eventos || []).filter(function (e) { return e.u && e.f && e.f.slice(0, 10) >= hoy; });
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

  function siguiente() {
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
    siguiente().then(function (r) {
      if (!r) { fin(); return null; }
      mostradas[r] = true;
      return fetch(r, { credentials: "same-origin" }).then(function (resp) {
        if (!resp.ok) return null;
        var final = ruta(resp.url) || r;
        mostradas[final] = true;
        return resp.text().then(function (html) { return { r: final, html: html }; });
      });
    }).then(function (res) {
      cargando = false;
      if (res) pintar(res.r, res.html);
      if (!terminado) revisar();
    }).catch(function () { cargando = false; });
  }

  function pintar(r, html) {
    var doc = new DOMParser().parseFromString(html, "text/html");
    if (doc.querySelector('meta[http-equiv="refresh"]')) return;
    var m = doc.querySelector("main"), hero = m && m.querySelector(".hero"), h1 = hero && hero.querySelector("h1");
    if (!h1) return;
    var item = document.createElement("article");
    item.className = "sigue-item";
    item.dataset.url = r;
    var rotulo = document.createElement("p");
    rotulo.className = "sigue-rotulo";
    rotulo.textContent = "Sigue leyendo";
    item.appendChild(rotulo);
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
    medir("sigue", r.replace(/^\/en-vivo\/obra\//, "").replace(/\/$/, ""));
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
