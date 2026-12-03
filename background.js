// Vista Clara — service worker
// Coordina: estado activo / sesión / pausa por pestaña (F20, F23), zoom con restauración (F05),
// voz local primero (F12, F22), insignia del ícono y atajo de emergencia.
importScripts('src/util.js');

// ------------------------------------------------------------------
// Estado
//   local:   vc_activo (si "recordar al cerrar"), vc_prefs
//   session: activoSesion, rechazo, pausas {tabId:true}, zoomPrevio {tabId:zoom},
//            zoomEsperado {tabId:zoom} (zoom que puso la extensión: no es un cambio manual)
// ------------------------------------------------------------------
const S = chrome.storage.session;
const L = chrome.storage.local;

async function leerSesion() {
  return S.get({ activoSesion: false, rechazo: false, pausas: {}, zoomPrevio: {}, zoomEsperado: {} });
}

// Los mapas de la sesión se leen, se cambian y se guardan completos. Si dos eventos llegan juntos
// (onUpdated y onActivated al cambiar de pestaña), uno podía pisar lo que guardó el otro.
// Por eso todo cambio pasa por esta cola, de a uno. Regla: `cambio` no debe llamar a modificarSesion
// (se quedaría esperándose a sí mismo); solo cambia `ses` y devuelve un resultado.
let colaSesion = Promise.resolve();
function modificarSesion(cambio) {
  const p = colaSesion.then(async () => {
    const ses = await leerSesion();
    const r = await cambio(ses);
    await S.set({ pausas: ses.pausas, zoomPrevio: ses.zoomPrevio, zoomEsperado: ses.zoomEsperado });
    return r;
  });
  colaSesion = p.catch(() => {});
  return p;
}
async function prefs() {
  const { vc_prefs } = await L.get({ vc_prefs: null });
  return { ...VCU.PREFS_DEFAULT, ...(vc_prefs || {}) };
}
async function estaActivo() {
  const [{ vc_activo }, ses] = await Promise.all([L.get({ vc_activo: false }), leerSesion()]);
  return !!vc_activo || ses.activoSesion;
}
async function estado(tabId) {
  const ses = await leerSesion();
  const activo = await estaActivo();
  return { activo, rechazo: ses.rechazo, pausado: !!(tabId !== undefined && ses.pausas[tabId]) };
}

// ------------------------------------------------------------------
// Scripts en las páginas: solo donde hacen falta
//   vc-invitacion: tiendas de la invitación + sitios que la persona agregó + localhost (demos). Siempre.
//   vc-todas:      todas las demás páginas, SOLO mientras la ayuda está activa. Persiste al cerrar el
//                  navegador solo si la persona eligió "mantener la ayuda" (igual que vc_activo).
// Con la ayuda apagada, las demás páginas no reciben ni un byte de Vista Clara (antes se cargaban
// ~105 KB y se agregaba un elemento al DOM en todos los sitios).
// ------------------------------------------------------------------
const JS_PAGINA = ['src/util.js', 'src/guia-datos.js', 'src/tremor.js', 'src/base.js', 'src/voz.js', 'src/ui.js',
  'src/visual.js', 'src/puntero.js', 'src/seguridad.js', 'src/lectura.js', 'src/guia.js', 'src/main.js'];
const CSS_PAGINA = ['styles.css'];
const SITIOS_DEMO = ['localhost', '127.0.0.1'];

const esIP = (h) => /^\d{1,3}(\.\d{1,3}){3}$/.test(h);
// Un patrón inválido haría fallar todo el registro: se descartan nombres raros
const patronesDe = (hosts) => [...new Set(hosts)]
  .filter((h) => typeof h === 'string' && /^[a-z0-9.-]+$/i.test(h) && !h.startsWith('.'))
  .map((h) => (h === 'localhost' || esIP(h) ? `*://${h}/*` : `*://*.${h}/*`));

