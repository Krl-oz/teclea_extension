// Vista Clara — arranque y coordinación en cada página
(function () {
  if (window.__vcMain) return; // inyección doble (recarga de la extensión)
  window.__vcMain = true;

  function aplicar() {
    VC.visual.aplicar();
    VC.puntero.aplicar();
    if (!VC.enModo() && VC.ui.abierto === 'panel') VC.ui.cerrarPanel();
    VC.ui.render();
  }
  VC.on('cambio', aplicar);

  async function sincronizar() {
    const activoLocal = await VC.cargarLocal();
    if (activoLocal) VC.estado.activo = true; // aplicar al tiro sin esperar al service worker
    aplicar();
    await VC.cargarSesion();
    if (!VC.estado.activo) VC.voz.callar();
    aplicar();
  }

  function ofrecer() {
    const e = VC.estado;
    if (e.activo || e.rechazo || VC.ui.abierto || document.hidden || !VC.esSitioInvitacion()) return;
    VC.ui.bienvenida();
  }

  // Mensajes del service worker
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg) return;
    if (msg.type === 'ping') { sendResponse(true); return; } // el service worker pregunta si ya hay script
    if (msg.type === 'icono') {
      if (VC.estado.activo) { if (VC.ui.abierto === 'panel') VC.ui.cerrarPanel(); else VC.ui.abrirPanel(); }
      else VC.ui.bienvenida();
    } else if (msg.type === 'refrescar') {
      VC.cargarSesion().then(() => {
        if (!VC.enModo()) VC.voz.callar();
        if (!VC.estado.activo && VC.ui.abierto === 'overlay' && VC.ui.paso !== 'bienvenida') VC.ui.cerrarOverlay();
        aplicar();
      });
    }
  });

  // Al volver a una pestaña congelada en segundo plano
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && VC.retirarSiHuerfano()) sincronizar().catch(() => {});
  });

  // La interfaz se agrega a la página recién al terminar de cargar (o antes, si hay algo que mostrar: ui.alFrente).
  // Agregarla al inicio rompía la hidratación de React en tiendas como Paris, que la borraba (ver ui.js).
  const montarTarde = () => VC.ui.montar();
  if (document.readyState === 'complete') montarTarde();
  else {
    addEventListener('load', montarTarde, { once: true });
    document.addEventListener('DOMContentLoaded', () => setTimeout(montarTarde, 4000), { once: true }); // por si «load» tarda mucho
  }
  // Si la página sacó la interfaz o las clases de <html>, se vuelven a aplicar los ajustes
  VC.on('remontado', () => {
    aplicar();
    if (VC.puntero.activo()) document.documentElement.classList.add('vc-estab');
  });

  const domListo = new Promise((r) => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', r, { once: true });
    else r();
  });
  Promise.all([sincronizar(), domListo]).then(() => {
    aplicar();     // letra extra y resumen de producto necesitan el <body>
    setTimeout(ofrecer, 1000);
  }).catch((e) => console.error('[Vista Clara] Arranque:', e));
  VC.bg({ type: 'vozInfo' }).then((v) => { if (v) { VC.estado.voz = v; VC.ui.render(); } });
})();
