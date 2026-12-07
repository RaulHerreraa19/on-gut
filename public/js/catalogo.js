// Catálogo y ajustes públicos, tal como los entrega GET /api/catalog.
import { api } from './util.js';
import { ajustarAlCatalogo } from './carrito.js';

let datos = null;

// Carga el catálogo (una vez; con `refrescar` vuelve a pedirlo, por ejemplo al regresar al inicio).
export async function cargarCatalogo(refrescar = false) {
  if (!datos || refrescar) {
    datos = await api('/api/catalog');
    ajustarAlCatalogo(datos.products);
  }
  return datos;
}

export const catalogoActual = () => datos;
export const productoPorId = (id) => datos?.products.find((p) => p.id === id);
export const maxPara = (p) => Math.min(p.stock, 50);
