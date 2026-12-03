// Vista Clara — confirmación antes de acciones sensibles (F26)
// Si la persona hace clic en "Pagar", "Eliminar", "Enviar"… se detiene ese clic y se pregunta.
// Si responde que sí, el botón queda marcado en verde unos segundos y su PRÓXIMO clic real pasa.
// No se hace ningún clic sintético sobre botones sensibles: la acción siempre la hace la persona.
(function () {
  if (VC.seguridad) return;
  const ARMADO_MS = 20000;
  let armado = null, armadoT = 0, armadoClave = '';

  // Las tiendas con React a veces vuelven a dibujar el botón: es otro nodo, pero el mismo botón.
  const clave = (el) => [VC.nombreDe(el), el.getAttribute('href') || '', (el.form && el.form.getAttribute('action')) || ''].join('|');
  const esArmado = (el) => !!armado && (el === armado || armado.contains(el) ||
    (!armado.isConnected && clave(el.closest(VC.CLICKABLE) || el) === armadoClave));

  function desarmar() {
    clearTimeout(armadoT);
    if (armado) armado.classList.remove('vc-armado');
    armado = null; armadoClave = '';
  }
  function armar(el) {
    desarmar();
    armado = el; armadoClave = clave(el);
    el.classList.add('vc-armado');
    armadoT = setTimeout(desarmar, ARMADO_MS);
  }

  function sensibleDe(e) {
    if (!e.isTrusted || !VC.retirarSiHuerfano() || !VC.enModo() || !VC.prefs.confirmar || VC.isOurs(e.target)) return null;
    const el = e.target.closest && e.target.closest(VC.CLICKABLE);
    if (!el || el.closest(VC.EDITABLES)) return null;
    return VC.esAccionSensible(el) ? el : null;
  }
  function detener(e, el) {
    e.preventDefault();
    e.stopImmediatePropagation();
    VC.puntero.olvidarClic();
    const nombre = VC.nombreDe(el) || 'este botón';
    VC.ui.confirmar({
      titulo: `¿Quiere continuar con «${nombre}»?`,
      texto: 'Este botón puede pagar, enviar, confirmar o eliminar algo. Revise bien antes de seguir.',
      onSi: () => {
        if (!el.isConnected) return;
        armar(el);
        el.scrollIntoView({ block: 'nearest', behavior: 'auto' }); // no mover el botón si ya se ve
        VC.emit('aviso', `Listo. Ahora haga clic otra vez en «${nombre}» (marcado en verde) para continuar.`);
      },
      onNo: () => VC.hablar('Bien, no se hizo nada.')
    });
  }

  addEventListener('click', (e) => {
    const el = sensibleDe(e);
    if (!el) return;
    if (esArmado(el)) { desarmar(); return; } // confirmado: pasa
    detener(e, el);
  }, true);
  // Enter o espacio sobre un botón sensible enfocado: lo mismo
  addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = sensibleDe(e);
    if (!el || esArmado(el)) return;
    detener(e, el);
  }, true);

  VC.seguridad = { desarmar, armado: () => armado, esArmado };
})();
