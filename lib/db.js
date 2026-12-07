// Base de datos en un archivo JSON (data/db.json), sin dependencias.
// - Se guarda de forma atómica: primero un archivo temporal y luego rename,
//   así un corte de luz a la mitad no deja el archivo roto.
// - Una vez al día se copia a data/respaldos/ (se conservan los últimos 30).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearBaseInicial } from './seed.js';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// ONGUT_DATA permite usar otra carpeta (las pruebas automáticas la usan para no tocar tus datos reales).
export const DATA_DIR = process.env.ONGUT_DATA || path.join(RAIZ, 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const RESPALDOS_DIR = path.join(DATA_DIR, 'respaldos');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const RESPALDOS_A_CONSERVAR = 30;

let db = null;

// Fecha local AAAA-MM-DD (para el nombre del respaldo del día).
function hoy() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// Crea las carpetas y carga la base; si no existe, la crea con los datos iniciales.
export function iniciarDb() {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.mkdirSync(RESPALDOS_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } else {
    db = crearBaseInicial();
    guardarDb();
  }
  respaldarHoy();
  return db;
}

// Devuelve la base en memoria (el mismo objeto siempre).
export function obtenerDb() {
  if (!db) throw new Error('La base no está iniciada: llama a iniciarDb() primero.');
  return db;
}

// Escritura atómica: archivo temporal + rename.
export function guardarDb() {
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

// Copia db.json a respaldos/db-AAAA-MM-DD.json si hoy aún no hay respaldo, y poda los viejos.
export function respaldarHoy() {
  const destino = path.join(RESPALDOS_DIR, `db-${hoy()}.json`);
  if (!fs.existsSync(destino) && fs.existsSync(DB_FILE)) {
    fs.copyFileSync(DB_FILE, destino);
  }
  const archivos = fs.readdirSync(RESPALDOS_DIR).filter((f) => /^db-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  for (const viejo of archivos.slice(0, Math.max(0, archivos.length - RESPALDOS_A_CONSERVAR))) {
    fs.rmSync(path.join(RESPALDOS_DIR, viejo));
  }
}
