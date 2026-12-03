# Teclea+

**Que la edad no decida quién puede usar internet solo.**

Teclea+ es una extensión gratuita para **Chrome y Edge** que adapta cualquier página web a la persona que la usa. Está pensada para **personas mayores** y **personas con Parkinson**.

Con un formulario breve de 2 pasos se preconfigura según las necesidades de cada persona. Desde ahí la acompaña mientras navega:

- **Letra más grande**: zoom real del navegador, del 100 al 200 %.
- **Lectura en voz alta** de lo que se señala con el mouse.
- **Ayuda con el mouse**: detecta el temblor por sí sola, estabiliza el puntero y lleva el clic al botón correcto.
- **Confirmación antes de pagar o eliminar**, para que un temblor nunca se convierta en un error caro.
- **«¿Qué busca?»**: en tiendas, marca dónde está el carro, el buscador o el botón para pagar y lo explica en voz alta.
- **🎓 Aprender**: un espacio para practicar a su ritmo ([teclea-plus.vercel.app](https://teclea-plus.vercel.app/)).

Está probada en e-commerce real: **Falabella, Paris y Ripley**.

> Proyecto del equipo **Skiller** para los ejes *Personas mayores* y *Personas con discapacidad*.
> One pager: [`docs/Skiller_one_pager.pdf`](docs/Skiller_one_pager.pdf) · Pitch: [`docs/Teclea+_pitch_4min.pdf`](docs/Teclea+_pitch_4min.pdf)

---

## Cómo instalar la extensión

Teclea+ todavía no está publicada en la Chrome Web Store, así que se instala en «modo de desarrollador». Toma unos 2 minutos.

### Paso 1: descargar el proyecto

1. En esta página, presione el botón verde **`<> Code`**.
2. Elija **Download ZIP**.
3. Busque el archivo descargado (`teclea_extension-main.zip`) y descomprímalo. En Windows: clic derecho → **Extraer todo** → **Extraer**.
4. Le quedará una carpeta llamada `teclea_extension-main`. **No la borre ni la mueva después**: el navegador carga la extensión desde ahí.

> Si usa Git, también puede descargarla con:
> ```
> git clone https://github.com/Krl-oz/teclea_extension.git
> ```

### Paso 2: abrir la página de extensiones

- **Chrome:** escriba `chrome://extensions` en la barra de direcciones y presione Enter.
- **Edge:** escriba `edge://extensions` en la barra de direcciones y presione Enter.

### Paso 3: activar el modo de desarrollador

- **Chrome:** active el interruptor **Modo de desarrollador**, arriba a la derecha.
- **Edge:** active **Modo de desarrollador** en el panel de la izquierda.

### Paso 4: cargar la extensión

1. Presione **Cargar descomprimida** (en Edge: **Cargar desempaquetada**).
2. Elija la carpeta `teclea_extension-main`, la que contiene el archivo `manifest.json`.
3. Presione **Seleccionar carpeta**.

Teclea+ aparecerá en la lista de extensiones.

### Paso 5: dejar el ícono a la vista (recomendado)

1. Presione el ícono de la pieza de rompecabezas 🧩, junto a la barra de direcciones.
2. Busque **Teclea+** y presione el alfiler 📌 para dejarlo fijo.

### Paso 6: probarla

1. Entre a [falabella.com](https://www.falabella.com), [paris.cl](https://www.paris.cl) o [ripley.cl](https://simple.ripley.cl).
2. Al segundo aparecerá la invitación **«¿Le gustaría navegar con mayor comodidad?»**.
3. Presione **Activar ayuda** y siga los 2 pasos del formulario.

En cualquier otro sitio, la ayuda se abre presionando el ícono de Teclea+.

### Si algo no funciona

- **No aparece la invitación:** recargue la página de la tienda (F5).
- **Actualizó los archivos de la extensión:** en `chrome://extensions`, presione el botón ↻ de Teclea+ y recargue la tienda.
- **Error «No se encontró el manifiesto»:** eligió la carpeta equivocada. Debe ser la que contiene `manifest.json` directamente, no una carpeta que la contenga.
- **No se escucha la voz:** revise que el volumen esté encendido. Teclea+ usa las voces en español instaladas en Windows.

---

## Cómo se usa

- **Activar ayuda** abre un formulario de 2 pasos: tamaño de letra, y si quiere que le lean en voz alta.
- La **ayuda con el mouse** no se pregunta: se activa sola si Teclea+ detecta temblor, y se puede desactivar en el aviso.
- Botones en pantalla: **← Volver**, **❓ ¿Qué busca?** (en tiendas), **🎓 Aprender** y **⚙ Configuración**.
- **Pausar en una pestaña:** `Alt + Shift + V`.
- La ayuda dura hasta que la persona presiona **Desactivar Teclea+**, y todo vuelve a quedar como estaba.

## Privacidad

- Todo funciona dentro del computador: **sin servidores, cuentas, telemetría ni analítica**.
- Las preferencias se guardan solo en el navegador (`chrome.storage.local`).
- **Nunca lee** contraseñas, códigos ni datos de tarjeta, y **nunca rellena formularios ni hace clic por la persona** en botones de pago.
- «Preguntar hablando» es opcional: usa el reconocimiento de voz de Chrome, que envía el audio a Google, y por eso pide autorización antes.

Más detalles en [`docs/PRIVACIDAD_SEGURIDAD.md`](docs/PRIVACIDAD_SEGURIDAD.md).

> Teclea+ no es un dispositivo médico: el detector de temblor solo activa la ayuda con el mouse, no diagnostica nada.

---

## Para desarrolladores

### Probar sin instalar (simulador)

```
python -m http.server 5518 --bind 127.0.0.1
```

Abra `http://localhost:5518/demo/tienda-demo.html?sim`. También están `producto-demo.html`, `articulo-demo.html` y `aprende/aprende.html?sim`. Agregue `&mudo` para no usar la voz.

### Pruebas automáticas

```
node --test tests/*.test.js
```

### Estructura

| Carpeta / archivo | Contenido |
|---|---|
| `manifest.json`, `background.js` | Configuración de la extensión, estado, zoom, voz y atajo |
| `src/` | Scripts de página: temblor, puntero, voz, interfaz, seguridad, lectura y asistente |
| `styles.css` | Estilos que se aplican a las páginas |
| `aprende/` | Centro de aprendizaje local |
| `demo/` | Tiendas de práctica y simulador |
| `tests/` | Pruebas automáticas |
| `docs/` | Decisiones, pruebas, privacidad, accesibilidad, one pager y pitch |

Documentación técnica completa en [`LEEME.md`](LEEME.md).
