// Pruebas de las reglas de negocio (docs/02-reglas-negocio.md). Correr con: npm test
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { crearBaseInicial } from '../lib/seed.js';
import {
  ErrorUsuario, normalizarTelefono, normalizarFolio, generarFolio, cotizar, crearPedido, cambiarEstado,
  borrarPedido, buscarPedido, resumenCliente, crearResena, resenasPublicas, resumenComision, estaAgotado, mesMexico,
} from '../lib/logic.js';

const DIC = new Date('2026-12-10T18:00:00Z');
const ENE = new Date('2027-01-10T18:00:00Z');
const stock = (db, id) => db.products.find((p) => p.id === id).stock;
const cliente = (db, tel) => db.customers.find((c) => c.phone === tel);

// Base nueva con mucha existencia para no estorbar en las pruebas de sellos.
function nuevaDb() {
  const db = crearBaseInicial();
  for (const p of db.products) if (p.active && !p.soldOut) p.stock = 100;
  return db;
}

// Crea un pedido a domicilio con valores por omisión.
function pedir(db, extra = {}) {
  return crearPedido(db, {
    items: [{ productId: 'jicama-adobado', qty: 3 }],
    name: 'Ana López', phone: '3121110000', delivery: 'domicilio', address: 'Calle 1 #2', colonia: 'Centro',
    ...extra,
  });
}
const pagar = (db, p, now = DIC) => cambiarEstado(db, p.folio, 'pagado', { now });

// Generador "al azar" predecible: devuelve los valores de la lista y luego sigue con 0.
const secuencia = (...valores) => { let i = 0; return () => valores[i++] ?? 0; };

describe('Normalizar teléfono y folio', () => {
  test('acepta 52, +52, 521, espacios y guiones y deja 10 dígitos', () => {
    for (const t of ['3121234567', '52 312 123 4567', '+52 (312) 123-4567', '521 312 123 4567', '312-123-4567']) {
      assert.equal(normalizarTelefono(t), '3121234567', t);
    }
  });
  test('rechaza teléfonos que no son de 10 dígitos', () => {
    for (const t of ['', null, '12345', '31212345678', 'abc']) assert.equal(normalizarTelefono(t), null, String(t));
  });
  test('folio: mayúsculas, sin espacios/guiones, con o sin OG', () => {
    assert.equal(normalizarFolio('og x7k2p'), 'OG-X7K2P');
    assert.equal(normalizarFolio('OG-X7K2P'), 'OG-X7K2P');
    assert.equal(normalizarFolio('x7k2p'), 'OG-X7K2P');
    assert.equal(normalizarFolio(' og-x7k 2p '), 'OG-X7K2P');
    assert.equal(normalizarFolio('basura'), null);
    assert.equal(normalizarFolio('OG-X7K0P'), null); // el 0 no existe en el alfabeto
  });
});

describe('Folios ✅', () => {
  test('formato OG- + 5 caracteres sin 0/O/1/I', () => {
    const db = nuevaDb();
    for (let i = 0; i < 200; i++) assert.match(generarFolio(db), /^OG-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}$/);
  });
  test('es único: si sale uno repetido, genera otro', () => {
    const db = nuevaDb();
    db.orders.push({ folio: 'OG-AAAAA' });
    // primeros 5 números dan AAAAA (repetido), los siguientes 5 dan BBBBB
    assert.equal(generarFolio(db, secuencia(0, 0, 0, 0, 0, 1, 1, 1, 1, 1)), 'OG-BBBBB');
  });
  test('rastrear exige folio + últimos 4 y da el mismo error genérico si falla', () => {
    const db = nuevaDb();
    const p = pedir(db);
    assert.equal(buscarPedido(db, p.folio.toLowerCase(), '0000').folio, p.folio);
    const mensajes = [
      () => buscarPedido(db, p.folio, '9999'),
      () => buscarPedido(db, 'OG-ZZZZZ', '0000'),
      () => buscarPedido(db, p.folio, ''),
      () => buscarPedido(db, 'nada', '0000'),
    ].map((f) => { try { f(); } catch (e) { return e.message; } });
    assert.equal(new Set(mensajes).size, 1);
    assert.match(mensajes[0], /No encontramos un pedido/);
  });
});

