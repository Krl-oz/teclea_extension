// Vista Clara — simulador para probar SIN instalar la extensión.
// Abrir las páginas de demo con ?sim, servidas con un servidor local (ver docs/PRUEBAS.md).
// Imita lo mínimo de chrome.runtime / chrome.storage y del service worker (background.js).
// Sin ?sim no hace nada: con la extensión instalada, los scripts los inyecta el navegador.
(function () {
  const params = new URLSearchParams(location.search);
  const enExtension = !!(window.chrome && chrome.runtime && chrome.runtime.id);
  window.VCSIM = { activo: params.has('sim') && !enExtension, cargar: () => Promise.resolve() };
  if (!window.VCSIM.activo) return;

  const leer = (st, k) => { try { return JSON.parse(st.getItem(k) || '{}'); } catch (e) { return {}; } };
  const escribir = (st, k, v) => { try { st.setItem(k, JSON.stringify(v)); } catch (e) { /* almacenamiento bloqueado */ } };
  const local = leer(localStorage, 'vcSimLocal');
  const session = Object.assign({ activoSesion: false, rechazo: false, pausado: false }, leer(sessionStorage, 'vcSimSession'));
  const guardarLocal = () => escribir(localStorage, 'vcSimLocal', local);
  const guardarSesion = () => escribir(sessionStorage, 'vcSimSession', session);
  const msgListeners = [], changeListeners = [];
  const avisar = (m) => setTimeout(() => msgListeners.forEach((f) => f(m, {})), 0);
  const cambio = (ch) => setTimeout(() => changeListeners.forEach((f) => f(ch, 'local')), 0);

  const activo = () => !!local.vc_activo || session.activoSesion;
  // En el body (no en <html>) para que la interfaz de Vista Clara, colgada de <html>, quede en coordenadas de pantalla como con el zoom real
  const zoom = (z) => { if (document.body) document.body.style.zoom = z ? String(z) : ''; };

  // Voz: se registra en __vcSpoken y se usa la voz del navegador si existe (?sim&mudo para silencio)
  window.__vcSpoken = [];
  let pendiente = null;
  const terminar = (r) => { if (pendiente) { const p = pendiente; pendiente = null; p(r); } };
  function hablar(parts, rate) {
    terminar('interrupted');
    window.__vcSpoken.push(...parts);
    console.log('[voz]', parts.join(' '));
    return new Promise((res) => {
      pendiente = res;
      const ss = window.speechSynthesis;
      if (ss && !params.has('mudo') && document.visibilityState === 'visible') {
        ss.cancel();
        const voces = ss.getVoices().filter((v) => v.lang.startsWith('es'));
        parts.forEach((t, i) => {
          const u = new SpeechSynthesisUtterance(t);
          u.lang = 'es-CL'; u.rate = rate || 0.95;
          const v = voces.find((x) => x.lang === 'es-CL') || voces[0];
          if (v) u.voice = v;
          if (i === parts.length - 1) u.onend = () => { if (pendiente === res) terminar('end'); };
          ss.speak(u);
        });
      } else {
        const ms = Math.min(3000, 25 * parts.join(' ').length);
        setTimeout(() => { if (pendiente === res) terminar('end'); }, ms);
      }
    });
  }
  const callar = () => { if (window.speechSynthesis) speechSynthesis.cancel(); terminar('interrupted'); };

  function background(msg) {
    switch (msg.type) {
      case 'estado': return { activo: activo(), rechazo: session.rechazo, pausado: session.pausado };
      case 'setActivo':
        if (msg.on) { local.vc_activo = !!msg.recordar; session.activoSesion = !msg.recordar; session.rechazo = false; }
        else { local.vc_activo = false; session.activoSesion = false; session.pausado = false; zoom(null); }
        guardarLocal(); guardarSesion(); cambio({ vc_activo: { newValue: local.vc_activo } });
        avisar({ type: 'refrescar' });
        return true;
      case 'setRechazo': session.rechazo = !!msg.on; guardarSesion(); return true;
      case 'setPausa': session.pausado = !!msg.on; guardarSesion(); if (msg.on) zoom(null); avisar({ type: 'refrescar' }); return true;
      case 'setZoom': if (activo() && !session.pausado) zoom(msg.zoom); return;
      case 'restaurarZoom': zoom(null); return;
      case 'speak': return hablar(msg.parts || [], msg.rate);
      case 'stopSpeak': callar(); return;
      case 'pauseSpeak': if (window.speechSynthesis) speechSynthesis.pause(); return;
      case 'resumeSpeak': if (window.speechSynthesis) speechSynthesis.resume(); return;
      case 'vozInfo': return { nombre: 'Voz del navegador (simulador)', nube: false, chilena: false,
        hablante: 'mujer', hayHombre: false, hayMujer: true }; // el simulador solo tiene voz de mujer
      case 'cerrarAprende': return false; // el simulador no puede cerrar pestañas: aprende.js usa window.close()
      case 'abrirAprende': window.VCSIM.abierto = 'https://teclea-plus.vercel.app/'; return; // no abre pestañas en el simulador
    }
  }

  window.chrome = {
    runtime: {
      id: 'simulador', // base.js lo usa para saber si la extensión sigue conectada
      lastError: undefined,
      getURL: (p) => new URL('../' + p, location.href).href,
      onMessage: { addListener: (f) => msgListeners.push(f) },
      sendMessage(msg, cb) {
        Promise.resolve(background(msg)).then((v) => cb && cb(v));
      }
    },
    storage: {
      local: {
        get(defs) {
          if (defs === null || defs === undefined) return Promise.resolve(JSON.parse(JSON.stringify(local)));
          const out = {};
          const keys = Array.isArray(defs) ? defs : typeof defs === 'string' ? [defs] : Object.keys(defs);
          keys.forEach((k) => { out[k] = k in local ? local[k] : (defs && !Array.isArray(defs) && typeof defs === 'object' ? defs[k] : undefined); });
          return Promise.resolve(JSON.parse(JSON.stringify(out)));
        },
        set(o) {
          const ch = {};
          for (const k in o) { ch[k] = { oldValue: local[k], newValue: o[k] }; local[k] = JSON.parse(JSON.stringify(o[k])); }
          guardarLocal(); cambio(ch);
          return Promise.resolve();
        },
        remove(keys) {
          const ch = {};
          [].concat(keys).forEach((k) => { if (k in local) { ch[k] = { oldValue: local[k] }; delete local[k]; } });
          guardarLocal(); cambio(ch);
          return Promise.resolve();
        }
      },
      onChanged: { addListener: (f) => changeListeners.push(f) }
    }
  };

  const SCRIPTS = ['src/util.js', 'src/guia-datos.js', 'src/tremor.js', 'src/base.js', 'src/voz.js', 'src/ui.js',
    'src/visual.js', 'src/puntero.js', 'src/seguridad.js', 'src/lectura.js', 'src/guia.js', 'src/main.js'];
  // Para las páginas de demo: carga los scripts en el mismo orden que el manifest
  window.VCSIM.cargar = async () => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = chrome.runtime.getURL('styles.css');
    document.head.appendChild(css);
    for (const src of SCRIPTS) {
      await new Promise((r) => { const s = document.createElement('script'); s.src = chrome.runtime.getURL(src); s.onload = r; s.onerror = r; document.head.appendChild(s); });
    }
  };
  // Mantener ?sim al navegar entre las páginas de demo
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href$=".html"]');
    if (!a || a.target) return;
    const u = new URL(a.href);
    if (u.origin === location.origin && !u.searchParams.has('sim')) { u.searchParams.set('sim', ''); a.href = u.href; }
  }, true);
  window.__vcSim = {
    local, session,
    icono: () => avisar({ type: 'icono' }),
    reiniciar: () => { try { localStorage.removeItem('vcSimLocal'); sessionStorage.removeItem('vcSimSession'); } catch (e) { /* */ } location.reload(); }
  };
})();
