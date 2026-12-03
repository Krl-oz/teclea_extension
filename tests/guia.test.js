// Pruebas de las funciones puras del asistente guía (src/guia-datos.js).  Ejecutar con:  node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const G = require('../src/guia-datos.js');

test('entenderPregunta: preguntas frecuentes, con y sin tildes', () => {
  const casos = [
    ['¿Dónde está el carro?', 'carro'], ['quiero ver mi carrito', 'carro'], ['donde esta lo que agregué', 'carro'],
    ['¿Cómo agrego un producto al carro?', 'agregar'], ['quiero agregar esto', 'agregar'], ['cómo agrego esto al carro', 'agregar'],
    ['¿cómo llego al carro?', 'carro'], ['ir al carro', 'carro'],
    ['¿Cómo pago?', 'pagar'], ['quiero terminar la compra', 'pagar'],
    ['¿Dónde busco una tetera?', 'buscar'], ['busco zapatillas', 'buscar'],
    ['¿Dónde inicio sesión?', 'cuenta'], ['olvidé mi contraseña', 'cuenta'],
    ['¿Cuánto cuesta?', 'precio'], ['cuál es el precio', 'precio'],
    ['¿Cuándo llega? ¿hay despacho?', 'despacho'], ['quiero retirar en tienda', 'despacho'],
    ['ver las categorías', 'categorias'], ['abrir el menú', 'categorias'],
    ['volver al inicio', 'inicio'], ['ir a la página principal', 'inicio'],
    ['volver atrás', 'volver'], ['quiero regresar', 'volver'],
    ['¿Dónde estoy?', 'donde'], ['me perdí', 'donde'],
    ['no puedo cerrar esta ventana', 'cerrar'], ['me tapa un aviso', 'cerrar'],
    ['quiero hablar con una persona', 'ayuda'], ['dónde está mi pedido', 'ayuda']
  ];
  for (const [t, esperado] of casos) assert.strictEqual(G.entenderPregunta(t), esperado, t);
  assert.strictEqual(G.entenderPregunta(''), null);
  assert.strictEqual(G.entenderPregunta('hola buenas tardes'), null);
});

test('productoBuscado: saca el producto de la pregunta', () => {
  assert.strictEqual(G.productoBuscado('¿Dónde busco una tetera?'), 'tetera');
  assert.strictEqual(G.productoBuscado('quiero comprar zapatillas de running'), 'zapatillas de running');
  assert.strictEqual(G.productoBuscado('necesito un hervidor por favor'), 'hervidor');
  assert.strictEqual(G.productoBuscado('¿Dónde busco un producto?'), '');
  assert.strictEqual(G.productoBuscado('¿dónde está el carro?'), '');
});

test('describirPosicion: en palabras', () => {
  const r = (x, y) => ({ left: x - 10, top: y - 10, width: 20, height: 20 });
  assert.strictEqual(G.describirPosicion(r(1200, 40), 1300, 800), 'arriba a la derecha');
  assert.strictEqual(G.describirPosicion(r(60, 40), 1300, 800), 'arriba a la izquierda');
  assert.strictEqual(G.describirPosicion(r(650, 40), 1300, 800), 'arriba al centro');
  assert.strictEqual(G.describirPosicion(r(650, 400), 1300, 800), 'al medio de la pantalla');
  assert.strictEqual(G.describirPosicion(r(1200, 400), 1300, 800), 'al medio, a la derecha');
  assert.strictEqual(G.describirPosicion(r(100, 760), 1300, 800), 'abajo a la izquierda');
});

test('detectarVueltas: misma página 3 veces o ida y vuelta', () => {
  const ahora = 1_000_000;
  const h = (...us) => us.map((u, i) => ({ u, t: ahora - (us.length - i) * 5000 }));
  assert.ok(G.detectarVueltas(h('/a', '/b', '/a', '/c', '/a'), ahora));       // /a tres veces
  assert.ok(G.detectarVueltas(h('/x', '/a', '/b', '/a', '/b'), ahora));       // A B A B
  assert.ok(!G.detectarVueltas(h('/a', '/b', '/c', '/d', '/e'), ahora));      // navegación normal
  assert.ok(!G.detectarVueltas(h('/a', '/b', '/a'), ahora));                  // muy poco
  const viejo = [{ u: '/a', t: 0 }, { u: '/b', t: 1 }, { u: '/a', t: 2 }, { u: '/b', t: 3 }];
  assert.ok(!G.detectarVueltas(viejo, ahora));                                 // fuera de la ventana
});

test('tipoDePagina: con URLs reales de las tiendas', () => {
  assert.strictEqual(G.tipoDePagina('https://www.falabella.com/falabella-cl'), 'inicio');
  assert.strictEqual(G.tipoDePagina('https://www.falabella.com/falabella-cl/basket'), 'carro');
  assert.strictEqual(G.tipoDePagina('https://www.falabella.com/falabella-cl/product/883929307/cartera'), 'producto');
  assert.strictEqual(G.tipoDePagina('https://www.falabella.com/falabella-cl/search?Ntt=tetera'), 'busqueda');
  assert.strictEqual(G.tipoDePagina('https://www.falabella.com/falabella-cl/category/cat2083/Zapatillas'), 'categoria');
  assert.strictEqual(G.tipoDePagina('https://simple.ripley.cl/landings/mujer'), 'categoria');
  assert.strictEqual(G.tipoDePagina('https://www.paris.cl/'), 'inicio');
  assert.strictEqual(G.tipoDePagina('https://www.paris.cl/checkout/'), 'pago');
  assert.strictEqual(G.tipoDePagina('https://x.cl/algo', { producto: true }), 'producto');
});

test('fraseDondeEstoy: corta, solo tienda y sección', () => {
  assert.strictEqual(G.fraseDondeEstoy('Ripley', 'inicio'), 'Está en Ripley, en la página de inicio.');
  assert.strictEqual(G.fraseDondeEstoy('Paris', 'carro', { ventana: true }), 'Está en Paris, en su carro de compras. Hay una ventana abierta encima.');
  assert.strictEqual(G.fraseDondeEstoy('Falabella', 'desconocido'), 'Está en Falabella, en una página de la tienda.');
  Object.keys(G.DESCRIPCION_PAGINA).forEach((k) => assert.ok(G.SECCION_PAGINA[k], 'falta sección para ' + k));
  assert.ok(G.fraseDondeEstoy('Ripley', 'inicio').length < 60);
});

test('tiendaDe: por dominio', () => {
  assert.strictEqual(G.tiendaDe('www.falabella.com'), 'falabella');
  assert.strictEqual(G.tiendaDe('simple.ripley.cl'), 'ripley');
  assert.strictEqual(G.tiendaDe('www.paris.cl'), 'paris');
  assert.strictEqual(G.tiendaDe('localhost', true), 'demo');
  assert.strictEqual(G.tiendaDe('www.otra.cl'), 'generica');
});

test('INTENCIONES: todas tienen botón y claves; las de búsqueda tienen cómo encontrarse', () => {
  for (const it of G.INTENCIONES) {
    assert.ok(it.id && it.boton && it.claves.length, it.id);
    if (!it.especial && !it.leerPrecio) assert.ok(it.texto || (it.sel && Object.keys(it.sel).length), it.id);
  }
});