describe('Cotizar y precios ✅', () => {
  test('subtotal + envío a domicilio ($60)', () => {
    const q = cotizar(nuevaDb(), { items: [{ productId: 'jicama-adobado', qty: 2 }], delivery: 'domicilio' });
    assert.equal(q.subtotal, 80); assert.equal(q.shipping, 60); assert.equal(q.total, 140);
  });
  test('recoger en punto no cobra envío', () => {
    const q = cotizar(nuevaDb(), { items: [{ productId: 'jicama-adobado', qty: 2 }], delivery: 'punto' });
    assert.equal(q.shipping, 0); assert.equal(q.total, 80);
  });
  test('el costo de envío sale de los ajustes', () => {
    const db = nuevaDb(); db.settings.shippingCost = 45;
    assert.equal(cotizar(db, { items: [{ productId: 'jicama-adobado', qty: 1 }] }).total, 85);
  });
  test('ignora productos inexistentes o inactivos y cantidades inválidas; junta repetidos', () => {
    const q = cotizar(nuevaDb(), { items: [
      { productId: 'no-existe', qty: 2 }, { productId: 'jicama-tajin', qty: 2 },
      { productId: 'jicama-adobado', qty: 0 }, { productId: 'jicama-adobado', qty: -3 },
      { productId: 'jicama-fuego', qty: 1 }, { productId: 'jicama-fuego', qty: 2.9 },
    ] });
    assert.deepEqual(q.lines.map((l) => [l.productId, l.qty]), [['jicama-fuego', 3]]);
  });
  test('la cantidad máxima por producto es 50', () => {
    const db = nuevaDb(); db.products.find((p) => p.id === 'jicama-fuego').stock = 500;
    assert.equal(cotizar(db, { items: [{ productId: 'jicama-fuego', qty: 999 }] }).lines[0].qty, 50);
  });
  test('producto agotado (stock 0 o marcado) da error claro', () => {
    const db = crearBaseInicial();
    assert.throws(() => cotizar(db, { items: [{ productId: 'jicama-salsa-negra', qty: 1 }] }), /Jícama Salsa Negra está agotado/);
    db.products.find((p) => p.id === 'jicama-adobado').soldOut = true;
    assert.throws(() => cotizar(db, { items: [{ productId: 'jicama-adobado', qty: 1 }] }), /agotado/);
  });
  test('pedir más de lo que hay: "Solo quedan N bolsas de NOMBRE"', () => {
    const db = crearBaseInicial(); // Fuego tiene 4
    assert.throws(() => cotizar(db, { items: [{ productId: 'jicama-fuego', qty: 5 }] }), (e) =>
      e instanceof ErrorUsuario && e.message === 'Solo quedan 4 bolsas de Jícama Sabor Fuego');
    db.products.find((p) => p.id === 'jicama-fuego').stock = 1;
    assert.throws(() => cotizar(db, { items: [{ productId: 'jicama-fuego', qty: 2 }] }), /Solo quedan 1 bolsa de/);
  });
  test('carrito vacío cotiza en ceros sin envío', () => {
    const q = cotizar(nuevaDb(), { items: [] });
    assert.equal(q.total, 0); assert.equal(q.shipping, 0);
  });
  test('el total nunca es negativo', () => {
    const db = nuevaDb();
    db.settings.shippingCost = 0;
    db.customers.push({ phone: '3121110000', name: 'A', stamps: 0, freeCredits: 1, referralCode: null, referralRewards: {}, totalBags: 0 });
    const q = cotizar(db, { items: [{ productId: 'jicama-adobado', qty: 1 }], phone: '3121110000', delivery: 'punto' });
    assert.equal(q.total, 0);
  });
});

