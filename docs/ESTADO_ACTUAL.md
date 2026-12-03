# Estado actual — línea base (Fase 0 · F01)

Auditoría de la versión **0.1.0 original** de `vista-clara2`, hecha el 2026-12-02 antes de implementar el plan.
Evidencia: lectura completa del código. La versión original no tenía pruebas automáticas.

## Inventario real de la 0.1.0

| Componente | Situación comprobada en el código |
|---|---|
| Sitios | Solo Falabella, Paris y Ripley (`content_scripts.matches`). |
| Carga | `document_idle`: los ajustes se aplican cuando la página ya terminó de cargar (salto visible). |
| Bienvenida | Panel con "¿Le acomoda que le lea en voz alta?" en la primera visita; no había pregunta de modo. |
| Zoom | `chrome.tabs.setZoom` por sitio (se quedaba pegado al sitio para cualquier persona). Sin restaurar el valor previo. |
| Contraste | "Texto más oscuro" y "alto contraste" sobre la página. |
| Voz | `speechSynthesis` de la página: no habla hasta el primer clic; voz es-CL "si existe". |
| Ayuda motriz | Anillo con suavizado `ALPHA = 0.1` por cuadro (depende de los Hz del monitor). |
| Detector | Umbral de 2 px **entre eventos**: no detecta temblor de 4 Hz ni con mouses de 1000 Hz. |
| Redirección | Solo intercepta `click`; `mousedown`/`pointerdown` llegan al elemento equivocado. |
| Clic sin objetivo | Si el anillo no toca nada, el clic pasa al elemento bajo la mano (clic accidental). |
| Histéresis | No existe: el anillo salta entre botones vecinos. |
| Doble clic | Bloqueo global de 450 ms (impide seleccionar texto con doble clic). |
| Acciones sensibles | Sin protección: el clic redirigido podía ir a "Pagar" o "Eliminar". |
| Pausa / recuperación | Solo cerrar el panel; atajo Alt+Shift+T para el estabilizador. |
| Estado | Una sola bolsa de ajustes en `chrome.storage.local`; sin sesiones ni pausa por pestaña. |
| Privacidad | Local; sin red propia. |

## Riesgos detectados (por severidad)

| Severidad | Riesgo |
|---|---|
| Alta | Clic redirigido hacia acciones sensibles (pagar, eliminar). |
| Alta | Eventos `mousedown` no redirigidos → acción en el elemento equivocado. |
| Alta | Detector inútil con mouses de alta frecuencia y temblores lentos. |
| Media | Zoom pegado al sitio en equipos compartidos. |
| Media | Voz que no habla hasta el primer clic. |
| Media | Sin forma clara de pausar o volver a la página normal. |
| Baja | Doble clic legítimo bloqueado. |

## Qué se conserva

La idea central (anillo estable, selección magnética, redirección del clic, detector por cambios de dirección), el zoom real
del navegador, el Shadow DOM y el almacenamiento local. Todo lo demás se rehízo según el plan: ver `DECISIONES.md`.
