/*
 * Cartelera de MoVeTe para pegar en cualquier sitio.
 *
 *   <div data-movete-cartelera data-sala="slug-de-la-sala" data-rubro="teatro" data-n="8"></div>
 *   <script src="https://movete.info/widget/cartelera.js" async></script>
 *
 * Todos los data-* son opcionales: sala, rubro, n (1 a 30), tema (claro|oscuro),
 * afiches ("0" para ocultarlos). Arma un iframe a /widget/ que se ajusta solo de alto.
 */
(function () {
  var BASE = 'https://movete.info/widget/';
  var cajas = document.querySelectorAll('[data-movete-cartelera]:not([data-movete-listo])');
  var iframes = {};
  [].forEach.call(cajas, function (caja, i) {
    caja.setAttribute('data-movete-listo', '1');
    var id = 'mv' + Date.now().toString(36) + i;
    var q = ['id=' + id];
    ['sala', 'rubro', 'n', 'tema', 'afiches'].forEach(function (k) {
      var v = caja.getAttribute('data-' + k);
      if (v) q.push(k + '=' + encodeURIComponent(v));
    });
    var f = document.createElement('iframe');
    f.src = BASE + '?' + q.join('&');
    f.title = 'Cartelera de MoVeTe';
    f.loading = 'lazy';
    f.style.cssText = 'width:100%;max-width:520px;height:420px;border:0;display:block;';
    caja.appendChild(f);
    iframes[id] = f;
  });
  window.addEventListener('message', function (ev) {
    if (ev.origin !== 'https://movete.info' || !ev.data || ev.data.movete !== 'alto') return;
    var f = iframes[ev.data.id];
    if (f && ev.data.alto > 0) f.style.height = Math.min(ev.data.alto, 4000) + 'px';
  });
})();