describe('Crear pedido: datos obligatorios ✅', () => {
  test('nombre, WhatsApp, dirección y colonia son obligatorios a domicilio', () => {
    const db = nuevaDb();
    assert.throws(() => pedir(db, { name: ' ' }), /nombre/);
    assert.throws(() => pedir(db, { phone: '123' }), /WhatsApp/);
    assert.throws(() => pedir(db, { address: '' }), /dirección/);
    assert.throws(() => pedir(db, { colonia: '' }), /colonia/);
    assert.throws(() => pedir(db, { items: [] }), /carrito está vacío/);
  });
  test('un error no deja el pedido a medias (no descuenta existencias)', () => {
    const db = nuevaDb();
    assert.throws(() => pedir(db, { address: '' }));
    assert.equal(stock(db, 'jicama-adobado'), 100); assert.equal(db.orders.length, 0);
  });
  test('recoger exige un punto confirmado que acepte recoger', () => {
    const db = nuevaDb();
    assert.throws(() => pedir(db, { delivery: 'punto' }), /punto de venta/);
    assert.throws(() => pedir(db, { delivery: 'punto', venueId: 'cafe-local' }), /punto de venta/);
    const p = pedir(db, { delivery: 'punto', venueId: 'mercado-organico', address: '', colonia: '' });
    assert.equal(p.shipping, 0); assert.equal(p.venueName, 'Mercado Orgánico de Colima');
  });
  test('normaliza el teléfono y recorta textos', () => {
    const p = pedir(nuevaDb(), { phone: '+52 1 312 111 0000', name: '  Ana   López  ', notes: 'x'.repeat(999) });
    assert.equal(p.phone, '3121110000'); assert.equal(p.name, 'Ana López'); assert.equal(p.notes.length, 300);
  });
  test('el total del pedido es el de cotizar', () => {
    const db = nuevaDb();
    const items = [{ productId: 'jicama-adobado', qty: 2 }, { productId: 'takis-coliflor-fuego', qty: 1 }];
    const q = cotizar(db, { items, phone: '3121110000', delivery: 'domicilio' });
    assert.equal(pedir(db, { items }).total, q.total);
  });
});

describe('Existencias ✅', () => {
  test('crear el pedido descuenta existencias', () => {
    const db = nuevaDb(); pedir(db);
    assert.equal(stock(db, 'jicama-adobado'), 97);
  });
  test('cancelar o borrar regresa las bolsas', () => {
    const db = nuevaDb();
    const a = pedir(db); cambiarEstado(db, a.folio, 'cancelado');
    assert.equal(stock(db, 'jicama-adobado'), 100);
    const b = pedir(db, { phone: '3122220000' }); borrarPedido(db, b.folio);
    assert.equal(stock(db, 'jicama-adobado'), 100); assert.equal(db.orders.length, 1);
  });
  test('borrar un pedido ya cancelado no regresa las bolsas dos veces', () => {
    const db = nuevaDb();
    const a = pedir(db); cambiarEstado(db, a.folio, 'cancelado'); borrarPedido(db, a.folio);
    assert.equal(stock(db, 'jicama-adobado'), 100);
  });
  test('al llegar a 0 el producto queda agotado solo', () => {
    const db = crearBaseInicial(); // Fuego: 4
    const p = db.products.find((x) => x.id === 'jicama-fuego');
    assert.equal(estaAgotado(p), false);
    pedir(db, { items: [{ productId: 'jicama-fuego', qty: 4 }] });
    assert.equal(p.stock, 0); assert.equal(estaAgotado(p), true);
    assert.throws(() => pedir(db, { items: [{ productId: 'jicama-fuego', qty: 1 }] }), /agotado/);
  });
});

