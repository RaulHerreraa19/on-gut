# Empieza aquí

Esta carpeta es el punto de partida del sitio de On Gut. Todavía no tiene el código: lo va a escribir Claude Code en tu computadora, siguiendo las instrucciones que ya están aquí.

## Qué hay en la carpeta

- `CLAUDE.md`: las instrucciones que Claude Code lee solo cada vez que lo abres aquí (negocio, tecnología, reglas).
- `docs/`: qué debe hacer el sitio, reglas de cliente frecuente y referidos, diseño, admin, datos que faltan y lista de pruebas.
- `PROMPTS.md`: los mensajes para pegarle a Claude Code, en orden (pasos 0 a 8).
- `.claude/commands/`: los mismos pasos como comandos (`/paso-0` … `/paso-8`).
- `.claude/settings.json`: permite que Claude Code use `npm` y `git` sin preguntarte cada vez.
- `public/img/`: logo y mascota sin fondo, foto de cada sabor, ícono e imagen para compartir el link, ya listos.
- `marca-original/`: las imágenes originales de la marca, como referencia.

## Lo que necesitas instalar (una sola vez)

1. **Node.js 22 LTS**: descárgalo de https://nodejs.org (botón "LTS"). Para comprobar, en una terminal: `node -v` debe decir v22 o más.
2. **Git**: https://git-scm.com (en Mac ya suele venir).
3. **Claude Code**: sigue https://docs.claude.com/en/docs/claude-code (en la terminal: `npm install -g @anthropic-ai/claude-code`).

## Cómo arrancar

1. Descomprime `on-gut-kit.zip` donde quieras guardar el proyecto, por ejemplo `Documentos/on-gut`.
2. Abre una terminal en esa carpeta (en Windows: clic derecho en la carpeta → "Abrir en Terminal"; en Mac: arrastra la carpeta a Terminal después de escribir `cd `).
3. Escribe `claude` y Enter.
4. Escribe `/paso-0`. Claude Code va a leer todo y te dirá qué entendió. Si algo no cuadra, corrígelo ahí.
5. Sigue con `/paso-1`, `/paso-2`… hasta `/paso-8`. Después de cada paso, prueba lo que te diga antes de seguir.

Cuando esté listo: `npm start` y abre http://localhost:3000. El admin está en http://localhost:3000/admin y la contraseña queda en el archivo `.env`.

## Antes de lanzarlo

Revisa `docs/05-datos-pendientes.md`: faltan el WhatsApp del negocio, Instagram, datos bancarios, precios y gramos reales, la foto y el texto de Salsa Negra y los puntos de venta. Se pueden poner desde el admin, en Ajustes.

Mientras corra en tu computadora, solo tú (y quien esté en tu misma red Wi-Fi) lo puede ver. Para que los clientes entren hay que publicarlo en internet; en `PROMPTS.md` hay un prompt para eso al final.
