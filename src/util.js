// Vista Clara — funciones puras (sin DOM ni chrome.*): se prueban con Node.
(function (root) {
  // Preferencias de la persona (se guardan en chrome.storage.local). F20: separadas del estado activo.
  const PREFS_DEFAULT = {
    zoom: 1.25,                 // F05: 1 a 2
    voz: 'senalar',             // F12/F13: 'senalar' (lee lo que señala) | 'no'. La antigua 'peticion' se lee como 'senalar'.
    velocidad: 'normal',        // 'lenta' | 'normal' | 'rapida'
    hablante: 'mujer',          // 'mujer' | 'hombre' (si no hay voz de ese tipo, se usa la otra)
    permitirVozNube: false,     // F22: leer contenido de páginas con voces en la nube solo si se autoriza
    permitirVozEntrada: false,  // Asistente: preguntar hablando (el reconocimiento de Chrome envía el audio a Google)
    asistencia: 'no',           // F15: 'no' | 'suave' | 'moderada' | 'intensa'
    ultimaIntensidad: 'moderada',
    autoAsistencia: true,       // F18: se activa sola al detectar temblor (decisión del responsable)
    mostrarFlecha: false,       // F08: mostrar también la flecha junto al anillo
    punteroGrande: false,       // F08: flecha grande
    etiquetaObjetivo: true,     // F16: nombre del botón marcado junto al anillo
    dobleClic: 'auto',          // F19: 'auto' (según intensidad) | 0 | 300 | 450 | 700 (ms)
    letraExtra: 0,              // F09: 0 | 1 | 2  (+0 %, +15 %, +30 % solo en el texto)
    guiaLectura: false,         // F10
    confirmar: true,            // F26: confirmar antes de pagar o eliminar
    hoverMenus: false,          // F30 (experimental)
    panelLado: 'derecha',       // F04: 'derecha' | 'izquierda'
    recordarModo: true          // F20: la ayuda sigue activa al cerrar el navegador
  };

  const ZOOM_PASOS = [1, 1.1, 1.25, 1.5, 1.75, 2];

  // F15: parámetros técnicos por nivel (separados de las etiquetas que ve la persona).
  // minCutoff/beta/dCutoff: filtro One Euro · snapR: radio de captura (px) · debounce: clic repetido (ms)
  const INTENSIDADES = {
    no: null,
    suave:    { minCutoff: 1.2,  beta: 0.010, dCutoff: 1.0, snapR: 24, debounce: 300 },
    moderada: { minCutoff: 0.6,  beta: 0.006, dCutoff: 0.8, snapR: 36, debounce: 450 },
    intensa:  { minCutoff: 0.35, beta: 0.004, dCutoff: 0.6, snapR: 48, debounce: 600 }
  };
  const NOMBRE_INTENSIDAD = { no: 'Sin ayuda', suave: 'Suave', moderada: 'Moderada', intensa: 'Intensa' };
  const VELOCIDAD_TTS = { lenta: 0.75, normal: 0.95, rapida: 1.2 };

  const TIENDAS = ['falabella.com', 'falabella.cl', 'paris.cl', 'ripley.cl'];
  const hostEnLista = (host, lista) =>
    !!host && lista.some((d) => host === d || host.endsWith('.' + d));

  // F20: migración desde la 0.1.0 (claves sueltas). No activa ayudas nuevas por migrar.
  function migrar(viejo) {
    if (!viejo || viejo.vc_version || viejo.configured === undefined) return null;
    const prefs = { ...PREFS_DEFAULT };
    if (typeof viejo.zoom === 'number') prefs.zoom = Math.min(2, Math.max(1, viejo.zoom));
    prefs.punteroGrande = !!viejo.bigCursor;
    prefs.voz = viejo.voice === false ? 'no' : 'senalar';
    prefs.autoAsistencia = viejo.tremorAssist !== false;
    // La ayuda con el mouse se recuerda como preferencia, pero el modo NO queda activo.
    prefs.asistencia = viejo.tremorDetected ? 'moderada' : 'no';
    return { prefs, configurado: !!viejo.configured };
  }
  // Preferencias guardadas → completas y al día (la voz «cuando yo lo pida» ya no existe: ahora siempre lee lo que señala)
  function normalizarPrefs(p) {
    const r = { ...PREFS_DEFAULT, ...(p || {}) };
    if (r.voz !== 'no') r.voz = 'senalar';
    if (r.hablante !== 'hombre') r.hablante = 'mujer';
    return r;
  }
  const CLAVES_VIEJAS = ['configured', 'zoom', 'contrast', 'bigCursor', 'highlight', 'voice', 'tremorAssist', 'tremorDetected'];

  // Texto para la voz. En sitios chilenos, "$19.990" se lee "19.990 pesos" (solo formatos sin ambigüedad).
  function prepararTexto(t, { chile = false } = {}) {
    let s = String(t || '').replace(/\s+/g, ' ').trim()
      .replace(/Teclea\+/g, 'Teclea plus'); // el nombre se dice como el sitio (teclea-plus)
    if (chile) {
      s = s.replace(/\$\s?(\d{1,3}(?:\.\d{3})+)(?![\d,])/g, '$1 pesos')
           .replace(/\$\s?(\d{1,3})(?![\d.,])/g, '$1 pesos');
    }
    return s;
  }

  // Acciones sensibles (F16/F19/F26): dinero, borrar, confirmar, enviar, cerrar sesión.
  // Los límites de palabra usan \p{L} (con el \b de JS, "Envío" o "Pagó" se cortan en la tilde).
  //  - Palabras completas: "pagos" o "pagado" no son acciones; "pagar", "pago", "pague" sí.
  //  - Prefijos: "confirm…", "transfer…", "suscrib…", "cerrar sesi…".
  const SENSIBLE_TXT = /(?<![\p{L}\p{N}])(?:(?:pag(?:ar|o|ue)|comprar|compra ahora|finalizar|eliminar|borrar|quitar|vaciar|enviar|anular|cancelar (?:compra|pedido|suscripci[oó]n)|delete|remove|pay(?: now)?|buy(?: now)?|checkout|send|submit|place order)(?![\p{L}\p{N}])|confirm|transfer|suscr[ií]b|cerrar sesi)/iu;
  // Textos informativos que mencionan el pago pero no pagan nada (enlaces del pie de página, opciones)
  const INFO_TXT = /(?:medios?|formas?|m[eé]todos?|opciones|condiciones|pol[ií]tica) de pago|pago (?:seguro|protegido|contra entrega)/iu;
  // En una página de pago, los botones para avanzar también son sensibles
  const PASO_TXT = /(?<![\p{L}\p{N}])(?:continuar|siguiente|proceder|realizar|aceptar|ir a(?:l)?|next|continue|proceed)(?![\p{L}\p{N}])/iu;
  // Botones de solo ícono: pistas en clases, ids o nombres de archivo del ícono
  const ICONO_BORRAR = /trash|delete|remove|basur|papelera|eliminar|borrar/i;
  // URL por segmentos: "/checkout", "?paso=pago", "/logout"; no "/pagos" ni "/medios-de-pago"
  const SEP = '[\\/._?=#&-]';
  const SENSIBLE_URL = new RegExp(`(?:^|${SEP})(?:checkout|pago|pagar|payment|pay|logout|log-out|signout|sign-out|cerrar-sesion)(?:${SEP}|$)`, 'i');
  const INFO_URL = /(?:medios|formas|metodos|opciones)[-_]de[-_]pago|payment[-_]methods/i;
  const urlSensible = (u) => !!u && SENSIBLE_URL.test(u) && !INFO_URL.test(u);

  /**
   * ¿Este control hace algo con dinero, borra, envía o cierra sesión?
   * Función pura: quien llama junta los datos del DOM (ver VC.esAccionSensible en puntero.js).
   * @param {object} c
   *   texto       nombre visible o accesible del control
   *   href        destino si es un enlace
   *   enCheckout  la página actual es de pago (por su URL)
   *   esEnvio     es un botón que envía un formulario
   *   formAccion  action del formulario que envía
   *   formConPago ese formulario tiene campos de tarjeta
   *   pistas      clases/ids/archivo del ícono (solo cuenta si el control no tiene texto)
   */
  function esSensible({ texto = '', href = '', enCheckout = false, esEnvio = false, formAccion = '', formConPago = false, pistas = '' } = {}) {
    const t = String(texto || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (t && SENSIBLE_TXT.test(t) && !INFO_TXT.test(t)) return true;
    if (urlSensible(href)) return true;
    if (esEnvio && (formConPago || urlSensible(formAccion))) return true;
    if (enCheckout && (esEnvio || PASO_TXT.test(t))) return true;
    if (!t.replace(/[^\p{L}\p{N}]/gu, '') && ICONO_BORRAR.test(pistas || '')) return true;
    return false;
  }
  // Compatibilidad: solo texto y enlace
  const esSensibleTexto = (texto, href) => esSensible({ texto, href });

  // F17: recomendación de intensidad a partir de la práctica (no es un diagnóstico).
  function recomendarIntensidad({ fallos = 0, temblor = false, tiempoMedioMs = 0 } = {}) {
    if (temblor || fallos >= 3) return 'intensa';
    if (fallos >= 1) return 'moderada';
    if (tiempoMedioMs > 2500) return 'suave';
    return 'no';
  }

  // Debounce efectivo (F19)
  function debounceMs(prefs) {
    if (prefs.dobleClic === 'auto') {
      const p = INTENSIDADES[prefs.asistencia];
      return p ? p.debounce : 0;
    }
    return Number(prefs.dobleClic) || 0;
  }

  const api = {
    PREFS_DEFAULT, ZOOM_PASOS, INTENSIDADES, NOMBRE_INTENSIDAD, VELOCIDAD_TTS, TIENDAS, CLAVES_VIEJAS,
    hostEnLista, migrar, normalizarPrefs, prepararTexto, esSensible, esSensibleTexto, urlSensible, recomendarIntensidad, debounceMs
  };
  root.VCU = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
