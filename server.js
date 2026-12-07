// Arranque de On Gut: configuración (.env), base de datos y servidor.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { iniciarDb } from './lib/db.js';
import { crearApp } from './lib/app.js';

const ENV_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '.env');

// Si no existe .env lo creamos con una contraseña aleatoria y la mostramos una vez.
let contrasenaNueva = null;
if (!fs.existsSync(ENV_FILE)) {
  contrasenaNueva = crypto.randomBytes(9).toString('base64url');
  fs.writeFileSync(ENV_FILE, `PORT=3000\nADMIN_PASSWORD=${contrasenaNueva}\n`);
}
process.loadEnvFile(ENV_FILE);
const PORT = Number(process.env.PORT) || 3000;

iniciarDb(); // crea data/, db.json, uploads/ y el respaldo del día

crearApp().listen(PORT, () => {
  console.log('\nOn Gut está funcionando:');
  console.log(`  En esta computadora:  http://localhost:${PORT}`);
  for (const lista of Object.values(os.networkInterfaces())) {
    for (const i of lista ?? []) {
      if (i.family === 'IPv4' && !i.internal) console.log(`  En tu red Wi-Fi:      http://${i.address}:${PORT}   (para probar desde el celular)`);
    }
  }
  console.log(`  Administración:       http://localhost:${PORT}/admin`);
  if (contrasenaNueva) {
    console.log(`\n  Se creó el archivo .env. Contraseña del admin: ${contrasenaNueva}`);
    console.log('  (Guárdala; también está en el archivo .env)');
  }
  console.log('');
});