describe('Estados ✅', () => {
  test('guarda historial y un cancelado no se reactiva', () => {
    const db = nuevaDb(); const p = pedir(db);
    pagar(db, p); cambiarEstado(db, p.folio, 'preparando'); cambiarEstado(db, p.folio, 'cancelado');
    assert.deepEqual(p.history.map((h) => h.status), ['recibido', 'pagado', 'preparando', 'cancelado']);
    assert.throws(() => cambiarEstado(db, p.folio, 'pagado'), /no se puede reactivar/);
  });
  test('estado desconocido o folio inexistente dan error', () => {
    const db = nuevaDb(); const p = pedir(db);
    assert.throws(() => cambiarEstado(db, p.folio, 'volando'), /Estado no válido/);
    assert.throws(() => cambiarEstado(db, 'OG-ZZZZZ', 'pagado'), /no encontrado/);
  });
});

describe('Cliente frecuente: compra 5, la 6ª gratis ✅', () => {
  test('cuentan bolsas pagadas, no pedidos (3 bolsas = 3 sellos)', () => {
    const db = nuevaDb(); pagar(db, pedir(db));
    const c = cliente(db, '3121110000');
    assert.equal(c.stamps, 3); assert.equal(c.totalBags, 3); assert.equal(c.freeCredits, 0);
  });
  test('los sellos se suman solo la primera vez que pasa a un estado pagado', () => {
    const db = nuevaDb(); const p = pedir(db);
    pagar(db, p);
    for (const e of ['preparando', 'en_camino', 'entregado']) cambiarEstado(db, p.folio, e);
    assert.equal(cliente(db, '3121110000').stamps, 3);
  });
  test('saltar directo a "entregado" también suma (una sola vez)', () => {
    const db = nuevaDb(); const p = pedir(db);
    cambiarEstado(db, p.folio, 'entregado'); cambiarEstado(db, p.folio, 'pagado');
    assert.equal(cliente(db, '3121110000').stamps, 3);
  });
  test('cada 5 sellos da 1 bolsa gratis y conserva los sobrantes (7 = 1 bolsa + 2 sellos)', () => {
    const db = nuevaDb();
    pagar(db, pedir(db, { items: [{ productId: 'jicama-adobado', qty: 3 }] }));
    pagar(db, pedir(db, { items: [{ productId: 'jicama-adobado', qty: 4 }] }));
    const c = cliente(db, '3121110000');
    assert.equal(c.freeCredits, 1); assert.equal(c.stamps, 2); assert.equal(c.totalBags, 7);
  });
  test('la tarjeta del cliente refleja el avance (3 de 5, luego 1 bolsa y 1 de 5)', () => {
    const db = nuevaDb();
    assert.equal(resumenCliente(db, '3121110000').found, false);
    pagar(db, pedir(db));
    assert.equal(resumenCliente(db, '312 111 0000').stamps, 3);
    pagar(db, pedir(db));
    const r = resumenCliente(db, '3121110000');
    assert.equal(r.stamps, 1); assert.equal(r.freeCredits, 1); assert.equal(r.stampsNeeded, 5);
    assert.equal('name' in r, false); // no expone el nombre
  });
});

