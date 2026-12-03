// Vista Clara — voz (F12, F22)
// - Instrucciones propias vs. contenido de la página: el contenido NO se lee con voces en la nube
//   salvo que la persona lo autorice (prefs.permitirVozNube).
// - Siempre se puede detener; al cambiar de pestaña o de página se cancela (sin textos viejos en cola).
(function () {
  if (VC.voz) return;
  let actual = 0, seq = 0, pausada = false;
  // Explicación con prioridad (asistente «¿Qué busca?»): mientras suena, la lectura de lo que se señala y los avisos
  // no la cortan. Solo otra explicación con prioridad, «Detener» o callar() la interrumpen.
  let prioritaria = 0;
  const avisar = (on) => VC.emit('voz', { hablando: on, pausada });

  VC.voz = {
    // opts: { contenido: bool (texto de la página), siempre: bool (leer aunque la voz esté apagada),
    //        prioridad: bool (no se deja interrumpir por lo que no tenga prioridad), onEnd }
    decir(parts, opts = {}) {
      const p = VC.prefs;
      if (prioritaria && prioritaria === actual && !opts.prioridad) { if (opts.onEnd) opts.onEnd('ocupado'); return false; }
      if (!opts.siempre && p.voz === 'no' && !opts.contenido) { if (opts.onEnd) opts.onEnd('off'); return false; }
      if (opts.contenido && VC.estado.voz.nube && !p.permitirVozNube) {
        VC.emit('aviso', 'Para leer textos de la página con la voz de internet, autorícelo en Configuración, en «Más ajustes».');
        if (opts.onEnd) opts.onEnd('nube');
        return false;
      }
      const lista = (Array.isArray(parts) ? parts : [parts]).map((t) => VCU.prepararTexto(t, { chile: VC.chile })).filter(Boolean);
      if (!lista.length) { if (opts.onEnd) opts.onEnd('vacio'); return false; }
      const id = ++seq;
      actual = id; pausada = false;
      prioritaria = opts.prioridad ? id : 0;
      avisar(true);
      VC.bg({ type: 'speak', parts: lista, rate: VCU.VELOCIDAD_TTS[p.velocidad] || 0.95, contenido: !!opts.contenido, hablante: p.hablante }).then((r) => {
        if (r === 'nube') VC.emit('aviso', 'Para leer textos de la página con la voz de internet, autorícelo en Configuración, en «Más ajustes».');
        if (actual === id) { actual = 0; pausada = false; avisar(false); }
        if (opts.onEnd) opts.onEnd(r);
      });
      return true;
    },
    callar() {
      const habia = actual !== 0;
      actual = 0; pausada = false; prioritaria = 0;
      VC.bg({ type: 'stopSpeak' });
      if (habia) avisar(false);
    },
    pausar() { if (actual && !pausada) { pausada = true; VC.bg({ type: 'pauseSpeak' }); avisar(true); } },
    reanudar() { if (actual && pausada) { pausada = false; VC.bg({ type: 'resumeSpeak' }); avisar(true); } },
    hablando: () => actual !== 0,
    explicando: () => prioritaria !== 0 && prioritaria === actual,
    pausada: () => pausada
  };
  // Instrucciones de Vista Clara (respetan la preferencia de voz)
  VC.hablar = (t, onEnd) => VC.voz.decir(t, { onEnd });

  // Cancelar al salir de la página o cambiar de pestaña
  addEventListener('pagehide', () => VC.voz.callar());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') VC.voz.callar(); });
})();
