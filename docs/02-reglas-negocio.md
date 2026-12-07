# Reglas del negocio

Implementa todo esto en `lib/logic.js` como funciones puras que reciben el estado de la base (`db`) y escribe pruebas en `test/logic.test.js` para cada regla marcada con ✅.

## Productos

Campos: `id` (slug), `name`, `kind` ("Chips de jícama" o "Takis de coliflor"), `description`, `grams` (puede ser `null`), `price`, `stock` (bolsas disponibles, entero ≥ 0), `image` (ruta o `null`), `active`, `soldOut` (agotado manual), `order`.

Productos iniciales (`lib/seed.js`), todos a **$40** (precio actual en el sitio de Lovable, diciembre 2026). Gramos y existencias iniciales tomados también de Lovable:

| id | Nombre | Tipo | Gramos | Existencia inicial | Foto |
|---|---|---|---|---|---|
| jicama-fuego | Jícama Sabor Fuego | Chips de jícama | 90 | 4 | /img/productos/jicama-fuego.jpg |
| jicama-tajin | Jícama con Tajín | Chips de jícama | 90 | 0 | /img/productos/jicama-tajin.jpg — **`active: false` (oculto)**: aún no hay existencia; Raul lo activa desde el admin cuando haya producto |
| jicama-jalapeno | Jícama Jalapeño | Chips de jícama | 90 | 8 | /img/productos/jicama-jalapeno.jpg |
| jicama-adobado | Jícama Adobada | Chips de jícama | 90 | 8 | /img/productos/jicama-adobado.jpg |
| jicama-salsa-negra | Jícama Salsa Negra | Chips de jícama | 40 | 0 (agotado) | **sin foto (null)** |
| takis-coliflor-fuego | Takis de Coliflor Fuego | Takis de coliflor | 50 | 8 | /img/productos/takis-coliflor-fuego.jpg |

Escribe una descripción **distinta** para cada sabor (1 o 2 frases, tono antojable). En el sitio anterior Salsa Negra repetía el texto y la foto de Adobado: no repetir.

## Pedido y precios

- `POST /api/quote` recibe `{ items: [{productId, qty}], phone, referralCode, delivery: "domicilio"|"punto" }` y devuelve el desglose. `POST /api/orders` usa **la misma función** para el total.
- Ignora productos inexistentes o inactivos; cantidad entera de 1 a 50. Un producto agotado (`stock` 0 o `soldOut`) da error claro, y pedir más bolsas de las que hay da "Solo quedan N bolsas de NOMBRE". ✅

## Existencias

- Al **crear** el pedido se descuenta `stock` de cada producto (así no se venden bolsas que no hay mientras esperan la transferencia). ✅
- Al **cancelar o borrar** un pedido se regresan las bolsas a `stock`. ✅
- Cuando `stock` llega a 0 el producto se muestra "Agotado" solo, sin que la dueña haga nada. ✅
- En el admin la dueña ajusta la existencia (por ejemplo, cuando le llega producto del proveedor).
- Envío: `settings.shippingCost` (inicial $60) a domicilio; $0 al recoger en punto de venta. ✅
- Total = subtotal − bolsas gratis − descuento de referido + envío (nunca negativo). ✅
- Datos obligatorios: nombre; WhatsApp mexicano de 10 dígitos (acepta que escriban 52, +52, 521, espacios o guiones y normaliza a 10 dígitos); dirección y colonia si es a domicilio; punto de venta confirmado si es recoger. ✅

## Folios

