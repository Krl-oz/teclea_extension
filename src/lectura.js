// Vista Clara — lectura (F12 escuchar, F13 al señalar, F14 lectura continua, F24 lectura fácil, F25 resumen de producto)
// Nunca se leen contraseñas, códigos de un solo uso ni datos de tarjetas.
(function () {
  if (VC.lectura) return;
  const PRIVADO = 'input[type=password], [autocomplete~="one-time-code"], [autocomplete^="cc-"], [autocomplete~="current-password"], [autocomplete~="new-password"]';
  const BLOQUES = 'h1, h2, h3, h4, h5, h6, p, li, blockquote, figcaption, td, th, dt, dd';
  const LEGIBLE = VC.CLICKABLE + ', ' + BLOQUES + ', label, img[alt], caption, summary';

  const privado = (el) => !!(el && el.closest && el.closest(PRIVADO));
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const limpio = (t) => String(t || '').replace(/\s+/g, ' ').trim();

  function textoLegible(el) {
    if (!el || VC.isOurs(el) || privado(el)) return '';
    if (el.tagName === 'IMG') return el.alt ? 'Imagen: ' + el.alt : '';
    if (el.matches('input, textarea, select')) {
      const lbl = (el.labels && el.labels[0] && el.labels[0].innerText) || el.getAttribute('aria-label') || el.placeholder || '';
      return limpio('Campo: ' + lbl);
    }
    const t = el.matches(VC.CLICKABLE) ? VC.nombreDe(el) : limpio(el.innerText || el.textContent).slice(0, 400);
    return t;
  }

  // ---- Último elemento señalado (para "Escuchar") ----
  let ultimoSenalado = null;
  addEventListener('mousemove', (e) => {
    if (!VC.enModo() || VC.isOurs(e.target)) return;
    const el = e.target.closest && e.target.closest(LEGIBLE);
    if (el) ultimoSenalado = el;
  }, { capture: true, passive: true });
  VC.on('objetivo', (el) => { if (el) ultimoSenalado = el; });

  function seleccion() {
    const s = getSelection();
    if (!s || s.isCollapsed) return '';
    const n = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
    if (privado(n) || VC.isOurs(n)) return '';
    return limpio(s.toString()).slice(0, 4000);
  }

  // ---- F13: leer al señalar (1 s quieto sobre algo) ----
  let dwellT = 0, dwellEl = null, leidoEl = null;
  VC.on('punto', ({ x, y }) => {
    if (!VC.enModo() || VC.prefs.voz !== 'senalar' || (VC.ui && VC.ui.abierto && VC.ui.abierto !== 'panel')) return;
    let el = document.elementFromPoint(x, y);
    if (!el || VC.isOurs(el)) { clearTimeout(dwellT); dwellEl = null; return; }
    el = (VC.puntero.activo() && VC.puntero.objetivo()) || el.closest(LEGIBLE);
    if (el === dwellEl) return;
    dwellEl = el;
    clearTimeout(dwellT);
    if (!el || el === leidoEl) return;
    dwellT = setTimeout(() => {
      if (dwellEl !== el || continua) return;
      if (VC.voz.explicando()) { dwellEl = null; return; } // el asistente está explicando: no se le corta
      const t = textoLegible(el);
      if (t && VC.voz.decir(t, { contenido: true })) leidoEl = el;
    }, 1000);
  });

  // ---- F14: lectura continua del contenido principal ----
  let continua = null; // { bloques, i }
  function contenedorPrincipal() {
    const cands = [...document.querySelectorAll('main, [role=main], article')].filter((el) => !VC.isOurs(el) && visible(el));
    cands.sort((a, b) => limpio(b.innerText).length - limpio(a.innerText).length);
    return cands[0] || document.body;
  }
  function bloquesDe(cont) {
    const out = [];
    cont.querySelectorAll(BLOQUES).forEach((el) => {
      if (VC.isOurs(el) || privado(el) || !visible(el) || el.closest('nav, footer, aside, [aria-hidden=true]')) return;
      if (el.parentElement && el.parentElement.closest(BLOQUES) && cont.contains(el.parentElement.closest(BLOQUES))) return; // sin repetir anidados
      const t = limpio(el.innerText);
      if (t.length > 1) out.push({ el, t });
    });
    return out;
  }
  function marcar(el, on) { if (el) el.classList.toggle('vc-leyendo', on); }
  function pararContinua() {
    if (!continua) return;
    marcar(continua.bloques[continua.i] && continua.bloques[continua.i].el, false);
    continua = null;
  }
  function leerBloque() {
    if (!continua) return;
    const b = continua.bloques[continua.i];
    if (!b) { pararContinua(); return; }
    marcar(b.el, true);
    b.el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    const yo = continua;
    const ok = VC.voz.decir(b.t, {
      contenido: true, siempre: true,
      onEnd: (r) => {
        if (continua !== yo) return;
        marcar(b.el, false);
        if (r === 'end') { continua.i++; leerBloque(); } else pararContinua();
      }
    });
    if (!ok) pararContinua();
  }

  // ---- F24: vista de lectura fácil ----
  const crear = (tag, txt, attrs) => { const n = document.createElement(tag); if (txt) n.textContent = txt; Object.assign(n, attrs || {}); return n; };
  function barra(extra) {
    const b = crear('div', '', { className: 'barra' });
    b.append(crear('button', 'Cerrar', { className: 'big' }), ...extra);
    b.firstChild.dataset.act = 'cerrar-hoja';
    return b;
  }
  const boton = (txt, act, primario) => { const b = crear('button', txt, { className: 'big' + (primario ? ' primary' : '') }); b.dataset.act = act; return b; };

  let hojaBloques = [];
  function lecturaFacil() {
    const cont = contenedorPrincipal();
    const bloques = bloquesDe(cont);
    const total = bloques.reduce((a, b) => a + b.t.length, 0);
    const nodos = [barra([boton('🔊 Leer en voz alta', 'hoja-leer', true), boton('■ Detener', 'detener-voz')])];
    nodos.push(crear('h1', limpio(document.title) || 'Lectura fácil'));
    hojaBloques = [];
    if (total < 400) {
      nodos.push(crear('p', 'No pudimos preparar una vista de lectura fácil para esta página. Puede agrandar la letra con A+ o usar "Leer esta página".'));
    } else {
      let lista = null;
      bloques.forEach(({ el, t }) => {
        const tag = el.tagName;
        let n;
        if (tag === 'LI') {
          if (!lista) { lista = crear('ul'); nodos.push(lista); }
          n = crear('li', t); lista.appendChild(n);
        } else {
          lista = null;
          n = crear(/^H[1-3]$/.test(tag) ? 'h2' : /^H[4-6]$/.test(tag) ? 'h3' : 'p', t);
          nodos.push(n);
        }
        hojaBloques.push({ el: n, t });
      });
    }
    VC.ui.abrirHoja(nodos);
    VC.hablar('Vista de lectura fácil. Para escuchar el texto, use Leer en voz alta.');
  }
  function leerHoja(i = 0) {
    const b = hojaBloques[i];
    if (!b || VC.ui.abierto !== 'hoja') return;
    b.el.classList.add('leyendo');
    b.el.scrollIntoView({ block: 'center' });
    VC.voz.decir(b.t, { contenido: true, siempre: true, onEnd: (r) => {
      b.el.classList.remove('leyendo');
      if (r === 'end') leerHoja(i + 1);
    } });
  }

  // ---- F25: resumen de producto desde JSON-LD (datos que la propia tienda publica) ----
  function producto() {
    const encontrados = [];
    const visitar = (o) => {
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o)) return o.forEach(visitar);
      const t = o['@type'];
      if (t === 'Product' || (Array.isArray(t) && t.includes('Product'))) encontrados.push(o);
      if (o['@graph']) visitar(o['@graph']);
    };
    document.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
      try { visitar(JSON.parse(s.textContent)); } catch (e) { /* JSON inválido: se ignora */ }
    });
    return encontrados[0] || null;
  }
  function precioTexto(offers) {
    const o = Array.isArray(offers) ? offers[0] : offers;
    if (!o) return '';
    const precio = Number(o.price || o.lowPrice);
    if (!isFinite(precio) || precio <= 0) return '';
    const mon = o.priceCurrency || 'CLP';
    if (mon === 'CLP') return '$' + new Intl.NumberFormat('es-CL').format(precio);
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: mon }).format(precio);
  }
  const DISPONIBLE = { InStock: 'Disponible', OutOfStock: 'Agotado', PreOrder: 'En preventa', LimitedAvailability: 'Pocas unidades', InStoreOnly: 'Solo en tienda', OnlineOnly: 'Solo en internet' };
  function resumenProducto() {
    const p = producto();
    if (!p) return VC.emit('aviso', 'Esta página no tiene información de producto que podamos resumir.');
    const o = Array.isArray(p.offers) ? p.offers[0] : p.offers || {};
    const disp = o.availability ? DISPONIBLE[String(o.availability).split('/').pop()] || '' : '';
    const marca = p.brand ? (typeof p.brand === 'string' ? p.brand : p.brand.name) : '';
    const rating = p.aggregateRating && p.aggregateRating.ratingValue
      ? `${String(p.aggregateRating.ratingValue).replace('.', ',')} de 5 (${p.aggregateRating.reviewCount || p.aggregateRating.ratingCount || 0} opiniones)` : '';
    const filas = [['Producto', limpio(p.name)], ['Marca', limpio(marca)], ['Precio', precioTexto(p.offers)], ['Disponibilidad', disp], ['Evaluación', rating]]
      .filter(([, v]) => v);
    const desc = limpio(p.description).slice(0, 300);
    const nodos = [barra([boton('🔊 Leer resumen', 'hoja-leer', true), boton('■ Detener', 'detener-voz')])];
    nodos.push(crear('h1', 'Resumen del producto'));
    const dl = crear('dl');
    hojaBloques = [];
    filas.forEach(([k, v]) => {
      const dt = crear('dt', k); dt.style.fontWeight = '700';
      const dd = crear('dd', v); dd.style.margin = '0 0 12px';
      dl.append(dt, dd);
      hojaBloques.push({ el: dd, t: `${k}: ${v}.` });
    });
    nodos.push(dl);
    if (desc) { const d = crear('p', desc + (p.description.length > 300 ? '…' : '')); nodos.push(d); hojaBloques.push({ el: d, t: desc }); }
    nodos.push(crear('p', 'Información publicada por la tienda en esta página. Revise el precio final antes de comprar.', { className: '' }));
    VC.ui.abrirHoja(nodos);
    if (VC.prefs.voz !== 'no') leerHoja(0);
  }

  // ---- Acciones ----
  Object.assign(VC.acciones, {
    escuchar: () => {
      pararContinua();
      const t = seleccion() || textoLegible(ultimoSenalado);
      if (!t) return VC.emit('aviso', 'Seleccione un texto o ponga el mouse sobre lo que quiere escuchar, y luego presione Escuchar.');
      VC.voz.decir(t, { contenido: true, siempre: true });
    },
    'leer-pagina': () => {
      VC.voz.callar();
      pararContinua();
      const bloques = bloquesDe(contenedorPrincipal());
      if (!bloques.length) return VC.emit('aviso', 'No encontramos texto para leer en esta página.');
      if (VC.ui.abierto === 'panel') VC.ui.cerrarPanel();
      continua = { bloques, i: 0 };
      leerBloque();
    },
    'lectura-facil': () => { pararContinua(); VC.voz.callar(); lecturaFacil(); },
    'resumen-producto': () => { pararContinua(); VC.voz.callar(); resumenProducto(); },
    'hoja-leer': () => { VC.voz.callar(); leerHoja(0); }
  });
  const detenerOrig = VC.acciones['detener-voz'];
  VC.acciones['detener-voz'] = (b, e) => { pararContinua(); detenerOrig(b, e); };

  // Escape: detener la voz
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && VC.voz.hablando()) { pararContinua(); VC.voz.callar(); }
  }, true);
  VC.on('cambio', () => { if (!VC.enModo()) pararContinua(); });

  let cacheProd = { t: 0, v: false };
  const hayProducto = () => {
    const ahora = Date.now();
    if (ahora - cacheProd.t > 2000) cacheProd = { t: ahora, v: !!producto() };
    return cacheProd.v;
  };
  VC.lectura = { hayProducto, parar: pararContinua };
})();
