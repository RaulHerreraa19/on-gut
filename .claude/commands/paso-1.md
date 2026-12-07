---
description: Paso 1 de On Gut: Base del proyecto
---

Haz el paso 1: crea la base del proyecto según CLAUDE.md.
- package.json con los scripts start, dev y test; Express 5 como única dependencia; engines node >=20.12.
- server.js que cargue .env (y lo cree con una contraseña aleatoria si no existe), sirva public/ y
  responda index.html para las rutas del sitio; imprime al arrancar la dirección local, la de la red Wi-Fi y la del admin.
- lib/db.js (data/db.json con escritura atómica, respaldo diario en data/respaldos/ conservando 30, carpeta data/uploads/).
- lib/seed.js con los productos y ajustes de docs/02-reglas-negocio.md (datos de contacto y banco vacíos).
- .gitignore (node_modules, data, .env) y .env.example. Inicializa git y haz el primer commit.
- Una página index.html provisional que diga "On Gut" para comprobar que arranca.
Corre npm install y npm start y dime cómo lo abro.
