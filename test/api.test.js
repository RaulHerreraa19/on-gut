// Pruebas de la API: arranca la app de verdad en un puerto libre con una carpeta de datos temporal.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'ongut-test-'));
process.env.ONGUT_DATA = carpeta;       // antes de importar db.js
process.env.ADMIN_PASSWORD = 'clave-de-prueba';
const { iniciarDb, obtenerDb } = await import('../lib/db.js');
const { crearApp } = await import('../lib/app.js');
const { crearToken, tokenValido, crearBloqueoLogin } = await import('../lib/auth.js');

iniciarDb();
obtenerDb().products.find((p) => p.id === 'jicama-adobado').stock = 100; // suficiente para todos los pedidos de prueba
const servidores = [];
async function levantar() {
  const server = crearApp().listen(0);
  await new Promise((ok) => server.once('listening', ok));
  servidores.push(server);
  return `http://127.0.0.1:${server.address().port}`;
}
after(() => { servidores.forEach((s) => s.close()); fs.rmSync(carpeta, { recursive: true, force: true }); });

// Cliente mínimo: guarda la cookie de sesión si la hay.
function cliente(base) {
  let cookie = '';
  const llamar = async (metodo, ruta, cuerpo) => {
    const res = await fetch(base + ruta, {
      method: metodo,
      headers: { ...(cuerpo !== undefined && { 'Content-Type': 'application/json' }), ...(cookie && { Cookie: cookie }) },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
    const set = res.headers.getSetCookie?.()[0];
    if (set) cookie = set.startsWith(`og_admin=;`) ? '' : set.split(';')[0];
    const tipo = res.headers.get('content-type') ?? '';
    return { status: res.status, res, datos: tipo.includes('json') ? await res.json() : new TextDecoder('utf-8', { ignoreBOM: true }).decode(await res.arrayBuffer()), set }; // ignoreBOM: conserva el BOM para poder comprobarlo
  };
  return { get: (r) => llamar('GET', r), post: (r, b = {}) => llamar('POST', r, b), patch: (r, b = {}) => llamar('PATCH', r, b),
    put: (r, b = {}) => llamar('PUT', r, b), del: (r) => llamar('DELETE', r) };
}

const PEDIDO = { items: [{ productId: 'jicama-adobado', qty: 3 }], name: 'Ana López', phone: '312 111 0000', delivery: 'domicilio', address: 'Calle 1 #2', colonia: 'Centro' };
const PNG = 'data:image/png;base64,' + Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]).toString('base64');

describe('Sesión y límites (auth)', () => {
  test('el token sirve, caduca y no se puede alterar', () => {
    const t = crearToken(1000);
    assert.equal(tokenValido(t, 2000), true);
    assert.equal(tokenValido(t, 1000 + 13 * 3600 * 1000), false);
    assert.equal(tokenValido(t.slice(0, -2) + 'xx', 2000), false);
    assert.equal(tokenValido('basura', 2000), false);
    const otra = process.env.ADMIN_PASSWORD; process.env.ADMIN_PASSWORD = 'otra-clave';
    assert.equal(tokenValido(t, 2000), false); // cambiar la contraseña cierra las sesiones
    process.env.ADMIN_PASSWORD = otra;
  });
  test('5 fallos bloquean 15 minutos y luego se libera', () => {
    let ahora = 0; const b = crearBloqueoLogin({ ahora: () => ahora });
    for (let i = 0; i < 4; i++) b.fallo('ip');
    assert.equal(b.restante('ip'), 0);
    b.fallo('ip');
    assert.equal(b.restante('ip'), 15 * 60 * 1000);
    ahora = 15 * 60 * 1000 + 1;
    assert.equal(b.restante('ip'), 0);
  });
});

