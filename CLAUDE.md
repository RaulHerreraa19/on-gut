# On Gut: catálogo y pedidos en línea

Sitio web de **On Gut**, un negocio pequeño de Colima, México, que vende chips de jícama deshidratadas (varios sabores) y takis de coliflor deshidratados. El sitio es un catálogo con carrito: el cliente arma su pedido, recibe un folio, paga por transferencia (SPEI) y manda su comprobante por WhatsApp. No hay pasarela de pago.

La dueña administra todo desde su celular en `/admin`. Quien desarrolla y mantiene el sitio es Raul (no es programador de tiempo completo): explica en español claro lo que hagas y cómo probarlo.

## Documentos que debes leer

Antes de escribir código para una parte del sitio, lee el documento que le corresponde:

- `docs/01-funciones.md`: qué páginas existen y qué hace cada una.
- `docs/02-reglas-negocio.md`: precios, folios, cliente frecuente, referidos y reseñas. **Es la fuente de verdad** de cualquier cálculo.
- `docs/03-diseno.md`: marca, colores, tipografía, imágenes y reglas de diseño móvil.
- `docs/04-admin.md`: el panel de administración.
- `docs/05-datos-pendientes.md`: datos reales que todavía no tenemos (WhatsApp, CLABE, redes). Nunca los inventes.
- `docs/06-pruebas.md`: lista de verificación antes de dar algo por terminado.
- `docs/07-cambios-lovable.md`: qué cambió en el sitio de Lovable (versión anterior del sitio) y qué se adoptó.
- `PROMPTS.md`: el plan por pasos. Trabaja un paso a la vez.

Si un documento y una petición de Raul se contradicen, gana Raul, y actualiza el documento para que quede igual.

## Stack (no lo cambies sin preguntar)

- **Node.js 20.12 o más nuevo** con **Express 5**. Es la única dependencia de producción. Nada que necesite compilarse (nada de `better-sqlite3`, `sharp`, etc.), porque debe instalar igual en Windows y Mac.
- **Datos en un archivo JSON**: `data/db.json`, escrito de forma atómica (archivo temporal + `rename`). Un respaldo diario en `data/respaldos/` (conservar 30). Las fotos que se suben desde el admin van en `data/uploads/`. Toda la carpeta `data/` está en `.gitignore`.
- **Frontend sin build**: HTML, CSS y JavaScript plano (módulos ES) en `public/`. Sin React, sin Tailwind, sin bundler. Rutas con History API (`/carrito`, `/rastrear`…) y el servidor responde `index.html` para esas rutas.
- **Configuración** en `.env` (cargado con `process.loadEnvFile`): `PORT` y `ADMIN_PASSWORD`. Si no existe `.env` al arrancar, créalo con una contraseña aleatoria e imprímela en la consola.
- Tests con el runner nativo `node --test` para las reglas de negocio (sin dependencias extra).

Comandos:

```bash
npm install        # una vez
npm start          # arranca en http://localhost:3000
npm run dev        # arranca y reinicia solo al guardar (node --watch)
npm test           # pruebas de reglas de negocio
```

Al arrancar, imprime la dirección local, la dirección en la red Wi-Fi (para probar desde el celular) y la del admin.

## Estructura esperada

```
server.js              # Express: API + páginas
lib/db.js              # leer/guardar data/db.json y respaldos
lib/seed.js            # datos iniciales (productos, ajustes vacíos)
lib/logic.js           # reglas de negocio puras (cotizar, folios, sellos, referidos, reseñas)
lib/auth.js            # sesión del admin
public/index.html      # sitio público (una sola página con rutas)
public/app.js          # lógica del sitio público
public/styles.css      # estilos compartidos
public/admin.html      # panel de administración
public/admin.js
public/img/            # imágenes de marca y productos (ya preparadas, ver docs/03-diseno.md)
test/logic.test.js
data/                  # se crea solo; NO se sube a git
marca-original/        # imágenes originales de la marca, solo referencia (no se sirven)
```

## Reglas para trabajar

- Todo el texto que ve el cliente va **en español de México**, tuteando, cálido y corto. Precios como `$40` (pesos, sin decimales si son enteros).
- **El servidor calcula todos los precios y descuentos.** El navegador solo muestra lo que devuelve `/api/quote`. Nunca confíes en un total que mande el navegador.
- Valida y recorta todo lo que llega del cliente. Al pintar texto escrito por usuarios (nombres, reseñas, notas) usa `textContent` o una función de escape; nunca `innerHTML` con datos de usuario.
- **Folios no adivinables** (`OG-` + 5 caracteres aleatorios con `crypto.randomInt`) y el rastreo pide además los últimos 4 dígitos del WhatsApp.
- Limita intentos por IP en rastreo, cliente frecuente, crear pedido, reseñas y login del admin.
- No uses datos falsos que parezcan reales (teléfonos, CLABE, cuentas). Si falta un dato, oculta el botón o muestra un aviso en el admin (ver `docs/05-datos-pendientes.md`).
- Diseña **primero para celular** (390 px de ancho) y luego para escritorio. Revisa que no haya scroll horizontal.
- Mantén el código simple y comentado en español donde la intención no sea obvia. Funciones pequeñas, sin abstracciones de más.
- Al terminar cada paso: corre `npm test`, arranca el servidor, prueba el flujo en el navegador si puedes, y dile a Raul en 3 a 5 líneas qué hiciste y cómo probarlo él.
- No hagas `git push` ni publiques nada en internet sin que Raul lo pida.
