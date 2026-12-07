# Funciones del sitio público

Todas las páginas comparten encabezado, pie, botón flotante de WhatsApp y barra de carrito. Rutas con History API; cualquier ruta desconocida muestra una página 404 en español con botón "Volver a los sabores".

## Encabezado y navegación

- Izquierda: ícono de jícama (`/img/jicama-icono.png`) + "On Gut" en la fuente serif. Lleva al inicio.
- Menú (mismos nombres que ya usaba el sitio de Lovable, que la dueña ya conoce): Catálogo (`/`), Rastrea tu pedido (`/rastrear`), Cliente frecuente (`/cliente-frecuente`), Reseñas (`/resenas`), Dónde encontrarnos (`/ubicaciones`), Mi cuenta (`/cuenta`).
- En celular el menú se abre con un botón de hamburguesa y **marca la página actual** (`aria-current="page"`).
- Ícono de carrito con contador de bolsas.
- **No** hay enlace al admin en ninguna parte del sitio público.

## Inicio y catálogo (`/`)

1. **Portada corta**: mascota con bolsa (`/img/mascota-snack.png`), etiqueta "100% natural · Hecho en Colima", título "Alimenta tu bienestar, *un snack a la vez.*" (la segunda parte en cursiva), texto "Chips de jícama y takis de coliflor deshidratados. Crujientes, picositos y sin culpa." y botones "Ver catálogo" (ancla `#catalogo`) y "Cliente frecuente".
   Debajo, una franja de 3 beneficios (en celular, carrusel horizontal o 3 renglones compactos): "Envío local en Colima · $60 por pedido" (toma el costo de ajustes), "Compra 5, la 6ª gratis · Junta sellos con tu WhatsApp", "10% en tu primera compra · Con el código de un amigo". En celular la portada no debe pasar de ~55% de la pantalla: **los sabores tienen que asomarse sin hacer scroll**.
2. **Catálogo** (`id="catalogo"`, subtítulo "Elige tus favoritos y arma tu pedido."): tarjetas de producto. En celular **2 columnas**; en tablet 3; en escritorio 3 o 4. Cada tarjeta: foto 4:3, tipo (Chips de jícama / Takis de coliflor), nombre, "Bolsa 90 g" (si hay gramos), precio, existencias ("Quedan 4" solo cuando quedan 5 o menos; no mostrar el número cuando hay muchas), botón "Agregar". No dejar agregar más bolsas de las que hay en existencia. Si el producto ya está en el carrito, el botón se convierte en selector `− cantidad +`. Producto agotado (existencia 0 o marcado agotado): botón deshabilitado con "Agotado" y la tarjeta al final de la lista. Producto sin foto: mostrar la mascota sobre fondo crema con el texto "Foto próximamente" (nunca repetir la foto de otro sabor).
3. Al tocar la tarjeta (no el botón) se abre un detalle (modal u hoja inferior) con la descripción completa.
4. **Cómo pedir**: 3 pasos con íconos: Arma tu pedido → Transfiere y manda tu comprobante por WhatsApp → Te lo llevamos.
5. **Reseñas destacadas**: hasta 3 reseñas aprobadas y el promedio. Si no hay, se oculta la sección.
6. **Cliente frecuente y referidos**: bloque corto que lleva a `/cliente-frecuente`.

## Barra de carrito y botón de WhatsApp

- Cuando el carrito tiene productos aparece una **barra fija abajo**: "Ver carrito · N bolsas · $total" (total aproximado = suma de productos). Se oculta en `/carrito` y `/pedido/...`.
- Botón flotante verde de WhatsApp: Abrir `https://wa.me/<numero>?text=¡Hola On Gut! Quiero información de sus snacks 🌿`. Va **arriba de la barra de carrito** cuando ésta se ve, y **se oculta en `/carrito` y `/pedido/...`** para no tapar el formulario. Si no hay número configurado, no se muestra.
- El carrito se guarda en `localStorage` (envuelto en try/catch).

## Carrito y checkout (`/carrito`)

Una sola página, de arriba abajo:

1. **Productos**: foto pequeña, nombre, precio, selector de cantidad, quitar. Carrito vacío: mascota + "Tu carrito está vacío" + botón a sabores.
2. **Entrega**: dos opciones grandes tipo tarjeta:
   - "Entrega a domicilio ($60)" (costo desde ajustes) → pide **Dirección** (calle y número) y **Colonia**. Mostrar la zona de entrega (ajustes).
   - "Recoger en un punto de venta (sin costo)" → selector de puntos confirmados que acepten recoger. Si no hay ninguno, esta opción no aparece.
3. **Tus datos**: Nombre, WhatsApp (10 dígitos, `inputmode="numeric"`), Notas para el repartidor (opcional). Usa `autocomplete="name"`, `"tel-national"`, `"street-address"`. Recordar nombre, WhatsApp y dirección en `localStorage` para la siguiente compra.
4. **Código de amigo** (opcional): se valida al escribirlo (con pausa de ~400 ms) y muestra el resultado debajo (verde si aplica, rojo con el motivo si no).
5. **Resumen** (se recalcula con `POST /api/quote` cada vez que cambia algo):
   - Subtotal
   - Bolsas gratis (si el WhatsApp tiene bolsas acumuladas: "Tienes N bolsa(s) gratis, ya descontada(s)")
   - Descuento por código de amigo
   - Envío
   - **Total**
6. Botón "Confirmar pedido". Deshabilitado mientras se envía. Errores del servidor se muestran arriba del botón.
7. Nota: "Pagas por transferencia después de confirmar. Te damos los datos en la siguiente pantalla."

