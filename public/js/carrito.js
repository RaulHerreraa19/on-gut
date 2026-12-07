// Carrito guardado en localStorage (envuelto en try/catch: en modo privado puede fallar).
// Solo guarda { id, qty }. Los precios siempre los calcula el servidor.
const CLAVE = 'ongut.carrito';
const MAX_POR_PRODUCTO = 50;
const bus = new EventTarget();

function leer() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE));
    if (!Array.isArray(datos)) return [];
    return datos
      .filter((i) => i && typeof i.id === 'string' && Number.isInteger(i.qty) && i.qty >= 1)
      .map((i) => ({ id: i.id, qty: Math.min(i.qty, MAX_POR_PRODUCTO) }));
  } catch { return []; }
}

let items = leer();

function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(items)); } catch { /* sin almacenamiento: el carrito vive solo en esta visita */ }
  bus.dispatchEvent(new Event('cambio'));
}

// Escucha cambios (de esta pestaña o de otra). Con `signal` se desconecta solo al cambiar de página.
export const alCambiar = (fn, signal) => bus.addEventListener('cambio', fn, { signal });
window.addEventListener('storage', (e) => { if (e.key === CLAVE) { items = leer(); bus.dispatchEvent(new Event('cambio')); } });

export const lineas = () => items.map((i) => ({ ...i }));
export const cantidad = (id) => items.find((i) => i.id === id)?.qty ?? 0;
export const totalBolsas = () => items.reduce((s, i) => s + i.qty, 0);

// Fija la cantidad de un producto (sin pasar de `max` ni de 50). 0 lo quita.
export function fijar(id, qty, max = MAX_POR_PRODUCTO) {
  const q = Math.min(Math.floor(qty), max, MAX_POR_PRODUCTO);
  items = items.filter((i) => i.id !== id);
  if (q >= 1) items.push({ id, qty: q });
  guardar();
}

export function vaciar() { items = []; guardar(); }

// Quita lo que ya no se vende (o se agotó) y baja cantidades que pasan de la existencia.
export function ajustarAlCatalogo(productos) {
  const porId = new Map(productos.map((p) => [p.id, p]));
  const nuevo = items
    .filter((i) => porId.has(i.id) && !porId.get(i.id).soldOut)
    .map((i) => ({ id: i.id, qty: Math.min(i.qty, porId.get(i.id).stock) }))
    .filter((i) => i.qty >= 1);
  if (JSON.stringify(nuevo) !== JSON.stringify(items)) { items = nuevo; guardar(); }
}
