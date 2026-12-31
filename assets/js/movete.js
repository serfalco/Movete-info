(function () {
  const groups = document.querySelectorAll("[data-filter-group]");

  groups.forEach((group) => {
    const targetSelector = group.dataset.filterTarget;
    if (!targetSelector) return;

    const items = Array.from(document.querySelectorAll(targetSelector));
    const buttons = Array.from(group.querySelectorAll("[data-filter]"));

    if (!items.length || !buttons.length) return;

    const applyFilter = (filter) => {
      buttons.forEach((button) => {
        const active = button.dataset.filter === filter;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", active ? "true" : "false");
      });

      items.forEach((item) => {
        const value = item.dataset.category || item.dataset.kind || "";
        const visible = filter === "all" || value === filter;
        item.hidden = !visible;
      });

      document.querySelectorAll("[data-filter-section]").forEach((section) => {
        const visibleItems = section.querySelectorAll(`${targetSelector}:not([hidden])`);
        section.hidden = visibleItems.length === 0;
      });
    };

    buttons.forEach((button) => {
      button.addEventListener("click", () => applyFilter(button.dataset.filter || "all"));
    });

    applyFilter("all");
  });

  document.querySelectorAll(".section-jump-nav").forEach((nav) => {
    const links = Array.from(nav.querySelectorAll('a[href^="#"]'));
    const setActive = (hash) => {
      links.forEach((link) => {
        link.classList.toggle("is-active", link.getAttribute("href") === hash);
      });
    };

    links.forEach((link) => {
      link.addEventListener("click", () => setActive(link.getAttribute("href")));
    });

    setActive(window.location.hash || "#cine-tradicional");
    window.addEventListener("hashchange", () => setActive(window.location.hash));
  });

  document.querySelectorAll("[data-share-page]").forEach((button) => {
    button.addEventListener("click", () => {
      const enlace = window.location.origin + window.location.pathname + "?utm_source=whatsapp&utm_medium=compartir";
      const message = `¡Che! Mirá qué hay para hacer esta semana en La Plata 🎭🎬\n${document.title}\n${enlace}\n— vía MoVeTe`;
      const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
      window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    });
  });

  // ---- Gráfica de reemplazo por rubro ------------------------------------
  // Tarjetas sin afiche (en una grilla donde otras sí tienen) y afiches que no
  // cargan: en vez de un rectángulo vacío, el ícono y el nombre del rubro.
  const ICONOS = {
    teatro: '<path d="M3 4h9v6a4.5 4.5 0 0 1-9 0z"/><path d="M12 9h9v6a4.5 4.5 0 0 1-9 0"/><path d="M5.5 7.5h1M8.5 7.5h1M14.5 12.5h1M17.5 12.5h1"/><path d="M5.8 11a2 2 0 0 0 3.4 0M14.8 16.5a2 2 0 0 1 3.4 0"/>',
    musica: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    "stand-up": '<rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/>',
    humor: '<circle cx="12" cy="12" r="9"/><path d="M8 14a5 5 0 0 0 8 0M9 9.5h.01M15 9.5h.01"/>',
    impro: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    danza: '<circle cx="13" cy="4" r="2"/><path d="m4 9 5-1 4 2 5-3M13 10l-2 5 4 3 1 4M11 15l-4 2-2 4"/>',
    infantil: '<path d="M12 2a6 6 0 0 1 6 6c0 4-3 7-6 8-3-1-6-4-6-8a6 6 0 0 1 6-6z"/><path d="m11 18 1-2 1 2zM12 18c0 2-2 2-2 4"/>',
    cine: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4"/>',
    ferias: '<path d="M2 5q10 6 20 0"/><path d="m5 6.6 1 4 2-3.2M11 8l1 4 1-4M16 7.4l1 3.2 2-4"/><path d="M5 21l7-7 7 7M12 14v7"/>',
    charlas: '<path d="M21 12a8 8 0 0 1-11.5 7.2L4 21l1.8-5A8 8 0 1 1 21 12z"/><path d="M8 11h8M8 14h5"/>',
    taller: '<path d="m4 20 4-1L19 8l-3-3L5 16z"/><path d="m14 7 3 3"/>',
    "a-plasticas": '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5S14 15 15 15h2a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
    otros: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  };
  const grafica = (card, media) => {
    const cat = card.dataset.category || "otros";
    const pill = card.querySelector(".pill");
    const rubro = (pill && pill.textContent.trim()) || "MoVeTe";
    const caja = media || document.createElement("div");
    caja.className = "event-card-media is-grafica";
    caja.setAttribute("aria-hidden", "true");
    caja.innerHTML = '<span class="grafica-icono"><svg viewBox="0 0 24 24">' + (ICONOS[cat] || ICONOS.otros) +
      '</svg></span><span class="grafica-rubro"></span>';
    caja.querySelector(".grafica-rubro").textContent = rubro;
    if (!media) card.insertBefore(caja, card.firstChild);
    card.classList.add("has-media");
  };
  const afichesRotos = (img) => {
    const media = img.closest(".event-card-media");
    const card = img.closest(".event-card");
    if (media && card && !media.classList.contains("is-grafica")) grafica(card, media);
  };
  document.querySelectorAll(".event-card-media img").forEach((img) => {
    if (img.complete && img.naturalWidth === 0 && img.getAttribute("src")) afichesRotos(img);
  });
  document.addEventListener("error", (ev) => {
    if (ev.target && ev.target.tagName === "IMG" && ev.target.closest(".event-card-media")) afichesRotos(ev.target);
  }, true);
  document.querySelectorAll(".grid.cards").forEach((g) => {
    if (!g.querySelector(".event-card-media")) return;
    g.querySelectorAll(".event-card:not(.future)").forEach((card) => {
      if (!card.querySelector(".event-card-media")) grafica(card);
    });
  });

  // ---- Medición de uso (sin cookies ni datos personales) -----------------
  // Cuenta qué se usa: búsquedas (y las que no encuentran nada), clics a
  // entradas, Mi plan, agendar, WhatsApp, filtros y el mapa. Va al Worker
  // (/api/m), que solo suma contadores por día.
  // Los equipos propios no se cuentan: abrir una vez /?nocontar=1 en cada
  // navegador lo deja anotado ahí (/?nocontar=0 lo deshace).
  let noContar = false;
  try {
    const p = new URLSearchParams(window.location.search).get("nocontar");
    if (p === "1") localStorage.setItem("movete-nocontar", "1");
    if (p === "0") localStorage.removeItem("movete-nocontar");
    noContar = localStorage.getItem("movete-nocontar") === "1";
  } catch (e) {}
  const medir = (t, k) => {
    if (noContar) return;
    try {
      const datos = JSON.stringify({ t, k: String(k || "").slice(0, 80) });
      if (navigator.sendBeacon) navigator.sendBeacon("/api/m", new Blob([datos], { type: "text/plain" }));
      else fetch("/api/m", { method: "POST", body: datos, keepalive: true });
    } catch (e) {}
  };
  window.moveteMedir = medir;
  const pagina = window.location.pathname;

  if (pagina.startsWith("/mapa")) medir("mapa", "vista");

  // Receso de Tres Empanadas: hasta la vuelta, los avisos propios dicen
  // "Volvemos el 8/1". Desde ese día (hora argentina) muestran solos el texto
  // de siempre. Los recesos de la cartelera se cargan aparte, en
  // CIERRES_TRES_EMPANADAS (generar_edicion.py de movete-espectaculos).
  const VUELTA_TE = { desde: "2027-01-08T00:00:00-03:00", texto: "Volvemos el\u00a08/1" };
  const enReceso = Date.now() < Date.parse(VUELTA_TE.desde);
  if (enReceso) {
    document.querySelectorAll(".sponsor-card p:not(.ad-label)").forEach((p) => {
      if (/todos los jueves y viernes\.$/.test(p.textContent.trim())) p.textContent = p.textContent.trim() + " " + VUELTA_TE.texto + ".";
    });
    const portada = document.querySelector(".home-sponsor-soft");
    if (portada) {
      const rotulo = portada.querySelector(".ad-label");
      const titulo = portada.querySelector("h2");
      if (rotulo) rotulo.textContent = rotulo.textContent.replace("Esta semana en ", "");
      if (titulo) titulo.textContent += ". " + VUELTA_TE.texto;
    }
  }

  // Banner de pie solo en celular: publicidad propia de Tres Empanadas.
  // Se cierra con la X y no vuelve a aparecer en esa visita (sessionStorage).
  (() => {
    const clave = "mv-banner-te";
    let cerrado = false;
    try { cerrado = sessionStorage.getItem(clave) === "1"; } catch (e) {}
    if (cerrado || !window.matchMedia("(max-width: 720px)").matches) return;
    if (pagina.startsWith("/en-vivo/sala/tres-empanadas-comedia/")) return;
    const destino = "https://tresempanadas.com.ar/reservas/?utm_source=movete&utm_medium=banner&utm_campaign=pie-celular";
    const b = document.createElement("aside");
    b.className = "mv-banner-pie";
    b.setAttribute("aria-label", "Publicidad");
    b.innerHTML =
      '<a class="mv-banner-pie__link" href="' + destino + '" target="_blank" rel="noopener">' +
      '<img src="/assets/images/tres-empanadas-comedia.png" alt="Tres Empanadas Comedia" width="40" height="40">' +
      '<span class="mv-banner-pie__txt"><strong>Vení a reír</strong>' +
      '<span>' + (enReceso ? VUELTA_TE.texto + ": stand up jueves y viernes" : "Jueves y viernes con el stand up de la ciudad") + '</span></span>' +
      '<span class="mv-banner-pie__cta">Más info</span></a>' +
      '<button type="button" class="mv-banner-pie__x" aria-label="Cerrar publicidad">&times;</button>' +
      '<span class="mv-banner-pie__ad">Publicidad</span>';
    // Aparece recién al bajar media pantalla: al abrir una ficha tapaba el
    // afiche (532 vistas y 3 clics del 23 al 30/12/2026).
    const mostrar = () => {
      if (window.scrollY < window.innerHeight / 2) return;
      window.removeEventListener("scroll", mostrar);
      document.body.appendChild(b);
      document.body.classList.add("con-banner-pie");
      medir("banner", "vista");
    };
    window.addEventListener("scroll", mostrar, { passive: true });
    mostrar();
    b.querySelector("a").addEventListener("click", () => medir("banner", "clic"));
    b.querySelector("button").addEventListener("click", () => {
      try { sessionStorage.setItem(clave, "1"); } catch (e) {}
      b.remove();
      document.body.classList.remove("con-banner-pie");
      medir("banner", "cerrar");
    });
  })();

  // Fichas de shows: al terminar una, se carga abajo la siguiente relevante.
  if (/^\/en-vivo\/obra\/[^/]+\/$/.test(pagina)) {
    const s = document.createElement("script");
    s.src = "/assets/js/sigue-leyendo.js";
    s.defer = true;
    document.head.appendChild(s);
  }

  // Visitas: una por página cargada, y de dónde vino la persona (Google,
  // Instagram, WhatsApp...). No se muestra en el sitio; se lee en D1.
  // Los enlaces que publica MoVeTe (redes, newsletter, botón de WhatsApp,
  // cartelera insertable) llevan ?utm_source=...: esa marca manda sobre el
  // referrer, porque WhatsApp, Instagram y el mail no lo mandan y caían como
  // "directo". Después se saca de la barra para que, si la persona comparte
  // la dirección, la visita del amigo no se cuente con la misma marca.
  medir("visita", pagina);
  try {
    const params = new URLSearchParams(window.location.search);
    const marca = (params.get("utm_source") || "").toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 40);
    const ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : "";
    const propio = ref === window.location.hostname.replace(/^www\./, "");
    if (marca && !propio) medir("origen", marca);
    else if (!propio) medir("origen", ref || "directo");
    // A qué página mandan los asistentes de IA (ChatGPT y otros): sirve para
    // saber qué reforzar.
    const ia = !propio && (marca || ref).match(/chatgpt|perplexity|gemini|copilot|claude/);
    if (ia) medir("llegada", ia[0] + " " + pagina.replace(/^\/en-vivo\/(?=.)/, "/"));
    if (marca && window.history.replaceState) {
      ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach((k) => params.delete(k));
      const q = params.toString();
      window.history.replaceState(window.history.state, "", pagina + (q ? "?" + q : "") + window.location.hash);
    }
  } catch (e) {}

  // Lista corta de Finde (a prueba desde el 31/12/2026): cuenta a qué show
  // entran desde ahí y, si es de los independientes, si después van a entradas.
  const CLAVE_FINDE = "mv-finde";
  const desdeFinde = () => {
    try { return (sessionStorage.getItem(CLAVE_FINDE) || "").split(" ").includes(pagina); } catch (e) { return false; }
  };

  document.addEventListener("click", (ev) => {
    const el = ev.target.closest("a, button");
    if (!el) return;
    if (el.matches("[data-finde]")) {
      const destino = new URL(el.href).pathname;
      medir("finde", el.dataset.finde + ":" + destino.replace("/en-vivo/obra/", "").replace(/\/$/, ""));
      if (el.dataset.finde === "escena") {
        try { sessionStorage.setItem(CLAVE_FINDE, ((sessionStorage.getItem(CLAVE_FINDE) || "") + " " + destino).trim()); } catch (e) {}
      }
      return;
    }
    if (el.matches("[data-acc]")) {
      const acc = el.dataset.acc;
      medir(acc === "wa" ? "whatsapp" : acc, pagina);
    } else if (el.matches("[data-share]")) {
      medir("whatsapp", pagina);
    } else if (el.matches("[data-favoritos]")) {
      medir("favoritos", pagina);
    } else if (el.closest(".event-ticket") || el.matches("a.button[target=_blank]:not([data-share])")) {
      if (!/wa\.me/.test(el.getAttribute("href") || "")) {
        medir("entradas", pagina);
        if (desdeFinde()) medir("finde", "entradas:" + pagina.replace("/en-vivo/obra/", "").replace(/\/$/, ""));
      }
    } else if (el.closest("[data-grupo], .mapa-chip") && el.dataset.v !== "") {
      medir("filtro", (el.closest("[data-grupo]") ? el.closest("[data-grupo]").dataset.grupo + ":" : "") + (el.dataset.v || el.textContent.trim()));
    }
  }, true);

  // Alguien dejó su mail en la invitación al newsletter (no se guarda cuál).
  document.addEventListener("submit", (ev) => {
    if (ev.target.closest(".nl-linea")) medir("newsletter", pagina);
  }, true);

  // Búsquedas: se cuenta el término cuando la persona deja de escribir, y
  // aparte las que no dieron nada (lo que la gente busca y no tenemos).
  const buscador = document.querySelector('input[type=search][data-f="q"]');
  if (buscador) {
    let espera;
    const contar = () => {
      const q = buscador.value.trim().toLowerCase();
      if (q.length < 3) return;
      setTimeout(() => {
        const vacio = document.querySelector("[data-sin-resultados]");
        const sinNada = vacio && vacio.style.display !== "none";
        medir(sinNada ? "busqueda_vacia" : "busqueda", q);
      }, 300);
    };
    buscador.addEventListener("input", () => { clearTimeout(espera); espera = setTimeout(contar, 1500); });
    if (new URLSearchParams(window.location.search).get("q")) setTimeout(contar, 500);
  }
})();
