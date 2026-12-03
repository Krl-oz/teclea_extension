// Pruebas de las funciones puras de src/util.js.  Ejecutar con:  node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const U = require('../src/util.js');

test('migrar: convierte las claves de la 0.1.0 sin activar el modo', () => {
  const r = U.migrar({ configured: true, zoom: 1.5, bigCursor: true, highlight: false, voice: true, tremorAssist: false, tremorDetected: true, contrast: 'alto' });
  assert.strictEqual(r.configurado, true);
  assert.strictEqual(r.prefs.zoom, 1.5);
  assert.strictEqual(r.prefs.punteroGrande, true);
  assert.strictEqual(r.prefs.voz, 'senalar');
  assert.strictEqual(r.prefs.autoAsistencia, false);
  assert.strictEqual(r.prefs.asistencia, 'moderada');
  assert.ok(!('contrast' in r.prefs) && !('contraste' in r.prefs), 'el contraste está descartado');
  assert.ok(!('activo' in r), 'migrar nunca activa el modo');
});

test('migrar: no hace nada si ya está migrado o no hay datos viejos', () => {
  assert.strictEqual(U.migrar({ vc_version: 2, configured: true }), null);
  assert.strictEqual(U.migrar({}), null);
  assert.strictEqual(U.migrar(null), null);
});

test('migrar: limita el zoom entre 100 % y 200 %', () => {
  assert.strictEqual(U.migrar({ configured: false, zoom: 5 }).prefs.zoom, 2);
  assert.strictEqual(U.migrar({ configured: false, zoom: 0.5 }).prefs.zoom, 1);
});

test('prepararTexto: precios chilenos se leen en pesos solo en sitios chilenos', () => {
  assert.strictEqual(U.prepararTexto('Precio  $19.990\n hoy', { chile: true }), 'Precio 19.990 pesos hoy');
  assert.strictEqual(U.prepararTexto('Despacho $990', { chile: true }), 'Despacho 990 pesos');
  assert.strictEqual(U.prepararTexto('$1.299.990', { chile: true }), '1.299.990 pesos');
  assert.strictEqual(U.prepararTexto('Price $19.99', { chile: true }), 'Price $19.99', 'formato ambiguo: no se toca');
  assert.strictEqual(U.prepararTexto('Precio $19.990'), 'Precio $19.990');
  assert.strictEqual(U.prepararTexto('Listo. Teclea+ está desactivada.'), 'Listo. Teclea plus está desactivada.');
});

test('esSensibleTexto: detecta pagar, comprar, eliminar, enviar y cerrar sesión', () => {
  for (const t of ['Pagar', 'Ir a pagar', 'Comprar ahora', 'Finalizar compra', 'Eliminar producto', 'Vaciar carro',
    'Confirmar pedido', 'Transferir', 'Enviar formulario', 'Cerrar sesión', 'Place order', 'Checkout', 'Quitar del carro']) {
    assert.ok(U.esSensibleTexto(t), t);
  }
  assert.ok(U.esSensibleTexto('Continuar', '/checkout/step1'));
  assert.ok(U.esSensibleTexto('Salir', '/cuenta/logout'));
});

test('esSensibleTexto: no marca botones comunes', () => {
  for (const t of ['Agregar al carro', 'Ver cupones', '+', '−', 'Buscar', 'Ver carro', 'Categorías', 'Favorito', 'Siguiente']) {
    assert.ok(!U.esSensibleTexto(t), t);
  }
  assert.ok(!U.esSensibleTexto('Tecnología', '#tecnologia'));
});

test('esSensible: textos informativos sobre pagos no piden confirmar', () => {
  for (const t of ['Medios de pago', 'Formas de pago', 'Métodos de pago', 'Pagos', 'Pago seguro', 'Pagado', 'PayPal',
    'Envío gratis', 'Buscar envíos', 'Disponibilidad en tienda']) {
    assert.ok(!U.esSensible({ texto: t }), t);
  }
  assert.ok(!U.esSensible({ texto: 'Ayuda', href: '/ayuda/medios-de-pago' }));
  assert.ok(!U.esSensible({ texto: 'Pagos', href: '/pagos' }));
  assert.ok(!U.esSensible({ texto: 'Métodos', href: '/help/payment-methods' }));
});

test('esSensible: palabras con tilde y en inglés', () => {
  for (const t of ['Confirmación del pedido', 'Pague aquí', 'Suscríbete', 'Cerrar sesión', 'Pay now', 'Buy now', 'Remove item', 'Enviar']) {
    assert.ok(U.esSensible({ texto: t }), t);
  }
});