let colaRegistro = Promise.resolve();
function sincronizarRegistros() {
  const p = colaRegistro.then(async () => {
    const [{ vc_activo, vc_sitiosExtra }, activo] = await Promise.all([
      L.get({ vc_activo: false, vc_sitiosExtra: [] }), estaActivo()]);
    const invitacion = patronesDe([...VCU.TIENDAS, ...(vc_sitiosExtra || []), ...SITIOS_DEMO]);
    const base = { js: JS_PAGINA, css: CSS_PAGINA, runAt: 'document_start', allFrames: false };
    const quiero = [{ id: 'vc-invitacion', matches: invitacion, persistAcrossSessions: true, ...base }];
    if (activo) {
      quiero.push({ id: 'vc-todas', matches: ['<all_urls>'], excludeMatches: invitacion, persistAcrossSessions: !!vc_activo, ...base });
    }
    const ids = (await chrome.scripting.getRegisteredContentScripts()).map((s) => s.id);
    if (ids.length) await chrome.scripting.unregisterContentScripts({ ids });
    await chrome.scripting.registerContentScripts(quiero);
  });
  colaRegistro = p.catch((e) => console.error('[Vista Clara] Registro de scripts:', e));
  return colaRegistro;
}

// Pestañas abiertas antes de activar (o al usar el ícono en un sitio sin script): se inyecta ahora.
async function asegurarScript(tabId) {
  try { if ((await chrome.tabs.sendMessage(tabId, { type: 'ping' })) === true) return true; } catch (e) { /* no hay script */ }
  try {
    await chrome.scripting.insertCSS({ target: { tabId }, files: CSS_PAGINA });
    await chrome.scripting.executeScript({ target: { tabId }, files: JS_PAGINA });
    return true;
  } catch (e) { return false; } // páginas internas del navegador, tienda de extensiones, PDF…
}

chrome.runtime.onStartup.addListener(() => { sincronizarRegistros(); });
chrome.storage.onChanged.addListener((ch, area) => {
  if (area === 'local' && ch.vc_sitiosExtra) sincronizarRegistros();
});

async function avisarTodas() {
  const tabs = await chrome.tabs.query({});
  for (const t of tabs) {
    chrome.tabs.sendMessage(t.id, { type: 'refrescar' }).catch(() => {});
    actualizarInsignia(t.id);
  }
}

async function setActivo(on, recordar) {
  if (on) {
    await L.set({ vc_activo: !!recordar });
    await S.set({ activoSesion: !recordar, rechazo: false });
    await sincronizarRegistros();
    const tabs = await chrome.tabs.query({});
    await Promise.all(tabs.map((t) => asegurarScript(t.id)));
  } else {
    await L.set({ vc_activo: false });
    await S.set({ activoSesion: false });
    const ids = await modificarSesion((ses) => { ses.pausas = {}; return Object.keys(ses.zoomPrevio); });
    for (const id of ids) await restaurarZoom(Number(id));
    await sincronizarRegistros(); // las pestañas abiertas conservan su script, ya inactivo
  }
  await avisarTodas();
}

async function setPausa(tabId, on) {
  await modificarSesion((ses) => { if (on) ses.pausas[tabId] = true; else delete ses.pausas[tabId]; });
  if (on) await restaurarZoom(tabId);
  else await aplicarZoomSiCorresponde(tabId);
  chrome.tabs.sendMessage(tabId, { type: 'refrescar' }).catch(() => {});
  actualizarInsignia(tabId);
}

// ------------------------------------------------------------------
// Zoom por pestaña, recordando el valor anterior para restaurarlo (F05)
// ------------------------------------------------------------------
// zoomEsperado vive en la sesión (no en memoria): Chrome duerme el service worker y, al despertar,
// un zoom puesto por la extensión se tomaba como cambio manual y se guardaba como preferencia.
//
// zoomEsperado[tabId] es una LISTA de los zooms que puso la extensión y cuyo aviso (onZoomChange) aún no llega.
// Antes era un solo valor: con dos cambios seguidos (A+ dos veces, o una pestaña y otra) el aviso del primero
// llegaba cuando ya se esperaba el segundo, se tomaba como cambio manual, se guardaba como preferencia, las
// páginas lo volvían a aplicar… y el zoom subía y bajaba sin parar.
const ESPERA_ZOOM_MS = 5000;
const esperados = (ses, tabId, ahora = Date.now()) =>
  [].concat(ses.zoomEsperado[tabId] || []) // sesiones viejas guardaban un número
    .map((e) => (typeof e === 'number' ? { z: e, t: ahora } : e))
    .filter((e) => e && ahora - e.t < ESPERA_ZOOM_MS);
