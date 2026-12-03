# Pruebas

## Automáticas (Node, sin dependencias)
`node --test tests/*.test.js` → 25 pruebas, todas pasan (2026-12-02).
- `tests/tremor.test.js`: detector (4–6 Hz, mouse de 1000 Hz, ruido, temblor breve) y filtro (60/144 Hz, retraso, intensidades).
- `tests/util.test.js`: migración desde 0.1.0 (sin activar el modo), lectura de precios en pesos, detección de acciones sensibles,
  recomendación de intensidad, orden de intensidades, filtro de doble clic, lista de sitios, preferencias sin contraste.

Actualización: 29 pruebas, todas pasan. Se agregaron acciones sensibles con contexto (página de pago, formularios con
tarjeta, íconos de basurero, tildes, textos informativos) y `urlSensible`. Esta vez se ejecutaron los mismos archivos de
prueba en el navegador con un reemplazo mínimo de `node:test`/`assert`, porque el equipo no tenía Node instalado.

## Carreras del service worker (chrome.* simulado con demoras al azar), 20 repeticiones por caso
| Caso | Antes | Ahora |
|---|---|---|
| onUpdated + onActivated juntos: zoom previo y preferencia correctos | 20/20 | 20/20 |
| Pausar dos pestañas a la vez: quedan ambas pausas | 0/20 | 20/20 |
| Vista previa de zoom + reinicio del service worker: no se guarda como preferencia | 0/20 | 20/20 |
| Cambio manual de zoom (Ctrl +): se adopta | OK | OK |
| Desactivar con dos pestañas: ambas vuelven a su zoom previo | Falla (una queda en 125 %) | OK |

## Zoom que sube y baja (`tests/zoom-carrera.html`), 2026-12-03
Chrome simulado: `setZoom` avisa con demora al azar (5–80 ms); dos pestañas imitan a `visual.js`; la persona presiona
A+ y A− 5 veces seguidas (1,5 → 1,75 → 2 → 1,75 → 1,5). Correcto = sin cambios tras calmarse, ambas pestañas y la preferencia en 1,5.
`tests/background-anterior.js.txt` es el `background.js` anterior, para comparar.

| Versión | Correctas | Siguió oscilando |
|---|---|---|
| Anterior | 2 de 15 | 1 |
| Nueva | 15 de 15 | 0 |

Repetición con 10 por versión: anterior 1 de 10, nueva 10 de 10.

Cambio de página (Chrome vuelve el zoom a 100 %): anterior conservó el zoom elegido 1 de 5 veces, nueva 5 de 5.

Freno: algo pide 1,25 y 1,5 alternados cada 40 ms durante 3 s → se frenó solo (14 cambios y aviso en la consola). OK.

## Revisión de errores posibles (`demo/tienda-demo.html?sim&mudo`), 2026-12-03
Pruebas automáticas: 38, todas pasan.

| Caso | Resultado |
|---|---|
| Letra extra 130 % en `<p>` de 20 px con `<b>` e `<i>` dentro, y un `<span>` agregado después: todos 26 px (antes la negrita crecía dos veces) | OK |
| Script huérfano (sin `runtime.id`): `enModo()` falso, interfaz retirada, clic real en «Ir a pagar» llega a la tienda sin interceptar | OK |
| Confirmar «Ir a pagar», la tienda reemplaza el botón por otro igual, clic real → pasa una vez y se desarma | OK |
| «¿Qué busca?» → «carro» y quitar antes de 450 ms: no aparece la barra ni la marca después | OK |
| Consola sin errores en la carga actual | OK |

No probado en el panel: barra de desplazamiento de una lista interna, botón tapado (aviso), voz entre dos pestañas reales. Pendiente con la extensión instalada.
El panel de pruebas estaba oculto, lo que hace más lentos los temporizadores; falta probar con la extensión instalada.

## Volver, ¿Dónde estoy?, prioridad de la voz y recarga (`?sim&mudo`), 2026-12-03
Pruebas automáticas: 38, todas pasan (nuevas: `fraseDondeEstoy`, «Teclea plus» en la voz).