test('esSensible: contexto de página de pago, formularios e íconos', () => {
  // "Continuar" solo es sensible dentro de una página de pago
  assert.ok(!U.esSensible({ texto: 'Continuar' }));
  assert.ok(U.esSensible({ texto: 'Continuar', enCheckout: true }));
  assert.ok(U.esSensible({ texto: 'Ir al resumen', enCheckout: true }));
  assert.ok(!U.esSensible({ texto: 'Ver detalle', enCheckout: true }));
  // Botón que envía un formulario de pago o con campos de tarjeta
  assert.ok(U.esSensible({ texto: 'Listo', esEnvio: true, formAccion: '/api/payment' }));
  assert.ok(U.esSensible({ texto: 'Listo', esEnvio: true, formConPago: true }));
  assert.ok(U.esSensible({ texto: 'Listo', esEnvio: true, enCheckout: true }));
  assert.ok(!U.esSensible({ texto: 'Buscar', esEnvio: true, formAccion: '/search' }));
  // Botón de solo ícono (basurero)
  assert.ok(U.esSensible({ texto: '', pistas: 'btn icon-trash' }));
  assert.ok(U.esSensible({ texto: ' × ', pistas: 'cart-item__remove' }));
  assert.ok(!U.esSensible({ texto: 'Ver más', pistas: 'icon-trash' })); // con texto manda el texto
  assert.ok(!U.esSensible({ texto: '', pistas: 'icon-heart' }));
});

test('urlSensible: por segmentos de la URL', () => {
  for (const u of ['/checkout', '/cl/checkout/step1', '/carro?paso=pago', '/cuenta/logout', 'https://pay.example.com/x', '/pagar']) {
    assert.ok(U.urlSensible(u), u);
  }
  for (const u of ['', '#tecnologia', '/pagos', '/medios-de-pago', '/paypal-info', '/producto/pagoda-decorativa']) {
    assert.ok(!U.urlSensible(u), u);
  }
});

test('recomendarIntensidad: según fallos, temblor y tiempo', () => {
  assert.strictEqual(U.recomendarIntensidad({ fallos: 0, temblor: false, tiempoMedioMs: 900 }), 'no');
  assert.strictEqual(U.recomendarIntensidad({ fallos: 0, temblor: false, tiempoMedioMs: 3000 }), 'suave');
  assert.strictEqual(U.recomendarIntensidad({ fallos: 1 }), 'moderada');
  assert.strictEqual(U.recomendarIntensidad({ fallos: 3 }), 'intensa');
  assert.strictEqual(U.recomendarIntensidad({ temblor: true }), 'intensa');
  assert.strictEqual(U.recomendarIntensidad(), 'no');
});

test('intensidades: más intensa = más suavizado, más radio y más espera', () => {
  const [s, m, i] = ['suave', 'moderada', 'intensa'].map((k) => U.INTENSIDADES[k]);
  assert.ok(s.minCutoff > m.minCutoff && m.minCutoff > i.minCutoff);
  assert.ok(s.snapR < m.snapR && m.snapR < i.snapR);
  assert.ok(s.debounce < m.debounce && m.debounce < i.debounce);
  assert.strictEqual(U.INTENSIDADES.no, null);
});

test('debounceMs: automático según intensidad o valor fijo', () => {
  assert.strictEqual(U.debounceMs({ dobleClic: 'auto', asistencia: 'intensa' }), 600);
  assert.strictEqual(U.debounceMs({ dobleClic: 'auto', asistencia: 'no' }), 0);
  assert.strictEqual(U.debounceMs({ dobleClic: 300, asistencia: 'no' }), 300);
  assert.strictEqual(U.debounceMs({ dobleClic: 0, asistencia: 'intensa' }), 0);
});

test('hostEnLista: dominio y subdominios, sin coincidencias parciales', () => {
  assert.ok(U.hostEnLista('www.falabella.com', U.TIENDAS));
  assert.ok(U.hostEnLista('ripley.cl', U.TIENDAS));
  assert.ok(!U.hostEnLista('noripley.cl', U.TIENDAS));
  assert.ok(!U.hostEnLista('', U.TIENDAS));
});

test('normalizarPrefs: «cuando yo lo pida» pasa a «lo que señala», hablante válido, completa lo que falta', () => {
  assert.strictEqual(U.normalizarPrefs({ voz: 'peticion' }).voz, 'senalar');
  assert.strictEqual(U.normalizarPrefs({ voz: 'no' }).voz, 'no');
  assert.strictEqual(U.normalizarPrefs({ hablante: 'robot' }).hablante, 'mujer');
  assert.strictEqual(U.normalizarPrefs({ hablante: 'hombre' }).hablante, 'hombre');
  assert.strictEqual(U.normalizarPrefs(null).zoom, U.PREFS_DEFAULT.zoom);
  assert.strictEqual(U.migrar({ configured: true }).prefs.voz, 'senalar');
});

test('preferencias por defecto: sin contraste, lee lo que señala a velocidad normal', () => {
  assert.ok(!Object.keys(U.PREFS_DEFAULT).some((k) => /contrast/i.test(k)));
  assert.strictEqual(U.PREFS_DEFAULT.voz, 'senalar');
  assert.strictEqual(U.PREFS_DEFAULT.velocidad, 'normal');
  assert.strictEqual(U.PREFS_DEFAULT.hablante, 'mujer');
  assert.strictEqual(U.PREFS_DEFAULT.confirmar, true);
  assert.strictEqual(U.PREFS_DEFAULT.permitirVozNube, false);
  assert.strictEqual(U.PREFS_DEFAULT.permitirVozEntrada, false); // el micrófono va a Google: solo con autorización
});