describe('API pública', () => {
  let c;
  before(async () => { c = cliente(await levantar()); });

  test('catálogo: sin Tajín (oculto), agotados al final, sin datos bancarios', async () => {
    const { status, datos } = await c.get('/api/catalog');
    assert.equal(status, 200);
    assert.ok(!datos.products.some((p) => p.id === 'jicama-tajin'));
    assert.equal(datos.products.at(-1).id, 'jicama-salsa-negra');
    assert.equal(datos.products.at(-1).soldOut, true);
    assert.equal(datos.settings.shippingCost, 60);
    assert.equal('bankClabe' in datos.settings, false);
    assert.deepEqual(datos.venues.map((v) => v.id), ['mercado-organico']);
  });

  test('cotizar devuelve el desglose y no filtra datos de otros', async () => {
    const q = await c.post('/api/quote', { items: [{ productId: 'jicama-adobado', qty: 2 }], delivery: 'domicilio' });
    assert.equal(q.datos.total, 140);
    assert.equal('ownerPhone' in q.datos.referral, false);
    const mal = await c.post('/api/quote', { items: [{ productId: 'jicama-fuego', qty: 9 }] });
    assert.equal(mal.status, 400); assert.match(mal.datos.error, /Solo quedan 4 bolsas/);
  });

  test('crear pedido y rastrearlo (folio en minúsculas + 4 dígitos)', async () => {
    const nuevo = await c.post('/api/orders', PEDIDO);
    assert.equal(nuevo.status, 201);
    assert.match(nuevo.datos.folio, /^OG-[A-Z2-9]{5}$/);
    assert.equal(nuevo.datos.total, 180);
    assert.equal('phone' in nuevo.datos, false);
    assert.equal(nuevo.datos.payment.bankClabe, ''); // aún sin datos bancarios
    const ok = await c.post('/api/orders/track', { folio: nuevo.datos.folio.toLowerCase(), last4: '0000' });
    assert.equal(ok.status, 200); assert.equal(ok.datos.folio, nuevo.datos.folio);
    const mal = await c.post('/api/orders/track', { folio: nuevo.datos.folio, last4: '9999' });
    const noExiste = await c.post('/api/orders/track', { folio: 'OG-ZZZZZ', last4: '0000' });
    assert.equal(mal.status, 400);
    assert.deepEqual(mal.datos, noExiste.datos); // mismo error genérico
  });

  test('errores de usuario salen como { error } en español; JSON roto no tumba el servidor', async () => {
    const r = await c.post('/api/orders', { ...PEDIDO, name: '' });
    assert.equal(r.status, 400); assert.equal(r.datos.error, 'Escribe tu nombre');
    const base = `http://127.0.0.1:${servidores[0].address().port}`;
    const roto = await fetch(base + '/api/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{no es json' });
    assert.equal(roto.status, 400); assert.deepEqual(await roto.json(), { error: 'Solicitud no válida' });
  });

  test('cliente frecuente valida el teléfono', async () => {
    assert.equal((await c.post('/api/loyalty', { phone: '123' })).status, 400);
    assert.equal((await c.post('/api/loyalty', { phone: '3121110000' })).datos.found, false);
  });

  test('limita intentos por IP (rastreo: 20 por ventana)', async () => {
    const otro = cliente(await levantar());
    let ultimo;
    for (let i = 0; i < 21; i++) ultimo = await otro.post('/api/orders/track', { folio: 'OG-ZZZZZ', last4: '0000' });
    assert.equal(ultimo.status, 429);
    assert.match(ultimo.datos.error, /Demasiados intentos/);
  });
});

