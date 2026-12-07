// API pública (/api/...) y de administración (/api/admin/...).
// Las reglas viven en logic.js; aquí solo se validan datos, se llama a la regla y se guarda la base.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { obtenerDb, guardarDb, UPLOADS_DIR } from './db.js';
import {
  ErrorUsuario, ESTADOS, cotizar, crearPedido, cambiarEstado, borrarPedido, buscarPedido, resumenCliente,
  crearResena, resenasPublicas, resumenComision, estaAgotado, mesMexico, normalizarTelefono, normalizarFolio, recortar, ajustarCliente,
} from './logic.js';
import {
  COOKIE_ADMIN, DURACION_SESION_MS, crearLimitador, crearBloqueoLogin, contrasenaCorrecta, crearToken,
  opcionesCookie, requerirAdmin,
} from './auth.js';

const MIN = 60_000;
const jsonChico = express.json({ limit: '100kb' });

// Envuelve una ruta: los ErrorUsuario salen como { error } con 400; lo inesperado pasa al manejador general.
const ruta = (fn) => (req, res, next) => {
  try {
    const r = fn(req, res);
    if (r !== undefined) res.json(r);
  } catch (e) {
    if (e instanceof ErrorUsuario) return res.status(400).json({ error: e.message });
    next(e);
  }
};

// ------------------------------------------------------------------ Validación de campos

const entero = (v, min, max, nombre) => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  if (!Number.isInteger(n) || n < min || n > max) throw new ErrorUsuario(`${nombre} debe ser un número entero de ${min} a ${max}`);
  return n;
};
const textoObligatorio = (v, max, nombre) => {
  const t = recortar(v, max);
  if (!t) throw new ErrorUsuario(`${nombre} es obligatorio`);
  return t;
};
const booleano = (v, nombre) => {
  if (typeof v !== 'boolean') throw new ErrorUsuario(`${nombre} no es válido`);
  return v;
};
// URL https completa (o vacía).
const urlHttps = (v, nombre, protocolos = ['https:']) => {
  const t = recortar(v, 300);
  if (!t) return '';
  let u;
  try { u = new URL(t); } catch { throw new ErrorUsuario(`${nombre} debe ser una dirección completa (https://...)`); }
  if (!protocolos.includes(u.protocol)) throw new ErrorUsuario(`${nombre} debe empezar con ${protocolos.join(' o ')}//`);
  return t.replace(/\/+$/, '');
};
const soloDigitos = (v, largo, nombre) => {
  const d = String(v ?? '').replace(/[\s-]/g, '');
  if (d === '') return '';
  if (!new RegExp(`^\\d{${largo}}$`).test(d)) throw new ErrorUsuario(`${nombre} debe tener ${largo} dígitos`);
  return d;
};

// Toma de `body` solo los campos del esquema que vengan, validados.
function validar(esquema, body) {
  const salida = {};
  for (const [campo, validador] of Object.entries(esquema)) {
    if (Object.hasOwn(body ?? {}, campo)) salida[campo] = validador(body[campo]);
  }
  return salida;
}

const esquemaProducto = {
  name: (v) => textoObligatorio(v, 80, 'El nombre'),
  kind: (v) => textoObligatorio(v, 40, 'El tipo'),
  description: (v) => recortar(v, 400),
  grams: (v) => (v === null || v === '' ? null : entero(v, 1, 5000, 'Los gramos')),
  price: (v) => entero(v, 0, 10000, 'El precio'),
  stock: (v) => entero(v, 0, 9999, 'La existencia'),
  image: (v) => {
    if (v === null || v === '') return null;
    if (typeof v !== 'string' || !/^\/(img|uploads)\/[\w\-./]+$/.test(v) || v.includes('..')) throw new ErrorUsuario('La foto no es válida');
    return v;
  },
  active: (v) => booleano(v, 'Activo'),
  soldOut: (v) => booleano(v, 'Agotado'),
  order: (v) => entero(v, 0, 999, 'El orden'),
};

const esquemaPunto = {
  name: (v) => textoObligatorio(v, 80, 'El nombre'),
  address: (v) => recortar(v, 200),
  hours: (v) => recortar(v, 120),
  mapsUrl: (v) => urlHttps(v, 'El link de Google Maps'),
  confirmed: (v) => booleano(v, 'Confirmado'),
  pickup: (v) => booleano(v, 'Recoger pedido'),
};

