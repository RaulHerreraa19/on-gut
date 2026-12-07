# Prompts para construir On Gut con Claude Code

Pega un prompt a la vez en Claude Code, dentro de esta carpeta. Espera a que termine, prueba lo que te diga y luego pasa al siguiente. Si algo no te gusta, díselo con tus palabras antes de avanzar.

Atajo: cada paso también está como comando. En Claude Code escribe `/paso-1`, `/paso-2`, etc. (están en `.claude/commands/`).

---

## Paso 0 · Leer y planear (no escribe código)

```
Lee CLAUDE.md y todos los archivos de docs/. Mira las imágenes de public/img/ y de marca-original/.
No escribas código todavía. Dime en pocas líneas: qué entendiste del negocio, qué vas a construir en
cada paso de PROMPTS.md, y cualquier duda o contradicción que encuentres en los documentos.
```

## Paso 1 · Base del proyecto

```
Haz el paso 1: crea la base del proyecto según CLAUDE.md.
- package.json con los scripts start, dev y test; Express 5 como única dependencia; engines node >=20.12.
- server.js que cargue .env (y lo cree con una contraseña aleatoria si no existe), sirva public/ y
  responda index.html para las rutas del sitio; imprime al arrancar la dirección local, la de la red Wi-Fi y la del admin.
- lib/db.js (data/db.json con escritura atómica, respaldo diario en data/respaldos/ conservando 30, carpeta data/uploads/).
- lib/seed.js con los productos y ajustes de docs/02-reglas-negocio.md (datos de contacto y banco vacíos).
- .gitignore (node_modules, data, .env) y .env.example. Inicializa git y haz el primer commit.
- Una página index.html provisional que diga "On Gut" para comprobar que arranca.
Corre npm install y npm start y dime cómo lo abro.
```

## Paso 2 · Reglas del negocio y pruebas

```
Haz el paso 2: implementa lib/logic.js con todas las reglas de docs/02-reglas-negocio.md
(cotizar, folios, normalizar teléfono y folio, crear pedido, cambiar estado, sellos de cliente frecuente,
bolsas gratis, referidos, existencias, reseñas, resumen de comisión). Funciones puras que reciben el estado de la base.
Escribe test/logic.test.js con node:test cubriendo cada regla marcada con ✅, incluidos los casos de
cancelar, regresar a recibido y el tope mensual de referidos. Corre npm test hasta que todo pase y
dime qué casos cubriste.
```

## Paso 3 · API

```
Haz el paso 3: agrega a server.js la API pública y la de administración.
Pública: GET /api/catalog, POST /api/quote, POST /api/orders, POST /api/orders/track (folio + last4),
POST /api/loyalty, GET y POST /api/reviews. Limita intentos por IP como dice CLAUDE.md.
Admin (lib/auth.js según docs/04-admin.md): login/logout con cookie firmada y bloqueo por intentos,
resumen, pedidos (listar, cambiar estado, notas, borrar, CSV), productos y puntos de venta (CRUD),
subir foto, reseñas, clientes y ajustes. Los errores de usuario regresan { error: "mensaje en español" }.
Prueba los endpoints con curl o con un script y enséñame un ejemplo de pedido creado y rastreado.
```

## Paso 4 · Diseño y catálogo

```
Haz el paso 4: construye el sitio público con el diseño de docs/03-diseno.md.
public/styles.css con las variables de color y tipografía, encabezado con menú móvil que marque la
página actual, pie de página con logo y redes (solo si están configuradas), inicio con portada corta y
catálogo en 2 columnas en celular, detalle de producto, "Cómo pedir", reseñas destacadas, carrito en
localStorage, barra fija "Ver carrito" y botón flotante de WhatsApp que no tape nada (ver docs/01-funciones.md).
Salsa Negra sin foto usa el estado "Foto próximamente" con la mascota.
Revisa el resultado en 390 px y en 1280 px de ancho (con Playwright si lo tienes) y corrige lo que se vea mal.
```

## Paso 5 · Carrito, checkout y confirmación

```
Haz el paso 5: la página /carrito y la confirmación /pedido/FOLIO como dice docs/01-funciones.md.
Entrega a domicilio o recoger en punto, datos del cliente recordados en localStorage, código de amigo
validado al escribir, resumen que se recalcula con /api/quote, confirmar pedido, pantalla de folio con
datos de transferencia, botones de copiar y botón de WhatsApp con el mensaje armado.
Haz un pedido de prueba completo en celular (390 px) y enséñame capturas.
```

## Paso 6 · Rastreo, cliente frecuente, reseñas y puntos de venta

```
Haz el paso 6: las páginas /rastrear, /cliente-frecuente, /resenas, /ubicaciones y /cuenta y la 404,
siguiendo docs/01-funciones.md. Línea de tiempo del pedido, tarjeta de sellos con el ícono de jícama,
código de amigo con compartir por WhatsApp, formulario de reseña con estrellas accesibles
("1 estrella", "2 estrellas"), y pedidos recientes guardados en el navegador.
Prueba cada página en celular.
```

## Paso 7 · Panel de administración

```
Haz el paso 7: el panel /admin completo según docs/04-admin.md, pensado para usarse desde el celular.
Login, resumen con aviso "Falta configurar", pedidos con filtros y cambio de estado en dos toques,
mensajes de WhatsApp por estado, CSV, productos con subida de foto (reducida en el navegador),
puntos de venta, reseñas, clientes con ajuste manual de sellos y ajustes.
Después haz el flujo completo de docs/06-pruebas.md (sección "Flujo completo") y dime qué pasó en cada punto.
```

## Paso 8 · Revisión final

```
Haz el paso 8: revisión final.
1. Recorre toda la lista de docs/06-pruebas.md y corrige lo que falle.
2. Revisa seguridad: datos de usuario escapados, rutas de admin protegidas, límites de intentos, validaciones del servidor.
3. Revisa accesibilidad básica: contraste, etiquetas en formularios, foco visible, textos alternativos.
4. Escribe README.md en español para alguien que no programa: requisitos, cómo instalar, cómo arrancar,
   cómo entrar al admin, cómo respaldar (copiar la carpeta data/), cómo abrirlo desde el celular en la misma red.
5. Haz commit y dame un resumen corto de lo que quedó y lo que falta (datos reales pendientes).
```

---

## Prompts útiles después

**Cargar datos reales**
```
El WhatsApp del negocio es 312XXXXXXX, el Instagram es https://instagram.com/XXXX,
el banco es XXXX, titular XXXX, CLABE XXXXXXXXXXXXXXXXXX. Ponlos en lib/seed.js y,
como ya existe data/db.json, actualízalos también ahí (o dime cómo hacerlo desde Ajustes).
```

**Agregar un sabor**
```
Agrega el sabor "NOMBRE" (chips de jícama, $PRECIO, GRAMOS g) con esta descripción: "...".
La foto está en marca-original/ARCHIVO.jpg: recórtala a 800×600 y guárdala en public/img/productos/.
```

**Ver cómo se ve en mi celular**
```
Arranca el servidor y dime la dirección para abrirlo desde mi celular en la misma red Wi-Fi.
Si Windows bloquea la conexión, dime cómo permitirla en el firewall.
```

**Publicarlo en internet (cuando esté listo)**
```
Quiero publicar el sitio en internet con un dominio propio y que los pedidos se guarden aunque
reinicie. Compárame 2 o 3 opciones baratas para este proyecto (Node + archivo JSON), recomiéndame una
y dime paso a paso qué tengo que hacer yo. No publiques nada sin preguntarme.
```
