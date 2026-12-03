// Vista Clara — detector de temblor y filtro de suavizado
// No guarda nada: solo analiza el movimiento reciente del mouse.
//
// 1) Detector: un temblor (por ejemplo, parkinsoniano de ~4–6 Hz) produce muchos
//    cambios de dirección por segundo y un recorrido mucho más largo que el avance real.
// 2) Filtro "One Euro" (Casiez et al., 2012): suaviza fuerte cuando la mano va lento
//    (elimina el temblor) y casi no agrega retraso cuando el movimiento es rápido e
//    intencional. Está basado en tiempo real, así que funciona igual a 60 o 144 Hz.

(function (root) {
  function createTremorDetector(opts) {
    const cfg = Object.assign({
      windowMs: 1000,          // ventana de análisis
      evalEveryMs: 250,        // cada cuánto se evalúa
      minStepPx: 3,            // devoluciones menores se ignoran (ruido del sensor)
      minReversalsPerSec: 6,   // cambios de dirección por segundo (5 Hz ≈ 10/s)
      minJitterRatio: 2.5,     // recorrido total / desplazamiento neto
      minPathPx: 50,           // recorrido mínimo en la ventana
      hitsToActivate: 6,       // evaluaciones positivas necesarias...
      hitWindowMs: 8000        // ...dentro de este plazo (~1,5 s de temblor sostenido)
    }, opts || {});

    let samples = [];
    let hits = [];
    let lastEval = -Infinity;

    function analyze() {
      const none = { tremor: false, reversalsPerSec: 0, jitterRatio: 0, path: 0 };
      if (samples.length < 8) return none;
      const first = samples[0];
      const last = samples[samples.length - 1];
      const dur = (last.t - first.t) / 1000;
      if (dur < 0.4) return none;

      // Cambios de dirección por eje, medidos desde el último extremo (con histéresis):
      // no depende de cuántos eventos por segundo mande el mouse (60 Hz o 1000 Hz).
      let path = 0;
      const ax = { dir: 0, ext: first.x, rev: 0 }, ay = { dir: 0, ext: first.y, rev: 0 };
      const step = (a, v) => {
        if (a.dir === 0) {
          if (Math.abs(v - a.ext) >= cfg.minStepPx) { a.dir = Math.sign(v - a.ext); a.ext = v; }
        } else if ((v - a.ext) * a.dir > 0) {
          a.ext = v; // sigue avanzando en la misma dirección
        } else if (Math.abs(v - a.ext) >= cfg.minStepPx) {
          a.rev++; a.dir = -a.dir; a.ext = v; // se devolvió lo suficiente: cambio de dirección
        }
      };
      for (let i = 1; i < samples.length; i++) {
        path += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].y - samples[i - 1].y);
        step(ax, samples[i].x);
        step(ay, samples[i].y);
      }
      const revX = ax.rev, revY = ay.rev;
      const net = Math.hypot(last.x - first.x, last.y - first.y);
      const jitterRatio = path / Math.max(net, 1);
      const reversalsPerSec = Math.max(revX, revY) / dur;
      const tremor = reversalsPerSec >= cfg.minReversalsPerSec &&
        jitterRatio >= cfg.minJitterRatio &&
        path >= cfg.minPathPx;
      return { tremor, reversalsPerSec, jitterRatio, path };
    }

    function update(x, y, t) {
      samples.push({ x, y, t });
      const cutoff = t - cfg.windowMs;
      while (samples.length && samples[0].t < cutoff) samples.shift();

      if (t - lastEval < cfg.evalEveryMs) return null;
      lastEval = t;
      const r = analyze();
      if (r.tremor) hits.push(t);
      hits = hits.filter((h) => t - h <= cfg.hitWindowMs);
      r.hits = hits.length;
      r.active = hits.length >= cfg.hitsToActivate;
      return r;
    }

    function reset() { samples = []; hits = []; lastEval = -Infinity; }

    return { update, reset, analyze };
  }

  // Filtro One Euro en 2D: la velocidad se mide en conjunto (x, y) para que
  // ambos ejes usen el mismo corte y el puntero no se "deforme" en diagonal.
  function createPointFilter(opts) {
    const cfg = Object.assign({
      minCutoff: 0.6,  // Hz: corte con la mano casi quieta (más bajo = más suave)
      beta: 0.006,     // cuánto sube el corte con la velocidad (más alto = menos retraso)
      dCutoff: 0.8     // Hz: suavizado de la velocidad (bajo = el temblor no "abre" el filtro)
    }, opts || {});
    const alpha = (cutoff, dt) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));
    let x = null, y = null, rx = 0, ry = 0, vx = 0, vy = 0, tPrev = 0;

    function filter(rawX, rawY, tMs) {
      if (x === null) { x = rx = rawX; y = ry = rawY; vx = vy = 0; tPrev = tMs; return { x, y }; }
      let dt = (tMs - tPrev) / 1000;
      if (dt <= 0) return { x, y };
      dt = Math.min(dt, 0.1); // tras una pausa larga, no saltar de golpe
      tPrev = tMs;
      const aD = alpha(cfg.dCutoff, dt);
      // velocidad de la mano (posición real), suavizada: el temblor va y viene y se
      // anula; un movimiento intencional va en una dirección y sí abre el filtro.
      vx += aD * ((rawX - rx) / dt - vx);
      vy += aD * ((rawY - ry) / dt - vy);
      rx = rawX; ry = rawY;
      const cutoff = cfg.minCutoff + cfg.beta * Math.hypot(vx, vy);
      const a = alpha(cutoff, dt);
      x += a * (rawX - x);
      y += a * (rawY - y);
      return { x, y };
    }
    function reset() { x = y = null; vx = vy = 0; }
    return { filter, reset };
  }

  root.AMTremor = { createTremorDetector, createPointFilter };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.AMTremor;
})(typeof window !== 'undefined' ? window : globalThis);
