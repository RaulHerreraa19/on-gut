// Reglas de negocio de On Gut (fuente de verdad: docs/02-reglas-negocio.md).
// Son funciones sin servidor ni archivos: reciben el estado de la base (`db`) y, las que
// cambian algo, lo modifican en memoria. Quien las llama (server.js) guarda después con guardarDb().
// Todas validan ANTES de modificar, así un error nunca deja el pedido a medias.
import { randomInt } from 'node:crypto';

// Error con mensaje en español pensado para mostrarse al cliente.
export class ErrorUsuario extends Error {}

export const ESTADOS = ['recibido', 'pagado', 'preparando', 'en_camino', 'entregado', 'cancelado'];
const ESTADOS_PAGADOS = ['pagado', 'preparando', 'en_camino', 'entregado'];
const ALFABETO_FOLIO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ERROR_RASTREO = 'No encontramos un pedido con ese folio y esos 4 dígitos';

// ---------------------------------------------------------------- Normalizar

// Teléfono mexicano a 10 dígitos. Acepta 52, +52, 521, espacios y guiones. Devuelve null si no sirve.
export function normalizarTelefono(texto) {
  let d = String(texto ?? '').replace(/\D/g, '');
  if (d.length === 13 && d.startsWith('521')) d = d.slice(3);
  else if (d.length === 12 && d.startsWith('52')) d = d.slice(2);
  return d.length === 10 ? d : null;
}

// 'og x7k2p' -> 'OG-X7K2P'. Devuelve null si no tiene forma de folio.
export function normalizarFolio(texto) {
  let s = String(texto ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.length === 7 && s.startsWith('OG')) s = s.slice(2);
  if (s.length !== 5 || [...s].some((c) => !ALFABETO_FOLIO.includes(c))) return null;
  return `OG-${s}`;
}

// Folio aleatorio y único (no consecutivo, para que no se pueda adivinar).
export function generarFolio(db, random = randomInt) {
  for (;;) {
    let f = 'OG-';
    for (let i = 0; i < 5; i++) f += ALFABETO_FOLIO[random(ALFABETO_FOLIO.length)];
    if (!db.orders.some((o) => o.folio === f)) return f;
  }
}

// 'AAAA-MM' en hora de México (para topes mensuales y comisión).
export function mesMexico(fecha) {
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit' })
    .formatToParts(new Date(fecha));
  const v = (t) => partes.find((p) => p.type === t).value;
  return `${v('year')}-${v('month')}`;
}

// ---------------------------------------------------------------- Productos

// Agotado: manual o porque ya no quedan bolsas (así se marca solo).
export const estaAgotado = (p) => p.soldOut || p.stock <= 0;

const bolsas = (n) => `${n} ${n === 1 ? 'bolsa' : 'bolsas'}`;

// Limpia los items que manda el navegador: junta repetidos, ignora inexistentes/inactivos/cantidades inválidas.
function limpiarItems(db, items) {
  const porId = new Map();
  for (const it of Array.isArray(items) ? items : []) {
    const producto = db.products.find((p) => p.id === it?.productId && p.active);
    const qty = Math.min(50, Math.floor(Number(it?.qty)));
    if (!producto || !(qty >= 1)) continue;
    porId.set(producto.id, Math.min(50, (porId.get(producto.id) ?? 0) + qty));
  }
  return [...porId].map(([id, qty]) => ({ producto: db.products.find((p) => p.id === id), qty }));
}

// ---------------------------------------------------------------- Cotizar

const buscarCliente = (db, telefono) => (telefono ? db.customers.find((c) => c.phone === telefono) : undefined);