## Confirmación (`/pedido/OG-XXXXX`)

- Mascota con "¡Gracias por tu pedido!" (estilo de `marca-original/gracias-por-tu-compra.jpg`).
- **Folio grande** con botón "Copiar".
- Total a pagar.
- **Datos para transferir**: banco, titular, CLABE (con botón Copiar), tarjeta si existe, y "Concepto: tu folio". Si faltan datos bancarios: "Te enviaremos los datos para pagar por WhatsApp."
- Botón grande **"Enviar comprobante por WhatsApp"** con mensaje armado:
  `Hola, hice el pedido OG-XXXXX por $TOTAL. Te envío mi comprobante de pago.` + lista de productos.
- Aviso: "Guarda tu folio. Para rastrear tu pedido te pediremos también los últimos 4 dígitos de tu WhatsApp." con botón a `/rastrear?folio=...`.
- La página obtiene el pedido con folio + últimos 4 dígitos que el navegador guardó al crear el pedido. Si se abre en otro dispositivo, muestra el formulario de rastreo.
- Vacía el carrito al confirmar.

## Rastrear pedido (`/rastrear`)

- Formulario: Folio (acepta minúsculas, con o sin guion) + últimos 4 dígitos del WhatsApp. Acepta `?folio=` para prellenar.
- Resultado: fecha, productos y cantidades, desglose y total, y una **línea de tiempo**: Recibido → Pago confirmado → En preparación → En camino → Entregado (con fecha y hora de cada paso alcanzado). Cancelado se muestra aparte, en rojo suave.
- Si está en "Recibido": muestra los datos de transferencia y el botón de enviar comprobante.
- Si está "Entregado" y no tiene reseña: botón "Deja tu reseña".
- Error claro y genérico si no coincide ("No encontramos un pedido con ese folio y esos 4 dígitos").
- Guardar en `localStorage` los últimos pedidos hechos desde ese navegador y mostrarlos como accesos rápidos ("Tus pedidos recientes").

## Cliente frecuente (`/cliente-frecuente`)

- Explica los dos programas con lenguaje simple (ver `02-reglas-negocio.md`):
  - "Compra 5 bolsas y la 6ª es gratis."
  - "Comparte tu código: tu amigo tiene 10% de descuento en su primera compra y tú ganas una bolsa gratis."
- Consulta por WhatsApp: muestra una **tarjeta de sellos** con 5 círculos (llenos con el ícono de jícama los que lleva), "Llevas N de 5", bolsas gratis disponibles y su código de amigo con botones "Copiar" y "Compartir por WhatsApp" (mensaje: `Prueba On Gut, chips de jícama y takis de coliflor. Usa mi código CODIGO y te descuentan 10% en tu primera compra: <url del sitio>`).
- Si no tiene compras: "Aún no tienes compras con este número. Tu código aparece después de tu primer pedido pagado."

## Reseñas (`/resenas`)

- Promedio con estrellas y número de reseñas; lista de reseñas aprobadas (nombre de pila, estrellas, sabor, comentario, fecha). Gramática correcta: "1 estrella", "2 estrellas".
- Formulario para dejar reseña: Folio + últimos 4 dígitos (se prellena con `?folio=`), estrellas 1 a 5 (botones grandes y accesibles), sabor que probó (selector con los productos), comentario, "¿Qué mejorarías?" (aclarar que es privado), casilla "Acepto que mi reseña se publique en la página y en Instagram", nombre a mostrar (opcional).
- Mensaje al enviar: "¡Gracias! Tu reseña se publicará cuando la revisemos. Sumaste 1 bolsa a tu tarjeta de cliente frecuente."

## Dónde encontrarnos (`/ubicaciones`)

Intro: "Además de pedir en línea con envío local, nos encuentras en:"

- Tarjetas con nombre, dirección, horario y botón "Cómo llegar" (Google Maps) si hay link. Indicar si se puede recoger pedido ahí.
- Solo puntos **confirmados**. Si no hay ninguno: "Muy pronto anunciaremos dónde encontrarnos. Mientras, pide a domicilio."

## Mi cuenta (`/cuenta`)

En Lovable esta página existe en el menú pero está vacía. Aquí se hace simple, **sin contraseña ni registro**:

- **Mis datos en este celular**: nombre, WhatsApp, dirección y colonia que se guardaron al comprar (de `localStorage`). Se pueden editar o borrar ("Olvidar mis datos en este dispositivo").
- **Mis pedidos recientes**: los folios hechos desde este navegador, con su estado (consulta `/api/orders/track` con folio + últimos 4 dígitos guardados) y botón a rastrear.
- **Mi tarjeta de sellos**: el mismo bloque de `/cliente-frecuente`, ya consultado con el WhatsApp guardado.
- Si no hay nada guardado: "Aquí verás tus pedidos y tu tarjeta de sellos después de tu primera compra." y botón al catálogo.

Nunca muestres datos de otra persona: todo sale del navegador o de la consulta por folio + 4 dígitos.

## Pie de página

Logo completo (`/img/logo.png`), lema, enlaces de las secciones, íconos de Instagram, Facebook y WhatsApp **solo si están configurados** (enlazando a las cuentas reales), "Hecho en Colima".

## SEO y compartir

`<title>` y `description` en español, `og:image` absoluta con `/img/og-image.jpg` (el servidor sustituye el dominio), favicon y `apple-touch-icon` ya están en `public/img/`, `manifest.webmanifest` con `icono-192.png` y `icono-512.png`.
