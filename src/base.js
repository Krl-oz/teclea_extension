// Vista Clara — estado compartido en la página (F20, F21, F29)
// Todos los módulos cuelgan de VC. Se carga en las páginas (content script) y en aprende.html.
var VC = (typeof VC !== 'undefined' && VC) || {};
(function () {
  if (VC.base) return;
  VC.base = true;

  VC.prefs = { ...VCU.PREFS_DEFAULT };
  VC.estado = {
    activo: false, pausado: false, rechazo: false, configurado: false,
    perfiles: {}, perfilActivo: 'Principal', sitiosExtra: [], voz: { nombre: null, nube: false, chilena: false }
  };
  VC.acciones = {};        // data-act → función (los registra cada módulo)
  // forzarModo: centro de aprendizaje. Un script retirado (extensión recargada) ya no actúa en nada.
  VC.enModo = () => !VC.retirado && (!!VC.forzarModo || (VC.estado.activo && !VC.estado.pausado));
  VC.esExtension = location.protocol === 'chrome-extension:';
  VC.chile = /\.cl$/.test(location.hostname) || /es-CL/i.test(document.documentElement.lang || '');
  VC.isOurs = (el) => !!(el && el.closest && el.closest('[data-vista-clara]'));

  // Al recargar la extensión, el script viejo queda en las pestañas abiertas sin conexión con Chrome
  // («Extension context invalidated»). Ahí no se guarda nada y la interfaz vieja se retira: la nueva la reemplaza.
  VC.vivo = () => { try { return !!(chrome.runtime && chrome.runtime.id); } catch (e) { return false; } };
  VC.retirado = false;
  VC.retirarSiHuerfano = () => {
    if (VC.vivo()) return true;
    if (!VC.retirado) {
      VC.retirado = true; // desde ahora enModo() es falso: no redirige ni frena clics, no lee, no confirma
      try { if (VC.ui && VC.ui.desmontar) VC.ui.desmontar(); } catch (e) { /* */ }
    }
    return false;
  };
  VC.guardarLocal = (obj) => {
    if (!VC.retirarSiHuerfano()) return Promise.resolve();
    try { return chrome.storage.local.set(obj).catch(() => {}); } catch (e) { VC.retirarSiHuerfano(); return Promise.resolve(); }
  };

  VC.bg = (msg) => new Promise((res) => {
    try { chrome.runtime.sendMessage(msg, (r) => { void chrome.runtime.lastError; res(r); }); }
    catch (e) { res(undefined); } // la extensión se recargó: esta página quedó con el script viejo
  });

  // Bus de eventos mínimo: 'cambio' (prefs o estado), 'modo'
  const oyentes = {};
  VC.on = (ev, fn) => { (oyentes[ev] = oyentes[ev] || []).push(fn); };
  VC.emit = (ev, data) => { (oyentes[ev] || []).forEach((fn) => { try { fn(data); } catch (e) { console.error('[Vista Clara]', e); } }); };

  VC.guardarPrefs = (patch) => {
    VC.prefs = { ...VC.prefs, ...patch };
    const perfiles = { ...VC.estado.perfiles, [VC.estado.perfilActivo]: VC.prefs };
    VC.estado.perfiles = perfiles;
    VC.guardarLocal({ vc_prefs: VC.prefs, vc_perfiles: perfiles });
    VC.emit('cambio');
  };

  // F29: sitios donde aparece la invitación
  VC.esSitioInvitacion = () =>
    VCU.hostEnLista(location.hostname, VCU.TIENDAS.concat(VC.estado.sitiosExtra)) ||
    !!document.querySelector('meta[name="vista-clara-demo"]');
  VC.setSitioInvitacion = (on) => {
    const h = location.hostname;
    const lista = VC.estado.sitiosExtra.filter((x) => x !== h);
    if (on) lista.push(h);
    VC.estado.sitiosExtra = lista;
    VC.guardarLocal({ vc_sitiosExtra: lista });
    VC.emit('cambio');
  };

  // F21: perfiles locales
  VC.usarPerfil = (nombre) => {
    const p = VC.estado.perfiles[nombre];
    if (!p) return;
    VC.estado.perfilActivo = nombre;
    VC.prefs = VCU.normalizarPrefs(p);
    VC.guardarLocal({ vc_perfilActivo: nombre, vc_prefs: VC.prefs });
    VC.emit('cambio');
  };
  VC.crearPerfil = (nombre) => {
    nombre = String(nombre || '').trim().slice(0, 30);
    if (!nombre || VC.estado.perfiles[nombre]) return false;
    VC.estado.perfiles = { ...VC.estado.perfiles, [nombre]: { ...VC.prefs } };
    VC.guardarLocal({ vc_perfiles: VC.estado.perfiles });
    VC.usarPerfil(nombre);
    return true;
  };
  VC.borrarPerfil = (nombre) => {
    const nombres = Object.keys(VC.estado.perfiles);
    if (nombres.length < 2 || !VC.estado.perfiles[nombre]) return false;
    const perfiles = { ...VC.estado.perfiles };
    delete perfiles[nombre];
    VC.estado.perfiles = perfiles;
    VC.guardarLocal({ vc_perfiles: perfiles });
    if (VC.estado.perfilActivo === nombre) VC.usarPerfil(Object.keys(perfiles)[0]);
    else VC.emit('cambio');
    return true;
  };

  // Carga: primero lo local (rápido, sin despertar al service worker), luego la sesión.
  VC.cargarLocal = async () => {
    if (!VC.retirarSiHuerfano()) return false;
    let todo;
    try { todo = await chrome.storage.local.get(null); } catch (e) { VC.retirarSiHuerfano(); return false; }
    const mig = VCU.migrar(todo);
    if (mig) { // F20: migración desde la 0.1.0, sin activar nada
      await chrome.storage.local.remove(VCU.CLAVES_VIEJAS);
      Object.assign(todo, { vc_prefs: mig.prefs, vc_configurado: mig.configurado, vc_activo: false });
      await VC.guardarLocal({ vc_version: 2, vc_prefs: mig.prefs, vc_configurado: mig.configurado, vc_activo: false });
    } else if (!todo.vc_version) {
      VC.guardarLocal({ vc_version: 2 });
    }
    VC.prefs = VCU.normalizarPrefs(todo.vc_prefs);
    VC.estado.configurado = !!todo.vc_configurado;
    VC.estado.perfilActivo = todo.vc_perfilActivo || 'Principal';
    VC.estado.perfiles = todo.vc_perfiles || { [VC.estado.perfilActivo]: VC.prefs };
    VC.estado.sitiosExtra = todo.vc_sitiosExtra || [];
    return !!todo.vc_activo;
  };
  VC.cargarSesion = async () => {
    const e = await VC.bg({ type: 'estado' });
    if (e) { VC.estado.activo = e.activo; VC.estado.pausado = e.pausado; VC.estado.rechazo = e.rechazo; }
  };

  // Cambios hechos en otras pestañas
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== 'local') return;
    let cambio = false;
    if (ch.vc_prefs && ch.vc_prefs.newValue) { VC.prefs = VCU.normalizarPrefs(ch.vc_prefs.newValue); cambio = true; }
    if (ch.vc_configurado) { VC.estado.configurado = !!ch.vc_configurado.newValue; cambio = true; }
    if (ch.vc_perfiles && ch.vc_perfiles.newValue) { VC.estado.perfiles = ch.vc_perfiles.newValue; cambio = true; }
    if (ch.vc_perfilActivo) { VC.estado.perfilActivo = ch.vc_perfilActivo.newValue; cambio = true; }
    if (ch.vc_sitiosExtra) { VC.estado.sitiosExtra = ch.vc_sitiosExtra.newValue || []; cambio = true; }
    if (ch.vc_activo) { VC.cargarSesion().then(() => VC.emit('cambio')); return; }
    if (cambio) VC.emit('cambio');
  });
})();