describe('Bolsas gratis ✅', () => {
  function clienteConGratis(db, n = 1) {
    pagar(db, pedir(db, { items: [{ productId: 'jicama-adobado', qty: 5 * n }] }));
    assert.equal(cliente(db, '3121110000').freeCredits, n);
  }
  test('se aplican solas y se descuentan las bolsas más baratas', () => {
    const db = nuevaDb();
    db.products.find((p) => p.id === 'takis-coliflor-fuego').price = 30;
    clienteConGratis(db);
    const q = cotizar(db, { items: [{ productId: 'jicama-adobado', qty: 1 }, { productId: 'takis-coliflor-fuego', qty: 1 }], phone: '3121110000' });
    assert.equal(q.freeBags, 1); assert.equal(q.freeDiscount, 30); assert.equal(q.total, 40 + 60);
  });
  test('no se usan más bolsas gratis que bolsas en el carrito', () => {
    const db = nuevaDb(); clienteConGratis(db, 2);
    const p = pedir(db, { items: [{ productId: 'jicama-adobado', qty: 1 }] });
    assert.equal(p.freeBags, 1); assert.equal(cliente(db, '3121110000').freeCredits, 1);
  });
  test('se apartan al crear el pedido y las gratis no suman sellos', () => {
    const db = nuevaDb(); clienteConGratis(db);
    const p = pedir(db, { items: [{ productId: 'jicama-adobado', qty: 2 }] });
    assert.equal(cliente(db, '3121110000').freeCredits, 0);
    assert.equal(p.freeDiscount, 40);
    pagar(db, p);
    assert.equal(cliente(db, '3121110000').stamps, 1); // pagó 1 de 2 bolsas
  });
  test('cancelar devuelve las bolsas gratis apartadas', () => {
    const db = nuevaDb(); clienteConGratis(db);
    const p = pedir(db, { items: [{ productId: 'jicama-adobado', qty: 1 }] });
    assert.equal(cliente(db, '3121110000').freeCredits, 0);
    cambiarEstado(db, p.folio, 'cancelado');
    assert.equal(cliente(db, '3121110000').freeCredits, 1);
  });
  test('borrar un pedido activo también las devuelve', () => {
    const db = nuevaDb(); clienteConGratis(db);
    const p = pedir(db, { items: [{ productId: 'jicama-adobado', qty: 1 }] });
    borrarPedido(db, p.folio);
    assert.equal(cliente(db, '3121110000').freeCredits, 1);
  });
});

describe('Cancelar y regresar a recibido: sellos ✅', () => {
  test('cancelar un pedido ya pagado resta sus sellos y bolsas', () => {
    const db = nuevaDb(); const p = pedir(db); pagar(db, p);
    cambiarEstado(db, p.folio, 'cancelado');
    const c = cliente(db, '3121110000');
    assert.equal(c.stamps, 0); assert.equal(c.totalBags, 0);
  });
  test('regresar de pagado a recibido resta los sellos y volver a pagar los suma otra vez', () => {
    const db = nuevaDb(); const p = pedir(db); pagar(db, p);
    cambiarEstado(db, p.folio, 'recibido');
    assert.equal(cliente(db, '3121110000').stamps, 0);
    pagar(db, p);
    assert.equal(cliente(db, '3121110000').stamps, 3);
  });
  test('si los sellos ya se habían convertido en bolsa gratis, se deshace la bolsa', () => {
    const db = nuevaDb();
    pagar(db, pedir(db, { items: [{ productId: 'jicama-adobado', qty: 3 }] }));
    const p2 = pedir(db, { items: [{ productId: 'jicama-adobado', qty: 3 }] }); pagar(db, p2);
    assert.equal(cliente(db, '3121110000').freeCredits, 1);
    cambiarEstado(db, p2.folio, 'recibido');
    const c = cliente(db, '3121110000');
    assert.equal(c.freeCredits, 0); assert.equal(c.stamps, 3);
  });
});

