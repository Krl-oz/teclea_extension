// Vista Clara — asistente guía en tiendas, «¿Dónde estoy?» y aviso de vueltas.
// Principio: GUIAR, no hacer. El asistente encuentra el botón, lo marca con un borde amarillo, dice dónde está
// y espera a que la persona haga el clic. Nunca hace clic, nunca escribe, nunca paga.
// Tampoco vuelve atrás sola: enseña la flecha «←» y vuelve solo cuando la persona presiona el botón «← Volver».
(function () {
  if (VC.guia) return;
  const G = window.VCG, ui = VC.ui, shadow = ui.shadow, raiz = shadow.querySelector('.vc');
  const esDemo = () => !!document.querySelector('meta[name="vista-clara-demo"]');
  const tienda = () => G.tiendaDe(location.hostname, esDemo());
  const enTienda = () => !VC.esExtension && (tienda() !== 'generica' || VC.esSitioInvitacion());
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  // Las explicaciones del asistente terminan antes de leer otra cosa (prioridad: ver voz.js)
  const decir = (t) => VC.voz.decir(t, { siempre: true, prioridad: true });

  // ------------------------------------------------------------------
  // Interfaz (dentro del mismo Shadow DOM de Vista Clara)
  // ------------------------------------------------------------------
  const estilo = document.createElement('style');
  estilo.textContent = `
    .pill-volver { min-height: 60px; padding: 0 20px 0 14px; border-radius: 32px; border: 3px solid #111; background: #fff;
      color: #111; font-size: 20px; font-weight: 800; box-shadow: 0 4px 14px rgba(0,0,0,.35); display: inline-flex; align-items: center; gap: 6px; }
    .pill-volver .simbolo { font-size: 34px; line-height: 1; }
    .pill-guia { min-height: 60px; padding: 0 22px; border-radius: 32px; border: 3px solid #111; background: #ffd23f;
      color: #111; font-size: 20px; font-weight: 800; box-shadow: 0 4px 14px rgba(0,0,0,.35); }
    .asis { position: fixed; top: 16px; width: min(440px, 94vw); max-height: calc(100vh - 32px); overflow: auto;
      background: #fff; color: #111; border: 3px solid #0b3d91; border-radius: 16px; padding: 18px 20px 20px;
      font-size: 19px; line-height: 1.5; box-shadow: 0 10px 40px rgba(0,0,0,.4); }
    .lado-derecha .asis { right: 16px; } .lado-izquierda .asis { left: 16px; }
    .asis .preguntas { display: grid; gap: 8px; margin: 10px 0 14px; }
    .asis .preguntas .big { text-align: left; }
    .asis .respuesta { background: #eef3ff; border: 2px solid #0b3d91; border-radius: 12px; padding: 12px 14px; margin-top: 12px; }
    .asis .respuesta:empty { display: none; }
    .asis .mic-permiso { background: #fff8e1; border: 2px solid #e0a000; border-radius: 12px; padding: 12px 14px; margin-top: 10px; }
    .asis .mic-on { background: #b00020; color: #fff; border-color: #b00020; }
    .asis .mic-bloqueado { background: #ffeef0; border: 2px solid #b00020; border-radius: 12px; padding: 12px 14px; margin-top: 10px; }
    .asis ol { margin: 6px 0 10px; padding-left: 26px; } .asis li { margin-bottom: 6px; }
    .flecha-permiso { position: fixed; top: 8px; left: 8px; max-width: min(420px, 90vw); background: #ffd23f; color: #111;
      border: 4px solid #111; border-radius: 16px; padding: 12px 16px; font-size: 22px; font-weight: 800; line-height: 1.3;
      box-shadow: 0 6px 24px rgba(0,0,0,.45); pointer-events: none; }
    .flecha-permiso .f { display: block; font-size: 44px; line-height: 1; }
    @media (prefers-reduced-motion: no-preference) { .flecha-permiso .f { animation: vc-apunta 1s ease-in-out infinite; } }
    @keyframes vc-apunta { 50% { transform: translate(-6px, -6px); } }
    .asis .acciones-donde .big { flex: 1; min-width: 180px; }
    .barra-guia { position: fixed; left: 50%; transform: translateX(-50%); width: min(720px, 94vw); background: #111; color: #fff;
      border: 3px solid #ffd23f; border-radius: 16px; padding: 14px 18px; font-size: 20px; line-height: 1.4; box-shadow: 0 6px 24px rgba(0,0,0,.4); }
    .barra-guia.abajo { bottom: 20px; } .barra-guia.arriba { top: 16px; } .barra-guia.arriba.bajo-flecha { top: 150px; }
    .barra-guia p { margin: 0 0 10px; }
    .barra-guia .big { background: #fff; }
    .barra-guia .big.primary { background: #ffd23f; color: #111; border-color: #ffd23f; }
    .marca { position: fixed; left: 0; top: 0; pointer-events: none; border: 6px solid #ffd23f; border-radius: 12px;
      outline: 3px solid #0b3d91; box-shadow: 0 0 0 100vmax rgba(0,0,0,.35); }
    @media (prefers-reduced-motion: no-preference) { .marca { animation: vc-latido 1.2s ease-in-out infinite; } }
    @keyframes vc-latido { 50% { outline-offset: 6px; } }
    .marca-etq { position: fixed; left: 0; top: 0; pointer-events: none; background: #ffd23f; color: #111; font-size: 20px; font-weight: 800;
      padding: 6px 14px; border-radius: 10px; border: 3px solid #0b3d91; white-space: nowrap; }
  `;
  shadow.appendChild(estilo);

  // La marca va primero: el asistente y la barra quedan por encima del oscurecido
  const capaMarca = document.createElement('div');
  capaMarca.innerHTML = '<div class="marca" hidden aria-hidden="true"></div><div class="marca-etq" hidden aria-hidden="true"></div>';
  raiz.prepend(...capaMarca.children);

  const capa = document.createElement('div');
  capa.innerHTML = `
    <div class="asis" role="dialog" aria-modal="false" aria-labelledby="vc-asis-t" hidden>
      <div class="cab"><h2 id="vc-asis-t">¿Qué busca?</h2><button class="min" data-act="guia-cerrar">Cerrar</button></div>
      <p class="nota">Elija una pregunta o escríbala. Le marco en la página dónde está; el clic lo hace usted.</p>
      <div class="row"><input type="text" class="guia-txt" maxlength="120" placeholder="Escriba su pregunta" aria-label="Escriba su pregunta">
        <button class="big" data-act="guia-preguntar">Preguntar</button></div>
      <button class="big wide" data-act="guia-mic">🎤 Preguntar hablando</button>
      <div class="mic-permiso" hidden>
        <p><strong>Para preguntar hablando, hay que activar el micrófono.</strong></p>
        <ol>
          <li>Presione «Sí, activar el micrófono».</li>
          <li>Arriba a la izquierda, Chrome le preguntará si esta página puede usar el micrófono. Presione <strong>«Permitir»</strong>.
            Si no lo acepta, no podrá preguntar hablando (pero sí escribiendo).</li>
        </ol>
        <p class="nota">Para entender lo que dice, Chrome envía el audio a Google. Teclea+ no guarda el audio.</p>
        <div class="row"><button class="big primary" data-act="guia-mic-si">Sí, activar el micrófono</button><button class="big" data-act="guia-mic-no">No, gracias</button></div>
      </div>
      <div class="mic-bloqueado" hidden>
        <p><strong>El micrófono está bloqueado en esta página.</strong> Para activarlo:</p>
        <ol>
          <li>Arriba, a la izquierda de la dirección de la página, haga clic en el ícono pequeño (🔒 o ⚙).</li>
          <li>Busque «Micrófono» y elija <strong>«Permitir»</strong>.</li>
          <li>Recargue la página y vuelva a presionar «Preguntar hablando».</li>
        </ol>
      </div>
      <div class="respuesta" aria-live="polite"></div>
      <div class="row acciones-donde" hidden>
        <button class="big" data-act="guia-volver">← ¿Cómo vuelvo atrás?</button>
        <button class="big" data-act="guia-preg" data-id="inicio">Marcar el inicio de la tienda</button>
      </div>
      <h3>Preguntas frecuentes</h3>
      <div class="preguntas"></div>
    </div>
    <div class="flecha-permiso flecha-volver" role="status" hidden><span class="f" aria-hidden="true">↖</span>Arriba, el navegador tiene la misma flecha ← para volver</div>
    <div class="flecha-permiso" role="status" hidden><span class="f" aria-hidden="true">↖</span>Presione «Permitir» en el mensaje de Chrome, aquí arriba</div>
    <div class="barra-guia abajo" role="status" hidden>
      <p class="bg-txt"></p>
      <div class="row">
        <button class="big" data-act="guia-repetir">🔊 Repetir</button>
        <button class="big" data-act="guia-quitar">Quitar la marca</button>
        <button class="big primary" data-act="guia-abrir">Otra pregunta</button>
      </div>
    </div>`;
  raiz.append(...capa.children);
  const pill = document.createElement('button');
  pill.className = 'pill-guia'; pill.dataset.act = 'guia-abrir'; pill.hidden = true; pill.textContent = '❓ ¿Qué busca?';
  shadow.querySelector('.dock').prepend(pill);
  // Botón «← Volver» propio: siempre con la misma flecha que usa el navegador, para que la persona aprenda el símbolo
  const pillVolver = document.createElement('button');
  pillVolver.className = 'pill-volver'; pillVolver.dataset.act = 'volver-atras'; pillVolver.hidden = true;
  pillVolver.setAttribute('aria-label', 'Volver a la página anterior');
  pillVolver.innerHTML = '<span class="simbolo" aria-hidden="true">←</span> Volver';
  shadow.querySelector('.dock').prepend(pillVolver);

  const $ = (s) => shadow.querySelector(s);
  const flechaVolver = $('.flecha-volver');
  let flechaVolverT = 0;
  const asis = $('.asis'), barra = $('.barra-guia'), marca = $('.marca'), etq = $('.marca-etq'), entrada = $('.guia-txt');
  const respuesta = $('.respuesta'), accionesDonde = $('.acciones-donde');
  G.INTENCIONES.forEach((it) => {
    const b = document.createElement('button');
    b.className = 'big wide'; b.dataset.act = 'guia-preg'; b.dataset.id = it.id; b.textContent = it.boton;
    $('.preguntas').appendChild(b);
  });

  let abierto = false;
  function pintar() {
    const pillVC = shadow.querySelector('.pill');
    pill.hidden = !(VC.enModo() && enTienda()) || abierto || !barra.hidden || pillVC.hidden;
    pillVolver.hidden = !VC.enModo() || VC.esExtension || pillVC.hidden;
    const sec = shadow.querySelector('.sec-guia');
    if (sec) sec.hidden = !enTienda();
  }
  // ui.render se llama desde muchos lugares: se envuelve para que el botón siga al resto
  const renderOriginal = ui.render;
  ui.render = () => { renderOriginal(); pintar(); };

  function abrir() {
    ui.alFrente();
    if (ui.abierto === 'panel') ui.cerrarPanel();
    abierto = true;
    asis.hidden = false; barra.hidden = true;
    respuesta.textContent = ''; accionesDonde.hidden = true; $('.mic-permiso').hidden = true; $('.mic-bloqueado').hidden = true;
    pintar();
    entrada.value = '';
    $('[data-act="guia-cerrar"]').focus({ preventScroll: true });
    decir('¿Qué busca? Elija una pregunta, o escríbala.');
  }
  // Un solo temporizador para lo que el asistente dice «un momento después»: una pregunta nueva o cerrar lo cancela
  let luegoT = 0;
  const luego = (fn, ms) => { clearTimeout(luegoT); luegoT = setTimeout(fn, ms); return luegoT; };
  function cerrar() {
    clearTimeout(luegoT);
    abierto = false; asis.hidden = true;
    detenerMic();
    pintar();
  }

  // ------------------------------------------------------------------
  // Encontrar en la página
  // ------------------------------------------------------------------
  const visible = (el) => {
    if (!el || el.nodeType !== 1 || VC.isOurs(el)) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05;
  };
  const nombreDe = (el) => [el.getAttribute('aria-label'), el.getAttribute('title'), el.getAttribute('placeholder'),
    el.getAttribute('alt'), (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60)].filter(Boolean).join(' ');
  const clicable = (el) => (el.matches('input, textarea, select') ? el : el.closest(VC.CLICKABLE) || el);

  function encontrar(it) {
    // 1) Selectores escritos a mano para esta tienda
    for (const s of (it.sel && it.sel[tienda()]) || []) {
      let el = null;
      try { el = [...document.querySelectorAll(s)].find(visible); } catch (e) { /* selector inválido */ }
      if (el) return [clicable(el)];
    }
    // 2) Búsqueda por texto, aria-label y destino del enlace, en cualquier tienda
    if (!it.texto && !it.href) return [];
    const cand = [];
    document.querySelectorAll(VC.CLICKABLE + ',input[type=search],input[type=text]').forEach((el) => {
      if (VC.isOurs(el)) return;
      const nombre = nombreDe(el), href = el.getAttribute('href') || '';
      let p = 0;
      if (it.texto && it.texto.test(nombre)) p += nombre.length <= 30 ? 4 : 3;
      if (it.href && href && it.href.test(href)) p += 2;
      if (!p || !visible(el)) return;
      const r = el.getBoundingClientRect();
      if (it.arriba && r.top + scrollY < 240) p += 2;
      cand.push({ el, p, y: r.top + scrollY });
    });
    cand.sort((a, b) => b.p - a.p || a.y - b.y);
    return cand.map((c) => c.el);
  }

  // Ventanas emergentes de la página (no las de Vista Clara)
  function ventanaAbierta() {
    const sel = '[role="dialog"],[aria-modal="true"],dialog[open],[class*="modal" i],[class*="popup" i]';
    const area = innerWidth * innerHeight;
    const lista = [...document.querySelectorAll(sel)].filter((el) => {
      if (!visible(el)) return false;
      const r = el.getBoundingClientRect();
      return r.width * r.height > area * 0.08 && r.bottom > 0 && r.top < innerHeight;
    });
    return lista[lista.length - 1] || null;
  }
  function botonCerrar(v) {
    const re = /^\s*(x|×|✕|✖|╳)\s*$|cerrar|close|no,? gracias|ahora no|omitir|rechazar/i;
    return [...v.querySelectorAll('button,[role="button"],a')].find((b) => visible(b) && re.test(nombreDe(b))) || null;
  }

  // Precio: primero los datos estructurados (JSON-LD), después el texto con $ más grande
  function precio() {
    let valor = null;
    document.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
      if (valor) return;
      try {
        const buscar = (o) => {
          if (!o || typeof o !== 'object' || valor) return;
          if (Array.isArray(o)) return o.forEach(buscar);
          const tipo = [].concat(o['@type'] || []);
          if (tipo.includes('Product') && o.offers) {
            const of = [].concat(o.offers)[0] || {};
            const v = of.price || of.lowPrice;
            if (v) valor = Number(v);
          }
          Object.values(o).forEach(buscar);
        };
        buscar(JSON.parse(s.textContent));
      } catch (e) { /* JSON inválido */ }
    });
    const fmt = valor ? '$' + Math.round(valor).toLocaleString('es-CL') : null;
    let mejor = null, tam = 0;
    document.querySelectorAll('body *').forEach((el) => {
      if (el.children.length > 2 || VC.isOurs(el)) return;
      const t = (el.textContent || '').trim();
      if (t.length > 16 || !/\$\s?\d/.test(t)) return;
      if (fmt && t.replace(/\s/g, '') !== fmt) return;
      if (!visible(el)) return;
      const f = parseFloat(getComputedStyle(el).fontSize) || 0;
      if (f > tam) { mejor = el; tam = f; }
    });
    const texto = fmt || (mejor && mejor.textContent.trim());
    return texto ? { el: mejor, texto } : null;
  }

  // ------------------------------------------------------------------
  // Marca sobre el elemento (no bloquea los clics)
  // ------------------------------------------------------------------
  let marcado = null, rafM = 0, marcaT = 0, ultimaRespuesta = '';
  function marcar(el, etiqueta) {
    ui.alFrente();
    quitarMarca();
    marcado = el;
    const r = el.getBoundingClientRect();
    if (r.top < 60 || r.bottom > innerHeight - 160 || r.left < 0 || r.right > innerWidth) {
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
    }
    etq.textContent = '👉 ' + etiqueta;
    marca.hidden = false; etq.hidden = false;
    seguir();
    marcaT = setTimeout(() => { quitarMarca(); barra.hidden = true; pintar(); }, 90000);
  }
  function seguir() {
    if (!marcado) return;
    if (!marcado.isConnected) { quitarMarca(); return; }
    const r = marcado.getBoundingClientRect(), m = 8;
    marca.style.transform = `translate(${r.left - m}px, ${r.top - m}px)`;
    marca.style.width = r.width + 2 * m + 'px'; marca.style.height = r.height + 2 * m + 'px';
    const arribaEtq = r.top - 56 > 0;
    etq.style.transform = `translate(${Math.max(8, Math.min(r.left, innerWidth - 340))}px, ${arribaEtq ? r.top - m - 50 : r.bottom + m + 8}px)`;
    // la barra se va al lado contrario del elemento marcado
    const abajo = r.top + r.height / 2 < innerHeight * 0.55;
    barra.classList.toggle('abajo', abajo); barra.classList.toggle('arriba', !abajo);
    barra.classList.toggle('bajo-flecha', !flechaVolver.hidden); // no tapar la flecha que señala la del navegador
    rafM = requestAnimationFrame(seguir);
  }
  function quitarMarca() {
    cancelAnimationFrame(rafM); clearTimeout(marcaT); clearTimeout(luegoT);
    marcado = null; marca.hidden = true; etq.hidden = true;
  }
  // La persona encontró el botón: se felicita y se quita la marca (cualquier clic o foco dentro de lo marcado)
  function logrado(e) {
    if (!marcado || VC.isOurs(e.target) || !(marcado === e.target || marcado.contains(e.target))) return;
    const campo = marcado.matches('input, textarea');
    quitarMarca(); barra.hidden = true; pintar();
    decir(campo ? '¡Muy bien! Ahora escriba lo que busca y presione la tecla Enter.' : '¡Muy bien, lo encontró!');
  }
  addEventListener('click', logrado, true);
  addEventListener('focusin', logrado, true);

  function mostrarEnBarra(texto) {
    ultimaRespuesta = texto;
    cerrar();
    shadow.querySelector('.bg-txt').textContent = texto;
    barra.hidden = false; pintar();
    decir(texto);
  }
  function mostrarEnAsistente(texto, { donde = false } = {}) {
    ultimaRespuesta = texto;
    if (!abierto) abrir();
    respuesta.textContent = texto;
    accionesDonde.hidden = !donde;
    asis.scrollTop = 0; // la respuesta queda arriba, a la vista
    decir(texto);
  }

  // ------------------------------------------------------------------
  // Responder
  // ------------------------------------------------------------------
  const nombreTienda = () => (G.TIENDAS_GUIA[tienda()] || {}).nombre || location.hostname.replace(/^www\./, '');
  // Corto: solo la tienda y la sección (no lee títulos ni textos de la página)
  function dondeEstoy() {
    const tipo = G.tipoDePagina(location.href, { producto: !!(VC.lectura && VC.lectura.hayProducto()) });
    mostrarEnAsistente(G.fraseDondeEstoy(nombreTienda(), tipo, { ventana: !!ventanaAbierta() }), { donde: true });
  }
  // Volver: se ENSEÑA, no se hace solo. Se marca el botón «←» de Vista Clara (abajo) y una flecha señala
  // la del navegador (arriba a la izquierda), para que la persona aprenda el símbolo y haga el clic.
  function volver() {
    if (history.length <= 1) {
      mostrarEnAsistente('Esta pestaña no tiene una página anterior. Le marco el inicio de la tienda para que pueda volver desde ahí.');
      return luego(() => responder('inicio'), 2500);
    }
    const boton = shadow.querySelector('.pill-volver');
    cerrar();
    if (boton && !boton.hidden) marcar(boton, 'Volver');
    flechaVolver.hidden = false;
    clearTimeout(flechaVolverT);
    flechaVolverT = setTimeout(() => { flechaVolver.hidden = true; }, 20000);
    luego(() => mostrarEnBarra('Para volver a la página anterior, presione la flecha que apunta a la izquierda: ←. ' +
      'La tiene aquí abajo, en el botón «← Volver», y también arriba a la izquierda del navegador. Hágalo usted: presione la flecha.'), 450);
  }
  function cerrarVentana(it) {
    const v = ventanaAbierta();
    if (!v) return mostrarEnAsistente(it.sinMarca + ' Si algo le tapa la pantalla, pruebe la tecla Escape, arriba a la izquierda del teclado.');
    const b = botonCerrar(v);
    if (!b) return mostrarEnAsistente('Hay una ventana abierta, pero no encontré su botón para cerrar. Presione la tecla Escape, arriba a la izquierda del teclado.');
    marcar(b, 'Cerrar');
    luego(() => mostrarEnBarra(`El botón para cerrar está ${G.describirPosicion(b.getBoundingClientRect(), innerWidth, innerHeight)}. ${it.accion}`), 450);
  }

  function responder(id, textoOriginal) {
    detenerMic();
    quitarMarca(); barra.hidden = true; // nunca dejar marcado algo de la pregunta anterior
    const it = G.INTENCIONES.find((x) => x.id === id);
    if (!it) {
      return mostrarEnAsistente('No entendí la pregunta. Pruebe con otras palabras, por ejemplo «dónde está el carro», o elija una pregunta de la lista.');
    }
    if (it.especial === 'donde') return dondeEstoy();
    if (it.especial === 'volver') return volver();
    if (it.especial === 'cerrar') return cerrarVentana(it);
    if (it.leerPrecio) {
      const p = precio();
      if (!p) return mostrarEnAsistente(it.sinMarca);
      const dicho = p.texto.replace(/\$\s?/, '') + ' pesos';
      if (p.el) { marcar(p.el, 'Precio'); return luego(() => mostrarEnBarra(`El precio es ${dicho}. Lo marqué en la página.`), 450); }
      return mostrarEnAsistente(`El precio es ${dicho}.`);
    }
    const lista = encontrar(it);
    if (!lista.length) return mostrarEnAsistente(it.sinMarca);
    const el = lista[0];
    marcar(el, cap(it.nombre.replace(/^(el|la) /, '')));
    const extra = [];
    if (lista.length > 1 && it.varios) extra.push(it.varios);
    if (it.id === 'buscar') { const prod = G.productoBuscado(textoOriginal || ''); if (prod) extra.push(`Escriba: ${prod}.`); }
    // Se espera a que termine el desplazamiento para describir la posición final
    luego(() => {
      const pos = G.describirPosicion(el.getBoundingClientRect(), innerWidth, innerHeight);
      mostrarEnBarra(`${cap(it.nombre)} está ${pos}. Lo marqué con un borde amarillo. ${it.accion} ${extra.join(' ')}`.replace(/\s+/g, ' ').trim());
    }, 450);
  }
  function preguntarTexto(t) {
    const id = G.entenderPregunta(t);
    responder(id, t);
  }

  // ------------------------------------------------------------------
  // Preguntar hablando (opcional, con autorización: el audio va a Google)
  // ------------------------------------------------------------------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  const botonMic = $('[data-act="guia-mic"]');
  const flecha = $('.flecha-permiso:not(.flecha-volver)');
  function detenerMic() {
    if (rec) { try { rec.abort(); } catch (e) { /* */ } rec = null; }
    flecha.hidden = true;
    botonMic.textContent = '🎤 Preguntar hablando'; botonMic.classList.remove('mic-on');
  }
  // Estado del permiso del micrófono en esta página: 'granted' | 'prompt' | 'denied' | null (no se sabe)
  async function permisoMic() {
    try { return (await navigator.permissions.query({ name: 'microphone' })).state; } catch (e) { return null; }
  }
  function micBloqueado() {
    detenerMic();
    $('.mic-permiso').hidden = true;
    $('.mic-bloqueado').hidden = false;
    asis.scrollTop = 0;
    decir('El micrófono está bloqueado en esta página. Le dejé los pasos para activarlo. Mientras tanto, puede escribir la pregunta.');
  }
  async function escuchar() {
    if (!SR) return mostrarEnAsistente('Este navegador no permite preguntar hablando. Escriba la pregunta o elija una de la lista.');
    if (rec) return detenerMic();
    if (!VC.prefs.permitirVozEntrada) {
      $('.mic-permiso').hidden = false; $('.mic-bloqueado').hidden = true;
      decir('Para preguntar hablando, hay que activar el micrófono. Presione «Sí, activar el micrófono», y luego, en el mensaje de Chrome de arriba, presione Permitir.');
      return;
    }
    const permiso = await permisoMic();
    if (permiso === 'denied') return micBloqueado();
    VC.voz.callar(); // que no se escuche a sí mismo
    rec = new SR();
    rec.lang = 'es-CL'; rec.interimResults = false; rec.maxAlternatives = 3;
    $('.mic-bloqueado').hidden = true;
    if (permiso !== 'granted') {
      // Chrome mostrará su mensaje arriba a la izquierda: se lo señalamos con una flecha grande
      flecha.hidden = false;
      botonMic.textContent = '↖ Presione «Permitir» arriba, en el mensaje de Chrome';
      decir('Arriba a la izquierda, Chrome le pregunta si puede usar el micrófono. Presione Permitir.');
    } else {
      botonMic.textContent = '🎙 Escuchando… hable ahora (clic para parar)';
    }
    botonMic.classList.add('mic-on');
    rec.onaudiostart = () => {
      flecha.hidden = true;
      if (permiso !== 'granted') VC.voz.callar();
      botonMic.textContent = '🎙 Escuchando… hable ahora (clic para parar)';
    };
    rec.onresult = (e) => {
      const alts = [...e.results[0]].map((a) => a.transcript);
      const t = alts.find((a) => G.entenderPregunta(a)) || alts[0] || '';
      entrada.value = t;
      detenerMic();
      preguntarTexto(t);
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') return micBloqueado();
      const msg = {
        'no-speech': 'No escuché nada. Intente de nuevo, hablando cerca del micrófono.',
        'audio-capture': 'No encontré un micrófono conectado.',
        network: 'No hay conexión a internet para entender la voz. Puede escribir la pregunta.'
      }[e.error];
      detenerMic();
      if (msg) mostrarEnAsistente(msg);
    };
    rec.onend = () => { if (rec) detenerMic(); };
    try { rec.start(); } catch (e) { detenerMic(); }
  }

  // ------------------------------------------------------------------
  // Vueltas: la misma página una y otra vez → ofrecer ayuda para ubicarse
  // ------------------------------------------------------------------
  const memoria = { ruta: [], aviso: 0 };
  const leerSS = (k, d) => { try { return JSON.parse(sessionStorage.getItem(k)) || d; } catch (e) { return memoria[k.replace('vc_', '')] || d; } };
  const escribirSS = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { memoria[k.replace('vc_', '')] = v; } };
  let ultimaUrl = '';
  function registrarPagina() {
    const u = location.pathname + location.search;
    if (u === ultimaUrl) return;
    ultimaUrl = u;
    if (marcado && !marcado.isConnected) { quitarMarca(); barra.hidden = true; pintar(); }
    if (!VC.enModo() || !enTienda()) return;
    const ahora = Date.now();
    const ruta = leerSS('vc_ruta', []).concat({ u, t: ahora }).slice(-30);
    escribirSS('vc_ruta', ruta);
    if (G.detectarVueltas(ruta, ahora) && ahora - leerSS('vc_aviso', 0) > 4 * 60 * 1000) {
      escribirSS('vc_aviso', ahora);
      escribirSS('vc_ruta', []);
      const t = 'Parece que está volviendo a las mismas páginas. ¿Le ayudo a ubicarse?';
      ui.toast(t, 'Sí, ayúdeme', () => responder('donde'));
      decir(t);
    }
  }
  setInterval(registrarPagina, 1000); // las tiendas cambian de página sin recargar
  addEventListener('popstate', registrarPagina);

  // ------------------------------------------------------------------
  // Acciones
  // ------------------------------------------------------------------
  Object.assign(VC.acciones, {
    'guia-abrir': () => { quitarMarca(); abrir(); },
    'guia-abrir-panel': () => { quitarMarca(); abrir(); },
    'guia-cerrar': () => { cerrar(); VC.voz.callar(); },
    'guia-preg': (b) => responder(b.dataset.id),
    'guia-preguntar': () => { if (entrada.value.trim()) preguntarTexto(entrada.value); else entrada.focus(); },
    'guia-mic': () => { escuchar(); asis.scrollTop = 0; },
    'guia-mic-si': () => { VC.guardarPrefs({ permitirVozEntrada: true }); $('.mic-permiso').hidden = true; escuchar(); },
    'guia-mic-no': () => { $('.mic-permiso').hidden = true; decir('Muy bien. Puede escribir la pregunta o elegirla de la lista.'); },
    'guia-repetir': () => decir(ultimaRespuesta),
    'guia-quitar': () => { quitarMarca(); barra.hidden = true; pintar(); VC.voz.callar(); },
    'guia-volver': () => volver(),
    // El clic lo hace la persona en nuestro botón «←»: recién ahí se vuelve
    'volver-atras': () => {
      const loAprendio = marcado === pillVolver;
      quitarMarca(); barra.hidden = true; flechaVolver.hidden = true; pintar();
      if (history.length <= 1) {
        decir('Esta pestaña no tiene una página anterior. Puede ir al inicio de la tienda con el logo, arriba.');
        return;
      }
      decir(loAprendio ? '¡Muy bien, lo hizo usted! Volvemos a la página anterior.' : 'Volvemos a la página anterior.');
      setTimeout(() => history.back(), 700);
    }
  });
  entrada.addEventListener('keydown', (e) => { if (e.key === 'Enter') VC.acciones['guia-preguntar'](); });
  shadow.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (abierto) cerrar(); else if (!barra.hidden) VC.acciones['guia-quitar']();
  });

  VC.guia = { abrir, responder, preguntarTexto, quitarMarca, abierto: () => abierto, marcado: () => marcado };
})();
