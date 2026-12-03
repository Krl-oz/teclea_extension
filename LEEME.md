# Teclea+ (antes Vista Clara) 1.0

Extensión para Chrome y Edge (Manifest V3) que ayuda a personas mayores a navegar con mayor comodidad:
**letra más grande, lectura en voz alta y ayuda para apuntar con el mouse** (pensada para temblor de manos),
además de **confirmación antes de pagar o eliminar** y un acceso a **Aprender** (sitio del equipo, Teclea+).

Todo funciona dentro del computador: sin servidores, cuentas, telemetría ni inteligencia artificial externa.

## Cargarla
1. Abrir `chrome://extensions` (o `edge://extensions`) y activar **Modo de desarrollador**.
2. **Cargar descomprimida** → elegir esta carpeta (la que contiene `manifest.json`). Tutorial paso a paso en `README.md`.
3. Entrar a falabella.com, paris.cl o ripley.cl: al segundo aparece la invitación
   «¿Le gustaría navegar con mayor comodidad?». En cualquier otro sitio se abre con el ícono de la extensión.

## Cómo se usa
- **Activar ayuda** la primera vez abre un asistente de 2 pasos (tamaño de letra; ¿quiere que le ayudemos a leer? Sí/No)
  y termina en «¡Así quedó su ayuda!». La ayuda con el mouse no se pregunta: se pone en marcha sola si Vista Clara nota temblor.
  Las veces siguientes aplica los ajustes guardados; si hay varias personas, pregunta quién usa el computador.
- **Continuar normalmente** no vuelve a preguntar en esta sesión del navegador.
- Botones en pantalla (abajo): **← Volver** (página anterior, con la misma flecha del navegador), **❓ ¿Qué busca?** (en tiendas), **🎓 Aprender** (abre teclea-plus.vercel.app) y
  **⚙ Configuración**, que se abre centrada: tamaño de letra, lectura en voz alta (activar/desactivar, velocidad con
  demostración, voz de mujer u hombre), ayuda con el mouse (activada/desactivada) y **Más ajustes**
  (leer toda la página, lectura fácil, resumen del producto, ver, seguridad, perfiles).
- La ayuda dura hasta **Desactivar Vista Clara**. Se puede **pausar en una pestaña** (también con **Alt+Shift+V**).

## Funciones
| Área | Qué hace |
|---|---|
| Letra | Zoom real del navegador por pestaña (100–200 %), restaura el zoom anterior al salir. «Letra extra» agranda solo el texto. |
| Voz | Voz local en español primero (chilena si está instalada), de mujer u hombre. Lee lo que se señala (1 s quieto). Lectura continua por bloques con resaltado, pausa y detener. Precios chilenos se leen en pesos. Nunca lee contraseñas ni códigos. |
| Mouse | Anillo estable (filtro One Euro) que se pega al botón más cercano y muestra su nombre; el clic llega a ese botón. 3 intensidades. Se activa sola si detecta temblor (con botón «Desactivar»). Filtro de doble clic solo en botones. |
| Seguridad | Nunca redirige clics hacia pagar, comprar, eliminar, enviar o campos de formulario. Antes de esas acciones pide confirmar; luego la persona vuelve a hacer clic en el botón real. |
| Asistente guía | En tiendas, el botón amarillo **❓ ¿Qué busca?** marca dónde está el carro, el buscador, el botón para pagar, etc., y lo explica en voz alta. Guía, no hace: el clic siempre es de la persona. Incluye «¿Dónde estoy?», «Volver a la página anterior» y un aviso si la persona da vueltas por las mismas páginas. Preguntar hablando es opcional (el audio va a Google, solo con autorización). |
| Lectura fácil | Vista limpia del contenido principal; resumen de producto desde datos estructurados (JSON-LD). |
| Aprender | El botón «🎓 Aprender» abre `https://teclea-plus.vercel.app/` en una pestaña nueva. El centro local `aprende/aprende.html` sigue en el proyecto, pero la extensión ya no lo abre. |
| Perfiles | Varias personas en el mismo computador, cada una con sus ajustes (solo locales). |

## Probar sin instalar (simulador)
```
python -m http.server 5518 --bind 127.0.0.1
```
Abrir `http://localhost:5518/demo/tienda-demo.html?sim` (también `producto-demo.html`, `articulo-demo.html`
y `aprende/aprende.html?sim`). Agregar `&mudo` para no usar la voz del navegador. Atajo de demo: **Alt+Shift+T** alterna la ayuda con el mouse.

## Pruebas
```
node --test tests/*.test.js
```

## Archivos
- `manifest.json`, `background.js` (estado, sesión, pausa, zoom, voz, insignia, atajo y registro de los scripts de página:
  en los sitios de invitación siempre, en el resto solo con la ayuda activa)
- `src/util.js` (funciones puras probadas), `src/tremor.js` (detector y filtro), `src/base.js` (estado y perfiles),
  `src/voz.js`, `src/ui.js` (panel, asistente, diálogos), `src/visual.js`, `src/puntero.js`, `src/seguridad.js`, `src/lectura.js`,
  `src/guia-datos.js` (preguntas y selectores de tiendas, funciones puras probadas), `src/guia.js` (asistente guía, ¿Dónde estoy?, vueltas), `src/main.js`
- `styles.css` (estilos aplicados a las páginas), `aprende/` (centro de aprendizaje), `demo/` (páginas de prueba y simulador)
- `docs/`: estado inicial, decisiones, pruebas, privacidad y seguridad, accesibilidad, cambios

## Límites conocidos
- La voz chilena (Microsoft Catalina) depende de que esté instalada en Windows; si no, se usa otra voz local en español.
- La extensión no puede mover el cursor real: el anillo es una ayuda visual y el clic se reenvía al botón marcado.
- No es un dispositivo médico ni diagnostica nada: el detector de temblor solo enciende la ayuda con el mouse.
- Si no hay voz de hombre (o de mujer) en español instalada en Windows, se usa la otra y se avisa en Configuración.