describe('Referidos ✅', () => {
  // Ana paga su primer pedido y obtiene código.
  function conDuena(random = secuencia(12)) {
    const db = nuevaDb();
    cambiarEstado(db, pedir(db).folio, 'pagado', { now: DIC, random });
    return db;
  }
  const amigo = (db, n = 1, extra = {}) => pedir(db, {
    phone: `312333000${n}`, name: `Amigo ${n}`, referralCode: cliente(db, '3121110000').referralCode,
    items: [{ productId: 'jicama-adobado', qty: 2 }], ...extra,
  });

  test('el código aparece tras el primer pedido pagado, no antes', () => {
    const db = nuevaDb(); const p = pedir(db);
    assert.equal(cliente(db, '3121110000').referralCode, null);
    cambiarEstado(db, p.folio, 'pagado', { random: secuencia(12) });
    assert.equal(cliente(db, '3121110000').referralCode, 'ANA-12');
  });
  test('formato: nombre de pila sin acentos, mayúsculas, máximo 6 letras', () => {
    const db = nuevaDb();
    const p = pedir(db, { name: 'Raúl Herrera', phone: '3129990000' });
    cambiarEstado(db, p.folio, 'pagado', { random: secuencia(7) });
    assert.equal(cliente(db, '3129990000').referralCode, 'RAUL-07');
    const q = pedir(db, { name: 'Maximiliano Ñ', phone: '3129990001' });
    cambiarEstado(db, q.folio, 'pagado', { random: secuencia(5) });
    assert.equal(cliente(db, '3129990001').referralCode, 'MAXIMI-05');
  });
  test('es único: si ya existe, prueba otro; con los 100 usados pasa a 3 dígitos', () => {
    const db = nuevaDb();
    db.customers.push({ phone: '1', name: 'Otra', stamps: 0, freeCredits: 0, referralCode: 'ANA-12', referralRewards: {}, totalBags: 0 });
    cambiarEstado(db, pedir(db).folio, 'pagado', { random: secuencia(12, 13) });
    assert.equal(cliente(db, '3121110000').referralCode, 'ANA-13');

    const lleno = nuevaDb();
    for (let i = 0; i < 100; i++) lleno.customers.push({ phone: `x${i}`, name: 'x', stamps: 0, freeCredits: 0, referralCode: `ANA-${String(i).padStart(2, '0')}`, referralRewards: {}, totalBags: 0 });
    cambiarEstado(lleno, pedir(lleno).folio, 'pagado', { random: () => 5 });
    assert.equal(cliente(lleno, '3121110000').referralCode, 'ANA-005');
  });
  test('el amigo nuevo recibe 10% sobre productos (sin envío), redondeado', () => {
    const db = conDuena();
    const q = cotizar(db, { items: [{ productId: 'jicama-adobado', qty: 2 }], phone: '3123330001', referralCode: 'ana-12', delivery: 'domicilio' });
    assert.equal(q.referral.discount, 8); assert.equal(q.total, 80 - 8 + 60);
    db.products.find((p) => p.id === 'jicama-adobado').price = 45; // 45 * 10% = 4.5 -> 5
    assert.equal(cotizar(db, { items: [{ productId: 'jicama-adobado', qty: 1 }], phone: '3123330001', referralCode: 'ANA-12' }).referral.discount, 5);
  });
  test('mensajes de error del código', () => {
    const db = conDuena();
    const q = (phone, code) => cotizar(db, { items: [{ productId: 'jicama-adobado', qty: 1 }], phone, referralCode: code }).referral.error;
    assert.equal(q('3123330001', 'NOEXISTE-99'), 'Ese código no existe');
    assert.equal(q('3121110000', 'ANA-12'), 'No puedes usar tu propio código');
    pedir(db, { phone: '3124440000', name: 'Beto' }); // Beto ya tiene un pedido activo
    assert.equal(q('3124440000', 'ANA-12'), 'El código de amigo es solo para tu primer pedido');
  });
  test('un pedido cancelado no cuenta como "ya compró" y crear pedido rechaza un código inválido', () => {
    const db = conDuena();
    const viejo = pedir(db, { phone: '3124440000', name: 'Beto' }); cambiarEstado(db, viejo.folio, 'cancelado');
    assert.equal(cotizar(db, { items: [{ productId: 'jicama-adobado', qty: 1 }], phone: '3124440000', referralCode: 'ANA-12' }).referral.error, null);
    assert.throws(() => pedir(db, { phone: '3125550000', referralCode: 'FALSO-00' }), /Ese código no existe/);
  });
  test('quien recomendó gana 1 bolsa cuando el pedido del amigo se paga (no antes)', () => {
    const db = conDuena();
    const p = amigo(db);
    assert.equal(p.referralDiscount, 8);
    assert.equal(cliente(db, '3121110000').freeCredits, 0);
    pagar(db, p);
    assert.equal(cliente(db, '3121110000').freeCredits, 1);
    cambiarEstado(db, p.folio, 'entregado');
    assert.equal(cliente(db, '3121110000').freeCredits, 1); // no se premia dos veces
  });
  test('tope mensual: máximo 5 bolsas por mes y el mes siguiente se reinicia', () => {
    const db = conDuena();
    for (let i = 1; i <= 6; i++) pagar(db, amigo(db, i));
    const dueña = cliente(db, '3121110000');
    assert.equal(dueña.freeCredits, 5);
    assert.equal(dueña.referralRewards['2026-12'], 5);
    pagar(db, amigo(db, 7), ENE);
    assert.equal(cliente(db, '3121110000').freeCredits, 6);
    assert.equal(cliente(db, '3121110000').referralRewards['2027-01'], 1);
  });
  test('si el pedido del amigo se cancela o regresa a recibido, se retira la bolsa ganada', () => {
    const db = conDuena();
    const p = amigo(db, 1); pagar(db, p);
    cambiarEstado(db, p.folio, 'cancelado');
    assert.equal(cliente(db, '3121110000').freeCredits, 0);
    assert.equal(cliente(db, '3121110000').referralRewards['2026-12'], 0);

    const q = amigo(db, 2); pagar(db, q);
    cambiarEstado(db, q.folio, 'recibido');
    assert.equal(cliente(db, '3121110000').freeCredits, 0);
  });
  test('un pedido cancelado antes de pagarse no da premio', () => {
    const db = conDuena();
    const p = amigo(db); cambiarEstado(db, p.folio, 'cancelado');
    assert.equal(cliente(db, '3121110000').freeCredits, 0);
  });
});