function anotarEsperado(ses, tabId, z) {
  ses.zoomEsperado[tabId] = esperados(ses, tabId).concat({ z, t: Date.now() }).slice(-8);
}

// Freno de seguridad: si la extensión cambia el zoom de una pestaña más de 15 veces en 10 s, algo anda mal
// (una persona que presiona A+ y A− varias veces no llega a eso: hay solo 6 tamaños).
// Se deja de tocar el zoom de esa pestaña por 30 s (y no se adoptan cambios), para que nunca quede oscilando.
const cambiosZoom = new Map(), frenadoHasta = new Map();
function frenoZoom(tabId) {
  const ahora = Date.now();
  if ((frenadoHasta.get(tabId) || 0) > ahora) return true;
  const lista = (cambiosZoom.get(tabId) || []).filter((t) => ahora - t < 10000);
  lista.push(ahora);
  cambiosZoom.set(tabId, lista);
  if (lista.length > 15) {
    frenadoHasta.set(tabId, ahora + 30000);
    cambiosZoom.delete(tabId);
    // Al soltar el freno se vuelve a poner el zoom de la preferencia (la página no lo vuelve a pedir sola)
    setTimeout(() => aplicarZoomSiCorresponde(tabId).catch(() => {}), 30500);
    console.warn('[Teclea+] Zoom: demasiados cambios seguidos en la pestaña', tabId, '→ se pausa el zoom 30 s');
    return true;
  }
  return false;
}
const zoomFrenado = (tabId) => (frenadoHasta.get(tabId) || 0) > Date.now();

// Los pedidos de zoom de una misma pestaña van en fila y, si llegan varios seguidos, gana el último.
// Antes dos pedidos podían cruzarse (A+ rápido) y quedaba aplicado uno viejo.
const zoomPedido = new Map(), zoomEnCurso = new Set();
async function setZoom(tabId, z) {
  zoomPedido.set(tabId, z);
  if (zoomEnCurso.has(tabId)) return; // el que está en curso aplicará este valor al terminar
  zoomEnCurso.add(tabId);
  try {
    while (zoomPedido.has(tabId)) {
      const valor = zoomPedido.get(tabId);
      zoomPedido.delete(tabId);
      await aplicarZoom(tabId, valor);
    }
  } finally { zoomEnCurso.delete(tabId); }
}
async function aplicarZoom(tabId, z) {
  try {
    // El zoom previo se anota una sola vez, dentro de la cola: dos llamadas juntas no anotan 1,25 como "previo"
    await modificarSesion(async (ses) => {
      if (ses.zoomPrevio[tabId] === undefined) ses.zoomPrevio[tabId] = await chrome.tabs.getZoom(tabId);
    });
    await chrome.tabs.setZoomSettings(tabId, { mode: 'automatic', scope: 'per-tab' });
    if (Math.abs((await chrome.tabs.getZoom(tabId)) - z) > 0.001) {
      if (frenoZoom(tabId)) return;
      await modificarSesion((ses) => { anotarEsperado(ses, tabId, z); });
      await chrome.tabs.setZoom(tabId, z);
    }
  } catch (e) { /* páginas internas del navegador */ }
}
async function restaurarZoom(tabId) {
  try {
    const actual = await chrome.tabs.getZoom(tabId);
    const previo = await modificarSesion((ses) => {
      const v = ses.zoomPrevio[tabId];
      if (v === undefined) return undefined;
      delete ses.zoomPrevio[tabId];
      // Solo se espera un aviso si de verdad cambia: si no, Chrome no avisa y se ignorarían los Ctrl +/− por 5 s
      if (Math.abs(actual - v) > 0.001) anotarEsperado(ses, tabId, v);
      return v;
    });
    if (previo !== undefined && Math.abs(actual - previo) > 0.001) await chrome.tabs.setZoom(tabId, previo);
  } catch (e) { /* pestaña cerrada o página interna */ }
}
async function aplicarZoomSiCorresponde(tabId) {
  const est = await estado(tabId);
  if (est.activo && !est.pausado) setZoom(tabId, (await prefs()).zoom);
}

