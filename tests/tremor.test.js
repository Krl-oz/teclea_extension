// Pruebas del detector de temblor y del filtro de suavizado.
// Ejecutar con:  node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const { createTremorDetector, createPointFilter } = require('../src/tremor.js');
const { INTENSIDADES } = require('../src/util.js');

// Genera eventos de mouse a `hz` eventos por segundo durante `secs` segundos.
function simulate(fn, { secs = 4, hz = 100 } = {}) {
  const out = [];
  for (let i = 0; i <= secs * hz; i++) {
    const t = (i * 1000) / hz;
    out.push({ t, ...fn(t / 1000) });
  }
  return out;
}

// Temblor: oscilación de `freq` Hz y `amp` px sobre un avance lento.
const tremor = (freq, amp, drift = 20) => (s) => ({
  x: 400 + drift * s + amp * Math.sin(2 * Math.PI * freq * s),
  y: 300 + amp * 0.6 * Math.sin(2 * Math.PI * freq * s + 1)
});

function runDetector(events, opts) {
  const d = createTremorDetector(opts);
  let activatedAt = null;
  for (const e of events) {
    const r = d.update(e.x, e.y, e.t);
    if (r && r.active && activatedAt === null) activatedAt = e.t;
  }
  return activatedAt;
}

test('detecta temblor de 5 Hz y 8 px en menos de 2,5 s', () => {
  const at = runDetector(simulate(tremor(5, 8)));
  assert.ok(at !== null, 'no se activó');
  assert.ok(at <= 2500, `se activó tarde: ${at} ms`);
});

test('detecta temblor de 4 Hz y de 6 Hz', () => {
  assert.ok(runDetector(simulate(tremor(4, 8))) !== null, '4 Hz');
  assert.ok(runDetector(simulate(tremor(6, 6))) !== null, '6 Hz');
});

test('detecta con mouse de 60 Hz y de 1000 Hz', () => {
  assert.ok(runDetector(simulate(tremor(5, 8), { hz: 60 })) !== null, '60 Hz');
  assert.ok(runDetector(simulate(tremor(5, 8), { hz: 1000 })) !== null, '1000 Hz');
});

test('no se activa con movimiento normal en línea recta', () => {
  const ev = simulate((s) => ({ x: 100 + 300 * s, y: 200 + 120 * s }), { secs: 3 });
  assert.strictEqual(runDetector(ev), null);
});

test('no se activa al ir y volver entre dos botones (movimiento intencional)', () => {
  // va y vuelve 400 px cada 1,2 s
  const ev = simulate((s) => ({ x: 200 + 400 * Math.abs(((s / 1.2) % 2) - 1), y: 300 }), { secs: 6 });
  assert.strictEqual(runDetector(ev), null);
});

test('no se activa con ruido mínimo del sensor (±1 px)', () => {
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
  const ev = simulate(() => ({ x: 500 + 2 * rnd(), y: 400 + 2 * rnd() }), { secs: 4 });
  assert.strictEqual(runDetector(ev), null);
});

test('no se activa con un temblor breve (medio segundo)', () => {
  const ev = simulate((s) => (s > 1 && s < 1.5 ? tremor(5, 8)(s) : { x: 400 + 20 * s, y: 300 }), { secs: 4 });
  assert.strictEqual(runDetector(ev), null);
});

// ---------------- Filtro ----------------

// Aplica el filtro como en la extensión: el mouse manda eventos a `mouseHz` y el
// filtro corre en cada cuadro de pantalla (`frameHz`) con la última posición.
function runFilter(fn, { secs = 3, mouseHz = 125, frameHz = 60, opts } = {}) {
  const f = createPointFilter(opts);
  const out = [];
  let raw = fn(0);
  let nextMouse = 0;
  for (let i = 0; i <= secs * frameHz; i++) {
    const t = (i * 1000) / frameHz;
    while (nextMouse <= t) { raw = fn(nextMouse / 1000); nextMouse += 1000 / mouseHz; }
    out.push({ t, raw, ...f.filter(raw.x, raw.y, t) });
  }
  return out;
}

function residualAmplitude(out, fromMs) {
  const xs = out.filter((o) => o.t >= fromMs).map((o) => o.x - (400 + 0 * o.t));
  return (Math.max(...xs) - Math.min(...xs)) / 2;
}

test('cada intensidad aplica un grado distinto de suavizado', () => {
  const oscilacion = tremor(5, 10, 0);
  const amplitud = (nivel) => residualAmplitude(runFilter(oscilacion, { opts: INTENSIDADES[nivel] }), 1000);
  assert.ok(amplitud('suave') > amplitud('moderada'));
  assert.ok(amplitud('moderada') > amplitud('intensa'));
});

test('el filtro reduce un temblor de 5 Hz / 10 px a menos de 2,5 px', () => {
  const out = runFilter(tremor(5, 10, 0));
  const amp = residualAmplitude(out, 1000);
  assert.ok(amp < 2.5, `queda ${amp.toFixed(2)} px de temblor`);
});

test('el filtro funciona igual a 60 Hz y a 144 Hz de pantalla', () => {
  const a = residualAmplitude(runFilter(tremor(5, 10, 0), { frameHz: 60 }), 1000);
  const b = residualAmplitude(runFilter(tremor(5, 10, 0), { frameHz: 144 }), 1000);
  assert.ok(Math.abs(a - b) < 1, `60 Hz: ${a.toFixed(2)} px, 144 Hz: ${b.toFixed(2)} px`);
});

test('un movimiento intencional de 400 px llega al destino en menos de 600 ms', () => {
  // la mano va de 400 a 800 en 300 ms y se detiene
  const out = runFilter((s) => ({ x: 400 + 400 * Math.min(1, s / 0.3), y: 300 }));
  const arrived = out.find((o) => o.t > 300 && Math.abs(o.x - 800) < 8);
  assert.ok(arrived, 'nunca llegó');
  assert.ok(arrived.t <= 600, `llegó a los ${arrived.t.toFixed(0)} ms`);
});

test('movimiento + temblor: el anillo sigue la intención y no tiembla al llegar', () => {
  const fn = (s) => {
    const base = 400 + 400 * Math.min(1, s / 0.4);
    return { x: base + 8 * Math.sin(2 * Math.PI * 5 * s), y: 300 };
  };
  const out = runFilter(fn, { secs: 3 });
  const tail = out.filter((o) => o.t >= 1500).map((o) => o.x);
  const amp = (Math.max(...tail) - Math.min(...tail)) / 2;
  const mean = tail.reduce((a, b) => a + b, 0) / tail.length;
  assert.ok(Math.abs(mean - 800) < 4, `centro en ${mean.toFixed(1)}`);
  assert.ok(amp < 2.5, `queda ${amp.toFixed(2)} px de temblor`);
});

test('detecta un temblor pequeño (5 Hz, 3 px)', () => {
  assert.ok(runDetector(simulate(tremor(5, 3))) !== null);
});

test('el filtro funciona con mouse de 1000 Hz', () => {
  const amp = residualAmplitude(runFilter(tremor(5, 10, 0), { mouseHz: 1000, frameHz: 144 }), 1000);
  assert.ok(amp < 2.5, `queda ${amp.toFixed(2)} px de temblor`);
});
