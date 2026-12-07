# Datos reales que faltan

Estos datos **no los tenemos todavía**. No los inventes: deja el campo vacío en `lib/seed.js` y que el sitio se adapte (ocultar el botón o mostrar un texto alternativo). La dueña los llena desde **Admin → Ajustes**; también se pueden poner en `lib/seed.js` antes del primer arranque.

| Dato | Dónde se usa | Si falta |
|---|---|---|
| Número de WhatsApp del negocio (10 dígitos). **Se deja vacío** en `lib/seed.js` (decisión de Raul); Lovable usa 312 244 4864 pero no se carga hasta que Raul lo pida | botón flotante, enviar comprobante, pie | se ocultan los botones; en confirmación: "Te contactaremos por WhatsApp" |
| Instagram (URL del perfil, ej. `https://instagram.com/ongut.colima`). En Lovable sigue apuntando a instagram.com sin cuenta | pie | se oculta el ícono |
| Facebook (URL) | pie | se oculta el ícono |
| Banco, titular y CLABE (y tarjeta, opcional) | confirmación y rastreo | "Te enviaremos los datos para pagar por WhatsApp" |
| Precio, gramos y existencias | catálogo | se usan los de Lovable ($40; 90 g, 50 g y 40 g); la dueña los ajusta en el admin |
| **Jícama con Tajín**: no hay existencia aún | catálogo | se carga oculto (`active: false`, existencia 0); Raul lo activa en el admin cuando haya producto |
| Texto y foto real de **Salsa Negra** (en Lovable sigue con el texto y la foto de Adobado) | catálogo | descripción propia + "Foto próximamente" |
| Puntos de venta. En `lib/seed.js` va **Mercado Orgánico de Colima** (Centro, Colima; sábados 9:00 – 14:00; `confirmed: true`, `pickup: true` (Raul confirmó que se puede recoger ahí)). También "Café local" (Col. Jardines de Vista Hermosa, lun a sáb 8:00 – 20:00) y "Gimnasio aliado" (Villa de Álvarez, lun a vie 6:00 – 22:00) con `confirmed: false`, que no se muestran hasta tener nombre y dirección reales | puntos de venta, recoger pedido | "Muy pronto anunciaremos dónde encontrarnos" y no aparece la opción de recoger |
| Dominio público (ej. `https://ongut.mx`) | links de reseña, vista previa al compartir | se usa la dirección desde donde se abre |

Cuando Raul te dé alguno de estos datos, ponlo en `lib/seed.js` (para instalaciones nuevas) **y** dile cómo cargarlo en Ajustes si ya existe `data/db.json`.