describe('Reseñas ✅', () => {
  function entregado(db) {
    const p = pedir(db); cambiarEstado(db, p.folio, 'entregado'); return p;
  }
  const datos = (p, extra = {}) => ({ folio: p.folio, last4: '0000', stars: 5, flavor: 'Jícama Adobada', comment: 'Rica', improve: 'Más picante', allowPublish: true, ...extra });

  test('solo de pedidos entregados', () => {
    const db = nuevaDb(); const p = pedir(db);
    assert.throws(() => crearResena(db, datos(p)), /entregados/);
  });
  test('valida folio + últimos 4 dígitos y las estrellas', () => {
    const db = nuevaDb(); const p = entregado(db);
    assert.throws(() => crearResena(db, datos(p, { last4: '1234' })), /No encontramos/);
    for (const s of [0, 6, 2.5, 'x']) assert.throws(() => crearResena(db, datos(p, { stars: s })), /estrellas/);
  });
  test('una sola por pedido', () => {
    const db = nuevaDb(); const p = entregado(db);
    crearResena(db, datos(p));
    assert.throws(() => crearResena(db, datos(p)), /Ya dejaste/);
  });
  test('entra como pendiente, usa el nombre de pila si no hay nombre y suma 1 sello', () => {
    const db = nuevaDb(); const p = entregado(db); // el pedido de 3 bolsas ya dio 3 sellos
    const r = crearResena(db, datos(p));
    assert.equal(r.status, 'pendiente'); assert.equal(r.name, 'Ana');
    assert.equal(cliente(db, '3121110000').stamps, 4);
  });
  test('el nombre a mostrar se respeta si lo escriben', () => {
    const db = nuevaDb(); const p = entregado(db);
    assert.equal(crearResena(db, datos(p, { displayName: 'Anita' })).name, 'Anita');
  });
  test('el sello de reseña puede completar una bolsa gratis', () => {
    const db = nuevaDb(); const p = pedir(db, { items: [{ productId: 'jicama-adobado', qty: 4 }] });
    pagar(db, p); cambiarEstado(db, p.folio, 'entregado');
    crearResena(db, datos(p));
    assert.equal(cliente(db, '3121110000').freeCredits, 1); assert.equal(cliente(db, '3121110000').stamps, 0);
  });
  test('se muestran solo si están aprobadas Y con permiso; "qué mejorarías" nunca sale', () => {
    const db = nuevaDb();
    const a = entregado(db); const b = pedir(db, { phone: '3122220000' }); cambiarEstado(db, b.folio, 'entregado');
    const c = pedir(db, { phone: '3123330000' }); cambiarEstado(db, c.folio, 'entregado');
    const ra = crearResena(db, datos(a, { stars: 5 }));
    const rb = crearResena(db, { ...datos(b, { stars: 4, allowPublish: false }), last4: '0000' });
    crearResena(db, datos(c, { stars: 1 })); // queda pendiente
    ra.status = 'aprobada'; rb.status = 'aprobada';
    const pub = resenasPublicas(db);
    assert.equal(pub.count, 1); assert.equal(pub.average, 5);
    assert.equal('improve' in pub.reviews[0], false);
    assert.equal('allowPublish' in pub.reviews[0], false);
  });
  test('promedio con varias reseñas', () => {
    const db = nuevaDb();
    for (const [tel, estrellas] of [['3121110000', 5], ['3122220000', 4]]) {
      const p = pedir(db, { phone: tel }); cambiarEstado(db, p.folio, 'entregado');
      crearResena(db, { ...datos(p, { stars: estrellas }), last4: '0000' }).status = 'aprobada';
    }
    assert.equal(resenasPublicas(db).average, 4.5);
  });
});