// Al navegar, Chrome reinicia el zoom «por pestaña» al de ese sitio (y avisa con onZoomChange).
// Ese aviso no es un cambio de la persona: se anota cuándo navegó cada pestaña para no adoptarlo.
const navegoEn = new Map();
const NAVEGACION_MS = 3000;
chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === 'loading') {
    navegoEn.set(tabId, Date.now());
    aplicarZoomSiCorresponde(tabId);
    if (pestanaHablando === tabId && info.url) detenerVoz(); // cambió de página: no leer textos viejos
  }
});
chrome.tabs.onActivated.addListener(({ tabId }) => { aplicarZoomSiCorresponde(tabId); actualizarInsignia(tabId); });
chrome.tabs.onRemoved.addListener((tabId) => {
  navegoEn.delete(tabId); frenadoHasta.delete(tabId); cambiosZoom.delete(tabId);
  modificarSesion((ses) => { delete ses.pausas[tabId]; delete ses.zoomPrevio[tabId]; delete ses.zoomEsperado[tabId]; });
});
// Si la persona cambia el zoom a mano (Ctrl +/−) con la ayuda activa, se adopta como su preferencia.
// Solo es "a mano" si la extensión no tiene cambios propios en curso en esa pestaña.
chrome.tabs.onZoomChange.addListener(async ({ tabId, newZoomFactor, zoomSettings }) => {
  // Reinicio de Chrome al navegar o cambio de otro alcance: no es de la persona. Se vuelve a poner su zoom.
  const reinicio = (zoomSettings && zoomSettings.scope && zoomSettings.scope !== 'per-tab') ||
    Date.now() - (navegoEn.get(tabId) || 0) < NAVEGACION_MS;
  if (reinicio) {
    const pendiente = await modificarSesion((ses) => esperados(ses, tabId).some((e) => Math.abs(e.z - newZoomFactor) < 0.001));
    if (!pendiente) aplicarZoomSiCorresponde(tabId);
    else await modificarSesion((ses) => { // es un cambio nuestro que llegó: se descuenta
      const lista = esperados(ses, tabId);
      const i = lista.findIndex((e) => Math.abs(e.z - newZoomFactor) < 0.001);
      lista.splice(0, i + 1);
      if (lista.length) ses.zoomEsperado[tabId] = lista; else delete ses.zoomEsperado[tabId];
    });
    return;
  }
  const propio = await modificarSesion((ses) => {
    const lista = esperados(ses, tabId);
    const i = lista.findIndex((e) => Math.abs(e.z - newZoomFactor) < 0.001);
    if (i >= 0) lista.splice(0, i + 1); // este aviso y los anteriores ya llegaron (o se saltaron)
    ses.zoomEsperado[tabId] = lista;
    if (!lista.length) delete ses.zoomEsperado[tabId];
    return i >= 0 || lista.length > 0; // aún hay cambios nuestros en camino: no adoptar nada
  });
  if (propio || zoomFrenado(tabId)) return;
  const est = await estado(tabId);
  if (!est.activo || est.pausado) return;
  const z = Math.min(2, Math.max(1, Math.round(newZoomFactor * 100) / 100));
  const p = await prefs();
  if (Math.abs(p.zoom - z) > 0.001) await L.set({ vc_prefs: { ...p, zoom: z } });
});

// ------------------------------------------------------------------
// Insignia del ícono: "ON" activa, "II" en pausa
// ------------------------------------------------------------------
async function actualizarInsignia(tabId) {
  try {
    const est = await estado(tabId);
    const text = !est.activo ? '' : est.pausado ? 'II' : 'ON';
    await chrome.action.setBadgeText({ tabId, text });
    if (text) await chrome.action.setBadgeBackgroundColor({ tabId, color: est.pausado ? '#666666' : '#0b3d91' });
  } catch (e) { /* pestaña cerrada */ }
}

