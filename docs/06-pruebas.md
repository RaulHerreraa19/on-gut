# Lista de verificación

Antes de decir que un paso está terminado, revisa lo que aplique. Si tienes Playwright o un navegador disponible, pruébalo en 390×844 (celular) y 1280×800 (escritorio) y toma capturas.

## Automático
- [ ] `npm test` pasa (todas las reglas ✅ de `02-reglas-negocio.md` tienen prueba).
- [ ] `npm start` arranca sin errores en una carpeta recién clonada (sin `data/` ni `.env`) y crea ambos.

## Sitio público (en celular)
- [ ] Sin scroll horizontal en ninguna página.
- [ ] En el inicio se asoma la primera fila de sabores sin hacer scroll.
- [ ] Catálogo en 2 columnas; "Agregar" se vuelve `− 1 +`; el contador del carrito cambia.
- [ ] Aparece la barra "Ver carrito · N bolsas · $total"; el botón de WhatsApp queda arriba de ella y no tapa nada.
- [ ] En `/carrito` no aparecen ni la barra ni el botón de WhatsApp.
- [ ] Cambiar domicilio/recoger actualiza envío y total; el código de amigo se valida al escribirlo.
- [ ] Confirmar crea folio tipo `OG-X7K2P`, muestra datos de pago (o el texto alternativo) y el botón de WhatsApp arma bien el mensaje.
- [ ] Rastrear con folio + 4 dígitos funciona; con 4 dígitos equivocados da el error genérico; acepta minúsculas.
- [ ] Salsa Negra muestra "Foto próximamente" y su propia descripción.
- [ ] El menú móvil marca la página actual. La 404 está en español.
- [ ] No hay enlace al admin en el sitio público.

## Flujo completo (admin + cliente)
- [ ] Pedido de 3 bolsas → admin lo marca Pagado → en cliente frecuente el número muestra 3 de 5.
- [ ] Segundo pedido de 3 → Pagado → 1 bolsa gratis y 1 de 5. El siguiente pedido descuenta una bolsa sola.
- [ ] Cancelar un pedido devuelve las bolsas gratis apartadas y las existencias.
- [ ] Pedir 5 bolsas de Sabor Fuego (existencia 4) da "Solo quedan 4 bolsas"; al comprar las 4 se muestra Agotado.
- [ ] `/cuenta` muestra los pedidos y la tarjeta de sellos guardados en ese celular, y "Olvidar mis datos" los borra.
- [ ] El código de amigo del cliente da 10% a un número nuevo y una bolsa gratis al dueño del código cuando se paga.
- [ ] Pedido entregado → reseña → aparece en admin como pendiente → aprobada → se ve en `/resenas` (solo si dio permiso).
- [ ] Subir foto de producto desde el celular funciona y se ve en el catálogo.
- [ ] 5 contraseñas equivocadas bloquean el login 15 minutos.
- [ ] El CSV abre bien en Excel con acentos.