- Formato `OG-` + 5 caracteres al azar de `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (sin 0/O ni 1/I) usando `crypto.randomInt`. Único. ✅
- Al buscar, normaliza: mayúsculas, quita espacios y guiones, acepta con o sin "OG". (`og x7k2p` → `OG-X7K2P`). ✅
- Rastrear exige folio **y** últimos 4 dígitos del WhatsApp; si no coinciden, el mismo error genérico que si no existe. ✅

## Estados del pedido

`recibido` (esperando pago) → `pagado` → `preparando` → `en_camino` → `entregado`; y `cancelado`.
Guarda un historial `[{status, at}]`. Un pedido cancelado no se puede reactivar. ✅

## Cliente frecuente: compra 5, la 6ª gratis

- El cliente se identifica por su WhatsApp normalizado. Registro: `{ phone, name, stamps, freeCredits, referralCode, referralRewards: {"AAAA-MM": n}, totalBags }`.
- Cuentan **bolsas pagadas**, no pedidos (un pedido de 3 bolsas suma 3 sellos). Las bolsas que fueron gratis no suman. ✅
- Los sellos se suman **la primera vez** que el pedido pasa a un estado pagado (`pagado`, `preparando`, `en_camino` o `entregado`), nunca dos veces. ✅
- Cada 5 sellos (`settings.loyaltyBags`) → +1 bolsa gratis (`freeCredits`) y los sellos sobrantes se conservan (7 sellos = 1 bolsa gratis + 2 sellos). ✅
- Al hacer un pedido, las bolsas gratis disponibles **se aplican solas**: se descuentan las bolsas **más baratas** del carrito, hasta el número de bolsas en el carrito. Se apartan al crear el pedido. ✅
- Si el pedido se cancela o se borra: se devuelven las bolsas gratis apartadas y, si ya había sumado sellos, se restan. Si se regresa de pagado a recibido, se restan los sellos. ✅
- Dejar una reseña suma **1 sello**. ✅

## Referidos: tu amigo ahorra y tú ganas

- Cada cliente recibe un código después de su **primer pedido pagado**: nombre de pila sin acentos, en mayúsculas, máximo 6 letras + guion + 2 dígitos (`ANA-12`, `RAUL-47`). Único. ✅
- El amigo que lo usa recibe `settings.referralPercent` (**10%**) de descuento sobre el subtotal de productos (sin envío, después de bolsas gratis, redondeado a pesos), **solo si es cliente nuevo** (ese WhatsApp no tiene pedidos que no estén cancelados) y no puede usar su propio código. ✅
- Quien recomendó gana **1 bolsa gratis** cuando el pedido del amigo pasa a pagado, máximo `settings.referralMonthlyCap` (5) por mes calendario. ✅
- Si ese pedido se cancela después, se retira la bolsa ganada. ✅
- Mensajes de error del código: "Ese código no existe", "No puedes usar tu propio código", "El código de amigo es solo para tu primer pedido".

## Reseñas

- Solo de pedidos **entregados**, una por pedido, validando folio + últimos 4 dígitos. ✅
- Campos: estrellas 1–5, sabor, comentario, "qué mejorarías" (**privado**, solo admin), permiso de publicar, nombre a mostrar (si está vacío, nombre de pila del pedido).
- Entran como `pendiente`. Se muestran en el sitio solo si están `aprobada` **y** el cliente dio permiso. ✅

## Comisión (para el resumen del admin)

Raul cobra un porcentaje de las ventas en línea (`settings.commissionPercent`, inicial 10). Ventas del mes = suma de `total − envío` de los pedidos que se pagaron en ese mes y no están cancelados. Se muestra solo en el admin; con 0% se oculta. ✅

## Ajustes (`settings`)

`businessName`, `tagline`, `whatsapp` (con lada 52, solo dígitos), `instagram`, `facebook` (URLs completas), `bankName`, `bankHolder`, `bankClabe` (18 dígitos), `bankCard` (16 dígitos, opcional), `shippingCost`, `deliveryZone` ("Colima y Villa de Álvarez"), `deliveryDays`, `referralPercent` (10), `loyaltyBags`, `referralMonthlyCap`, `commissionPercent`, `siteUrl` (dirección pública del sitio para links de reseña y `og:image`).
Los campos de WhatsApp, redes y banco empiezan **vacíos** (ver `05-datos-pendientes.md`).
