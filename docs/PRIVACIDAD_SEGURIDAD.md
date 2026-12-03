# Privacidad y seguridad

- **Permisos**: `storage`, `tts` y `scripting`, con `host_permissions: <all_urls>`. El aviso al instalar es el mismo que con los antiguos
  `content_scripts` de todas las páginas. `scripting` sirve para cargar los scripts solo donde hacen falta: siempre en los sitios de invitación y en
  el resto solo con la ayuda activa. Sin `tabs` ni acceso a historial.
- **Datos locales**: preferencias y perfiles en `chrome.storage.local`; estado de sesión (activo, pausas, zoom previo) en `chrome.storage.session`.
  No hay servidores, cuentas, telemetría, analítica ni IA externa.
- **Voz**: se prefiere una voz local. Si solo hay voces en la nube, las instrucciones propias pueden leerse con ellas, pero el **texto de las páginas
  no se envía** salvo que la persona active «Leer textos de páginas con la voz de internet».
- **Nunca se leen** contraseñas, códigos de un solo uso ni campos de tarjeta (`autocomplete` `cc-*`, `one-time-code`, `*-password`).
- **Clics**: el estabilizador nunca redirige hacia acciones sensibles (pagar, comprar, eliminar, enviar, confirmar, cerrar sesión) ni hacia campos.
  Si hay dos botones igual de cerca, no elige ninguno.
- **Confirmación (F26)**: el clic real sobre un botón sensible se detiene y se pregunta. Con «Sí», el botón queda marcado 20 s y la acción
  la hace la persona con un nuevo clic real. La extensión no ejecuta clics sintéticos sobre botones sensibles ni rellena formularios.
- **Asistente guía (tiendas)**: lee la página dentro del computador para encontrar botones; no envía nada a ningún servidor.
  Solo **marca y explica**: nunca hace clic, nunca escribe, nunca paga. La única acción directa es «Volver a la página anterior»
  (lo mismo que la flecha del navegador).
- **Preguntar hablando**: apagado por defecto. El reconocimiento de voz de Chrome **envía el audio a Google**. Por eso se activa solo
  después de que la persona lo autoriza con ese aviso, ya sea en el asistente o en «Más ajustes». Luego el navegador pide el permiso de micrófono
  a nombre de la tienda. Vista Clara no guarda el audio ni el texto.
- **Aviso de vueltas**: guarda las últimas 30 rutas visitadas (sin el dominio) en el `sessionStorage` de la tienda, con las claves
  `vc_ruta` y `vc_aviso`. Se borran al cerrar la pestaña y solo se usan para ofrecer «¿Le ayudo a ubicarse?».
- **Mensajes internos**: el service worker solo acepta mensajes de la propia extensión y de una lista cerrada de tipos.
- **Páginas de práctica**: datos ficticios; no hay checkout ni captura de credenciales.
- **Sin afirmaciones clínicas**: el detector de temblor solo enciende la ayuda con el mouse; no diagnostica.
- **Aprender**: abre `https://teclea-plus.vercel.app/` (sitio externo del equipo) en una pestaña nueva. Vista Clara no le
  envía datos: solo abre la dirección.
