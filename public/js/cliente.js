// Lo que el navegador recuerda del cliente (solo en este dispositivo, en localStorage).
// - datos: nombre, WhatsApp, dirección y colonia, para no escribirlos en cada compra.
// - pedidos: folio + últimos 4 dígitos de los pedidos hechos aquí, para consultarlos sin volver a escribirlos.
const K_DATOS = 'ongut.cliente';
const K_PEDIDOS = 'ongut.pedidos';
const MAX_PEDIDOS = 10;

function leer(clave, vacio) {
  try { return JSON.parse(localStorage.getItem(clave)) ?? vacio; } catch { return vacio; }
}
function guardar(clave, valor) {
  try { localStorage.setItem(clave, JSON.stringify(valor)); } catch { /* sin almacenamiento: no pasa nada */ }
}

// Mismo criterio que el servidor (lib/logic.js): 10 dígitos, aceptando 52, +52 y 521. El servidor siempre vuelve a validar.
export function normalizarTelefono(texto) {
  let d = String(texto ?? '').replace(/\D/g, '');
  if (d.length === 13 && d.startsWith('521')) d = d.slice(3);
  else if (d.length === 12 && d.startsWith('52')) d = d.slice(2);
  return d.length === 10 ? d : null;
}

const texto = (v) => (typeof v === 'string' ? v : '');

export function leerDatos() {
  const d = leer(K_DATOS, {});
  return { name: texto(d.name), phone: texto(d.phone), address: texto(d.address), colonia: texto(d.colonia) };
}
export const guardarDatos = (datos) => guardar(K_DATOS, datos);
export function olvidarDatos() { try { localStorage.removeItem(K_DATOS); localStorage.removeItem(K_PEDIDOS); } catch { /* nada */ } }

export function pedidosRecientes() {
  const lista = leer(K_PEDIDOS, []);
  return Array.isArray(lista)
    ? lista.filter((p) => p && /^OG-[A-Z0-9]{5}$/.test(p.folio) && /^\d{4}$/.test(p.last4))
    : [];
}
export function guardarPedido({ folio, last4, createdAt }) {
  const resto = pedidosRecientes().filter((p) => p.folio !== folio);
  guardar(K_PEDIDOS, [{ folio, last4, createdAt }, ...resto].slice(0, MAX_PEDIDOS));
}