describe('API de administración', () => {
  let c, base;
  before(async () => { base = await levantar(); c = cliente(base); });

  test('sin sesión todo da 401', async () => {
    for (const r of ['/api/admin/summary', '/api/admin/orders', '/api/admin/orders.csv', '/api/admin/settings', '/api/admin/customers', '/api/admin/nada']) {
      assert.equal((await c.get(r)).status, 401, r);
    }
    assert.equal((await c.post('/api/admin/upload', { dataUrl: PNG })).status, 401);
  });

  test('login: contraseña mala = 401; buena = cookie httpOnly + SameSite=Strict', async () => {
    assert.equal((await c.post('/api/admin/login', { password: 'mala' })).status, 401);
    const ok = await c.post('/api/admin/login', { password: 'clave-de-prueba' });
    assert.equal(ok.status, 200);
    assert.match(ok.set, /HttpOnly/i); assert.match(ok.set, /SameSite=Strict/i);
    assert.equal((await c.get('/api/admin/me')).status, 200);
  });

  test('5 contraseñas malas bloquean, incluso con la buena', async () => {
    const otro = cliente(await levantar());
    for (let i = 0; i < 5; i++) await otro.post('/api/admin/login', { password: 'mala' });
    const r = await otro.post('/api/admin/login', { password: 'clave-de-prueba' });
    assert.equal(r.status, 429);
    assert.equal((await otro.get('/api/admin/me')).status, 401);
  });

  test('flujo: pedido → pagado → sellos, resumen, notas, CSV', async () => {
    const pub = cliente(base);
    const { datos: pedido } = await pub.post('/api/orders', PEDIDO);
    const lista = await c.get('/api/admin/orders?status=recibido');
    assert.ok(lista.datos.some((o) => o.folio === pedido.folio));
    assert.equal((await c.get('/api/admin/orders?status=raro')).status, 400);

    const pagado = await c.patch(`/api/admin/orders/${pedido.folio}/status`, { status: 'pagado' });
    assert.equal(pagado.datos.status, 'pagado');
    assert.equal((await pub.post('/api/loyalty', { phone: '3121110000' })).datos.stamps, 3);
    assert.equal((await pub.post('/api/orders/track', { folio: pedido.folio, last4: '0000' })).datos.payment, null);

    const notas = await c.patch(`/api/admin/orders/${pedido.folio}/notes`, { adminNotes: 'Entregar por la tarde' });
    assert.equal(notas.datos.adminNotes, 'Entregar por la tarde');

    const resumen = (await c.get('/api/admin/summary')).datos;
    assert.equal(resumen.counts.pagado, 1);
    assert.equal(resumen.month.sales, 120);
    assert.ok(resumen.missing.some((m) => /WhatsApp/.test(m.texto)));

    const csv = await c.get('/api/admin/orders.csv');
    assert.ok(csv.datos.startsWith('\uFEFFFolio,'));
    assert.match(csv.datos, new RegExp(pedido.folio));
    assert.match(csv.res.headers.get('content-disposition'), /attachment/);

    assert.equal((await c.patch(`/api/admin/orders/${pedido.folio}/status`, { status: 'cancelado' })).datos.status, 'cancelado');
    const tras = (await pub.post('/api/loyalty', { phone: '3121110000' })).datos;
    assert.equal(tras.stamps, 0); // los sellos se restaron (el código de amigo ya generado se conserva)
    assert.equal((await c.patch(`/api/admin/orders/${pedido.folio}/status`, { status: 'pagado' })).status, 400); // no se reactiva
    assert.equal((await c.del(`/api/admin/orders/${pedido.folio}`)).status, 200);
  });

  test('el CSV neutraliza fórmulas en textos escritos por clientes', async () => {
    const pub = cliente(base);
    await pub.post('/api/orders', { ...PEDIDO, phone: '3122220000', name: '=HYPERLINK("x")', notes: 'a, "b"' });
    const csv = (await c.get('/api/admin/orders.csv')).datos;
    assert.match(csv, /"'=HYPERLINK\(""x""\)"/);
    assert.match(csv, /"a, ""b"""/);
  });

  test('productos: crear, editar, existencia, validar y borrar', async () => {
    const nuevo = await c.post('/api/admin/products', { name: 'Jícama Limón', price: 45, stock: 6, grams: 90 });
    assert.equal(nuevo.status, 201); assert.equal(nuevo.datos.id, 'jicama-limon'); assert.equal(nuevo.datos.active, true);
    assert.equal((await c.post('/api/admin/products', { name: 'Jícama Limón', price: 45 })).datos.id, 'jicama-limon-2');
    assert.equal((await c.post('/api/admin/products', { name: 'X' })).status, 400);
    assert.equal((await c.patch('/api/admin/products/jicama-limon', { price: -1 })).status, 400);
    assert.equal((await c.patch('/api/admin/products/jicama-limon', { image: '/etc/passwd' })).status, 400);
    assert.equal((await c.patch('/api/admin/products/jicama-limon', { stock: 12, soldOut: true })).datos.stock, 12);
    const catalogo = (await cliente(base).get('/api/catalog')).datos;
    assert.equal(catalogo.products.find((p) => p.id === 'jicama-limon').soldOut, true);
    assert.equal((await c.del('/api/admin/products/jicama-limon')).status, 200);
    assert.equal((await c.del('/api/admin/products/jicama-limon')).status, 400);
  });

  test('activar el Tajín lo muestra en el catálogo', async () => {
    await c.patch('/api/admin/products/jicama-tajin', { active: true, stock: 5 });
    assert.ok((await cliente(base).get('/api/catalog')).datos.products.some((p) => p.id === 'jicama-tajin'));
  });

  test('subir foto: acepta imágenes reales y rechaza lo demás', async () => {
    const ok = await c.post('/api/admin/upload', { dataUrl: PNG });
    assert.equal(ok.status, 200); assert.match(ok.datos.url, /^\/uploads\/[0-9a-f]{16}\.png$/);
    const servida = await fetch(base + ok.datos.url);
    assert.equal(servida.status, 200); assert.equal(servida.headers.get('content-type'), 'image/png');
    assert.equal((await c.post('/api/admin/upload', { dataUrl: 'data:text/html;base64,PGI+' })).status, 400);
    assert.equal((await c.post('/api/admin/upload', { dataUrl: 'data:image/png;base64,' + Buffer.from('no soy png').toString('base64') })).status, 400);
    const grande = 'data:image/png;base64,' + Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(5 * 1024 * 1024)]).toString('base64');
    assert.equal((await c.post('/api/admin/upload', { dataUrl: grande })).status, 400);
  });

  test('puntos de venta: validar link de Maps (solo https) y confirmar', async () => {
    assert.equal((await c.post('/api/admin/venues', { name: 'Café Sol', mapsUrl: 'javascript:alert(1)' })).status, 400);
    assert.equal((await c.post('/api/admin/venues', { name: 'Café Sol', mapsUrl: 'http://maps.google.com/x' })).status, 400);
    const v = await c.post('/api/admin/venues', { name: 'Café Sol', address: 'Centro', mapsUrl: 'https://maps.google.com/x' });
    assert.equal(v.status, 201); assert.equal(v.datos.confirmed, false);
    const antes = (await cliente(base).get('/api/catalog')).datos.venues.length;
    await c.patch(`/api/admin/venues/${v.datos.id}`, { confirmed: true });
    assert.equal((await cliente(base).get('/api/catalog')).datos.venues.length, antes + 1);
    assert.equal((await c.del(`/api/admin/venues/${v.datos.id}`)).status, 200);
  });

  test('ajustes: se normalizan y validan; el WhatsApp aparece en el catálogo', async () => {
    const r = await c.put('/api/admin/settings', { whatsapp: '312 555 0000', bankClabe: '0123 4567 8901 2345 67', instagram: 'https://instagram.com/ongut', shippingCost: '70' });
    assert.equal(r.datos.whatsapp, '523125550000'); assert.equal(r.datos.bankClabe, '012345678901234567'); assert.equal(r.datos.shippingCost, 70);
    assert.equal((await c.put('/api/admin/settings', { bankClabe: '123' })).status, 400);
    assert.equal((await c.put('/api/admin/settings', { instagram: 'instagram.com/x' })).status, 400);
    assert.equal((await c.put('/api/admin/settings', { whatsapp: '555' })).status, 400);
    assert.equal((await c.put('/api/admin/settings', { shippingCost: 'mucho' })).status, 400);
    assert.equal((await cliente(base).get('/api/catalog')).datos.settings.whatsapp, '523125550000');
    assert.equal('bankClabe' in (await cliente(base).get('/api/catalog')).datos.settings, false);
    await c.put('/api/admin/settings', { shippingCost: 60 });
  });

  test('clientes: búsqueda y ajuste manual de sellos', async () => {
    const lista = await c.get('/api/admin/customers?q=' + encodeURIComponent('lópez'));
    const ana = lista.datos.find((x) => x.phone === '3121110000');
    assert.ok(ana); assert.ok(ana.orders >= 0);
    assert.equal((await c.get('/api/admin/customers?q=3121110')).datos.length >= 1, true);
    const aj = await c.patch('/api/admin/customers/3121110000', { stamps: 2, freeCredits: 1 });
    assert.equal(aj.datos.stamps, 2); assert.equal(aj.datos.freeCredits, 1);
    assert.equal((await c.patch('/api/admin/customers/3121110000', { stamps: 5 })).status, 400); // 5 sellos = bolsa gratis, no sello
    assert.equal((await c.patch('/api/admin/customers/0000000000', { stamps: 1 })).status, 400);
  });

  test('reseñas: del cliente al sitio pasando por aprobación', async () => {
    const pub = cliente(base);
    const { datos: p } = await pub.post('/api/orders', { ...PEDIDO, phone: '3123330000', name: 'Beto Ruiz' });
    const datos = { folio: p.folio, last4: '0000', stars: 5, flavor: 'Jícama Adobada', comment: 'Rica <b>!</b>', improve: 'Más picante', allowPublish: true };
    assert.equal((await pub.post('/api/reviews', datos)).status, 400); // aún no entregado
    await c.patch(`/api/admin/orders/${p.folio}/status`, { status: 'entregado' });
    assert.equal((await pub.post('/api/reviews', datos)).status, 201);
    assert.equal((await pub.post('/api/reviews', datos)).status, 400); // una por pedido
    assert.equal((await pub.get('/api/reviews')).datos.count, 0); // pendiente: no se ve

    const admin = (await c.get('/api/admin/reviews')).datos[0];
    assert.equal(admin.improve, 'Más picante'); // el admin sí ve lo privado
    assert.equal((await c.get('/api/admin/summary')).datos.pendingReviews, 1);
    await c.patch(`/api/admin/reviews/${admin.id}`, { status: 'aprobada' });
    const publico = (await pub.get('/api/reviews')).datos;
    assert.equal(publico.count, 1); assert.equal(publico.reviews[0].name, 'Beto');
    assert.equal('improve' in publico.reviews[0], false);
    assert.equal((await c.del(`/api/admin/reviews/${admin.id}`)).status, 200);
  });

  test('logout cierra la sesión', async () => {
    await c.post('/api/admin/logout');
    assert.equal((await c.get('/api/admin/me')).status, 401);
  });
});

describe('Sitio', () => {
  test('rutas del sitio responden index.html, /api desconocido es JSON y archivos faltantes dan 404', async () => {
    const base = await levantar();
    assert.match(await (await fetch(base + '/carrito')).text(), /On Gut/);
    assert.equal((await fetch(base + '/api/x')).status, 404);
    assert.equal((await fetch(base + '/foto.jpg')).status, 404);
    assert.equal((await fetch(base + '/')).headers.get('x-content-type-options'), 'nosniff');
    assert.ok((await (await fetch(base + '/')).text()).includes(`content="${base}/img/og-image.jpg"`)); // og:image con dominio completo
    assert.equal((await fetch(base + '/manifest.webmanifest')).status, 200);
  });
});
