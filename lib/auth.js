// Seguridad: límite de intentos por IP, bloqueo del login y sesión del admin (cookie firmada con HMAC).
import crypto from 'node:crypto';

export const COOKIE_ADMIN = 'og_admin';
export const DURACION_SESION_MS = 12 * 60 * 60 * 1000; // 12 horas
const sha256 = (t) => crypto.createHash('sha256').update(t).digest();

// ---- Límite de intentos por IP (en memoria; se reinicia al reiniciar el servidor) ----
// Cuenta cada petición. Pasado el máximo dentro de la ventana responde 429.
export function crearLimitador({ max, ventanaMs, mensaje = 'Demasiados intentos. Espera unos minutos e intenta de nuevo.' }) {
  const intentos = new Map(); // ip -> { n, hasta }
  setInterval(() => {
    const ahora = Date.now();
    for (const [ip, r] of intentos) if (r.hasta <= ahora) intentos.delete(ip);
  }, 60_000).unref();

  return (req, res, next) => {
    const ahora = Date.now();
    let r = intentos.get(req.ip);
    if (!r || r.hasta <= ahora) { r = { n: 0, hasta: ahora + ventanaMs }; intentos.set(req.ip, r); }
    if (++r.n > max) {
      res.set('Retry-After', String(Math.ceil((r.hasta - ahora) / 1000)));
      return res.status(429).json({ error: mensaje });
    }
    next();
  };
}

// ---- Bloqueo del login: 5 fallos desde la misma IP = 15 minutos bloqueada ----
export function crearBloqueoLogin({ max = 5, bloqueoMs = 15 * 60 * 1000, ahora = Date.now } = {}) {
  const registros = new Map(); // ip -> { n, ultimo, hasta }
  return {
    // Milisegundos que le faltan de bloqueo (0 = puede intentar).
    restante(ip) {
      const r = registros.get(ip);
      if (!r?.hasta) return 0;
      if (r.hasta > ahora()) return r.hasta - ahora();
      registros.delete(ip);
      return 0;
    },
    fallo(ip) {
      const r = registros.get(ip) ?? { n: 0, ultimo: 0, hasta: 0 };
      if (ahora() - r.ultimo > bloqueoMs) r.n = 0; // fallos viejos ya no cuentan
      r.n += 1; r.ultimo = ahora();
      if (r.n >= max) r.hasta = ahora() + bloqueoMs;
      registros.set(ip, r);
    },
    exito(ip) { registros.delete(ip); },
  };
}

// ---- Contraseña y sesión ----
// La contraseña vive en .env (ADMIN_PASSWORD) y se lee en cada uso. Es también la llave de la firma:
// al cambiarla, todas las sesiones anteriores dejan de servir.
const contrasena = () => process.env.ADMIN_PASSWORD || '';

export function contrasenaCorrecta(intento) {
  const real = contrasena();
  if (!real || typeof intento !== 'string') return false;
  return crypto.timingSafeEqual(sha256(intento), sha256(real)); // compara sin filtrar tiempos
}

const firma = (texto) => crypto.createHmac('sha256', sha256(`ongut-sesion:${contrasena()}`)).update(texto).digest('base64url');

// Token: "expira.aleatorio.firma"
export function crearToken(ahora = Date.now()) {
  const cuerpo = `${ahora + DURACION_SESION_MS}.${crypto.randomBytes(8).toString('base64url')}`;
  return `${cuerpo}.${firma(cuerpo)}`;
}

export function tokenValido(token, ahora = Date.now()) {
  if (!contrasena() || typeof token !== 'string') return false;
  const partes = token.split('.');
  if (partes.length !== 3 || !(Number(partes[0]) > ahora)) return false;
  const esperada = Buffer.from(firma(`${partes[0]}.${partes[1]}`));
  const recibida = Buffer.from(partes[2]);
  return esperada.length === recibida.length && crypto.timingSafeEqual(esperada, recibida);
}

// Lee una cookie sin dependencias extra.
export function leerCookie(req, nombre) {
  for (const par of (req.headers.cookie ?? '').split(';')) {
    const i = par.indexOf('=');
    if (i > 0 && par.slice(0, i).trim() === nombre) return decodeURIComponent(par.slice(i + 1).trim());
  }
  return null;
}

export const opcionesCookie = (req) => ({ httpOnly: true, sameSite: 'strict', secure: req.secure, path: '/' });

// Middleware: exige sesión de admin.
export function requerirAdmin(req, res, next) {
  if (tokenValido(leerCookie(req, COOKIE_ADMIN))) return next();
  res.status(401).json({ error: 'Inicia sesión para continuar' });
}
