// Centro de aprendizaje (F27) y tarea guiada en una tienda de práctica (F28).
// Todo es local y ficticio: no hay pagos, datos reales ni envíos.
(function () {
  const $ = (s) => document.querySelector(s);
  const decir = (t) => VC.voz.decir(t, {});

  // ---- Volver: en cada módulo, arriba y abajo, un botón grande al inicio del centro ----
  // (las sub-páginas de práctica, como «Recetas», no lo llevan: ahí se practica la flecha del navegador)
  document.querySelectorAll('[data-modulo]:not([data-modulo="inicio"]):not([data-padre])').forEach((sec) => {
    ['arriba', 'abajo'].forEach((lugar) => {
      const div = document.createElement('div'); div.className = 'volver-mod ' + lugar;
      const a = document.createElement('a'); a.className = 'btn'; a.href = '#inicio'; a.textContent = '← Volver al inicio del centro';
      div.appendChild(a);
      if (lugar === 'arriba') sec.prepend(div); else sec.appendChild(div);
    });
  });

  // ---- Salir: cierra esta pestaña y vuelve a la página desde donde se abrió el centro ----
  $('#salir').addEventListener('click', async () => {
    decir('Hasta pronto. Volvemos a la página donde estaba.');
    const r = await VC.bg({ type: 'cerrarAprende' });
    if (r !== true) { window.close(); setTimeout(() => { $('#salir-aviso').hidden = false; }, 300); }
  });

  // ---- Navegación por módulos (#mouse, #teclado, #scroll, #web, #formulario, #tienda) ----
  let anterior = null;
  function mostrar() {
    const m = (location.hash || '#inicio').slice(1);
    const existe = !!document.querySelector(`[data-modulo="${m}"]`);
    const actual = existe ? m : 'inicio';
    document.querySelectorAll('[data-modulo]').forEach((s) => { s.hidden = s.dataset.modulo !== actual; });
    const sec0 = document.querySelector(`[data-modulo="${actual}"]`);
    const enNav = sec0.dataset.padre || actual;
    document.querySelectorAll('.top nav a').forEach((a) => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + enNav));
    const previo = anterior; anterior = actual;
    if (actual === 'web-recetas') web.hecho('enlace');
    if (previo === 'web-recetas' && actual === 'web') {
      web.hecho('atras');
      scrollTo(0, 0);
      return decir('¡Muy bien! Volvió a la página anterior. Esa flecha sirve en todas las páginas de internet.');
    }
    if (actual === 'inicio') return;
    const sec = document.querySelector(`[data-modulo="${actual}"]`);
    const guia = sec.querySelector('[data-guia]');
    sec.querySelector('h2').setAttribute('tabindex', '-1');
    sec.querySelector('h2').focus({ preventScroll: true });
    scrollTo(0, 0);
    if (guia) decir([sec.querySelector('h2').textContent, guia.textContent]);
    if (actual === 'mouse') colocarDiana();
    if (actual === 'tienda') tienda.paso(tienda.estado.paso || 1);
  }
  addEventListener('hashchange', mostrar);

  // ---- Mouse: con y sin ayuda ----
  const TAM = [64, 52, 42, 34, 28, 22];
  let ronda = 0, aciertos = 0, fallos = 0;
  const arena = $('#arena'), diana = $('#diana');
  function colocarDiana() {
    const r = arena.getBoundingClientRect();
    const t = TAM[ronda % TAM.length], m = t / 2 + 12;
    diana.style.width = diana.style.height = t + 'px';
    diana.style.left = (m + Math.random() * Math.max(10, r.width - 2 * m) - t / 2) + 'px';
    diana.style.top = (m + Math.random() * Math.max(10, r.height - 2 * m) - t / 2) + 'px';
  }
  diana.addEventListener('click', (e) => {
    e.stopPropagation();
    aciertos++; ronda++;
    $('#aciertos').textContent = aciertos;
    if (aciertos % TAM.length === 0) decir('¡Muy bien! Completó una ronda. Puede seguir practicando.');
    colocarDiana();
  });
  arena.addEventListener('click', () => { fallos++; $('#fallos').textContent = fallos; });
  function pintarAyuda() {
    const con = VC.prefs.asistencia !== 'no';
    document.querySelectorAll('[data-ayuda]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.ayuda === 'si') === con)));
  }
  document.querySelectorAll('[data-ayuda]').forEach((b) => b.addEventListener('click', () => {
    const con = b.dataset.ayuda === 'si';
    if (con) VC.guardarPrefs({ asistencia: VC.prefs.ultimaIntensidad || 'moderada' });
    else if (VC.prefs.asistencia !== 'no') VC.guardarPrefs({ asistencia: 'no', ultimaIntensidad: VC.prefs.asistencia });
    aciertos = fallos = 0; $('#aciertos').textContent = 0; $('#fallos').textContent = 0;
    decir(con ? 'Ayuda activada. Fíjese en el anillo: marca el botón más cercano.' : 'Ayuda desactivada.');
  }));
  VC.on('cambio', pintarAyuda);
  pintarAyuda();
  let cantidad = 1;
  const pintarCantidad = () => { $('#cantidad').textContent = cantidad; if (cantidad === 5) decir('¡Llegó a cinco!'); };
  $('#mas').addEventListener('click', () => { cantidad++; pintarCantidad(); });
  $('#menos').addEventListener('click', () => { cantidad = Math.max(0, cantidad - 1); pintarCantidad(); });

  // ---- Bajar y subir ----
  $('#encontre').addEventListener('click', () => {
    $('#scroll-ok').hidden = false;
    $('#scroll-ok').scrollIntoView({ block: 'center' });
    decir('¡Muy bien! La encontró. Ahora puede volver arriba.');
  });
  $('#arriba').addEventListener('click', () => scrollTo(0, 0));

  // ---- Teclado ----
  const NOMBRE_TECLA = {
    Backspace: '⌫ Retroceso (borra hacia atrás)', Delete: 'Supr (borra hacia adelante)', Enter: '↵ Enter',
    Shift: '⇧ Mayús', CapsLock: 'Bloq Mayús', ' ': 'Barra espaciadora', Tab: 'Tabulador (salta al siguiente cuadro)',
    Escape: 'Esc (cierra avisos)', AltGraph: 'AltGr', Alt: 'Alt', Control: 'Ctrl', Dead: 'Tilde ´ (ahora presione la vocal)',
    ArrowLeft: 'Flecha izquierda ←', ArrowRight: 'Flecha derecha →', ArrowUp: 'Flecha arriba ↑', ArrowDown: 'Flecha abajo ↓'
  };
  const secTeclado = $('#m-teclado');
  secTeclado.addEventListener('keydown', (e) => {
    let n = NOMBRE_TECLA[e.key];
    if (!n && e.key.length === 1) n = /[a-zñáéíóúü]/i.test(e.key) ? `Letra ${e.key}` : e.key === '@' ? 'Arroba @' : `«${e.key}»`;
    $('#ultima-tecla').textContent = n || e.key;
    $('#bloq-mayus').hidden = !(e.getModifierState && e.getModifierState('CapsLock'));
  });
  const sinTildes = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  // Cada ejercicio: cuándo está bien y qué decir si está casi
  const EJ = {
    palabra: { ok: (v) => v.trim().toLowerCase() === 'casa', casi: (v) => (v.length >= 4 ? 'Revise las letras: debe decir casa.' : '') },
    mayus: { ok: (v) => v.trim() === 'Ana', casi: (v) => (v.trim() === 'ana' ? 'Casi: falta la A mayúscula. Borre todo y empiece con ⇧ Mayús apretada.' : v.trim() === 'ANA' ? 'Salió todo en mayúscula: suelte ⇧ Mayús después de la A.' : '') },
    borrar: { ok: (v) => v === 'gato', casi: (v) => (v.length < 4 ? 'Borró de más. Escriba las letras que faltan para que diga gato.' : '') },
    tilde: { ok: (v) => v.trim().toLowerCase() === 'café', casi: (v) => (v.trim().toLowerCase() === 'cafe' ? 'Casi: falta la tilde. Borre la e, presione la tecla ´ y después la e.' : /´/.test(v) ? 'La tilde quedó sola: presiónela y después la vocal.' : '') },
    espacio: { ok: (v) => sinTildes(v.trim().toLowerCase()) === 'buenos dias', casi: (v) => (/^buenosd/i.test(v.trim()) ? 'Falta el espacio entre las dos palabras: use la barra espaciadora.' : '') },
    arroba: { ok: (v) => v.trim().toLowerCase() === 'rosa@ejemplo.cl', casi: (v) => (v.length >= 10 && !v.includes('@') ? 'Falta la @: mantenga AltGr y presione Q (o 2).' : '') }
  };
  function hechoTeclado(li) {
    if (li.classList.contains('hecho')) return;
    li.classList.add('hecho');
    const p = li.querySelector('.pista'); p.textContent = '¡Muy bien!'; p.classList.add('bien');
    const faltan = [...secTeclado.querySelectorAll('[data-ej]:not(.hecho)')];
    if (!faltan.length) { $('#teclado-ok').hidden = false; decir($('#teclado-ok').textContent); return; }
    decir('¡Muy bien! Siga con el siguiente: ' + faltan[0].querySelector('h3').textContent + '.');
  }
  Object.entries(EJ).forEach(([id, ej]) => {
    const li = secTeclado.querySelector(`[data-ej="${id}"]`), inp = li.querySelector('input'), pista = li.querySelector('.pista');
    inp.addEventListener('input', () => {
      if (ej.ok(inp.value)) return hechoTeclado(li);
      if (!li.classList.contains('hecho')) { pista.classList.remove('bien'); pista.textContent = ej.casi(inp.value); }
    });
  });
  $('#form-enter').addEventListener('submit', (e) => {
    e.preventDefault();
    const li = secTeclado.querySelector('[data-ej="enter"]'), v = $('#form-enter input').value.trim().toLowerCase();
    if (v === 'pan') hechoTeclado(li);
    else li.querySelector('.pista').textContent = v ? 'Presionó Enter, ¡bien! Pero debe decir pan.' : 'Primero escriba pan y después presione Enter.';
  });

  // ---- Navegar por internet: enlace, volver atrás, cerrar avisos ----
  const secWeb = $('#m-web');
  const web = {
    hecho(id) {
      const li = secWeb.querySelector(`[data-ej="${id}"]`);
      if (!li || li.classList.contains('hecho')) return;
      li.classList.add('hecho');
      if (!secWeb.querySelector('[data-ej]:not(.hecho)')) { $('#web-ok').hidden = false; setTimeout(() => decir($('#web-ok').textContent), 3500); }
    }
  };
  $('#no-encuentro').addEventListener('click', () => {
    $('#ayuda-flecha').hidden = false;
    decir('La flecha está en la parte de más arriba de la ventana, a la izquierda. Si no la encuentra, use el botón azul.');
  });
  $('#atras-boton').addEventListener('click', () => history.back());
  const avisoFondo = $('#aviso-fondo');
  let focoAntesAviso = null;
  function cerrarAviso() {
    if (avisoFondo.hidden) return;
    avisoFondo.hidden = true;
    web.hecho('aviso');
    decir('¡Muy bien! Cerró el aviso. En las tiendas, la X suele estar arriba a la derecha del aviso.');
    if (focoAntesAviso) focoAntesAviso.focus();
  }
  $('#mostrar-aviso').addEventListener('click', (e) => {
    focoAntesAviso = e.currentTarget;
    avisoFondo.hidden = false;
    $('#aviso-x').focus();
    decir('Apareció un aviso encima. Búsquele la X para cerrarlo, o presione la tecla Escape.');
  });
  $('#aviso-x').addEventListener('click', cerrarAviso);
  $('#aviso-oferta').addEventListener('click', () => decir('Ese botón abre la oferta, no cierra el aviso. Busque la X, arriba a la derecha del aviso.'));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarAviso(); });
  avisoFondo.addEventListener('click', (e) => { if (e.target === avisoFondo) decir('Para cerrar, busque la X arriba a la derecha del aviso.'); });
  $('#entendido-perdido').addEventListener('click', () => { web.hecho('perdido'); decir('Perfecto.'); });

  // ---- Formulario (datos ficticios, no se envía) ----
  $('#form').addEventListener('submit', (e) => {
    e.preventDefault();
    $('#form-ok').hidden = false;
    decir($('#form-ok').textContent);
  });

  // ---- Tienda de práctica con tarea guiada ----
  const PRODUCTOS = [
    { id: 't1', nombre: 'Tetera de vidrio 1 L', precio: 12990 },
    { id: 't2', nombre: 'Tetera enlozada roja', precio: 15990 },
    { id: 'h1', nombre: 'Hervidor eléctrico', precio: 19990 },
    { id: 'c1', nombre: 'Juego de 4 tazas', precio: 9990 }
  ];
  const clp = (n) => '$' + n.toLocaleString('es-CL');
  const INDICACIONES = {
    1: 'Paso 1: escriba la palabra tetera en el buscador y presione Buscar.',
    2: 'Paso 2: elija una tetera y presione Agregar al carro.',
    3: 'Paso 3: presione Ver carro, arriba a la derecha del buscador.',
    4: 'Paso 4: revise el total y presione Pagar, simulado. Vista Clara le pedirá confirmar: es normal y le protege.',
    5: '¡Terminó la tarea!'
  };
  const tienda = {
    estado: { paso: 1, carro: [] },
    paso(n) {
      this.estado.paso = n;
      document.querySelectorAll('.pasos li').forEach((li) => {
        const p = Number(li.dataset.paso);
        li.classList.toggle('hecho', p < n); li.classList.toggle('actual', p === n);
      });
      $('#indicacion').textContent = INDICACIONES[n];
      if (n < 5) decir(INDICACIONES[n]);
    }
  };
  function pintarResultados(lista) {
    const cont = $('#resultados');
    cont.textContent = '';
    if (!lista.length) { cont.textContent = 'No encontramos productos con esa palabra. Pruebe con «tetera».'; return; }
    lista.forEach((p) => {
      const d = document.createElement('div'); d.className = 'producto';
      const n = document.createElement('p'); n.textContent = p.nombre;
      const pr = document.createElement('p'); pr.className = 'precio'; pr.textContent = clp(p.precio);
      const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Agregar al carro'; b.dataset.id = p.id;
      d.append(n, pr, b); cont.appendChild(d);
    });
  }
  $('#buscador').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = $('#q').value.trim().toLowerCase();
    const lista = PRODUCTOS.filter((p) => q && p.nombre.toLowerCase().includes(q));
    pintarResultados(lista);
    if (lista.length && /tetera/.test(q) && tienda.estado.paso === 1) tienda.paso(2);
  });
  $('#resultados').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-id]');
    if (!b) return;
    const p = PRODUCTOS.find((x) => x.id === b.dataset.id);
    tienda.estado.carro.push(p);
    $('#n-carro').textContent = tienda.estado.carro.length;
    b.textContent = 'Agregado ✓';
    if (tienda.estado.paso === 2) tienda.paso(3);
  });
  $('#ver-carro').addEventListener('click', () => {
    const ul = $('#lista-carro');
    ul.textContent = '';
    tienda.estado.carro.forEach((p) => { const li = document.createElement('li'); li.textContent = `${p.nombre} — ${clp(p.precio)}`; ul.appendChild(li); });
    $('#total').textContent = clp(tienda.estado.carro.reduce((a, p) => a + p.precio, 0));
    $('#carro').hidden = false;
    $('#carro').scrollIntoView({ block: 'center' });
    if (tienda.estado.paso === 3 && tienda.estado.carro.length) tienda.paso(4);
  });
  $('#pagar').addEventListener('click', () => {
    if (!tienda.estado.carro.length) return decir('El carro está vacío. Primero agregue un producto.');
    tienda.paso(5);
    $('#tienda-ok').hidden = false;
    $('#tienda-ok').scrollIntoView({ block: 'center' });
    decir($('#tienda-ok').textContent);
  });
  $('#reiniciar-tienda').addEventListener('click', () => {
    tienda.estado = { paso: 1, carro: [] };
    $('#n-carro').textContent = 0; $('#resultados').textContent = ''; $('#carro').hidden = true; $('#tienda-ok').hidden = true; $('#q').value = '';
    tienda.paso(1);
  });

  mostrar();
})();
