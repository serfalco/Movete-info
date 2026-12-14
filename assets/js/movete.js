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
      const message = `¡Che! Mirá qué hay para hacer esta semana en La Plata 🎭🎬\n${document.title}\n${window.location.href}\n— vía MoVeTe`;
      const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
      window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    });
  });

  // ---- Medición de uso (sin cookies ni datos personales) -----------------
  // Cuenta qué se usa: búsquedas (y las que no encuentran nada), clics a
  // entradas, Mi plan, agendar, WhatsApp, filtros y el mapa. Va al Worker
  // (/api/m), que solo suma contadores por día.
  const medir = (t, k) => {
    try {
      const datos = JSON.stringify({ t, k: String(k || "").slice(0, 80) });
      if (navigator.sendBeacon) navigator.sendBeacon("/api/m", new Blob([datos], { type: "text/plain" }));
      else fetch("/api/m", { method: "POST", body: datos, keepalive: true });
    } catch (e) {}
  };
  window.moveteMedir = medir;
  const pagina = window.location.pathname;

  if (pagina.startsWith("/mapa")) medir("mapa", "vista");

  document.addEventListener("click", (ev) => {
    const el = ev.target.closest("a, button");
    if (!el) return;
    if (el.matches("[data-acc]")) {
      const acc = el.dataset.acc;
      medir(acc === "wa" ? "whatsapp" : acc, pagina);
    } else if (el.matches("[data-share]")) {
      medir("whatsapp", pagina);
    } else if (el.closest(".event-ticket") || el.matches("a.button[target=_blank]:not([data-share])")) {
      if (!/wa\.me/.test(el.getAttribute("href") || "")) medir("entradas", pagina);
    } else if (el.closest("[data-grupo], .mapa-chip") && el.dataset.v !== "") {
      medir("filtro", (el.closest("[data-grupo]") ? el.closest("[data-grupo]").dataset.grupo + ":" : "") + (el.dataset.v || el.textContent.trim()));
    }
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
