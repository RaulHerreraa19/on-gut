# Panel de administración (`/admin`)

Lo usa la dueña desde su celular, varias veces al día. Prioridad: ver pedidos nuevos y cambiar su estado en dos toques.

## Acceso

- `/admin` muestra login con el logo y un campo de contraseña. La contraseña está en `.env` (`ADMIN_PASSWORD`) y se valida **en el servidor**.
- Sesión con cookie `httpOnly`, `SameSite=Strict`, firmada con HMAC, válida 12 horas. Cambiar la contraseña en `.env` cierra todas las sesiones.
- 5 intentos fallidos desde la misma IP → bloqueo de 15 minutos.
- Todas las rutas `/api/admin/*` (menos login) exigen sesión.
- Botón "Cerrar sesión".

## Secciones (pestañas; en celular, barra de pestañas abajo o menú arriba)

### 1. Inicio / resumen
- Aviso amarillo **"Falta configurar"** con lo que no se ha llenado: WhatsApp, CLABE o tarjeta, titular, Instagram, foto de algún producto activo. Cada punto lleva a Ajustes o Productos.
- Contadores por estado (Recibido, Pagado, En preparación, En camino).
- Ventas del mes (sin envío), número de pedidos pagados y, si `commissionPercent > 0`, "Comisión X%: $Y".
- Reseñas pendientes de aprobar.

### 2. Pedidos
- Lista de tarjetas, más nuevos primero, con filtro por estado (chips). Cada tarjeta: folio, fecha y hora, nombre, total, estado, tipo de entrega.
- Al abrir una: productos, desglose, dirección y colonia (o punto de venta), notas, WhatsApp, código de referido usado, bolsas gratis usadas, historial de estados, notas internas (editable).
- Selector de estado grande. Al cambiar a **Pagado** se suman sellos/referidos (lo hace el servidor). Confirmar antes de **Cancelar** o **Borrar**.
- Botón **"Escribir por WhatsApp"** con mensaje según el estado:
  - recibido: "Hola NOMBRE, recibimos tu pedido FOLIO por $TOTAL. Te comparto los datos para la transferencia: …"
  - pagado: "¡Gracias NOMBRE! Confirmamos tu pago del pedido FOLIO. Te avisamos cuando vaya en camino."
  - en_camino: "Tu pedido FOLIO de On Gut va en camino 🚚"
  - entregado: "¡Gracias por tu compra! ¿Nos regalas tu opinión? SITIO/resenas?folio=FOLIO"
- Botón "Descargar CSV" con todos los pedidos (para Excel o Google Sheets; con BOM UTF-8 para que salgan bien los acentos).

### 3. Productos
- Lista con foto, nombre, precio, **existencia** (con botones − / + y campo para escribir la cantidad cuando llega producto), activo/agotado (interruptores rápidos). Resaltar los que tienen 3 bolsas o menos.
- Formulario: nombre, tipo, descripción, gramos, precio, existencia, orden, activo, agotado y **foto**.
- Subir foto: el navegador la reduce con `<canvas>` a máximo 1200 px de lado, JPEG calidad 0.85, y la manda como data URL a `POST /api/admin/upload`, que la guarda en `data/uploads/` y devuelve `/uploads/archivo.jpg`. Aceptar solo JPG/PNG/WEBP de hasta 5 MB.
- Agregar y borrar productos (confirmar antes de borrar).

### 4. Dónde encontrarnos (puntos de venta)
- Nombre, dirección, horario, link de Google Maps (solo `https://`), "Confirmado" (solo los confirmados aparecen en el sitio) y "Se puede recoger pedido aquí".

### 5. Reseñas
- Pendientes primero. Muestra estrellas, sabor, comentario, **qué mejorarías** (privado) y si dio permiso de publicar.
- Botones Aprobar / Rechazar / Borrar. Avisar si la reseña no dio permiso de publicar (aunque se apruebe no saldrá en el sitio).

### 6. Clientes
- Lista: nombre, WhatsApp, bolsas compradas, sellos, bolsas gratis, código de amigo, número de pedidos. Búsqueda por nombre o número.
- Ajuste manual de sellos y bolsas gratis (para compras hechas en persona o por WhatsApp).

### 7. Ajustes
Todos los campos de `settings` descritos en `02-reglas-negocio.md`, agrupados: Contacto y redes · Datos para transferencia · Entregas · Programas (cliente frecuente, referidos) · Comisión · Dirección del sitio. El WhatsApp se puede escribir a 10 dígitos y se guarda con 52 al inicio.