// Valida el código de amigo. Devuelve { code, discount, error, ownerPhone }.
function evaluarReferido(db, codigo, telefono, baseDescuento) {
  const code = String(codigo ?? '').trim().toUpperCase();
  if (!code) return { code: '', discount: 0, error: null, ownerPhone: null };
  const dueno = db.customers.find((c) => c.referralCode === code);
  const falla = (error) => ({ code, discount: 0, error, ownerPhone: null });
  if (!dueno) return falla('Ese código no existe');
  if (telefono && dueno.phone === telefono) return falla('No puedes usar tu propio código');
  if (telefono && db.orders.some((o) => o.phone === telefono && o.status !== 'cancelado')) {
    return falla('El código de amigo es solo para tu primer pedido');
  }
  const descuento = Math.round((baseDescuento * db.settings.referralPercent) / 100);
  return { code, discount: descuento, error: null, ownerPhone: dueno.phone };
}

// Calcula el desglose. /api/quote y /api/orders usan ESTA misma función.
// entrada: { items:[{productId,qty}], phone, referralCode, delivery:'domicilio'|'punto' }
export function cotizar(db, entrada) {
  const lineas = limpiarItems(db, entrada?.items);
  for (const { producto, qty } of lineas) {
    if (estaAgotado(producto)) throw new ErrorUsuario(`${producto.name} está agotado`);
    if (qty > producto.stock) throw new ErrorUsuario(`Solo quedan ${bolsas(producto.stock)} de ${producto.name}`);
  }
  const telefono = normalizarTelefono(entrada?.phone);
  const totalBolsas = lineas.reduce((s, l) => s + l.qty, 0);
  const subtotal = lineas.reduce((s, l) => s + l.qty * l.producto.price, 0);

  // Bolsas gratis acumuladas: se descuentan las MÁS BARATAS del carrito.
  const disponibles = Math.max(0, buscarCliente(db, telefono)?.freeCredits ?? 0);
  const freeBags = Math.min(disponibles, totalBolsas);
  const precios = lineas.flatMap((l) => Array(l.qty).fill(l.producto.price)).sort((a, b) => a - b);
  const freeDiscount = precios.slice(0, freeBags).reduce((s, p) => s + p, 0);

  const referido = evaluarReferido(db, entrada?.referralCode, telefono, subtotal - freeDiscount);
  const shipping = totalBolsas > 0 && entrada?.delivery !== 'punto' ? db.settings.shippingCost : 0;
  const total = Math.max(0, subtotal - freeDiscount - referido.discount + shipping);

  return {
    lines: lineas.map(({ producto, qty }) => ({
      productId: producto.id, name: producto.name, price: producto.price, qty, lineTotal: qty * producto.price,
    })),
    bags: totalBolsas,
    subtotal, freeBags, freeDiscount,
    referral: { code: referido.code, discount: referido.discount, error: referido.error, ownerPhone: referido.ownerPhone },
    shipping, total,
  };
}

// ---------------------------------------------------------------- Crear pedido

