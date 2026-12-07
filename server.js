// Servidor de On Gut: Express 5. Sirve el sitio (public/), las fotos subidas y, más adelante, la API.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const ENV_FILE = path.join(RAIZ, '.env');

// --- Configuración (.env) ---------------------------------------------------
// Si no existe .env lo creamos con una contraseña aleatoria y la mostramos una vez.
let contrasenaNueva = null;
if (!fs.existsSync(ENV_FILE)) {
  contrasenaNueva = crypto.randomBytes(9).toString('base64url');
  fs.writeFileSync(ENV_FILE, `PORT=3000\nADMIN_PASSWORD=${contrasenaNueva}\n`);
}
process.loadEnvFile(ENV_FILE);

const PORT = Number(process.env.PORT) || 3000;

// Importamos lo demás después de cargar el .env.
const { default: express } = await import('express');
const { iniciarDb, UPLOADS_DIR } = await import('./lib/db.js');

iniciarDb(); // crea data/, db.json, uploads/ y el respaldo del día

const app = express();
app.disable('x-powered-by');

const PUBLIC_DIR = path.join(RAIZ, 'public');

// Fotos subidas desde el admin (data/uploads) y archivos del sitio.
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));
app.use(express.static(PUBLIC_DIR, { index: false }));

// La API se agrega en el paso 3; mientras, cualquier /api responde JSON.
app.use('/api', (req, res) => res.status(404).json({ error: 'No encontrado' }));

// Panel de administración (paso 7). Mientras no exista admin.html, un aviso.
app.get('/admin', (req, res) => {
  const admin = path.join(PUBLIC_DIR, 'admin.html');
  if (fs.existsSync(admin)) return res.sendFile(admin);
  res.status(200).type('text').send('El panel de administración llegará en el paso 7.');
});

// Rutas del sitio (/carrito, /rastrear...): todas responden index.html.
// Si la ruta parece un archivo (tiene punto, ej. /foto.jpg) y no existe, es un 404 real.
app.get('/{*ruta}', (req, res) => {
  if (path.extname(req.path)) return res.status(404).type('text').send('No encontrado');
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.listen(PORT, () => {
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
