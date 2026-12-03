// Vista Clara — ayuda con el mouse (F15 intensidades, F16 objetivo visible, F18 auto-activación,
// F19 doble clic contextual, F30 menús al pasar). Una extensión no puede mover el cursor real, así que:
//  1) se muestra un anillo filtrado (One Euro) que no tiembla,
//  2) el anillo se pega al botón más cercano (con histéresis) y muestra su nombre,
//  3) el gesto completo (pointerdown → click) se redirige a ese botón,
//  4) NUNCA se redirige hacia acciones sensibles (pagar, eliminar, enviar…) ni campos de formulario,
//  5) si dos botones están igual de cerca, no se elige ninguno.
(function () {
  if (VC.puntero) return;
  const root = document.documentElement;
  const AMBIG_PX = 8, KEEP_PX = 18, INSIDE_PX = 6;
  const CLICKABLE = 'a[href],button,input:not([type="hidden"]),select,textarea,label,summary,' +
    '[role="button"],[role="link"],[role="tab"],[role="menuitem"],[role="option"],[role="checkbox"],' +
    '[role="radio"],[role="switch"],[onclick]';
  const EDITABLES = 'input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]):not([type=reset]),' +
    'textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]';
  VC.CLICKABLE = CLICKABLE; VC.EDITABLES = EDITABLES;

  // ---- Sensibles (compartido con seguridad.js) ----
  const textoDe = (el) => [el.getAttribute('aria-label'), el.getAttribute('title'), el.value && el.type !== 'password' ? el.value : '', el.textContent]
    .filter(Boolean).join(' ');
  const CAMPOS_TARJETA = 'input[autocomplete^="cc-"],input[name*="card" i],input[name*="tarjeta" i],input[name*="cvv" i],input[name*="cvc" i]';
  // Botones de solo ícono: clases e ids del botón y de su ícono (svg, <i>, <use href="#icon-trash">, <img src="trash.svg">)
  const pistasDe = (el) => [el, ...el.querySelectorAll('svg, i, use, img')].slice(0, 6)
    .map((n) => [n.getAttribute('class'), n.id, n.getAttribute('href'), n.getAttribute('xlink:href'), n.getAttribute('src'), n.getAttribute('alt')].join(' '))
    .join(' ');
  VC.esAccionSensible = (el) => {
    if (!el || el.nodeType !== 1) return false;
    const href = el.tagName === 'A' ? el.getAttribute('href') || '' : '';
    const form = el.form || null;
    const esEnvio = !!form && ((el.tagName === 'BUTTON' && el.type === 'submit') ||
      (el.tagName === 'INPUT' && (el.type === 'submit' || el.type === 'image')));
    return VCU.esSensible({
      texto: textoDe(el),
      href,
      enCheckout: VCU.urlSensible(location.pathname + location.search + location.hash) && !/logout|sign-?out|cerrar-sesion/i.test(location.pathname),
      esEnvio,
      formAccion: esEnvio ? (el.getAttribute('formaction') || form.getAttribute('action') || '') : '',
      formConPago: esEnvio && !!form.querySelector(CAMPOS_TARJETA),
      pistas: pistasDe(el)
    });
  };
  // No se redirige NUNCA: acciones sensibles, campos, etiquetas y botones que envían formularios
  const noRedirigible = (el) => !!el && (VC.esAccionSensible(el) || el.matches('input, textarea, select, label') ||
    (el.form && el.type !== 'button'));

  VC.nombreDe = (el) => {
    if (!el) return '';
    const lbl = el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('alt');
    let t = lbl || (el.tagName === 'INPUT' ? (el.value || el.placeholder || '') : el.innerText || el.textContent || '');
    if (!t.trim()) { const img = el.querySelector && el.querySelector('img[alt]'); if (img) t = img.alt; }
    return t.replace(/\s+/g, ' ').trim().slice(0, 60);
  };

  // ---- Registro del último clic (F19) ----
  let ultimo = { el: null, t: -Infinity };
  const repetido = (el) => {
    const ms = VCU.debounceMs(VC.prefs);
    return ms > 0 && el && el === ultimo.el && performance.now() - ultimo.t < ms;
  };
  const anotar = (el) => { ultimo = { el, t: performance.now() }; };

  // ---- Estabilizador ----
  let params = null, filtro = null, active = false;
  let rawX = innerWidth / 2, rawY = innerHeight / 2, sx = rawX, sy = rawY;
  let raf = 0, snapEl = null, gesture = null, sobreUI = false;
  const ring = () => VC.ui.ring, etq = () => VC.ui.etq;

  const usable = (el) => el && !el.matches(':disabled,[aria-disabled="true"]') && !el.closest('[inert]');
  function clickableAt(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el || VC.isOurs(el)) return null;
    const c = el.closest(CLICKABLE);
    return usable(c) ? c : null;
  }
  const distancia = (el, x, y) => {
    const r = el.getBoundingClientRect();
    return Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
  };
  function findSnap(x, y) {
    const direct = clickableAt(x, y);
    if (direct) return { el: direct };
    const R = params.snapR, cands = new Map();
    for (const r of [R / 3, (2 * R) / 3, R]) {
      for (let a = 0; a < 12; a++) {
        const ang = (a * Math.PI) / 6;
        const el = clickableAt(x + r * Math.cos(ang), y + r * Math.sin(ang));
        if (el && !cands.has(el)) cands.set(el, distancia(el, x, y));
      }
    }
    const keys = [...cands.keys()];
    const lista = [...cands].filter(([el]) => !keys.some((o) => o !== el && el.contains(o))).sort((a, b) => a[1] - b[1]);
    if (!lista.length) return { el: null };
    if (lista.length > 1 && lista[1][1] - lista[0][1] < AMBIG_PX) return { el: null, ambiguo: true };
    return { el: lista[0][0] };
  }
  const near = (el, x, y, m) => {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    return x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m;
  };

  let hoverT = 0;
  function setSnap(el) {
    if (el === snapEl) return;
    if (snapEl) snapEl.classList.remove('vc-snap');
    snapEl = el;
    if (snapEl) snapEl.classList.add('vc-snap');
    ring().classList.toggle('snapped', !!snapEl);
    pintarEtiqueta();
    VC.emit('objetivo', snapEl);
    // F30 (experimental): abrir menús desplegables al dejar el anillo encima
    clearTimeout(hoverT);
    if (snapEl && VC.prefs.hoverMenus && (snapEl.matches('[aria-haspopup],[aria-expanded]') || snapEl.closest('nav li'))) {
      const t = snapEl;
      hoverT = setTimeout(() => {
        if (snapEl !== t) return;
        const r = t.getBoundingClientRect();
        const o = { bubbles: true, cancelable: true, view: window, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
        t.dispatchEvent(new PointerEvent('pointerover', o)); t.dispatchEvent(new MouseEvent('mouseover', o));
        t.dispatchEvent(new PointerEvent('pointerenter', { ...o, bubbles: false })); t.dispatchEvent(new MouseEvent('mouseenter', { ...o, bubbles: false }));
      }, 600);
    }
  }
  function pintarEtiqueta() {
    const e = etq();
    const nombre = snapEl && VC.prefs.etiquetaObjetivo ? VC.nombreDe(snapEl) : '';
    e.hidden = !active || !nombre || sobreUI;
    if (!e.hidden) e.textContent = (VC.esAccionSensible(snapEl) ? '⚠ ' : '') + nombre;
  }
  function updateSnap() {
    if (gesture) return; // durante el clic no se cambia de botón
    if (near(snapEl, sx, sy, KEEP_PX)) {
      const d = clickableAt(sx, sy);
      if (d && d !== snapEl && !snapEl.contains(d) && !d.contains(snapEl) && near(d, sx, sy, -INSIDE_PX)) setSnap(d);
      else if (!near(snapEl, sx, sy, 0) && findSnap(sx, sy).ambiguo) { setSnap(null); ring().classList.add('ambiguo'); return; }
      ring().classList.remove('ambiguo');
      return;
    }
    const f = findSnap(sx, sy);
    setSnap(f.el);
    ring().classList.toggle('ambiguo', !!f.ambiguo);
  }
  function tick(now) {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (!active) return;
    const f = filtro.filter(rawX, rawY, now || performance.now());
    sx = f.x; sy = f.y;
    ring().style.transform = `translate(${sx}px, ${sy}px)`;
    etq().style.transform = `translate(${Math.min(sx + 28, innerWidth - 330)}px, ${sy + 26}px)`;
    updateSnap();
    VC.emit('punto', { x: sx, y: sy });
    if (Math.hypot(rawX - sx, rawY - sy) > 0.3) raf = requestAnimationFrame(tick);
  }
  const schedule = () => { if (active && !raf) raf = requestAnimationFrame(tick); };

  // ---- F18: detector de temblor para auto-activar ----
  const detector = window.AMTremor.createTremorDetector();
  let autoUsada = false;
  function onMove(e) {
    rawX = e.clientX; rawY = e.clientY;
    if (VC.enModo() && !active && VC.prefs.asistencia === 'no' && VC.prefs.autoAsistencia && !autoUsada && !VC.esExtension) {
      const r = detector.update(e.clientX, e.clientY, performance.now());
      if (r && r.active) {
        autoUsada = true;
        const nivel = VC.prefs.ultimaIntensidad || 'moderada';
        VC.guardarPrefs({ asistencia: nivel });
        VC.ui.toast('Activamos la ayuda con el mouse para apuntar con más facilidad.', 'Desactivar',
          // «Desactivar» = no la quiere: tampoco se vuelve a activar sola en la próxima página
          () => VC.guardarPrefs({ asistencia: 'no', autoAsistencia: false, ultimaIntensidad: nivel }));
        VC.hablar('Activamos la ayuda con el mouse. Si no la quiere, use el botón Desactivar.');
      }
    }
    if (!active) { VC.emit('punto', { x: rawX, y: rawY, crudo: true }); return; }
    const ui = VC.isOurs(e.target);
    if (ui !== sobreUI) { sobreUI = ui; ring().classList.toggle('oculto', ui); pintarEtiqueta(); }
    schedule();
  }
  addEventListener('mousemove', onMove, { capture: true, passive: true });
  addEventListener('scroll', () => { if (active) { setSnap(null); schedule(); } }, { capture: true, passive: true });

  // ---- Clic redirigido ----
  const block = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  const skip = (e) => !active || !e.isTrusted || !VC.retirarSiHuerfano() || VC.isOurs(e.target) || e.button !== 0 || (e.pointerType && e.pointerType !== 'mouse');
  // Barra de desplazamiento de la página o de una lista con su propia barra (menús, carros laterales)
  const onScrollbar = (e) => {
    const t = e.target;
    if (t === root) return e.clientX >= root.clientWidth || e.clientY >= root.clientHeight;
    if (!t || t.nodeType !== 1 || (t.scrollHeight <= t.clientHeight && t.scrollWidth <= t.clientWidth)) return false;
    const r = t.getBoundingClientRect(), x = e.clientX - r.left - t.clientLeft, y = e.clientY - r.top - t.clientTop;
    return x >= t.clientWidth || y >= t.clientHeight || x < 0 || y < 0;
  };

  function onPointerDown(e) {
    if (!e.isTrusted) return; // nuestros eventos sintéticos no tocan el gesto en curso
    gesture = null;
    if (skip(e)) return;
    const source = e.target.closest && e.target.closest(CLICKABLE);
    if (onScrollbar(e) || (e.target.closest && e.target.closest(EDITABLES)) || noRedirigible(source) ||
      e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
    tick();
    const target = snapEl && snapEl.isConnected ? snapEl : null;
    // Sin objetivo, o sobre texto común: clic normal (se puede seleccionar texto y hacer doble clic)
    if (!target || (!source && e.target.closest && e.target.closest('p, li, h1, h2, h3, h4, h5, h6, td, th, span'))) return;
    if (target.contains(e.target)) { gesture = { mode: 'native', target }; return; }
    if (repetido(target)) { gesture = { mode: 'block' }; return block(e); }
    if (noRedirigible(target)) {
      gesture = { mode: 'block' };
      VC.emit('aviso', VC.esAccionSensible(target)
        ? 'Por seguridad, en este botón ponga el mouse justo encima antes de hacer clic.'
        : 'Para escribir o elegir en este campo, ponga el mouse justo encima.');
      return block(e);
    }
    gesture = { mode: 'redirect', target, x: e.clientX, y: e.clientY };
    block(e);
  }
  function onMouseDownUp(e) { if (!skip(e) && gesture && gesture.mode !== 'native') block(e); }
  function onPointerUp(e) {
    if (skip(e) || !gesture) return;
    const g = gesture;
    if (g.mode === 'redirect') {
      block(e);
      if (!g.target.isConnected || !usable(g.target) || noRedirigible(g.target) ||
        Math.hypot(e.clientX - g.x, e.clientY - g.y) > params.snapR) return;
      // ¿Está a la vista y sin nada encima? Si no, se avisa en vez de tragar el clic en silencio.
      const r = g.target.getBoundingClientRect();
      const cx = Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 2), cy = Math.min(Math.max(r.top + r.height / 2, 1), innerHeight - 2);
      const enPunto = document.elementFromPoint(cx, cy);
      if (!g.target.contains(enPunto)) {
        VC.emit('aviso', 'Ese botón está tapado o fuera de la pantalla. Ponga el mouse justo encima y haga clic.');
        return;
      }
      anotar(g.target);
      activar(g.target);
    } else if (g.mode === 'block') block(e);
  }
  function onClickEstab(e) {
    if (skip(e) || e.detail === 0) return;
    const g = gesture;
    gesture = null;
    if (g && g.mode !== 'native') block(e);
  }
  function activar(t) {
    t.classList.add('vc-flash');
    setTimeout(() => t.classList.remove('vc-flash'), 300);
    if (t.tagName === 'SELECT' && typeof t.showPicker === 'function') {
      t.focus({ preventScroll: true });
      try { t.showPicker(); } catch (err) { /* requiere gesto: el foco basta */ }
      return;
    }
    const r = t.getBoundingClientRect();
    const base = { bubbles: true, cancelable: true, composed: true, view: window, button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    const ptr = { ...base, pointerId: 1, pointerType: 'mouse', isPrimary: true };
    t.dispatchEvent(new PointerEvent('pointerdown', { ...ptr, buttons: 1 }));
    t.dispatchEvent(new MouseEvent('mousedown', { ...base, buttons: 1 }));
    if (typeof t.focus === 'function') t.focus({ preventScroll: true });
    t.dispatchEvent(new PointerEvent('pointerup', { ...ptr, buttons: 0 }));
    t.dispatchEvent(new MouseEvent('mouseup', { ...base, buttons: 0 }));
    t.click();
  }
  addEventListener('pointerdown', onPointerDown, true);
  addEventListener('mousedown', onMouseDownUp, true);
  addEventListener('mouseup', onMouseDownUp, true);
  addEventListener('pointerup', onPointerUp, true);
  addEventListener('click', onClickEstab, true);
  addEventListener('pointercancel', () => { gesture = null; }, true);

  // ---- F19: segundo clic involuntario en botones (también sin el anillo) ----
  // Solo en controles: en texto se puede hacer doble clic para seleccionar palabras.
  addEventListener('click', (e) => {
    if (!e.isTrusted || !VC.retirarSiHuerfano() || !VC.enModo() || VC.isOurs(e.target) || e.button !== 0) return;
    const c = e.target.closest && e.target.closest(CLICKABLE);
    if (!c || c.closest(EDITABLES)) return;
    if (VC.seguridad && VC.seguridad.esArmado(c)) return; // confirmado por la persona: pasa
    if (repetido(c)) { block(e); return; }
    anotar(c);
  }, true);

  function habilitar() {
    const nuevos = VCU.INTENSIDADES[VC.prefs.asistencia];
    if (active && nuevos === params) return;
    params = nuevos;
    filtro = window.AMTremor.createPointFilter(params);
    if (!active) { active = true; sx = rawX; sy = rawY; }
    root.classList.add('vc-estab');
    ring().hidden = false;
    tick();
  }
  function deshabilitar() {
    if (!active) return;
    active = false; gesture = null; params = null;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    root.classList.remove('vc-estab');
    setSnap(null);
    ring().hidden = true; etq().hidden = true;
  }

  // Atajo para la demo: Alt + Shift + T alterna la ayuda con el mouse
  addEventListener('keydown', (e) => {
    if (!(e.altKey && e.shiftKey && e.code === 'KeyT') || !VC.enModo()) return;
    if (!document.querySelector('meta[name="vista-clara-demo"]') && !VC.esExtension) return;
    e.preventDefault();
    VC.acciones['ayuda-mouse']();
  }, true);

  VC.puntero = {
    aplicar() {
      if (VC.enModo() && VC.prefs.asistencia !== 'no') habilitar(); else deshabilitar();
      if (!VC.enModo()) detector.reset();
      pintarEtiqueta();
    },
    // Oculta el anillo mientras hay un diálogo de Vista Clara a pantalla completa
    olvidarClic() { ultimo = { el: null, t: -Infinity }; }, // un clic detenido no cuenta como "primer clic"
    ocultarSi(on) { if (on !== sobreUI) { sobreUI = on; ring().classList.toggle('oculto', on); pintarEtiqueta(); } },
    activo: () => active,
    objetivo: () => snapEl,
    posicion: () => (active ? { x: sx, y: sy } : { x: rawX, y: rawY })
  };
})();
