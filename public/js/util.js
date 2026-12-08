// Utilidades compartidas del sitio público.

// Crea un elemento. Los textos se ponen como texto (nunca como HTML), así lo que escriban
// los usuarios (nombres, reseñas, notas) no puede inyectar código.
//   h('button', { class: 'btn', onclick: fn, disabled: true }, 'Texto', otroElemento)
export function h(etiqueta, atributos = {}, ...hijos) {
  const el = document.createElement(etiqueta);
  for (const [clave, valor] of Object.entries(atributos)) {
    if (valor === false || valor == null) continue;
    if (clave.startsWith('on')) el.addEventListener(clave.slice(2), valor);
    else if (valor === true) el.setAttribute(clave, '');
    else el.setAttribute(clave === 'class' ? 'class' : clave, valor);
  }
  for (const hijo of hijos.flat()) {
    if (hijo == null || hijo === false) continue;
    el.append(hijo instanceof Node ? hijo : String(hijo));
  }
  return el;
}

export const $ = (selector, raiz = document) => raiz.querySelector(selector);

// Precios: $40, $1,250 (sin decimales si son enteros).
export const dinero = (n) => `$${Number(n).toLocaleString('es-MX', { maximumFractionDigits: 2 })}`;
export const bolsas = (n) => `${n} ${n === 1 ? 'bolsa' : 'bolsas'}`;

// Llamada a la API. Si el servidor responde { error }, lanza Error con ese mensaje en español.
export async function api(ruta, { metodo = 'GET', cuerpo } = {}) {
  let res;
  try {
    res = await fetch(ruta, {
      method: metodo,
      headers: cuerpo === undefined ? {} : { 'Content-Type': 'application/json' },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new Error('No pudimos conectarnos. Revisa tu internet e intenta de nuevo.');
  }
  const datos = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(datos.error || 'Algo salió mal. Intenta de nuevo.');
  return datos;
}

// Aviso breve ("Agregado: Jícama Jalapeño").
export function toast(mensaje) {
  const caja = $('#toasts');
  const t = h('div', { class: 'toast' }, mensaje);
  caja.append(t);
  setTimeout(() => t.remove(), 2600);
}

// Íconos en SVG en línea (estilo de línea). Son constantes nuestras, no datos de usuarios.
const TRAZOS = {
  carrito: '<path d="M3 4h2.2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.2a1.5 1.5 0 0 0 1.5-1.1L20.4 8H6.2"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
  envio: '<rect x="1" y="4" width="14" height="12" rx="1"/><path d="M15 8h4l3 3v5h-7z"/><circle cx="5.5" cy="18.5" r="2"/><circle cx="18" cy="18.5" r="2"/>',
  regalo: '<path d="M20 12v9H4v-9"/><rect x="2" y="7" width="20" height="5" rx="1"/><path d="M12 21V7"/><path d="M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7z"/>',
  etiqueta: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1"/>',
  celular: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/><path d="M9 7l2 2 4-4" />',
  caja: '<path d="M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7z"/><path d="M3.3 7L12 12l8.7-5M12 22V12"/>',
  cerrar: '<path d="M6 6l12 12M18 6L6 18"/>',
  copiar: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
  facebook: '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
  whatsapp: '<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/>',
};
export function icono(nombre, tamano = 24) {
  const el = document.createElement('span');
  el.style.display = 'inline-grid';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<svg viewBox="0 0 24 24" width="${tamano}" height="${tamano}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${TRAZOS[nombre]}</svg>`;
  return el;
}

// Estrellas como texto + versión para lector de pantalla ("4 estrellas").
export function estrellas(n) {
  const entero = Math.round(n);
  return h('span', {},
    h('span', { class: 'estrellas', 'aria-hidden': 'true' }, '★'.repeat(entero) + '☆'.repeat(5 - entero)),
    h('span', { class: 'solo-lectores' }, `${entero} ${entero === 1 ? 'estrella' : 'estrellas'}`));
}

// Nombre de cada estado de pedido, como lo ve el cliente.
export const ETIQUETA_ESTADO = {
  recibido: 'Esperando tu pago', pagado: 'Pago confirmado', preparando: 'En preparación',
  en_camino: 'En camino', entregado: 'Entregado', cancelado: 'Cancelado',
};

// Copia al portapapeles (con plan B para navegadores sin la API) y avisa.
export async function copiar(texto, que = 'Texto') {
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    const t = h('textarea', { style: 'position:fixed;opacity:0', 'aria-hidden': 'true' });
    t.value = texto; document.body.append(t); t.select();
    try { document.execCommand('copy'); } finally { t.remove(); }
  }
  toast(`${que} copiado`);
}