const esquemaAjustes = {
  businessName: (v) => textoObligatorio(v, 60, 'El nombre del negocio'),
  tagline: (v) => recortar(v, 120),
  whatsapp: (v) => {
    const t = String(v ?? '').trim();
    if (!t) return '';
    const tel = normalizarTelefono(t);
    if (!tel) throw new ErrorUsuario('El WhatsApp debe tener 10 dígitos');
    return `52${tel}`; // se guarda con lada 52
  },
  instagram: (v) => urlHttps(v, 'El Instagram'),
  facebook: (v) => urlHttps(v, 'El Facebook'),
  bankName: (v) => recortar(v, 60),
  bankHolder: (v) => recortar(v, 80),
  bankClabe: (v) => soloDigitos(v, 18, 'La CLABE'),
  bankCard: (v) => soloDigitos(v, 16, 'La tarjeta'),
  shippingCost: (v) => entero(v, 0, 2000, 'El costo de envío'),
  deliveryZone: (v) => recortar(v, 120),
  deliveryDays: (v) => recortar(v, 120),
  referralPercent: (v) => entero(v, 0, 100, 'El porcentaje de referidos'),
  loyaltyBags: (v) => entero(v, 1, 50, 'Las bolsas para el premio'),
  referralMonthlyCap: (v) => entero(v, 0, 100, 'El tope mensual de referidos'),
  commissionPercent: (v) => entero(v, 0, 100, 'La comisión'),
  siteUrl: (v) => urlHttps(v, 'La dirección del sitio', ['https:', 'http:']),
};

// id tipo "jicama-fuego" a partir del nombre, sin repetirse.
function crearId(nombre, existentes) {
  const base = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'item';
  let id = base;
  for (let n = 2; existentes.some((x) => x.id === id); n++) id = `${base}-${n}`;
  return id;
}

// ------------------------------------------------------------------ API pública

// Lo que ve el cliente de un pedido (sin teléfono completo, notas internas ni datos de otros).
function pedidoPublico(db, p) {
  const s = db.settings;
  return {
    folio: p.folio, createdAt: p.createdAt, status: p.status, history: p.history,
    name: p.name, delivery: p.delivery, address: p.address, colonia: p.colonia, venueName: p.venueName, notes: p.notes,
    items: p.items, subtotal: p.subtotal, freeBags: p.freeBags, freeDiscount: p.freeDiscount,
    referralCode: p.referralCode, referralDiscount: p.referralDiscount, shipping: p.shipping, total: p.total,
    reviewed: p.reviewed,
    // Datos para transferir: solo mientras el pedido espera pago.
    payment: p.status === 'recibido'
      ? { bankName: s.bankName, bankHolder: s.bankHolder, bankClabe: s.bankClabe, bankCard: s.bankCard }
      : null,
  };
}

