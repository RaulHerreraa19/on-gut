// Arma la aplicación Express (sin encenderla), para poder probarla sin abrir un puerto fijo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { UPLOADS_DIR } from './db.js';
import { crearApiPublica, crearApiAdmin } from './api.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

export function crearApp() {
  const app = express();
  app.disable('x-powered-by');

  // Cabeceras básicas de seguridad.
  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' });
    next();
  });

  // Fotos subidas desde el admin (data/uploads) y archivos del sitio.
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));
  app.use(express.static(PUBLIC_DIR, { index: false }));

  // API (la de admin va primero para que su sesión no se mezcle con la pública).
  app.use('/api/admin', crearApiAdmin());
  app.use('/api', crearApiPublica());
  app.use('/api', (req, res) => res.status(404).json({ error: 'No encontrado' }));

  // Panel de administración (paso 7). Mientras no exista admin.html, un aviso.
  app.get('/admin', (req, res) => {
    const admin = path.join(PUBLIC_DIR, 'admin.html');
    if (fs.existsSync(admin)) return res.sendFile(admin);
    res.type('text').send('El panel de administración llegará en el paso 7.');
  });

  // Rutas del sitio (/carrito, /rastrear...): todas responden index.html.
  // Si la ruta parece un archivo (tiene punto, ej. /foto.jpg) y no existe, es un 404 real.
  app.get('/{*ruta}', (req, res) => {
    if (path.extname(req.path)) return res.status(404).type('text').send('No encontrado');
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
  });

  // Errores: mensajes en español y sin detalles internos.
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'El archivo es demasiado grande' });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Solicitud no válida' });
    console.error(err);
    res.status(500).json({ error: 'Algo salió mal. Intenta de nuevo.' });
  });

  return app;
}