export const recortar = (t, max) => String(t ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
const nombreDePila = (nombre) => String(nombre ?? '').trim().split(/\s+/)[0] ?? '';

// Crea el pedido: valida, descuenta existencias, aparta bolsas gratis y regresa el pedido.
// datos: { items, name, phone, delivery, address, colonia, venueId, notes, referralCode }
export function crearPedido(db, datos, { now = new Date(), random = randomInt } = {}) {
  const name = recortar(datos?.name, 80);
  if (!name) throw new ErrorUsuario('Escribe tu nombre');
  const phone = normalizarTelefono(datos?.phone);
  if (!phone) throw new ErrorUsuario('Escribe tu WhatsApp de 10 dígitos');

  const delivery = datos?.delivery === 'punto' ? 'punto' : 'domicilio';
  let address = '', colonia = '', venue = null;
  if (delivery === 'domicilio') {
    address = recortar(datos?.address, 160);
    colonia = recortar(datos?.colonia, 80);
    if (!address) throw new ErrorUsuario('Escribe tu dirección (calle y número)');
    if (!colonia) throw new ErrorUsuario('Escribe tu colonia');
  } else {
    venue = db.venues.find((v) => v.id === datos?.venueId && v.confirmed && v.pickup);
    if (!venue) throw new ErrorUsuario('Elige un punto de venta para recoger tu pedido');
  }

  const cot = cotizar(db, { items: datos?.items, phone, referralCode: datos?.referralCode, delivery });
  if (cot.lines.length === 0) throw new ErrorUsuario('Tu carrito está vacío');
  if (cot.referral.error) throw new ErrorUsuario(cot.referral.error);

  // --- Desde aquí ya no hay errores: se modifica la base ---
  for (const l of cot.lines) db.products.find((p) => p.id === l.productId).stock -= l.qty;

  let cliente = buscarCliente(db, phone);
  if (!cliente) {
    cliente = { phone, name, stamps: 0, freeCredits: 0, referralCode: null, referralRewards: {}, totalBags: 0 };
    db.customers.push(cliente);
  }
  cliente.name = name;
  cliente.freeCredits -= cot.freeBags; // se apartan al crear el pedido

  const pedido = {
    folio: generarFolio(db, random),
    createdAt: new Date(now).toISOString(),
    status: 'recibido',
    history: [{ status: 'recibido', at: new Date(now).toISOString() }],
    name, phone, delivery, address, colonia,
    venueId: venue?.id ?? null, venueName: venue?.name ?? null,
    notes: recortar(datos?.notes, 300), adminNotes: '',
    items: cot.lines.map(({ productId, name: n, price, qty }) => ({ productId, name: n, price, qty })),
    subtotal: cot.subtotal, freeBags: cot.freeBags, freeDiscount: cot.freeDiscount,
    referralCode: cot.referral.code, referralDiscount: cot.referral.discount, referrerPhone: cot.referral.ownerPhone,
    shipping: cot.shipping, total: cot.total,
    // Control de lo que ya se aplicó, para no sumar ni restar dos veces:
    paidApplied: false, paidAt: null, stampsAdded: 0, referralRewardGiven: null,
    reviewed: false,
  };
  db.orders.push(pedido);
  return pedido;
}

// ---------------------------------------------------------------- Sellos y referidos

// Suma sellos y convierte cada `loyaltyBags` sellos en 1 bolsa gratis (los sobrantes se conservan).
function sumarSellos(db, cliente, n) {
  const cada = db.settings.loyaltyBags;
  cliente.stamps += n;
  while (cliente.stamps >= cada) { cliente.stamps -= cada; cliente.freeCredits += 1; }
}

// Quita sellos. Si hay que "deshacer" una bolsa gratis ya ganada, se resta de freeCredits
// (puede quedar en negativo si ya la usó: se compensa con las próximas que gane).
function quitarSellos(db, cliente, n) {
  const cada = db.settings.loyaltyBags;
  cliente.stamps -= n;
  while (cliente.stamps < 0) { cliente.stamps += cada; cliente.freeCredits -= 1; }
}

// Código de amigo: nombre de pila sin acentos, hasta 6 letras + guion + 2 dígitos (ANA-12).
// Si los 100 códigos de ese nombre ya existen, usa 3 dígitos.
function generarCodigoReferido(db, nombre, random) {
  const base = nombreDePila(nombre).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) || 'AMIGO';
  const usados = new Set(db.customers.map((c) => c.referralCode));
  for (const digitos of [2, 3]) {
    const tope = 10 ** digitos;
    for (let intento = 0; intento < tope * 3; intento++) {
      const codigo = `${base}-${String(random(tope)).padStart(digitos, '0')}`;
      if (!usados.has(codigo)) return codigo;
    }
  }
  throw new Error('No se pudo generar un código de amigo');
}

// El pedido pasa a pagado por primera vez: sellos, código de amigo y premio a quien recomendó.
function aplicarPago(db, pedido, now, random) {
  const cliente = buscarCliente(db, pedido.phone);
  const pagadas = pedido.items.reduce((s, i) => s + i.qty, 0) - pedido.freeBags; // las gratis no suman
  pedido.stampsAdded = pagadas;
  cliente.totalBags += pagadas;
  sumarSellos(db, cliente, pagadas);
  if (!cliente.referralCode) cliente.referralCode = generarCodigoReferido(db, cliente.name, random);

  const mes = mesMexico(now);
  const dueno = pedido.referrerPhone && buscarCliente(db, pedido.referrerPhone);
  if (dueno && (dueno.referralRewards[mes] ?? 0) < db.settings.referralMonthlyCap) {
    dueno.referralRewards[mes] = (dueno.referralRewards[mes] ?? 0) + 1;
    dueno.freeCredits += 1;
    pedido.referralRewardGiven = { phone: dueno.phone, month: mes };
  }
  pedido.paidApplied = true;
  pedido.paidAt = new Date(now).toISOString();
}