// ------------------------------------------------------------------
// Voz (F12, F22): voces LOCALES primero. Las voces en la nube envían el texto al proveedor.
// Orden: 1. chilena local  2. español local  3. español local masculina (si no hay otra local)
//        4. chilena en la nube  5. español en la nube
// Se prefieren voces femeninas, pero una voz local masculina gana a cualquier voz en la nube:
// así "Leer esta página" funciona sin enviar texto a internet aunque solo haya una voz masculina.
// ------------------------------------------------------------------
const URL_APRENDER = 'https://teclea-plus.vercel.app/';
const VOCES_CHILE = ['Microsoft Catalina - Spanish (Chile)', 'Microsoft Catalina Online (Natural) - Spanish (Chile)'];
const VOCES_RESPALDO = [
  'Microsoft Sabina - Spanish (Mexico)', 'Paulina', 'Microsoft Helena - Spanish (Spain)', 'Microsoft Laura - Spanish (Spain)',
  'Mónica', 'Microsoft Elena Online (Natural) - Spanish (Argentina)', 'Microsoft Dalia Online (Natural) - Spanish (Mexico)',
  'Google español de Estados Unidos', 'Google español'
];
const VOCES_MASCULINAS = /Lorenzo|Jorge|Pablo|Raul|Álvaro|Alvaro|Tomas|Diego|Gonzalo|Juan/i;
const enLaNube = (v) => !!v.remote || /Online|Google/i.test(v.voiceName || '');
const vozCache = {}; // por hablante: 'mujer' | 'hombre'

// hablante: la persona puede pedir voz de hombre. Siempre local antes que en la nube (F22);
// si no hay voz del tipo pedido, se usa la otra. Los nombres técnicos de las voces nunca se muestran.
async function elegirVoz(hablante) {
  if (hablante !== 'hombre' && hablante !== 'mujer') hablante = (await prefs()).hablante === 'hombre' ? 'hombre' : 'mujer';
  if (vozCache[hablante]) return vozCache[hablante];
  return new Promise((resolve) => {
    chrome.tts.getVoices((todas) => {
      const espanol = (todas || []).filter((x) => x.voiceName && (!x.lang || x.lang.startsWith('es')));
      const esHombre = (x) => VOCES_MASCULINAS.test(x.voiceName);
      const buscar = (lista, nombres, lang) => {
        for (const n of nombres) { const v = lista.find((x) => x.voiceName === n); if (v) return v; }
        return lista.find((x) => x.lang && (lang === 'es' ? x.lang.startsWith('es') : x.lang === lang));
      };
      const grupo = (hombre, nube) => espanol.filter((x) => esHombre(x) === hombre && enLaNube(x) === nube);
      const mejor = (lista) => buscar(lista, VOCES_CHILE, 'es-CL') || buscar(lista, VOCES_RESPALDO, 'es');
      const pideHombre = hablante === 'hombre';
      const v = mejor(grupo(pideHombre, false)) || mejor(grupo(!pideHombre, false)) ||
        mejor(grupo(pideHombre, true)) || mejor(grupo(!pideHombre, true));
      const info = v
        ? { nombre: v.voiceName, nube: enLaNube(v), chilena: v.lang === 'es-CL', hablante: esHombre(v) ? 'hombre' : 'mujer' }
        : { nombre: null, nube: false, chilena: false, hablante: null };
      info.hayHombre = espanol.some(esHombre);
      info.hayMujer = espanol.some((x) => !esHombre(x));
      const ideal = v && !info.nube && info.hablante === hablante;
      if (ideal) vozCache[hablante] = info; // si no es la ideal, se reintenta (las voces cargan tarde)
      console[ideal ? 'log' : 'warn']('[Vista Clara] Voz:', info.nombre || '(por defecto)',
        info.nube ? '(EN LA NUBE: el texto se envía al proveedor)' : '(local)',
        ideal ? '' : '\nVoces disponibles: ' + espanol.map((x) => `${x.voiceName} [${x.lang}${enLaNube(x) ? ', nube' : ''}]`).join(' | '));
      resolve(info);
    });
  });
}