describe('Comisión ✅', () => {
  test('ventas del mes = total − envío de pedidos pagados ese mes y no cancelados', () => {
    const db = nuevaDb();
    const a = pedir(db); pagar(db, a);                                       // 120 + 60 envío -> 120
    const b = pedir(db, { phone: '3122220000' }); pagar(db, b);              // 120
    const c = pedir(db, { phone: '3123330000' }); pagar(db, c); cambiarEstado(db, c.folio, 'cancelado'); // no cuenta
    pedir(db, { phone: '3124440000' });                                      // sin pagar: no cuenta
    const d = pedir(db, { phone: '3125550000' }); pagar(db, d, ENE);         // pagado en otro mes
    const r = resumenComision(db, '2026-12');
    assert.equal(r.sales, 240); assert.equal(r.paidOrders, 2); assert.equal(r.commission, 24); assert.equal(r.show, true);
    assert.equal(resumenComision(db, '2027-01').sales, 120);
  });
  test('cuenta el mes en que se pagó, no el que se creó', () => {
    const db = nuevaDb();
    const p = crearPedido(db, { items: [{ productId: 'jicama-adobado', qty: 1 }], name: 'A', phone: '3121110000', address: 'x', colonia: 'y' }, { now: new Date('2026-11-30T20:00:00Z') });
    pagar(db, p, DIC);
    assert.equal(resumenComision(db, '2026-11').sales, 0); assert.equal(resumenComision(db, '2026-12').sales, 40);
  });
  test('con 0% se oculta', () => {
    const db = nuevaDb(); db.settings.commissionPercent = 0; pagar(db, pedir(db));
    const r = resumenComision(db, '2026-12'); assert.equal(r.show, false); assert.equal(r.commission, 0);
  });
  test('el mes se calcula en hora de México (1 ene 02:00 UTC sigue siendo diciembre)', () => {
    assert.equal(mesMexico('2027-01-01T02:00:00Z'), '2026-12');
    assert.equal(mesMexico('2027-01-01T07:00:00Z'), '2027-01');
  });
});

describe('Ajuste manual de clientes (admin)', async () => {
  const { ajustarCliente } = await import('../lib/logic.js');
  test('corrige sellos y bolsas gratis, con límites', () => {
    const db = nuevaDb(); pagar(db, pedir(db));
    const c = ajustarCliente(db, '3121110000', { stamps: 4, freeCredits: 2 });
    assert.equal(c.stamps, 4); assert.equal(c.freeCredits, 2);
    assert.throws(() => ajustarCliente(db, '3121110000', { stamps: 5 }), /de 0 a 4/);
    assert.throws(() => ajustarCliente(db, '3121110000', { freeCredits: -1 }), /bolsas gratis/);
    assert.throws(() => ajustarCliente(db, '3120000000', { stamps: 1 }), /no encontrado/);
  });
});