export function crearApiPublica() {
  const r = express.Router();
  const db = obtenerDb;
  const limCotizar = crearLimitador({ max: 60, ventanaMs: MIN });
  const limPedidos = crearLimitador({ max: 15, ventanaMs: 15 * MIN });
  const limConsulta = crearLimitador({ max: 20, ventanaMs: 15 * MIN }); // rastreo y cliente frecuente
  const limResenas = crearLimitador({ max: 10, ventanaMs: 15 * MIN });

  r.use(jsonChico);

  // Catálogo: productos activos (los agotados al final), ajustes públicos y puntos de venta confirmados.
  r.get('/catalog', ruta(() => {
    const { settings: s, products, venues } = db();
    const lista = products.filter((p) => p.active).sort((a, b) => a.order - b.order)
      .map((p) => ({ id: p.id, name: p.name, kind: p.kind, description: p.description, grams: p.grams, price: p.price,
        stock: p.stock, image: p.image, soldOut: estaAgotado(p) }));
    return {
      products: [...lista.filter((p) => !p.soldOut), ...lista.filter((p) => p.soldOut)],
      settings: {
        businessName: s.businessName, tagline: s.tagline, whatsapp: s.whatsapp, instagram: s.instagram, facebook: s.facebook,
        shippingCost: s.shippingCost, deliveryZone: s.deliveryZone, deliveryDays: s.deliveryDays,
        referralPercent: s.referralPercent, loyaltyBags: s.loyaltyBags, siteUrl: s.siteUrl,
      },
      venues: venues.filter((v) => v.confirmed).map(({ id, name, address, hours, mapsUrl, pickup }) => ({ id, name, address, hours, mapsUrl, pickup })),
    };
  }));

  // Cotización: el navegador solo muestra lo que devuelve esto.
  r.post('/quote', limCotizar, ruta((req) => {
    const q = cotizar(db(), req.body);
    const { ownerPhone, ...referral } = q.referral; // el teléfono de quien recomendó es privado
    return { ...q, referral };
  }));

  r.post('/orders', limPedidos, ruta((req, res) => {
    const base = db();
    const pedido = crearPedido(base, req.body);
    guardarDb();
    res.status(201);
    return pedidoPublico(base, pedido);
  }));

  r.post('/orders/track', limConsulta, ruta((req) => {
    const base = db();
    return pedidoPublico(base, buscarPedido(base, req.body?.folio, req.body?.last4));
  }));

  r.post('/loyalty', limConsulta, ruta((req) => {
    if (!normalizarTelefono(req.body?.phone)) throw new ErrorUsuario('Escribe tu WhatsApp de 10 dígitos');
    return resumenCliente(db(), req.body.phone);
  }));

  r.get('/reviews', ruta(() => resenasPublicas(db())));

  r.post('/reviews', limResenas, ruta((req, res) => {
    crearResena(db(), req.body);
    guardarDb();
    res.status(201);
    return { ok: true };
  }));

  return r;
}

// ------------------------------------------------------------------ API de administración

const MESES_CSV = (iso) => new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', dateStyle: 'short', timeStyle: 'short', hour12: false }).format(new Date(iso));

