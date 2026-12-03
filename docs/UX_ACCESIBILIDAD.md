# UX y accesibilidad

- **Lenguaje**: trato de usted, frases cortas, sin tecnicismos («Ayuda con el mouse», no «estabilizador»).
- **Tamaños**: botones de 48–72 px de alto, texto de 19–26 px en la interfaz propia, foco visible amarillo de 4 px.
- **Estado seleccionado** con borde grueso y ✓ (no solo color). Interruptores muestran «Sí/No» en texto.
- **Voz**: cada pantalla del asistente se lee; «Escuchar este mensaje» repite. Siempre hay «Detener lectura» visible mientras habla.
- **Salidas**: Volver, Cancelar (restaura lo anterior) y Escape en diálogos. «Desactivar» pide confirmación y deja todo como estaba.
- **Shadow DOM**: los estilos de la página no desarman la interfaz; la interfaz no cambia la página salvo lo pedido.
- **Movimiento reducido**: se respeta `prefers-reduced-motion` en el desplazamiento de la lectura continua.
- **Panel** a la derecha o a la izquierda; se minimiza en un botón grande «Vista Clara».
- **Sin colores ni contraste** (decisión F06): la página conserva su diseño; solo cambia tamaño, foco y marcas.
