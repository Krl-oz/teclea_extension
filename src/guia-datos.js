// Vista Clara — datos y funciones puras del asistente guía (sin DOM ni chrome.*): se prueban con Node.
// El asistente NO hace las cosas por la persona: encuentra el botón, lo marca y explica dónde está.
// Por ahora las tiendas y las preguntas están escritas a mano (selectores revisados el 2026-12-02).
(function (root) {
  // ------------------------------------------------------------------
  // Tiendas conocidas. Los selectores van en orden de preferencia; si ninguno aparece en la página,
  // se busca por texto (ver `texto` / `href` en cada intención).
  // ------------------------------------------------------------------
  const TIENDAS_GUIA = {
    falabella: { nombre: 'Falabella', hosts: ['falabella.com', 'falabella.cl'] },
    paris: { nombre: 'Paris', hosts: ['paris.cl'] },
    ripley: { nombre: 'Ripley', hosts: ['ripley.cl'] },
    demo: { nombre: 'la tienda de práctica', hosts: [] }
  };
  function tiendaDe(host, esDemo) {
    for (const [id, t] of Object.entries(TIENDAS_GUIA)) {
      if (t.hosts.some((d) => host === d || (host || '').endsWith('.' + d))) return id;
    }
    return esDemo ? 'demo' : 'generica';
  }

  // ------------------------------------------------------------------
  // Intenciones: lo que la persona puede preguntar.
  //   claves:   palabras (sin tildes, en minúscula) que la identifican al escribir o decir la pregunta
  //   sel:      selectores por tienda
  //   texto:    nombre visible / aria-label / placeholder que sirve en cualquier tienda
  //   href:     destino del enlace que sirve en cualquier tienda
  //   arriba:   suele estar en la cabecera (ayuda a elegir entre varios)
  //   accion:   qué debe hacer la persona con lo marcado
  //   sinMarca: qué decir si no se encuentra
  // ------------------------------------------------------------------
  const INTENCIONES = [
    {
      id: 'buscar', boton: '¿Dónde busco un producto?', nombre: 'el buscador', arriba: true, campo: true,
      claves: ['busc', 'encontrar', 'donde hay', 'quiero comprar', 'necesito un', 'necesito una', 'escribir el nombre'],
      sel: {
        falabella: ['#testId-SearchBar-Input', '#testId-search-wrapper'],
        paris: ['[data-testid="search-bar-input"]', '[data-testid="search-bar"]'],
        ripley: ['input[name="search"]'],
        demo: ['#buscar', '#q']
      },
      texto: /buscar|busca|búsqueda|search|qué estás buscando/i,
      accion: 'Haga clic ahí y escriba lo que busca. Después presione la tecla Enter.',
      sinMarca: 'No encontré el buscador. Suele estar arriba, al centro, con el dibujo de una lupa.'
    },
    {
      id: 'carro', boton: '¿Dónde está mi carro?', nombre: 'el carro de compras', arriba: true,
      claves: ['carro', 'carrito', 'bolsa', 'canasta', 'lo que agregue', 'mis productos', 'lo que compre',
        'mi carro', 'el carro', 'ver el carro', 'ir al carro', 'llego al carro', 'entrar al carro'],
      sel: {
        falabella: ['#testId-UserAction-basket'],
        paris: ['[data-testid="paris-cart-menu"]'],
        ripley: ['button.shoppingBagButton', '.navbar--navigation--small-bag'],
        demo: ['#carroLink', '#ver-carro']
      },
      texto: /^(mi )?(carro|carrito|bolsa)( de compras?)?\b|ver carro|cart|shopping bag/i,
      href: /basket|cart|carro|bolsa/i,
      accion: 'Ahí puede ver los productos que agregó y el total.',
      sinMarca: 'No encontré el carro. Suele estar arriba a la derecha, con el dibujo de un carrito o de una bolsa.'
    },
    {
      id: 'agregar', boton: '¿Cómo agrego un producto al carro?', nombre: 'el botón Agregar al carro',
      claves: ['agreg', 'anad', 'poner en el carro', 'meter al carro', 'echar al carro', 'llevar',
        'agregar al carro', 'agrego al carro', 'agrego un', 'agrego una', 'agregar un', 'agregar una', 'producto al carro',
        'al carro', 'a la bolsa'],
      sel: {},
      texto: /agregar (al|a la) (carro|bolsa)|añadir al carr|^agregar$|add to (cart|bag)/i,
      accion: 'Revise que sea el producto que quiere y haga clic ahí.',
      varios: 'Cada producto tiene su propio botón. Marqué el primero que se ve: use el del producto que quiere.',
      sinMarca: 'No encontré el botón para agregar. Primero abra el producto que quiere haciendo clic en su foto o en su nombre.'
    },
    {
      id: 'pagar', boton: '¿Cómo pago?', nombre: 'el botón para pagar', sensible: true,
      claves: ['pagar', 'pago', 'comprar ya', 'terminar la compra', 'finalizar', 'como compro', 'checkout'],
      sel: {},
      texto: /ir a pagar|continuar (con la )?compra|finalizar compra|pagar|comprar ahora|checkout/i,
      href: /checkout|pago|pagar/i,
      accion: 'Antes de pagar, revise su carro con calma. Cuando haga clic, Teclea+ le pedirá confirmar.',
      sinMarca: 'Para pagar, primero abra su carro. Ahí aparece el botón Ir a pagar o Continuar compra.'
    },
    {
      id: 'cuenta', boton: '¿Dónde inicio sesión?', nombre: 'la entrada a su cuenta', arriba: true,
      claves: ['sesion', 'cuenta', 'ingres', 'entrar', 'login', 'contrasena', 'clave', 'registr', 'mis pedidos', 'mis compras'],
      sel: {
        falabella: ['#testId-Inicia-sesión', 'a[href*="myaccount"]'],
        paris: ['[data-testid="paris-user-menu"]'],
        ripley: ['button.tooltip--container'],
        demo: []
      },
      texto: /inicia(r)? sesi|mi cuenta|ingresa|iniciar sesi|login|sign in/i,
      href: /myaccount|login|mi-cuenta|account/i,
      accion: 'Ahí puede entrar con su correo y su clave. Nunca le pedimos su clave: escríbala usted.',
      sinMarca: 'No encontré dónde iniciar sesión. Suele estar arriba a la derecha, con el dibujo de una persona.'
    },
    {
      id: 'categorias', boton: '¿Dónde veo las categorías?', nombre: 'el menú de categorías', arriba: true,
      claves: ['categor', 'menu', 'seccion', 'departamento', 'tipos de producto', 'ver todo'],
      sel: {
        falabella: ['#testId-HamburgerBtn-toggle'],
        paris: ['[data-testid="paris-category-menu"]'],
        ripley: ['button[aria-label*="categor" i]'],
        demo: ['#menuBtn']
      },
      texto: /categor|^men[uú]$|abrir men/i,
      accion: 'Haga clic ahí para ver las secciones de la tienda, como Tecnología o Hogar.',
      sinMarca: 'No encontré el menú. Suele estar arriba a la izquierda, con tres rayitas.'
    },
    {
      id: 'inicio', boton: 'Volver al inicio de la tienda', nombre: 'el logo de la tienda', arriba: true,
      claves: ['inicio', 'principio', 'portada', 'pagina principal', 'empezar de nuevo', 'comenzar de nuevo'],
      sel: {
        falabella: ['#testId-logo-btn'],
        paris: ['header a[href="/"]', 'header a[href="https://www.paris.cl/"]'],
        ripley: ['a.navbar--navigation--logo-link'],
        demo: ['a.logo']
      },
      texto: /^(inicio|home|ir al inicio)$/i,
      accion: 'Si hace clic en el logo, vuelve a la página principal de la tienda.',
      sinMarca: 'No encontré el logo. Casi siempre está arriba a la izquierda: al hacer clic ahí vuelve al inicio.'
    },
    {
      id: 'precio', boton: '¿Cuál es el precio?', nombre: 'el precio',
      claves: ['precio', 'cuanto cuesta', 'cuanto vale', 'valor', 'cuanto sale', 'oferta', 'descuento'],
      sel: {},
      leerPrecio: true,
      accion: '',
      sinMarca: 'No encontré un precio en esta página. Abra el producto para ver su precio.'
    },
    {
      id: 'despacho', boton: '¿Cómo veo el despacho o retiro?', nombre: 'la información de despacho',
      claves: ['despacho', 'envio', 'enviar a', 'llega', 'retiro', 'retirar', 'domicilio', 'delivery', 'entrega'],
      sel: {},
      texto: /despacho|retiro|retira|envío a domicilio|entregar en|delivery/i,
      accion: 'Ahí puede ver si se lo llevan a su casa o si lo retira en una tienda.',
      sinMarca: 'No encontré información de despacho aquí. Suele aparecer en la página del producto, cerca del precio.'
    },
    {
      id: 'ayuda', boton: 'Quiero hablar con alguien', nombre: 'la ayuda de la tienda',
      claves: ['ayuda', 'hablar con', 'persona', 'telefono', 'contacto', 'reclamo', 'problema', 'servicio al cliente', 'seguimiento', 'donde esta mi pedido'],
      sel: {},
      texto: /centro de ayuda|necesitas ayuda|te ayudamos|servicio al cliente|contáctanos|contacto|sigue tu compra|seguimiento/i,
      href: /ayuda|contact|zendesk|seguimiento|help/i,
      accion: 'Ahí encuentra los teléfonos, el chat y el seguimiento de sus compras.',
      sinMarca: 'No encontré la ayuda de la tienda. Suele estar al final de la página, abajo del todo.'
    },
    {
      id: 'cerrar', boton: 'No puedo cerrar una ventana', nombre: 'el botón para cerrar', especial: 'cerrar',
      claves: ['cerrar', 'ventana', 'no se va', 'se abrio', 'tapa', 'aviso', 'publicidad', 'equis'],
      accion: 'Haga clic en la X para cerrar la ventana. También puede presionar la tecla Escape, arriba a la izquierda del teclado.',
      sinMarca: 'No veo ninguna ventana abierta encima de la página.'
    },
    {
      id: 'donde', boton: '¿Dónde estoy?', especial: 'donde',
      claves: ['donde estoy', 'me perdi', 'perdido', 'perdida', 'que pagina', 'que es esto', 'no entiendo', 'confundid']
    },
    {
      id: 'volver', boton: '¿Cómo vuelvo a la página anterior?', especial: 'volver',
      claves: ['volver', 'atras', 'regresar', 'anterior', 'devolver', 'salir de aqui']
    }
  ];

  // Sin tildes y en minúscula, para comparar lo que la persona escribe o dice
  const normalizar = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[¿?¡!.,;:]/g, ' ').replace(/\s+/g, ' ').trim();

  /**
   * Qué quiere la persona. Devuelve el id de la intención o null.
   * Gana la que tiene más coincidencias; las frases largas pesan más que las sueltas.
   */
  function entenderPregunta(texto) {
    const t = ' ' + normalizar(texto) + ' ';
    if (!t.trim()) return null;
    let mejor = null, puntos = 0;
    for (const it of INTENCIONES) {
      let p = 0;
      for (const c of it.claves) if (t.includes(c)) p += c.includes(' ') ? 2 : 1;
      if (p > puntos) { mejor = it.id; puntos = p; }
    }
    return mejor;
  }
  // "busco una tetera" → "tetera" (para decirle qué escribir en el buscador)
  function productoBuscado(texto) {
    const m = normalizar(texto).match(/(?:busc\w*|quiero comprar|necesito|encontrar)\s+(?:un |una |unos |unas |el |la |los |las )?([a-z0-9ñ ]{3,40})/);
    if (!m) return '';
    const p = m[1].replace(/\b(por favor|en la tienda|aqui|donde)\b.*$/, '').trim();
    return p && !/^(producto|algo|cosas?)$/.test(p) ? p : '';
  }

  // Dónde está algo en la pantalla, en palabras: "arriba a la derecha"
  function describirPosicion(r, ancho, alto) {
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const v = cy < alto / 3 ? 'arriba' : cy > (2 * alto) / 3 ? 'abajo' : 'al medio';
    const h = cx < ancho / 3 ? 'a la izquierda' : cx > (2 * ancho) / 3 ? 'a la derecha' : 'al centro';
    if (v === 'al medio' && h === 'al centro') return 'al medio de la pantalla';
    return v === 'al medio' ? `al medio, ${h}` : `${v} ${h}`;
  }

  // ------------------------------------------------------------------
  // Vueltas: la persona vuelve una y otra vez a las mismas páginas.
  // historial: [{ u: 'ruta', t: ms }] en orden. Se mira solo la ventana reciente.
  // ------------------------------------------------------------------
  const VENTANA_VUELTAS_MS = 3 * 60 * 1000;
  function detectarVueltas(historial, ahora) {
    const rec = (historial || []).filter((h) => ahora - h.t <= VENTANA_VUELTAS_MS);
    if (rec.length < 4) return false;
    const veces = {};
    for (const h of rec) veces[h.u] = (veces[h.u] || 0) + 1;
    if (Object.values(veces).some((n) => n >= 3)) return true;          // misma página 3 veces
    const u = rec.slice(-4).map((h) => h.u);                             // A, B, A, B
    return u[0] === u[2] && u[1] === u[3] && u[0] !== u[1];
  }

  // Qué tipo de página es, para "¿Dónde estoy?"
  function tipoDePagina(url, { producto = false, buscador = '' } = {}) {
    const u = String(url || '').toLowerCase();
    const seg = (palabras) => new RegExp(`\\/(${palabras})(\\/|\\?|#|$)`).test(u); // "/cart" sí, "/cartera" no
    if (seg('checkout|pago|payment|pagar')) return 'pago';
    if (seg('basket|cart|carro|bolsa|shopping-bag')) return 'carro';
    if (producto || /\/product\/|\/p\/|-p$|\/producto/.test(u)) return 'producto';
    if (buscador || /[?&](q|ntt|search|query)=|\/search|\/buscar|\/s\//.test(u)) return 'busqueda';
    if (/myaccount|login|mi-cuenta|account/.test(u)) return 'cuenta';
    if (/categor|\/category\/|landings/.test(u)) return 'categoria';
    try { const p = new URL(u).pathname.replace(/\/(falabella-cl\/?)?$/, '/'); if (p === '/' || p === '') return 'inicio'; } catch (e) { /* url relativa */ }
    return 'otra';
  }
  const DESCRIPCION_PAGINA = {
    pago: 'Es la página para pagar. Revise con calma antes de confirmar.',
    carro: 'Es su carro de compras: aquí ve lo que agregó y el total.',
    producto: 'Es la página de un producto: aquí ve la foto, el precio y el botón para agregarlo al carro.',
    busqueda: 'Son los resultados de una búsqueda.',
    cuenta: 'Es la parte de su cuenta, donde se inicia sesión.',
    categoria: 'Es una sección de la tienda.',
    inicio: 'Es la página principal de la tienda.',
    otra: 'Es una página de la tienda.'
  };

  // «¿Dónde estoy?» responde en qué parte de la tienda está, en una frase corta (sin leer títulos ni textos de la página)
  const SECCION_PAGINA = {
    pago: 'en la página para pagar',
    carro: 'en su carro de compras',
    producto: 'en la página de un producto',
    busqueda: 'en los resultados de una búsqueda',
    cuenta: 'en la parte de su cuenta',
    categoria: 'en una sección de productos',
    inicio: 'en la página de inicio',
    otra: 'en una página de la tienda'
  };
  function fraseDondeEstoy(tienda, tipo, { ventana = false } = {}) {
    const seccion = SECCION_PAGINA[tipo] || SECCION_PAGINA.otra;
    return `Está en ${tienda}, ${seccion}.` + (ventana ? ' Hay una ventana abierta encima.' : '');
  }

  const api = {
    TIENDAS_GUIA, INTENCIONES, VENTANA_VUELTAS_MS, DESCRIPCION_PAGINA, SECCION_PAGINA,
    tiendaDe, normalizar, entenderPregunta, productoBuscado, describirPosicion, detectarVueltas, tipoDePagina, fraseDondeEstoy
  };
  root.VCG = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
