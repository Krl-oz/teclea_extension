// Vista Clara — interfaz propia (F02 bienvenida, F03 asistente, F04 panel, F07 botones grandes, F17 práctica)
// Todo vive en un Shadow DOM: los estilos de la página no la desarman.
(function () {
  if (VC.ui) return;
  const host = document.createElement('div');
  host.setAttribute('data-vista-clara', '');
  host.style.cssText = 'all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;';
  const shadow = host.attachShadow({ mode: 'open' });

  const OPC = (pref, items) => items.map(([val, txt]) =>
    `<button class="opt" data-pref="${pref}" data-val="${val}">${txt}</button>`).join('');
  const SW = (pref, txt) =>
    `<button class="sw" role="switch" data-pref="${pref}"><span class="lbl">${txt}</span><span class="state"></span></button>`;

  shadow.innerHTML = `
  <style>
    :host { all: initial; }
    .vc, .vc * { box-sizing: border-box; font-family: "Segoe UI", system-ui, -apple-system, Roboto, Arial, sans-serif; }
    .vc button { font: inherit; cursor: pointer; }
    .vc button:focus-visible, .vc input:focus-visible { outline: 4px solid #ffbf00; outline-offset: 2px; }
    [hidden] { display: none !important; }
    @media (prefers-reduced-motion: no-preference) { .vc .anim { transition: transform .15s; } }

    /* Color del equipo: rosado #FFC0CB, siempre con texto oscuro (contraste 14:1) */
    .vc { --rosa: #FFC0CB; --rosa-borde: #d4708f; --rosa-suave: #fff0f3; --tinta: #111; }

    /* Botones en pantalla */
    .dock { position: fixed; bottom: 20px; display: flex; gap: 12px; align-items: center; }
    .lado-derecha .dock { right: 20px; } .lado-izquierda .dock { left: 20px; flex-direction: row-reverse; }
    .pill-aprende { min-height: 60px; padding: 0 22px; border-radius: 32px; border: 3px solid var(--tinta);
      background: #fff; color: var(--tinta); font-size: 20px; font-weight: 700; box-shadow: 0 4px 14px rgba(0,0,0,.35); }
    .pill { min-height: 60px; padding: 0 22px; border-radius: 32px;
      border: 3px solid var(--tinta); background: var(--rosa); color: var(--tinta); font-size: 20px; font-weight: 800;
      box-shadow: 0 4px 14px rgba(0,0,0,.35); }
    .pill.pausa { background: #4a4a4a; color: #fff; border-color: #fff; }

    /* Configuración: centrada en la pantalla */
    .panel { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%);
      width: min(540px, 94vw); max-height: calc(100vh - 32px); overflow: auto;
      background: #fff; color: var(--tinta); border: 4px solid var(--rosa-borde); border-radius: 20px; padding: 0 24px 24px;
      font-size: 19px; line-height: 1.5; box-shadow: 0 10px 40px rgba(0,0,0,.45); text-align: center; }
    .cab { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .cab h2 { font-size: 24px; margin: 0; line-height: 1.2; }
    .panel .cab { position: sticky; top: 0; z-index: 1; justify-content: center;
      margin: 0 -24px 6px; padding: 14px 120px; background: var(--rosa); min-height: 76px; }
    .panel .cab h2 { font-size: 26px; }
    .panel .cab .cerrar { position: absolute; right: 14px; top: 50%; transform: translateY(-50%); }
    @media (max-width: 520px) {
      .panel .cab { justify-content: space-between; padding: 12px 14px; }
      .panel .cab .cerrar { position: static; transform: none; }
    }
    .estado { font-size: 17px; font-weight: 700; color: #0b6b2e; margin: 6px 0 4px; }
    .estado.pausa { color: #6b4a00; }
    .panel h3 { font-size: 20px; margin: 22px 0 10px; }
    .panel h4 { font-size: 18px; margin: 18px 0 8px; }
    .panel .row { justify-content: center; }
    .panel .nota { text-align: center; }
    h3 { font-size: 19px; margin: 18px 0 8px; }
    h4 { font-size: 18px; margin: 16px 0 6px; }
    .row { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    .big { min-height: 56px; min-width: 56px; padding: 8px 16px; border-radius: 12px; border: 2px solid var(--tinta);
      background: #fff; color: var(--tinta); font-size: 19px; font-weight: 700; }
    .big.primary { background: var(--rosa); color: var(--tinta); border: 3px solid var(--tinta); font-weight: 800; }
    .big.peligro { border-color: #8a0019; color: #8a0019; }
    .wide { width: 100%; margin-top: 10px; text-align: center; }
    .min { min-height: 48px; min-width: 48px; border-radius: 10px; border: 2px solid var(--tinta); background: #fff; color: var(--tinta); font-size: 18px; font-weight: 800; padding: 0 14px; }
    .zoomval { font-size: 26px; font-weight: 800; min-width: 90px; text-align: center; }
    .opt { min-height: 52px; padding: 6px 16px; border: 2px solid #777; border-radius: 12px; background: #fff; color: var(--tinta); font-size: 18px; margin: 0 4px 8px; }
    .opt[aria-pressed="true"] { border: 3px solid var(--tinta); background: var(--rosa); font-weight: 800; }
    .opt[aria-pressed="true"]::before { content: "✓ "; }
    .sw { display: flex; justify-content: space-between; align-items: center; gap: 12px; width: 100%; min-height: 56px;
      padding: 8px 14px; margin-bottom: 8px; border: 2px solid #777; border-radius: 12px; background: #fff; color: var(--tinta);
      font-size: 18px; text-align: left; }
    .sw .state { flex: none; font-weight: 800; padding: 4px 14px; border-radius: 20px; background: #e4e4e4; color: var(--tinta); }
    .sw[aria-checked="true"] { border: 3px solid var(--tinta); }
    .sw[aria-checked="true"] .state { background: var(--rosa); }
    .nota { font-size: 17px; color: #333; margin: 6px 0; }
    .mas { border-top: 2px solid #eee; margin-top: 14px; padding-top: 4px; }
    input[type=text] { font: inherit; font-size: 18px; min-height: 48px; padding: 6px 10px; border: 2px solid #555; border-radius: 10px; width: 100%; }

    /* Bienvenida y pasos (pantalla completa): títulos centrados, texto justificado */
    .overlay, .hoja-fondo { position: fixed; inset: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,.55);
      display: flex; align-items: center; justify-content: center; padding: 16px; }
    .card { width: min(660px, 96vw); max-height: 96vh; overflow: auto; background: #fff; color: var(--tinta);
      border: 4px solid var(--rosa-borde); border-radius: 22px; padding: 30px; font-size: 22px; line-height: 1.55;
      box-shadow: 0 10px 40px rgba(0,0,0,.5); }
    .card h2 { font-size: 30px; line-height: 1.25; margin: 0 0 14px; text-align: center; }
    .card p { margin: 0 0 12px; text-align: justify; hyphens: auto; }
    .card .big { font-size: 22px; min-height: 60px; }
    .card .link { display: block; margin: 8px auto 0; }
    .card .nota { text-align: center; font-size: 19px; margin-top: 12px; }
    .xl { min-height: 72px !important; font-size: 26px !important; flex: 1; min-width: 180px; }
    .card .paso { text-align: center; font-size: 17px; font-weight: 800; color: #6b2a3f; margin-bottom: 6px !important; }
    .nav { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 22px; }
    .nav .big { flex: 1; }
    .link { background: none; border: none; color: #6b2a3f; font-size: 19px; text-decoration: underline; padding: 8px 0; min-height: 48px; }
    .muestra { border: 3px dashed var(--rosa-borde); border-radius: 14px; padding: 14px 18px; background: var(--rosa-suave); }
    .tamanos { justify-content: center; margin-top: 16px; }
    .tamanos .tam { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 2px;
      min-width: 170px; min-height: 120px; font-size: 20px; }
    .tam .a { font-family: Georgia, "Times New Roman", serif; font-weight: 800; line-height: 1; }
    .tam .a-chica { font-size: 28px; } .tam .a-grande { font-size: 60px; }
    .resumen-fila { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 12px 0; border-bottom: 1px solid #eee; text-align: left; }

    /* Hoja: lectura fácil / resumen de producto */
    .hoja { width: min(820px, 96vw); max-height: 94vh; overflow: auto; background: #fffdf7; color: #111;
      border: 4px solid #0b3d91; border-radius: 18px; padding: 24px 32px 32px; font-size: 24px; line-height: 1.6; }
    .hoja h1 { font-size: 34px; line-height: 1.25; } .hoja h2 { font-size: 28px; } .hoja h3 { font-size: 25px; }
    .hoja p, .hoja li { max-width: 70ch; } .hoja a { color: #0b3d91; }
    .hoja .barra { position: sticky; top: -24px; background: #fffdf7; padding: 10px 0; display: flex; gap: 10px; flex-wrap: wrap; border-bottom: 2px solid #ddd; }
    .leyendo { background: #fff3b0; outline: 3px solid #0b3d91; }

    /* Puntero estable */
    .ring { position: fixed; left: 0; top: 0; width: 40px; height: 40px; margin: -20px 0 0 -20px; border-radius: 50%;
      border: 4px solid #0b3d91; box-shadow: 0 0 0 3px #fff, 0 0 8px rgba(0,0,0,.5); pointer-events: none; }
    .ring::after { content: ""; position: absolute; left: 50%; top: 50%; width: 8px; height: 8px; margin: -4px; border-radius: 50%; background: #0b3d91; }
    .ring.snapped { border-color: #e0a000; }
    .ring.ambiguo { border-style: dashed; border-color: #b00020; }
    .ring.ambiguo::after { background: #b00020; }
    .ring.oculto { opacity: 0; }
    .etq { position: fixed; left: 0; top: 0; pointer-events: none; background: #111; color: #fff; font-size: 17px; font-weight: 700;
      padding: 4px 10px; border-radius: 8px; white-space: nowrap; max-width: 320px; overflow: hidden; text-overflow: ellipsis; }
    .guia { position: fixed; left: 0; right: 0; height: 56px; margin-top: -28px; pointer-events: none;
      background: rgba(255, 235, 59, .22); border-top: 3px solid #0b3d91; border-bottom: 3px solid #0b3d91; }

    /* Barra de voz, avisos y confirmaciones */
    /* Abajo, en el lado contrario a los botones en pantalla: así no tapa la Configuración centrada */
    .barra-voz { position: fixed; bottom: 20px; display: flex; gap: 8px; }
    .lado-derecha .barra-voz { left: 20px; } .lado-izquierda .barra-voz { right: 20px; }
    .barra-voz button { min-height: 60px; padding: 0 22px; border-radius: 32px; border: 3px solid #fff; color: #fff;
      font-size: 21px; font-weight: 800; box-shadow: 0 4px 16px rgba(0,0,0,.4); }
    .b-detener { background: #b00020; } .b-pausa { background: #0b3d91; }
    .aviso { position: fixed; top: 92px; left: 50%; transform: translateX(-50%); width: min(560px, 92vw); background: #fff8e1; color: #111;
      border: 3px solid #e0a000; border-radius: 14px; padding: 14px 18px; font-size: 19px; line-height: 1.4; box-shadow: 0 6px 24px rgba(0,0,0,.3); }
    .toast { position: fixed; left: 50%; bottom: 96px; transform: translateX(-50%); width: min(580px, 92vw); background: #111; color: #fff;
      border-radius: 14px; padding: 14px 18px; font-size: 19px; display: flex; gap: 12px; align-items: center; justify-content: space-between; }
    .toast button { min-height: 48px; padding: 6px 14px; border-radius: 10px; border: 2px solid #fff; background: transparent; color: #fff; font-size: 17px; font-weight: 700; }
  </style>

  <div class="vc">
    <div class="guia" hidden></div>
    <div class="ring" hidden aria-hidden="true"></div>
    <div class="etq" hidden aria-hidden="true"></div>

    <div class="dock">
      <button class="pill-aprende" data-act="aprender" hidden>🎓 Aprender</button>
      <button class="pill" data-act="pill" hidden></button>
    </div>

    <div class="panel" role="dialog" aria-modal="false" aria-labelledby="vc-titulo" hidden>
      <div class="cab">
        <h2 id="vc-titulo">⚙ Configuración</h2>
        <button class="min cerrar" data-act="minimizar" aria-label="Cerrar la configuración">✕ Cerrar</button>
      </div>
      <p class="estado" aria-live="polite"></p>

      <h3>Tamaño de letra</h3>
      <div class="row">
        <button class="big" data-act="zoom-" aria-label="Letra más pequeña">A−</button>
        <span class="zoomval" aria-live="polite"></span>
        <button class="big" data-act="zoom+" aria-label="Letra más grande">A+</button>
      </div>

      <h3>Lectura en voz alta</h3>
      <button class="sw" role="switch" data-act="voz-onoff"><span class="lbl">Leer lo que señalo con el mouse</span><span class="state"></span></button>
      <div class="voz-opciones">
        <p class="nota">Velocidad (toque una para escucharla):</p>
        <div class="row">${OPC('velocidad', [['lenta', 'Lenta'], ['normal', 'Normal'], ['rapida', 'Rápida']])}</div>
        <p class="nota">Voz:</p>
        <div class="row">${OPC('hablante', [['mujer', 'Voz de mujer'], ['hombre', 'Voz de hombre']])}</div>
        <p class="nota voz-info" aria-live="polite"></p>
      </div>

      <h3>Ayuda con el mouse</h3>
      <button class="sw" role="switch" data-act="ayuda-mouse"><span class="lbl">Ayuda con el mouse</span><span class="state"></span></button>
      <p class="nota">Cuando notamos que cuesta apuntar, la ayuda se pone en marcha sola.</p>

      <button class="big wide" data-act="mas" aria-expanded="false">Más ajustes</button>
      <div class="mas" hidden>
        <h4>Lectura</h4>
        <button class="big wide" data-act="leer-pagina">Leer toda esta página en voz alta</button>
        <button class="big wide" data-act="lectura-facil">Vista de lectura fácil</button>
        <button class="big wide" data-act="resumen-producto" hidden>Resumen del producto</button>
        <div class="voz-nube" hidden>${SW('permitirVozNube', 'Leer textos de páginas con la voz de internet')}</div>
        ${SW('permitirVozEntrada', 'Preguntar hablando en «¿Qué busca?» (el audio se envía a Google)')}

        <h4>Ver</h4>
        ${SW('punteroGrande', 'Flecha del mouse más grande')}
        <p class="nota">Letra extra (solo el texto, sin agrandar imágenes):</p>
        <div>${OPC('letraExtra', [['0', 'Normal'], ['1', 'Más'], ['2', 'Mucho más']])}</div>
        ${SW('guiaLectura', 'Guía para seguir la línea que lee')}

        <h4>Seguridad</h4>
        ${SW('confirmar', 'Pedir confirmación antes de pagar o eliminar')}

        <h4>General</h4>
        ${SW('recordarModo', 'Mantener la ayuda al cerrar el navegador')}
        <p class="nota">Lado de los botones en pantalla:</p>
        <div>${OPC('panelLado', [['izquierda', 'Izquierda'], ['derecha', 'Derecha']])}</div>
        <button class="sw" role="switch" data-act="sitio-invitacion"><span class="lbl">Ofrecer la ayuda al entrar a este sitio</span><span class="state"></span></button>

        <h4>Personas que usan este computador</h4>
        <div class="perfiles"></div>
        <div class="row"><input type="text" class="nuevo-perfil" maxlength="30" aria-label="Nombre de la persona" placeholder="Nombre"><button class="big" data-act="crear-perfil">Agregar</button></div>

        <button class="big wide" data-act="configurar">Configurar paso a paso</button>
      </div>

      <button class="big wide" data-act="pausar"></button>
      <button class="big wide peligro" data-act="desactivar-pedir">Desactivar Teclea+</button>
    </div>

    <div class="hoja-fondo" hidden><div class="hoja" role="dialog" aria-modal="true" aria-label="Vista de lectura"></div></div>

    <div class="overlay" role="dialog" aria-modal="true" aria-label="Teclea+" hidden>
      <div class="card">
        <section data-step="bienvenida">
          <h2 data-say>¿Le gustaría navegar con mayor comodidad?</h2>
          <p data-say>Le agrandamos la letra, le leemos en voz alta y le ayudamos con el mouse. Puede quitarla cuando quiera.</p>
          <div class="nav">
            <button class="big xl primary" data-act="activar">Activar ayuda</button>
            <button class="big xl" data-act="continuar-normal">Continuar normalmente</button>
          </div>
          <button class="link" data-act="repetir">🔊 Escuchar este mensaje</button>
        </section>

        <section data-step="perfil">
          <h2 data-say>¿Quién está usando el computador?</h2>
          <div class="perfiles-bienvenida"></div>
        </section>

        <section data-step="tamano">
          <p class="paso">Paso 1 de 2</p>
          <h2 data-say>¿Puede leer este texto cómodamente?</h2>
          <p class="muestra" data-say>Así se verá la letra en las páginas. Si le cuesta leer, agrándela con el botón de abajo. ¡Pruebe sin miedo!</p>
          <div class="row tamanos">
            <button class="big tam" data-act="zoom-" aria-label="Achicar la letra"><span class="a a-chica" aria-hidden="true">A</span>Achicar letra</button>
            <span class="zoomval" aria-live="polite"></span>
            <button class="big tam" data-act="zoom+" aria-label="Agrandar la letra"><span class="a a-grande" aria-hidden="true">A</span>Agrandar letra</button>
          </div>
          <div class="nav"><button class="big xl primary" data-act="ir" data-paso="voz">Siguiente</button></div>
          <button class="link" data-act="cancelar">Cancelar</button>
        </section>

        <section data-step="voz">
          <p class="paso">Paso 2 de 2</p>
          <h2 data-say>¿Quiere que le ayudemos a leer?</h2>
          <p data-say>Le leeremos en voz alta lo que señale con el mouse.</p>
          <div class="nav">
            <button class="big xl primary" data-act="voz-si">Sí</button>
            <button class="big xl" data-act="voz-no">No</button>
          </div>
          <button class="link" data-act="ir" data-paso="tamano">← Volver al paso anterior</button>
        </section>

        <section data-step="resumen">
          <h2 data-say>¡Así quedó su ayuda!</h2>
          <div class="resumen"></div>
          <p class="nota">Puede cambiarla cuando quiera con el botón ⚙ Configuración.</p>
          <div class="nav"><button class="big xl primary" data-act="guardar-config">Guardar y empezar</button></div>
          <button class="link" data-act="cancelar">Cancelar sin guardar</button>
        </section>

        <section data-step="desactivar">
          <h2 data-say>¿Desactivar Teclea+?</h2>
          <p data-say>Las páginas vuelven a verse como siempre. Sus preferencias quedan guardadas para la próxima vez.</p>
          <div class="nav">
            <button class="big xl primary" data-act="desactivar">Sí, desactivar</button>
            <button class="big xl" data-act="cerrar-overlay">No, seguir</button>
          </div>
        </section>

        <section data-step="confirmar">
          <h2 data-say class="conf-titulo"></h2>
          <p data-say class="conf-texto"></p>
          <div class="nav">
            <button class="big xl primary" data-act="conf-si">Sí, continuar</button>
            <button class="big xl" data-act="conf-no">No, volver</button>
          </div>
        </section>
      </div>
    </div>

    <div class="toast" role="status" hidden><span class="toast-txt"></span><button data-act="toast-btn"></button></div>
    <div class="aviso" role="status" hidden></div>
    <div class="barra-voz" hidden>
      <button class="b-detener" data-act="detener-voz">■ Detener lectura</button>
      <button class="b-pausa" data-act="pausa-voz">Pausar</button>
    </div>
  </div>`;

  const $ = (s) => shadow.querySelector(s);
  const $$ = (s) => shadow.querySelectorAll(s);
  const raiz = $('.vc');
  const ui = VC.ui = {
    host, shadow, $, $$,
    ring: $('.ring'), etq: $('.etq'), guia: $('.guia'),
    abierto: null,   // 'panel' | 'overlay' | 'hoja' | null
    paso: null
  };
  const pct = (z) => Math.round(z * 100) + ' por ciento';

  // ------------------------------------------------------------------
  // Render: sincroniza la interfaz con prefs y estado
  // ------------------------------------------------------------------
  ui.render = () => {
    const p = VC.prefs, e = VC.estado;
    raiz.className = 'vc lado-' + (p.panelLado === 'izquierda' ? 'izquierda' : 'derecha');
    $$('.zoomval').forEach((el) => { el.textContent = Math.round(p.zoom * 100) + '%'; });
    $$('[data-pref]').forEach((b) => {
      const v = p[b.dataset.pref];
      if (b.dataset.val !== undefined) b.setAttribute('aria-pressed', String(String(v) === b.dataset.val));
      else { b.setAttribute('aria-checked', String(!!v)); b.querySelector('.state').textContent = v ? 'Sí' : 'No'; }
    });
    const onoff = (b, on) => { b.setAttribute('aria-checked', String(on)); b.querySelector('.state').textContent = on ? 'Activada' : 'Desactivada'; };
    onoff($('[data-act="ayuda-mouse"]'), mouseActivo());
    onoff($('[data-act="voz-onoff"]'), p.voz !== 'no');
    $('.voz-opciones').hidden = p.voz === 'no';
    const si = $('[data-act="sitio-invitacion"]');
    const enLista = VC.esSitioInvitacion();
    si.setAttribute('aria-checked', String(enLista));
    si.querySelector('.state').textContent = enLista ? 'Sí' : 'No';
    si.disabled = VCU.hostEnLista(location.hostname, VCU.TIENDAS) || VC.esExtension;

    $('.estado').textContent = !e.activo ? 'Ayuda desactivada' : e.pausado ? 'En pausa en esta pestaña' : 'Ayuda activada';
    $('.estado').classList.toggle('pausa', e.pausado);
    $('[data-act="pausar"]').textContent = e.pausado ? 'Reanudar la ayuda' : 'Pausar en esta pestaña';
    $('[data-act="pausar"]').hidden = !e.activo;
    $('[data-act="resumen-producto"]').hidden = !(VC.lectura && VC.lectura.hayProducto());

    // Sin nombres técnicos de voces: solo se avisa si falta el tipo de voz pedido
    const v = e.voz;
    const otra = { mujer: 'hombre', hombre: 'mujer' };
    $('.voz-info').textContent = !v.nombre ? 'No encontramos una voz en español en este computador.'
      : v.hablante && v.hablante !== p.hablante ? `En este computador no hay voz de ${p.hablante}; le leemos con voz de ${otra[p.hablante]}.`
        : '';
    $('.voz-nube').hidden = !v.nube;

    pintarPerfiles();

    // Botón de configuración en pantalla
    const pill = $('.pill');
    let txt = null;
    if (e.activo && e.pausado) txt = 'En pausa · Reanudar ayuda';
    else if (e.activo) txt = '⚙ Configuración';
    else if (VC.esSitioInvitacion() || VC.esExtension) txt = 'Activar ayuda';
    pill.textContent = txt || '';
    pill.classList.toggle('pausa', e.activo && e.pausado);
    pill.hidden = !txt || ui.abierto === 'panel' || ui.abierto === 'overlay' || (!e.activo && !e.rechazo && !VC.esExtension);
    // Acceso directo al centro de aprendizaje (no se muestra dentro del propio centro)
    $('.pill-aprende').hidden = pill.hidden || !e.activo || e.pausado || !!VC.forzarModo;
    if (VC.puntero) VC.puntero.ocultarSi(ui.abierto === 'overlay' || ui.abierto === 'hoja');
  };

  function pintarPerfiles() {
    const nombres = Object.keys(VC.estado.perfiles);
    const cont = $('.perfiles');
    cont.textContent = '';
    nombres.forEach((n) => {
      const fila = document.createElement('div');
      fila.className = 'row';
      const b = document.createElement('button');
      b.className = 'opt'; b.dataset.act = 'usar-perfil'; b.dataset.nombre = n; b.textContent = n;
      b.setAttribute('aria-pressed', String(n === VC.estado.perfilActivo));
      fila.appendChild(b);
      if (nombres.length > 1) {
        const x = document.createElement('button');
        x.className = 'min'; x.dataset.act = 'borrar-perfil'; x.dataset.nombre = n; x.textContent = 'Quitar';
        x.setAttribute('aria-label', 'Quitar a ' + n);
        fila.appendChild(x);
      }
      cont.appendChild(fila);
    });
    const cb = $('.perfiles-bienvenida');
    cb.textContent = '';
    nombres.forEach((n) => {
      const b = document.createElement('button');
      b.className = 'big wide'; b.dataset.act = 'bienvenida-perfil'; b.dataset.nombre = n; b.textContent = n;
      cb.appendChild(b);
    });
  }

  const textos = (sec) => [...sec.querySelectorAll('[data-say]')].map((el) => el.textContent.trim()).filter(Boolean);

  // ------------------------------------------------------------------
  // Panel (F04)
  // ------------------------------------------------------------------
  let focoPrevio = null;
  ui.abrirPanel = () => {
    ui.alFrente();
    focoPrevio = document.activeElement;
    ui.cerrarOverlay(true);
    ui.abierto = 'panel';
    $('.panel').hidden = false;
    ui.render();
    $('[data-act="minimizar"]').focus({ preventScroll: true });
    $('.panel').scrollTop = 0;
    VC.hablar(['Configuración.', 'La letra está al ' + pct(VC.prefs.zoom) + '.']);
  };
  ui.cerrarPanel = () => {
    $('.panel').hidden = true;
    if (ui.abierto === 'panel') ui.abierto = null;
    ui.render();
    const pill = $('.pill');
    if (!pill.hidden) pill.focus({ preventScroll: true });
    else if (focoPrevio && focoPrevio.focus) try { focoPrevio.focus({ preventScroll: true }); } catch (e) { /* */ }
  };

  // ------------------------------------------------------------------
  // Overlay: bienvenida y asistente (F02, F03)
  // ------------------------------------------------------------------
  let copia = null;          // prefs al empezar el asistente (para "Cancelar")
  let primeraVez = false;
  ui.mostrarPaso = (paso, { leer = true } = {}) => {
    ui.alFrente();
    ui.abierto = 'overlay'; ui.paso = paso;
    $('.panel').hidden = true;
    $('.overlay').hidden = false;
    $$('[data-step]').forEach((s) => { s.hidden = s.dataset.step !== paso; });
    if (paso === 'resumen') pintarResumen();
    ui.render();
    const sec = $(`[data-step="${paso}"]`);
    const b = sec.querySelector('button.primary') || sec.querySelector('button');
    if (b) b.focus({ preventScroll: true });
    const decir = textos(sec).concat(paso === 'resumen' ? ui._resumenVoz : []);
    if (leer) VC.voz.decir(decir, { siempre: ['bienvenida', 'perfil', 'tamano', 'voz'].includes(paso) });
  };
  ui.cerrarOverlay = (silencio) => {
    $('.overlay').hidden = true;
    if (ui.abierto === 'overlay') ui.abierto = null;
    ui.paso = null;
    if (!silencio) ui.render();
  };
  ui.bienvenida = () => ui.mostrarPaso('bienvenida');

  // Vista previa: cambia prefs en memoria sin guardarlas todavía
  ui.preview = (patch) => { VC.prefs = { ...VC.prefs, ...patch }; VC.emit('cambio'); };
  const enAsistente = () => ui.abierto === 'overlay' && ['tamano', 'voz', 'resumen'].includes(ui.paso);
  // Ayuda con el mouse: activada = Vista Clara la pone en marcha sola al notar que cuesta apuntar (o ya está en marcha)
  const mouseActivo = () => VC.prefs.asistencia !== 'no' || !!VC.prefs.autoAsistencia;
  const cambiarPref = (patch) => (enAsistente() ? ui.preview(patch) : VC.guardarPrefs(patch));

  ui.empezarAsistente = (esPrimera) => {
    copia = { ...VC.prefs };
    primeraVez = !!esPrimera;
    ui.mostrarPaso('tamano');
  };

  function pintarResumen() {
    const p = VC.prefs;
    const filas = [
      ['Tamaño de letra', Math.round(p.zoom * 100) + '%', 'tamano'],
      ['Lectura en voz alta', p.voz === 'no' ? 'No' : 'Sí, lo que señale con el mouse', 'voz'],
      ['Ayuda con el mouse', mouseActivo() ? 'Se pone en marcha sola si notamos que le cuesta apuntar' : 'Desactivada', null]
    ];
    const cont = $('.resumen');
    cont.textContent = '';
    filas.forEach(([k, v, paso]) => {
      const f = document.createElement('div'); f.className = 'resumen-fila';
      const t = document.createElement('div'); t.innerHTML = '<strong></strong><br><span></span>';
      t.querySelector('strong').textContent = k; t.querySelector('span').textContent = v;
      f.appendChild(t);
      if (paso) {
        const b = document.createElement('button'); b.className = 'big'; b.dataset.act = 'ir'; b.dataset.paso = paso; b.textContent = 'Cambiar';
        b.setAttribute('aria-label', 'Cambiar ' + k.toLowerCase());
        f.appendChild(b);
      }
      cont.appendChild(f);
    });
    const resumenVoz = filas.map(([k, v]) => `${k}: ${v}.`);
    ui._resumenVoz = resumenVoz;
  }

  // ------------------------------------------------------------------
  // Avisos, toast, barra de voz, confirmación
  // ------------------------------------------------------------------
  let avisoT = 0, ultimo = '', ultimoT = 0;
  VC.on('aviso', (texto) => {
    ui.alFrente();
    const el = $('.aviso');
    el.textContent = texto; el.hidden = false;
    clearTimeout(avisoT);
    avisoT = setTimeout(() => { el.hidden = true; }, 5000);
    const ahora = performance.now();
    if (texto !== ultimo || ahora - ultimoT > 6000) VC.hablar(texto);
    ultimo = texto; ultimoT = ahora;
  });
  let toastAccion = null, toastT = 0;
  ui.toast = (texto, boton, accion) => {
    ui.alFrente();
    $('.toast-txt').textContent = texto;
    $('[data-act="toast-btn"]').textContent = boton;
    toastAccion = accion;
    $('.toast').hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(() => { $('.toast').hidden = true; }, 10000);
  };
  let hablandoAhora = false;
  const pintarBarraVoz = () => { $('.barra-voz').hidden = !hablandoAhora || ui.abierto === 'hoja'; }; // la hoja tiene su propio Detener
  VC.on('voz', ({ hablando, pausada }) => {
    hablandoAhora = hablando;
    pintarBarraVoz();
    $('[data-act="pausa-voz"]').textContent = pausada ? 'Reanudar' : 'Pausar';
  });
  let confirmacion = null;
  ui.confirmar = ({ titulo, texto, onSi, onNo }) => {
    confirmacion = { onSi, onNo };
    $('.conf-titulo').textContent = titulo;
    $('.conf-texto').textContent = texto;
    ui.mostrarPaso('confirmar');
  };

  // Hoja (lectura fácil, resumen de producto): el contenido lo arma lectura.js con nodos seguros
  ui.abrirHoja = (nodos) => {
    ui.alFrente();
    const hoja = $('.hoja');
    hoja.textContent = '';
    nodos.forEach((n) => hoja.appendChild(n));
    $('.hoja-fondo').hidden = false;
    ui.abierto = 'hoja';
    $('.panel').hidden = true;
    pintarBarraVoz();
    ui.render();
    const b = hoja.querySelector('button');
    if (b) b.focus({ preventScroll: true });
    hoja.scrollTop = 0;
  };
  ui.cerrarHoja = () => {
    VC.voz.callar();
    $('.hoja-fondo').hidden = true;
    if (ui.abierto === 'hoja') ui.abierto = null;
    pintarBarraVoz();
    ui.render();
  };

  // ------------------------------------------------------------------
  // Acciones de la interfaz
  // ------------------------------------------------------------------
  const A = VC.acciones;
  const zoomPaso = (d) => {
    const pasos = VCU.ZOOM_PASOS;
    let i = pasos.findIndex((z) => Math.abs(z - VC.prefs.zoom) < 0.001);
    if (i < 0) i = pasos.findIndex((z) => z > VC.prefs.zoom) - (d > 0 ? 1 : 0);
    const z = pasos[Math.max(0, Math.min(pasos.length - 1, i + d))];
    cambiarPref({ zoom: z });
    VC.hablar('Letra al ' + pct(z));
  };
  Object.assign(A, {
    pill: () => {
      if (VC.estado.activo && VC.estado.pausado && !VC.forzarModo) return A.pausar();
      if (VC.enModo()) return ui.abrirPanel();
      ui.bienvenida();
    },
    minimizar: () => ui.cerrarPanel(),
    'zoom+': () => zoomPaso(1),
    'zoom-': () => zoomPaso(-1),
    'detener-voz': () => VC.voz.callar(),
    'pausa-voz': () => (VC.voz.pausada() ? VC.voz.reanudar() : VC.voz.pausar()),
    repetir: () => VC.voz.decir(textos($(`[data-step="${ui.paso}"]`)), { siempre: true }),
    mas: (b) => {
      const mas = $('.mas'); mas.hidden = !mas.hidden;
      b.setAttribute('aria-expanded', String(!mas.hidden));
      b.textContent = mas.hidden ? 'Más ajustes' : 'Menos ajustes';
    },
    'voz-onoff': () => {
      const on = VC.prefs.voz === 'no';
      VC.guardarPrefs({ voz: on ? 'senalar' : 'no' });
      if (!on) VC.voz.callar();
      VC.voz.decir(on ? 'Lectura en voz alta activada. Le leo lo que señale con el mouse.' : 'Lectura en voz alta desactivada.', { siempre: true });
    },
    // Solo encender o apagar: el nivel lo decide Vista Clara al notar que cuesta apuntar (puntero.js, F18)
    'ayuda-mouse': () => {
      const p = VC.prefs;
      if (mouseActivo()) {
        VC.guardarPrefs({ autoAsistencia: false, asistencia: 'no', ultimaIntensidad: p.asistencia !== 'no' ? p.asistencia : p.ultimaIntensidad });
      } else {
        VC.guardarPrefs({ autoAsistencia: true });
      }
      VC.voz.decir(mouseActivo() ? 'Ayuda con el mouse activada. Se pondrá en marcha sola si notamos que cuesta apuntar.'
        : 'Ayuda con el mouse desactivada.', { siempre: true });
    },
    'sitio-invitacion': () => VC.setSitioInvitacion(!VC.esSitioInvitacion()),
    'usar-perfil': (b) => { VC.usarPerfil(b.dataset.nombre); VC.hablar('Ajustes de ' + b.dataset.nombre + '.'); },
    'borrar-perfil': (b) => VC.borrarPerfil(b.dataset.nombre),
    'crear-perfil': () => {
      const inp = $('.nuevo-perfil');
      if (VC.crearPerfil(inp.value)) { VC.hablar('Agregamos a ' + inp.value.trim() + '.'); inp.value = ''; }
      else VC.emit('aviso', 'Escriba un nombre que no esté en la lista.');
    },
    configurar: () => ui.empezarAsistente(false),
    aprender: () => {
      VC.hablar('Abrimos la página para aprender en una pestaña nueva. Para volver, cierre esa pestaña.');
      VC.bg({ type: 'abrirAprende' });
    },
    pausar: async () => {
      const on = !VC.estado.pausado;
      VC.voz.callar();
      await VC.bg({ type: 'setPausa', on });
      await VC.cargarSesion();
      VC.emit('cambio');
      if (!on) VC.hablar('Ayuda reanudada.');
    },
    'desactivar-pedir': () => ui.mostrarPaso('desactivar'),
    desactivar: async () => {
      VC.voz.decir('Listo. Teclea+ está desactivada.', { siempre: true });
      ui.cerrarOverlay();
      await VC.bg({ type: 'setActivo', on: false });
      await VC.cargarSesion();
      VC.emit('cambio');
    },
    'cerrar-overlay': () => ui.cerrarOverlay(),

    // Bienvenida
    activar: async () => {
      const varios = Object.keys(VC.estado.perfiles).length > 1;
      if (VC.estado.configurado && varios) return ui.mostrarPaso('perfil');
      await activar();
    },
    'bienvenida-perfil': async (b) => { VC.usarPerfil(b.dataset.nombre); await activar(); },
    'continuar-normal': async () => {
      VC.voz.callar();
      ui.cerrarOverlay();
      VC.estado.rechazo = true;
      await VC.bg({ type: 'setRechazo', on: true });
      ui.render();
    },

    // Asistente
    ir: (b) => ui.mostrarPaso(b.dataset.paso),
    // Paso 2: Sí / No. Velocidad normal, sin más opciones (se cambia después en Configuración)
    'voz-si': () => { ui.preview({ voz: 'senalar', velocidad: 'normal' }); ui.mostrarPaso('resumen'); },
    'voz-no': () => { ui.preview({ voz: 'no' }); ui.mostrarPaso('resumen'); },
    'guardar-config': () => {
      VC.guardarPrefs(VC.prefs);
      VC.estado.configurado = true;
      VC.guardarLocal({ vc_configurado: true });
      ui.cerrarOverlay();
      VC.voz.decir(['¡Listo! Guardamos sus ajustes.', 'Si quiere cambiarlos, use el botón Configuración, abajo en la pantalla.'], { siempre: true });
    },
    cancelar: async () => {
      if (copia) ui.preview(copia);
      copia = null;
      ui.cerrarOverlay();
      if (primeraVez) {
        VC.estado.rechazo = true;
        await VC.bg({ type: 'setRechazo', on: true });
        await VC.bg({ type: 'setActivo', on: false });
        await VC.cargarSesion();
        VC.emit('cambio');
        VC.hablar('No se guardó nada. Cuando quiera, puede activar la ayuda con el botón Activar ayuda.');
      }
    },
    'conf-si': () => { const c = confirmacion; confirmacion = null; ui.cerrarOverlay(); if (c && c.onSi) c.onSi(); },
    'conf-no': () => { const c = confirmacion; confirmacion = null; ui.cerrarOverlay(); if (c && c.onNo) c.onNo(); },
    'toast-btn': () => { $('.toast').hidden = true; if (toastAccion) toastAccion(); },
    'cerrar-hoja': () => ui.cerrarHoja()
  });

  async function activar() {
    VC.voz.callar();
    await VC.bg({ type: 'setActivo', on: true, recordar: VC.prefs.recordarModo });
    VC.estado.activo = true; VC.estado.pausado = false; VC.estado.rechazo = false;
    VC.emit('cambio');
    if (VC.estado.configurado) {
      ui.cerrarOverlay();
      VC.hablar('Ayuda activada con sus ajustes.');
      ui.toast('Ayuda activada con sus ajustes.', 'Ver configuración', () => ui.abrirPanel());
    } else {
      ui.empezarAsistente(true);
    }
  }

  // Clics en la interfaz
  shadow.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (!VC.retirarSiHuerfano()) return; // la extensión se recargó: esta interfaz vieja ya no funciona
    if (b.dataset.pref) {
      const k = b.dataset.pref;
      let v;
      if (b.dataset.val !== undefined) v = /^\d+$/.test(b.dataset.val) ? Number(b.dataset.val) : b.dataset.val;
      else v = !VC.prefs[k];
      const patch = { [k]: v };
      if (k === 'asistencia' && v !== 'no') patch.ultimaIntensidad = v;
      cambiarPref(patch);
      // Velocidad y voz: se escucha una demostración al elegir
      if (k === 'velocidad') {
        VC.voz.decir(`Hola. Así le leo a velocidad ${b.textContent.replace('✓ ', '').toLowerCase()}. ¿Le acomoda?`, { siempre: true });
        return;
      }
      if (k === 'hablante') {
        VC.bg({ type: 'vozInfo', hablante: v }).then((info) => {
          if (info) { VC.estado.voz = info; ui.render(); }
          VC.voz.decir('Hola. Así suena esta voz. ¿Le acomoda?', { siempre: true });
        });
        return;
      }
      const etiqueta = b.querySelector('.lbl') ? b.querySelector('.lbl').textContent : b.textContent.replace('✓ ', '');
      VC.hablar(b.dataset.val !== undefined ? etiqueta : etiqueta + (v ? ', activado' : ', desactivado'));
      return;
    }
    const fn = VC.acciones[b.dataset.act];
    if (fn) fn(b, e);
  });
  shadow.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (ui.abierto === 'panel') ui.cerrarPanel();
    else if (ui.abierto === 'hoja') ui.cerrarHoja();
    else if (ui.abierto === 'overlay' && ['desactivar', 'confirmar'].includes(ui.paso)) A[ui.paso === 'confirmar' ? 'conf-no' : 'cerrar-overlay']();
  });
  $('.nuevo-perfil').addEventListener('keydown', (e) => { if (e.key === 'Enter') A['crear-perfil'](); });

  VC.on('cambio', () => ui.render());

  // ------------------------------------------------------------------
  // Mantener la interfaz en la página
  // Algunas tiendas (Next.js «App Router», como Paris) hidratan TODO el documento con React y borran lo que
  // encuentran de más dentro de <html>. El script seguía vivo (la voz se oía), pero la interfaz quedaba fuera
  // de la página y no se veía. Por eso:
  //   1) main.js monta la interfaz tarde (al terminar de cargar) o cuando hay algo que mostrar,
  //   2) si la página la saca, se vuelve a poner (con un límite, para no pelear sin fin),
  //   3) al mostrar algo, se pone al final de <html> para quedar encima de las capas de la página.
  // ------------------------------------------------------------------
  let quiereMontado = false, remontes = [], remontesTotal = 0;
  let desmontado = false;
  ui.montar = () => {
    if (desmontado) return; // script huérfano: no volver a poner la interfaz vieja
    quiereMontado = true;
    const html = document.documentElement;
    if (html && host.parentNode !== html) html.appendChild(host);
    vigilar();
  };
  ui.alFrente = () => {
    ui.montar();
    if (desmontado) return;
    const html = document.documentElement;
    if (html && html.lastElementChild !== host) html.appendChild(host);
  };
  // Script huérfano (se recargó la extensión): se retira la interfaz y no se vuelve a poner
  ui.desmontar = () => { desmontado = true; quiereMontado = false; vigia.disconnect(); host.remove(); };
  let vigiladoHtml = null;
  const vigia = new MutationObserver(() => {
    const html = document.documentElement;
    if (html && html !== vigiladoHtml) vigilar(); // la página reemplazó el <html>
    const sinClases = html && VC.enModo() && !html.classList.contains('vc-on'); // React quitó nuestras clases
    const sinHost = quiereMontado && host.parentNode !== html;
    if (!sinClases && !sinHost) return;
    // Límite: 20 cada 10 s y 60 en total por página. Si la página pelea sin parar, se deja de insistir
    // (mejor sin interfaz que una página que se redibuja en bucle).
    const ahora = Date.now();
    remontes = remontes.filter((t) => ahora - t < 10000);
    if (remontes.length >= 20 || remontesTotal >= 60) {
      if (remontesTotal === 60) { remontesTotal++; console.warn('[Teclea+] La página quita la interfaz una y otra vez; se deja de reponer.'); }
      return;
    }
    remontes.push(ahora); remontesTotal++;
    if (sinHost && html) html.appendChild(host);
    VC.emit('remontado');
  });
  function vigilar() {
    const html = document.documentElement;
    if (!html || html === vigiladoHtml) return;
    vigiladoHtml = html;
    vigia.disconnect();
    vigia.observe(document, { childList: true });
    vigia.observe(html, { childList: true, attributes: true, attributeFilter: ['class'] });
  }
})();