// Deshace lo anterior (regresar a "recibido" o cancelar un pedido ya pagado).
function revertirPago(db, pedido) {
  const cliente = buscarCliente(db, pedido.phone);
  if (cliente) {
    cliente.totalBags -= pedido.stampsAdded;
    quitarSellos(db, cliente, pedido.stampsAdded);
  }
  const premio = pedido.referralRewardGiven;
  const dueno = premio && buscarCliente(db, premio.phone);
  if (dueno) {
    dueno.freeCredits -= 1;
    dueno.referralRewards[premio.month] = Math.max(0, (dueno.referralRewards[premio.month] ?? 0) - 1);
  }
  pedido.paidApplied = false; pedido.paidAt = null; pedido.stampsAdded = 0; pedido.referralRewardGiven = null;
}

// ---------------------------------------------------------------- Cambiar estado

// Regresa las bolsas a existencia y las bolsas gratis apartadas (cancelar o borrar).
function liberarPedido(db, pedido) {
  for (const i of pedido.items) {
    const p = db.products.find((x) => x.id === i.productId);
    if (p) p.stock += i.qty;
  }
  const cliente = buscarCliente(db, pedido.phone);
  if (cliente) cliente.freeCredits += pedido.freeBags;
}

function cancelar(db, pedido) {
  if (pedido.paidApplied) revertirPago(db, pedido);
  liberarPedido(db, pedido);
}

const buscarPorFolio = (db, folio) => {
  const f = normalizarFolio(folio);
  return f ? db.orders.find((o) => o.folio === f) : undefined;
};

export function cambiarEstado(db, folio, nuevo, { now = new Date(), random = randomInt } = {}) {
  const pedido = buscarPorFolio(db, folio);
  if (!pedido) throw new ErrorUsuario('Pedido no encontrado');
  if (!ESTADOS.includes(nuevo)) throw new ErrorUsuario('Estado no válido');
  if (pedido.status === 'cancelado') throw new ErrorUsuario('Un pedido cancelado no se puede reactivar');
  if (pedido.status === nuevo) return pedido;

  if (nuevo === 'cancelado') cancelar(db, pedido);
  else if (ESTADOS_PAGADOS.includes(nuevo) && !pedido.paidApplied) aplicarPago(db, pedido, now, random);
  else if (nuevo === 'recibido' && pedido.paidApplied) revertirPago(db, pedido);

  pedido.status = nuevo;
  pedido.history.push({ status: nuevo, at: new Date(now).toISOString() });
  return pedido;
}

// Borrar un pedido: si seguía activo, primero se deshace todo como si se cancelara.
export function borrarPedido(db, folio) {
  const pedido = buscarPorFolio(db, folio);
  if (!pedido) throw new ErrorUsuario('Pedido no encontrado');
  if (pedido.status !== 'cancelado') cancelar(db, pedido);
  db.orders.splice(db.orders.indexOf(pedido), 1);
}

// ---------------------------------------------------------------- Rastreo y cliente frecuente

// Folio + últimos 4 dígitos del WhatsApp. Cualquier falla da el mismo error genérico.
export function buscarPedido(db, folio, ultimos4) {
  const pedido = buscarPorFolio(db, folio);
  const ok = pedido && /^\d{4}$/.test(String(ultimos4 ?? '').trim()) && pedido.phone.endsWith(String(ultimos4).trim());
  if (!ok) throw new ErrorUsuario(ERROR_RASTREO);
  return pedido;
}