let turno = 0, pestanaHablando = null;
function detenerVoz() { turno++; pestanaHablando = null; chrome.tts.stop(); }
async function hablar(partes, rate, tabId, contenido, hablante) {
  const info = await elegirVoz(hablante);
  // F22, segunda barrera: el texto de las páginas nunca va a una voz en la nube sin autorización,
  // aunque la página haya tenido información vieja de la voz (las voces cargan tarde).
  if (contenido && info.nube && !(await prefs()).permitirVozNube) return 'nube';
  const mio = ++turno;
  pestanaHablando = tabId;
  chrome.tts.stop();
  return new Promise((resolve) => {
    partes = (partes || []).filter((p) => p && String(p).trim());
    if (!partes.length) return resolve('end');
    partes.forEach((texto, i) => {
      const opts = {
        lang: 'es-CL', rate: rate || 0.95, enqueue: true,
        onEvent: (ev) => {
          if (['interrupted', 'cancelled', 'error'].includes(ev.type)) resolve(ev.type);
          else if (ev.type === 'end' && i === partes.length - 1) {
            if (mio === turno) pestanaHablando = null;
            resolve('end');
          }
        }
      };
      if (info.nombre) opts.voiceName = info.nombre;
      chrome.tts.speak(String(texto), opts, () => { if (chrome.runtime.lastError) resolve('error'); });
    });
  });
}

// ------------------------------------------------------------------
// Mensajes (solo desde esta extensión y con tipos conocidos)
// ------------------------------------------------------------------
const TIPOS = new Set(['estado', 'setActivo', 'setRechazo', 'setPausa', 'setZoom', 'restaurarZoom', 'speak', 'stopSpeak',
  'pauseSpeak', 'resumeSpeak', 'vozInfo', 'abrirAprende', 'cerrarAprende']);

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || sender.id !== chrome.runtime.id || !TIPOS.has(msg.type)) return;
  const tabId = sender.tab && sender.tab.id;
  const responder = (p) => { p.then(sendResponse, () => sendResponse(null)); return true; };
  switch (msg.type) {
    case 'estado': return responder(estado(tabId));
    case 'setActivo': return responder(setActivo(!!msg.on, !!msg.recordar));
    case 'setRechazo': return responder(S.set({ rechazo: !!msg.on }));
    case 'setPausa': if (tabId !== undefined) return responder(setPausa(tabId, !!msg.on)); break;
    case 'setZoom': if (tabId !== undefined) setZoom(tabId, Math.min(2, Math.max(1, Number(msg.zoom) || 1))); break;
    case 'restaurarZoom': if (tabId !== undefined) restaurarZoom(tabId); break;
    case 'speak': return responder(hablar(msg.parts, msg.rate, tabId, !!msg.contenido, msg.hablante));
    // Solo la pestaña que habla puede callarla (al ocultarse otra pestaña, no se corta la lectura de esta)
    case 'stopSpeak': if (pestanaHablando === null || pestanaHablando === tabId) detenerVoz(); break;
    case 'pauseSpeak': chrome.tts.pause(); break;
    case 'resumeSpeak': chrome.tts.resume(); break;
    case 'vozInfo': return responder(elegirVoz(msg.hablante));
    // «Aprender» abre el sitio de práctica del equipo (Teclea+). openerTabId: al cerrarla, Chrome vuelve a la pestaña de origen.
    case 'abrirAprende': chrome.tabs.create({
      url: URL_APRENDER,
      ...(tabId !== undefined ? { openerTabId: tabId } : {})
    }); break;
    // Solo la pestaña del propio centro de aprendizaje puede pedir cerrarse
    case 'cerrarAprende':
      if (tabId !== undefined && sender.url && sender.url.startsWith(chrome.runtime.getURL('aprende/'))) {
        return responder(chrome.tabs.remove(tabId).then(() => true));
      }
      sendResponse(false); break;
  }
});

// Ícono: abre el panel (o la invitación) en la página.
chrome.action.onClicked.addListener(async (tab) => {
  if (tab.id === undefined) return;
  if (await asegurarScript(tab.id)) chrome.tabs.sendMessage(tab.id, { type: 'icono' }).catch(() => {});
});

// F23: atajo de emergencia (funciona aunque el panel de la página falle).
chrome.commands.onCommand.addListener(async (cmd, tab) => {
  if (cmd !== 'alternar-pausa' || !tab || tab.id === undefined) return;
  const est = await estado(tab.id);
  if (!est.activo) return;
  await setPausa(tab.id, !est.pausado);
});

// Al instalar o actualizar: dejar los registros según el estado guardado. No se inyecta en las pestañas
// ya abiertas (como antes con content_scripts): se ve al recargarlas o al usar el ícono.
chrome.runtime.onInstalled.addListener(() => { elegirVoz(); sincronizarRegistros(); });