// Celda de CSV: comillas dobles escapadas y, si empieza como fórmula, se neutraliza (Excel/Sheets).
function celdaCsv(v) {
  let t = String(v ?? '');
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

function pedidosCsv(db) {
  const columnas = ['Folio', 'Fecha', 'Estado', 'Nombre', 'WhatsApp', 'Entrega', 'Dirección', 'Colonia', 'Punto de venta', 'Productos',
    'Subtotal', 'Bolsas gratis (descuento)', 'Código de amigo', 'Descuento de amigo', 'Envío', 'Total', 'Pagado el', 'Notas del cliente', 'Notas internas'];
  const filas = [...db.orders].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((p) => [
    p.folio, MESES_CSV(p.createdAt), p.status, p.name, p.phone, p.delivery === 'punto' ? 'Recoger' : 'Domicilio', p.address, p.colonia, p.venueName ?? '',
    p.items.map((i) => `${i.qty} x ${i.name}`).join('; '), p.subtotal, p.freeDiscount, p.referralCode, p.referralDiscount, p.shipping, p.total,
    p.paidAt ? MESES_CSV(p.paidAt) : '', p.notes, p.adminNotes,
  ]);
  return '\uFEFF' + [columnas, ...filas].map((f) => f.map(celdaCsv).join(',')).join('\r\n');
}

// Foto en data URL -> archivo en data/uploads. Se revisa el contenido real, no el nombre ni el tipo que diga el navegador.
const FIRMAS = [
  { mime: 'image/jpeg', ext: 'jpg', ok: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/png', ext: 'png', ok: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: 'image/webp', ext: 'webp', ok: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' },
];
const MAX_FOTO = 5 * 1024 * 1024;

function guardarFoto(dataUrl) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(typeof dataUrl === 'string' ? dataUrl : '');
  if (!m) throw new ErrorUsuario('La foto debe ser JPG, PNG o WEBP');
  const bytes = Buffer.from(m[2], 'base64');
  if (bytes.length > MAX_FOTO) throw new ErrorUsuario('La foto pesa más de 5 MB');
  const tipo = FIRMAS.find((f) => f.mime === m[1] && f.ok(bytes));
  if (!tipo) throw new ErrorUsuario('La foto no es una imagen válida');
  const nombre = `${crypto.randomBytes(8).toString('hex')}.${tipo.ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, nombre), bytes);
  return `/uploads/${nombre}`;
}

const sinAcentos = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function crearApiAdmin() {
  const r = express.Router();
  const db = obtenerDb;
  const bloqueo = crearBloqueoLogin();

  r.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

  // --- Sesión ---
  r.post('/login', express.json({ limit: '10kb' }), ruta((req, res) => {
    const espera = bloqueo.restante(req.ip);
    if (espera > 0) {
      res.set('Retry-After', String(Math.ceil(espera / 1000)));
      res.status(429);
      return { error: `Demasiados intentos. Intenta de nuevo en ${Math.ceil(espera / MIN)} minutos.` };
    }
    if (!contrasenaCorrecta(req.body?.password)) {
      bloqueo.fallo(req.ip);
      res.status(401);
      return { error: 'Contraseña incorrecta' };
    }
    bloqueo.exito(req.ip);
    res.cookie(COOKIE_ADMIN, crearToken(), { ...opcionesCookie(req), maxAge: DURACION_SESION_MS });
    return { ok: true };
  }));

  r.post('/logout', (req, res) => {
    res.clearCookie(COOKIE_ADMIN, opcionesCookie(req));
    res.json({ ok: true });
  });

  // Todo lo que sigue exige sesión.
  r.use(requerirAdmin);
  r.get('/me', (req, res) => res.json({ ok: true }));

  // La foto lleva su propio límite de tamaño (va antes del parser chico).
  r.post('/upload', express.json({ limit: '8mb' }), ruta((req) => ({ url: guardarFoto(req.body?.dataUrl) })));
  r.use(jsonChico);

  // --- Resumen ---
  r.get('/summary', ruta(() => {
    const base = db();
    const s = base.settings;
    const faltan = [];
    if (!s.whatsapp) faltan.push({ texto: 'WhatsApp del negocio', ir: 'ajustes' });
    if (!s.bankClabe && !s.bankCard) faltan.push({ texto: 'CLABE o tarjeta para recibir transferencias', ir: 'ajustes' });
    if (!s.bankHolder) faltan.push({ texto: 'Titular de la cuenta', ir: 'ajustes' });
    if (!s.instagram) faltan.push({ texto: 'Instagram', ir: 'ajustes' });
    for (const p of base.products) if (p.active && !p.image) faltan.push({ texto: `Foto de ${p.name}`, ir: 'productos' });
    const conteo = Object.fromEntries(ESTADOS.map((e) => [e, base.orders.filter((o) => o.status === e).length]));
    return {
      missing: faltan, counts: conteo,
      month: resumenComision(base, mesMexico(new Date())),
      pendingReviews: base.reviews.filter((x) => x.status === 'pendiente').length,
    };
  }));

  // --- Pedidos ---
  r.get('/orders', ruta((req) => {
    const { status } = req.query;
    if (status !== undefined && !ESTADOS.includes(status)) throw new ErrorUsuario('Estado no válido');
    return db().orders.filter((o) => !status || o.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }));

  r.get('/orders.csv', (req, res) => {
    res.type('text/csv; charset=utf-8');
    res.set('Content-Disposition', `attachment; filename="pedidos-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send(pedidosCsv(db()));
  });

  r.patch('/orders/:folio/status', ruta((req) => {
    const p = cambiarEstado(db(), req.params.folio, req.body?.status);
    guardarDb();
    return p;
  }));

  r.patch('/orders/:folio/notes', ruta((req) => {
    const base = db();
    const p = base.orders.find((o) => o.folio === normalizarFolio(req.params.folio));
    if (!p) throw new ErrorUsuario('Pedido no encontrado');
    p.adminNotes = recortar(req.body?.adminNotes, 1000);
    guardarDb();
    return p;
  }));

  r.delete('/orders/:folio', ruta((req) => {
    borrarPedido(db(), req.params.folio);
    guardarDb();
    return { ok: true };
  }));

  // --- Productos ---
  r.get('/products', ruta(() => [...db().products].sort((a, b) => a.order - b.order)));

  r.post('/products', ruta((req, res) => {
    const base = db();
    const datos = validar(esquemaProducto, req.body);
    if (!datos.name) throw new ErrorUsuario('El nombre es obligatorio');
    if (datos.price === undefined) throw new ErrorUsuario('El precio es obligatorio');
    const producto = {
      id: crearId(datos.name, base.products),
      kind: 'Chips de jícama', description: '', grams: null, stock: 0, image: null, active: true, soldOut: false,
      order: Math.max(0, ...base.products.map((p) => p.order)) + 1,
      ...datos,
    };
    base.products.push(producto);
    guardarDb();
    res.status(201);
    return producto;
  }));

  r.patch('/products/:id', ruta((req) => {
    const p = db().products.find((x) => x.id === req.params.id);
    if (!p) throw new ErrorUsuario('Producto no encontrado');
    Object.assign(p, validar(esquemaProducto, req.body));
    guardarDb();
    return p;
  }));

  r.delete('/products/:id', ruta((req) => {
    const base = db();
    const i = base.products.findIndex((x) => x.id === req.params.id);
    if (i < 0) throw new ErrorUsuario('Producto no encontrado');
    base.products.splice(i, 1); // los pedidos viejos conservan su copia del nombre y precio
    guardarDb();
    return { ok: true };
  }));

  // --- Puntos de venta ---
  r.get('/venues', ruta(() => db().venues));

  r.post('/venues', ruta((req, res) => {
    const base = db();
    const datos = validar(esquemaPunto, req.body);
    if (!datos.name) throw new ErrorUsuario('El nombre es obligatorio');
    const punto = { id: crearId(datos.name, base.venues), address: '', hours: '', mapsUrl: '', confirmed: false, pickup: false, ...datos };
    base.venues.push(punto);
    guardarDb();
    res.status(201);
    return punto;
  }));

  r.patch('/venues/:id', ruta((req) => {
    const v = db().venues.find((x) => x.id === req.params.id);
    if (!v) throw new ErrorUsuario('Punto de venta no encontrado');
    Object.assign(v, validar(esquemaPunto, req.body));
    guardarDb();
    return v;
  }));

  r.delete('/venues/:id', ruta((req) => {
    const base = db();
    const i = base.venues.findIndex((x) => x.id === req.params.id);
    if (i < 0) throw new ErrorUsuario('Punto de venta no encontrado');
    base.venues.splice(i, 1);
    guardarDb();
    return { ok: true };
  }));

  // --- Reseñas (pendientes primero) ---
  r.get('/reviews', ruta(() => {
    const orden = { pendiente: 0, aprobada: 1, rechazada: 2 };
    return [...db().reviews].sort((a, b) => orden[a.status] - orden[b.status] || b.createdAt.localeCompare(a.createdAt));
  }));

  r.patch('/reviews/:id', ruta((req) => {
    const rev = db().reviews.find((x) => x.id === req.params.id);
    if (!rev) throw new ErrorUsuario('Reseña no encontrada');
    if (!['pendiente', 'aprobada', 'rechazada'].includes(req.body?.status)) throw new ErrorUsuario('Estado no válido');
    rev.status = req.body.status;
    guardarDb();
    return rev;
  }));

  r.delete('/reviews/:id', ruta((req) => {
    const base = db();
    const i = base.reviews.findIndex((x) => x.id === req.params.id);
    if (i < 0) throw new ErrorUsuario('Reseña no encontrada');
    base.reviews.splice(i, 1);
    guardarDb();
    return { ok: true };
  }));

  // --- Clientes ---
  r.get('/customers', ruta((req) => {
    const base = db();
    const q = sinAcentos(req.query.q).trim();
    const digitos = q.replace(/\D/g, '');
    return base.customers
      .filter((c) => !q || sinAcentos(c.name).includes(q) || (digitos && c.phone.includes(digitos)))
      .map((c) => ({ ...c, orders: base.orders.filter((o) => o.phone === c.phone).length }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }));

  r.patch('/customers/:phone', ruta((req) => {
    const c = ajustarCliente(db(), req.params.phone, { stamps: req.body?.stamps, freeCredits: req.body?.freeCredits });
    guardarDb();
    return c;
  }));

  // --- Ajustes ---
  r.get('/settings', ruta(() => db().settings));

  r.put('/settings', ruta((req) => {
    const base = db();
    Object.assign(base.settings, validar(esquemaAjustes, req.body));
    guardarDb();
    return base.settings;
  }));

  return r;
}
