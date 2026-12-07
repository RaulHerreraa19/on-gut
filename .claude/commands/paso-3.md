---
description: Paso 3 de On Gut: API
---

Haz el paso 3: agrega a server.js la API pública y la de administración.
Pública: GET /api/catalog, POST /api/quote, POST /api/orders, POST /api/orders/track (folio + last4),
POST /api/loyalty, GET y POST /api/reviews. Limita intentos por IP como dice CLAUDE.md.
Admin (lib/auth.js según docs/04-admin.md): login/logout con cookie firmada y bloqueo por intentos,
resumen, pedidos (listar, cambiar estado, notas, borrar, CSV), productos y puntos de venta (CRUD),
subir foto, reseñas, clientes y ajustes. Los errores de usuario regresan { error: "mensaje en español" }.
Prueba los endpoints con curl o con un script y enséñame un ejemplo de pedido creado y rastreado.
