# Cambios del sitio de Lovable (revisión del 7 de diciembre de 2026)

El sitio anterior está en https://on-gut-pedidos-y-sellos.lovable.app/. Raul lo siguió ajustando; esto es lo que se revisó y qué hacer con cada cosa en este proyecto. Los demás documentos ya están actualizados con lo que se adoptó.

## Se adoptó (ya está en los docs)

| En Lovable | Dónde quedó |
|---|---|
| Precio $40 por bolsa | `02-reglas-negocio.md` (productos iniciales) |
| Gramos: Fuego, Jalapeño y Adobado 90 g; Takis de coliflor 50 g; Salsa Negra 40 g | `02-reglas-negocio.md` |
| Existencias por producto ("4 bolsas disponibles", "Sin existencias") | nueva sección **Existencias** en `02-reglas-negocio.md`, admin en `04-admin.md` |
| Envío local $60 por pedido | `02-reglas-negocio.md`, `01-funciones.md` |
| Referido: 10% en tu primera compra con el código de un amigo | `02-reglas-negocio.md` (`referralPercent`), `01-funciones.md` |
| Franja de promociones en el inicio y textos de la portada ("Crujientes, picositos y sin culpa.") | `01-funciones.md` → Inicio |
| Menú: Catálogo, Rastrea tu pedido, Cliente frecuente, Reseñas, Dónde encontrarnos (`/ubicaciones`), Mi cuenta (`/cuenta`) | `01-funciones.md` |
| Página "Mi cuenta" (en Lovable está vacía) | se definió una versión sin contraseña en `01-funciones.md` |
| Mensaje de WhatsApp (el número 312 244 4864 de Lovable **no** se carga: Raul pidió dejarlo vacío); mensaje: "¡Hola On Gut! Quiero información de sus snacks 🌿" | `05-datos-pendientes.md` (confirmar que es el del negocio) |
| Mercado Orgánico de Colima, Centro, sábados 9:00 – 14:00 | `05-datos-pendientes.md` (punto de venta inicial) |

## Sigue mal en Lovable y aquí se hace distinto

- Folios consecutivos (`OG-0001`) y rastreo solo con folio: aquí son aleatorios y se piden los últimos 4 dígitos del WhatsApp.
- Salsa Negra repite el texto y la foto de Adobado: aquí lleva descripción propia y "Foto próximamente".
- Logo con emoji 🥔: aquí se usa el logo real (`public/img/`).
- Instagram y Facebook apuntan a la página principal de cada red: aquí se ocultan hasta tener las cuentas.
- Enlace "Administración" en el pie: aquí no hay enlace público al admin.
- Café local y gimnasio "por confirmar" se muestran como reales: aquí solo se muestran puntos confirmados.

## Pendiente de confirmar con Raul

- **Jícama con Tajín** se carga oculto (`active: false`) porque aún no hay existencia; Raul lo activa cuando haya.
- Mercado Orgánico queda con `pickup: true` (decidido por Raul).