// Datos de la tarjeta de sellos. Sin nombre ni pedidos: solo lo necesario.
export function resumenCliente(db, telefono) {
  const cliente = buscarCliente(db, normalizarTelefono(telefono));
  const cada = db.settings.loyaltyBags;
  if (!cliente || (cliente.totalBags === 0 && !cliente.referralCode)) return { found: false, stampsNeeded: cada };
  return {
    found: true, stamps: cliente.stamps, stampsNeeded: cada, freeCredits: Math.max(0, cliente.freeCredits),
    referralCode: cliente.referralCode, totalBags: cliente.totalBags,
  };
}

// ---------------------------------------------------------------- Reseñas

// datos: { folio, last4, stars, flavor, comment, improve, allowPublish, displayName }
export function crearResena(db, datos, { now = new Date() } = {}) {
  const pedido = buscarPedido(db, datos?.folio, datos?.last4);
  if (pedido.status !== 'entregado') throw new ErrorUsuario('Solo puedes dejar reseña de pedidos entregados');
  if (pedido.reviewed) throw new ErrorUsuario('Ya dejaste tu reseña de este pedido');
  const stars = Number(datos?.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new ErrorUsuario('Elige de 1 a 5 estrellas');

  const resena = {
    id: `${pedido.folio}`, folio: pedido.folio, stars,
    flavor: recortar(datos?.flavor, 60),
    comment: recortar(datos?.comment, 600),
    improve: recortar(datos?.improve, 600), // privado: solo lo ve el admin
    allowPublish: datos?.allowPublish === true,
    name: recortar(datos?.displayName, 40) || nombreDePila(pedido.name),
    status: 'pendiente',
    createdAt: new Date(now).toISOString(),
  };
  db.reviews.push(resena);
  pedido.reviewed = true;
  const cliente = buscarCliente(db, pedido.phone);
  if (cliente) sumarSellos(db, cliente, 1); // reseñar suma 1 sello
  return resena;
}

// Reseñas que se ven en el sitio: aprobadas Y con permiso del cliente. Sin el campo privado.
export function resenasPublicas(db) {
  const lista = db.reviews
    .filter((r) => r.status === 'aprobada' && r.allowPublish)
    .map(({ id, stars, flavor, comment, name, createdAt }) => ({ id, stars, flavor, comment, name, createdAt }));
  const promedio = lista.length ? Math.round((lista.reduce((s, r) => s + r.stars, 0) / lista.length) * 10) / 10 : 0;
  return { reviews: lista, count: lista.length, average: promedio };
}

// ---------------------------------------------------------------- Comisión

// Ventas del mes = total − envío de los pedidos pagados ese mes (hora de México) y no cancelados.
export function resumenComision(db, mes) {
  const pagados = db.orders.filter((o) => o.status !== 'cancelado' && o.paidAt && mesMexico(o.paidAt) === mes);
  const ventas = pagados.reduce((s, o) => s + o.total - o.shipping, 0);
  const porcentaje = db.settings.commissionPercent;
  return {
    month: mes, sales: ventas, paidOrders: pagados.length, percent: porcentaje,
    commission: Math.round((ventas * porcentaje) / 100), show: porcentaje > 0,
  };
}

// ---------------------------------------------------------------- Ajuste manual (admin)

// Para compras hechas en persona o por WhatsApp: la dueña corrige sellos y bolsas gratis.
export function ajustarCliente(db, telefono, { stamps, freeCredits }) {
  const cliente = buscarCliente(db, normalizarTelefono(telefono));
  if (!cliente) throw new ErrorUsuario('Cliente no encontrado');
  const tope = db.settings.loyaltyBags - 1;
  const entero = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  if (stamps !== undefined && !entero(stamps, tope)) throw new ErrorUsuario(`Los sellos deben ser un número de 0 a ${tope}`);
  if (freeCredits !== undefined && !entero(freeCredits, 999)) throw new ErrorUsuario('Las bolsas gratis deben ser un número de 0 a 999');
  if (stamps !== undefined) cliente.stamps = stamps;
  if (freeCredits !== undefined) cliente.freeCredits = freeCredits;
  return cliente;
}