| Caso | Resultado |
|---|---|
| Botones en pantalla: ← Volver, ❓ ¿Qué busca?, 🎓 Aprender, ⚙ Configuración | OK |
| ¿Dónde estoy? en una ficha → «Está en la tienda de práctica, en la página de un producto.» | OK |
| Mientras el asistente explica, leer un texto de la página no lo interrumpe | OK |
| «¿Cómo vuelvo…?» marca «← Volver», muestra la flecha arriba a la izquierda y NO cambia de página | OK |
| Clic real en «← Volver» → vuelve de la ficha a la tienda | OK |
| Extensión recargada (sin `runtime.id`, guardar lanza error): no hay error, la interfaz vieja se retira y no vuelve | OK |

## Revisión de interfaz del equipo (`demo/tienda-demo.html?sim&mudo`), 2026-12-03
Pruebas automáticas: 37, todas pasan (nueva: `normalizarPrefs`). Se ejecutaron en el navegador porque no hay Node.

| Caso | Resultado |
|---|---|
| Invitación: título centrado, texto justificado, color #FFC0CB | OK |
| Paso 1 de 2: «Agrandar letra» sube a 150 %, solo «Siguiente» | OK |
| Paso 2 de 2: «Sí» → resumen «¡Así quedó su ayuda!», con el mouse en «se pone en marcha sola» | OK |
| Botones en pantalla: ❓ ¿Qué busca?, 🎓 Aprender, ⚙ Configuración | OK |
| Configuración centrada, «✕ Cerrar», sin Aprender ni ¿Qué busca? ni nombres de voces | OK |
| Voz activar/desactivar (oculta velocidad y voz al apagar); mouse activar/desactivar | OK |
| «Voz de hombre» sin voz de hombre instalada → aviso «le leemos con voz de mujer» | OK |
| Aprender → `https://teclea-plus.vercel.app/` | OK |
| Micrófono: pasos para activar; micrófono bloqueado → pasos para desbloquear | OK |
| Ancho de teléfono (375 px): configuración sin desborde | OK |

No se pudo probar en el panel de pruebas: la flecha hacia «Permitir» (el panel bloquea el micrófono sin preguntar),
ni la voz de hombre real. Pendiente con la extensión instalada.

## Tiendas que borran lo ajeno (`demo/hidratacion-demo.html?sim&mudo`), 2026-12-02
La página carga Vista Clara antes de `<head>`, como `document_start`. Después imita a React hidratando todo el documento:
borra los hijos ajenos de `<html>` y resetea sus clases, a los 300 ms de DOMContentLoaded y a los 1,5 s de load.

| Caso | Resultado |
|---|---|
| Ayuda apagada: tras 2 «hidrataciones», la bienvenida sigue visible, se lee y la interfaz queda al final de `<html>` | OK |
| Ayuda activa: botón Vista Clara, botón ❓, anillo del mouse y clases `vc-on vc-estab` restaurados | OK |
| Demo de tienda y centro de aprendizaje sin cambios | OK |

Paris usa Next.js «App Router» (`self.__next_f`); Falabella usa «Pages Router» (`__NEXT_DATA__`), que solo hidrata `#__next`.
Pendiente: confirmarlo con la extensión instalada en Paris, Falabella y Ripley.

## Asistente guía y centro de aprendizaje (simulador `?sim&mudo`), 2026-12-02
`tests/guia.test.js`: intenciones (31 frases), producto buscado, posición en palabras, vueltas, tipo de página con URLs reales, tiendas.
Las pruebas automáticas pasan: 36 en total. Se ejecutaron en el navegador porque el equipo no tiene Node.

| Caso | Resultado |
|---|---|
| Tienda demo: botón ❓ visible con la ayuda activa; «carro» marca el enlace Carro (marca alineada), «arriba a la derecha» | OK |
| «¿Dónde busco una tetera?» → marca el buscador y dice «Escriba: tetera» | OK |
| Clic real en lo marcado: llega a la página, se quita la marca y dice «¡Muy bien, lo encontró!» | OK |
| Agregar al carro con varios productos: marca el primero y lo explica | OK |
| Ficha de producto: precio desde JSON-LD («19.990 pesos»), agregar, pagar («Vista Clara le pedirá confirmar») | OK |
| Cerrar ventana: sin ventana lo dice; con un aviso de prueba marca su X | OK |
| ¿Dónde estoy?: tienda, tipo de página, título, aviso de ventana abierta, botones Volver e Inicio | OK |
| Vueltas: rutas A-B-A-B sin recargar → «Parece que está volviendo a las mismas páginas» con «Sí, ayúdeme» | OK |
| Pregunta que no entiende → lo dice y sugiere un ejemplo; pregunta nueva quita la marca anterior | OK |
| Micrófono sin autorizar → muestra el aviso «el audio va a Google», no escucha | OK |
| Teclado: 7/7 ejercicios, pistas («falta la mayúscula», «falta la tilde», «falta el espacio»), nombre de la tecla | OK |
| Navegar: enlace → otra página (sin «Volver al inicio»), atrás del historial → «¡Muy bien!», aviso: «Ver la oferta» no cierra, Escape y X cierran | OK |

