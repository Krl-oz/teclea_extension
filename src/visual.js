// Vista Clara — ajustes visuales en la página (F05 zoom, F08 flecha, F09 letra extra, F10 guía de lectura)
(function () {
  if (VC.visual) return;
  const root = document.documentElement;
  let zoomAplicado = null;

  // ---- F09: letra extra (solo texto, sin agrandar imágenes). Reversible. ----
  const ORIG = 'data-vc-fs';
  const FACTOR = { 0: 1, 1: 1.15, 2: 1.3 };
  const SALTAR = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'IMG', 'SVG', 'VIDEO', 'CANVAS', 'IFRAME', 'PICTURE', 'svg']);
  let factorActual = 1, obs = null, pendientes = new Set(), rafLetra = 0;

  function tieneTextoPropio(el) {
    for (const n of el.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) return true;
    return false;
  }
  // Dos pasadas: primero se leen TODOS los tamaños originales y después se escribe. Si se escribiera al leer,
  // una <b> dentro de un <p> ya agrandado leería el tamaño agrandado y crecería dos veces.
  function leerOriginal(el) {
    if (SALTAR.has(el.tagName) || VC.isOurs(el) || !tieneTextoPropio(el)) return false;
    if (el.hasAttribute(ORIG)) return true;
    let fs = parseFloat(getComputedStyle(el).fontSize);
    if (!fs) return false;
    // Nodo nuevo dentro de algo ya agrandado: si hereda ese tamaño, su original es el del ancestro
    const anc = el.parentElement && el.parentElement.closest('[' + ORIG + ']');
    if (anc && factorActual !== 1) {
      const orig = parseFloat(anc.getAttribute(ORIG));
      if (Math.abs(fs - orig * factorActual) < 0.5) fs = orig;
    }
    el.setAttribute(ORIG, String(fs));
    el.dataset.vcFsInline = el.style.fontSize || '';
    return true;
  }
  function escribir(el) {
    el.style.setProperty('font-size', (parseFloat(el.getAttribute(ORIG)) * factorActual).toFixed(2) + 'px', 'important');
  }
  function escalarArbol(nodo) {
    if (!nodo || nodo.nodeType !== 1) return;
    const lista = [];
    if (leerOriginal(nodo)) lista.push(nodo);
    const it = document.createTreeWalker(nodo, NodeFilter.SHOW_ELEMENT);
    let n; let c = 0;
    while ((n = it.nextNode()) && c++ < 20000) if (leerOriginal(n)) lista.push(n);
    lista.forEach(escribir);
  }
  function restaurarLetra() {
    document.querySelectorAll('[' + ORIG + ']').forEach((el) => {
      const inl = el.dataset.vcFsInline;
      el.style.removeProperty('font-size');
      if (inl) el.style.fontSize = inl;
      el.removeAttribute(ORIG); delete el.dataset.vcFsInline;
    });
  }
  function letraExtra(nivel) {
    const f = FACTOR[nivel] || 1;
    if (f === factorActual) return;
    // Siempre se parte del tamaño original para no acumular
    if (f === 1) { factorActual = 1; if (obs) { obs.disconnect(); obs = null; } restaurarLetra(); return; }
    factorActual = f;
    if (!document.body) return;
    escalarArbol(document.body);
    if (!obs) {
      obs = new MutationObserver((muts) => {
        for (const m of muts) m.addedNodes.forEach((n) => { if (n.nodeType === 1 && !VC.isOurs(n)) pendientes.add(n); });
        if (pendientes.size && !rafLetra) rafLetra = requestAnimationFrame(() => {
          rafLetra = 0; const l = [...pendientes]; pendientes.clear(); l.forEach(escalarArbol);
        });
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  // ---- F10: guía de lectura (banda que sigue al mouse) ----
  let guiaOn = false;
  addEventListener('mousemove', (e) => {
    if (!guiaOn || !VC.ui) return;
    VC.ui.guia.style.top = e.clientY + 'px';
  }, { capture: true, passive: true });

  VC.visual = {
    aplicar() {
      const p = VC.prefs, on = VC.enModo();
      root.classList.toggle('vc-on', on);
      root.classList.toggle('vc-resaltar', on); // siempre activo con la ayuda (sin opción en Configuración)
      root.classList.toggle('vc-cursor', on && p.punteroGrande);
      root.classList.toggle('vc-flecha', on && p.mostrarFlecha);
      if (on) {
        if (zoomAplicado !== p.zoom) { zoomAplicado = p.zoom; VC.bg({ type: 'setZoom', zoom: p.zoom }); }
      } else if (zoomAplicado !== null) {
        zoomAplicado = null;
        // el background ya restaura el zoom al desactivar o pausar; esto cubre el resto
        VC.bg({ type: 'restaurarZoom' });
      }
      letraExtra(on ? p.letraExtra : 0);
      guiaOn = on && p.guiaLectura;
      if (VC.ui) VC.ui.guia.hidden = !guiaOn;
    },
    olvidarZoom() { zoomAplicado = null; }
  };
})();