Pendiente con la extensión instalada y en las tiendas reales: selectores de Falabella, Paris y Ripley en páginas de producto, carro
y búsqueda (solo se revisó la portada), reconocimiento de voz real y «Salir» del centro (cierre de pestaña y vuelta a la de origen).

## Carga bajo demanda (chrome.scripting simulado)
| Caso | Resultado |
|---|---|
| Instalar: solo `vc-invitacion` (4 tiendas + localhost + 127.0.0.1), `document_start` | OK |
| Activar (sesión): `vc-todas` sin persistir, excluye los 6 sitios; inyecta en la pestaña sin script, no repite en la que ya tiene, ignora `chrome://` | OK |
| Activar con «mantener»: `vc-todas` persiste; sin inyecciones repetidas | OK |
| Desactivar: queda solo `vc-invitacion` | OK |
| Sitios extra: se agregan (`*.www.ejemplo.cl`, IP sin comodín), se descarta un nombre inválido | OK |
| Ícono en pestaña sin script: inyecta y abre la invitación; en `chrome://` no hace nada | OK |
| Demo `?sim`: invitación aparece, sin errores | OK |

## En el navegador con el simulador (`?sim&mudo`), 2026-12-02
| Caso | Resultado |
|---|---|
| Invitación aparece en sitio de demo y se lee en voz alta | OK |
| Asistente: A+ cambia el zoom en vivo, voz «al señalar», práctica con 2 fallos → recomienda «Moderada», resumen correcto | OK |
| Nada se guarda hasta «Guardar y empezar» | OK |
| Clic 9 px fuera del «+» → suma (redirigido); segundo clic inmediato → ignorado | OK |
| Clic sobre «Ir a pagar» → diálogo de confirmación, la página no recibe el clic; «Sí» marca el botón y el siguiente clic real pasa | OK |
| Clic cerca (fuera) de «Ir a pagar» con el anillo marcándolo → NO se redirige, aviso de seguridad | OK |
| Panel: A−, letra extra (13 → 16,9 px y vuelve), pausa (sin zoom, sin anillo), reanudar, desactivar (restaura todo) | OK |
| Reactivar en otra página: aplica ajustes guardados sin asistente, aviso con «Ver ajustes» | OK |
| Resumen de producto desde JSON-LD (nombre, marca, $19.990, disponible, 4,6 de 5) y lectura | OK |
| Leer esta página: bloques en orden, resaltado, omite menú y publicidad, pausa/detener | OK |
| Lectura fácil del artículo: 5 subtítulos, sin publicidad | OK |
| Centro de aprendizaje: tarea guiada buscar → agregar → carro → pagar simulado con confirmación | OK |

Notas del entorno de prueba: el panel del navegador de pruebas queda «oculto», lo que pausa `requestAnimationFrame` y
dispara `visibilitychange`; para las pruebas se reemplazó temporalmente rAF por un temporizador y se bloqueó ese evento.
Los eventos sintéticos (`isTrusted = false`) se ignoran a propósito, por eso los clics se probaron con el mouse real del panel.

## Tiendas reales con la extensión instalada, 2026-12-03
El equipo la probó instalada en Ripley, Paris y Falabella: funciona. Sin usar datos de pago reales.

## Pendiente de probar con la extensión instalada
- Registro real de scripts (`chrome.scripting`): activar con pestañas abiertas, reiniciar el navegador con y sin «mantener la ayuda».
- Zoom real por pestaña al cambiar de pestaña y al navegar; restauración al desactivar.
- Voz real (`chrome.tts`) y voz chilena si está instalada.
- Atajo Alt+Shift+V e insignia ON / II.
- Sitios reales (Falabella, Paris, Ripley): sin datos de pago reales.
