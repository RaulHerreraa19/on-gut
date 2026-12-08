// On Gut · sitio público. Rutas con History API; cada página es un módulo que se carga al visitarla.
import { $, h } from './js/util.js';
import { cargarCatalogo } from './js/catalogo.js';
import { iniciarChrome, actualizarChrome } from './js/chrome.js';
import { registrarNavegador } from './js/nav.js';

const main = $('#contenido');

// Ruta (sin barra final) -> módulo de la página.
const PAGINAS = {
  '/': () => import('./js/pages/home.js'),
  '/carrito': () => import('./js/pages/carrito.js'),
};
// Se construyen en el paso 6: mientras tanto muestran "Muy pronto".
const PENDIENTES = ['/rastrear', '/cliente-frecuente', '/resenas', '/ubicaciones', '/cuenta'];

function paginaPara(ruta) {
  if (PAGINAS[ruta]) return PAGINAS[ruta]();
  if (ruta.startsWith('/pedido/')) return import('./js/pages/pedido.js');
  if (PENDIENTES.includes(ruta)) return import('./js/pages/pronto.js');
  return import('./js/pages/404.js');
}

let control = null;   // cancela escuchas de la página anterior
let turno = 0;        // evita que una página lenta pise a una más nueva

async function mostrar(destino, { primera = false } = {}) {
  const url = new URL(destino, location.origin);
  const ruta = url.pathname.replace(/\/+$/, '') || '/';
  control?.abort();
  control = new AbortController();
  const miTurno = ++turno;

  actualizarChrome(ruta);
  const modulo = await paginaPara(ruta);
  await modulo.default(main, { ruta, busqueda: url.searchParams, signal: control.signal, primera });
  if (miTurno !== turno) return;

  document.title = modulo.titulo ?? document.title;
  if (url.hash && $(`#${CSS.escape(url.hash.slice(1))}`)) {
    desplazar(url.hash);
  } else if (!primera) {
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true }); // el lector de pantalla empieza en la página nueva
  }
}

function desplazar(hash) {
  const el = $(`#${CSS.escape(hash.slice(1))}`);
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el?.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth', block: 'start' });
}

function navegar(destino) {
  const nueva = new URL(destino, location.origin);
  const mismaPagina = nueva.pathname === location.pathname && nueva.search === location.search;
  history.pushState(null, '', nueva.pathname + nueva.search + nueva.hash);
  if (mismaPagina && nueva.hash) { desplazar(nueva.hash); return; }
  mostrar(nueva.pathname + nueva.search + nueva.hash);
}

registrarNavegador(navegar);

// Los enlaces internos no recargan la página.
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('a[href]');
  if (!a || a.target || a.hasAttribute('download')) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin) return;
  if (/^\/(api|uploads|img|admin)(\/|$)/.test(url.pathname) || /\.[a-z0-9]+$/i.test(url.pathname)) return; // archivos y admin: normal
  e.preventDefault();
  navegar(url.pathname + url.search + url.hash);
});
window.addEventListener('popstate', () => mostrar(location.pathname + location.search + location.hash));

// Arranque: ajustes públicos (WhatsApp, redes, envío) y primera página.
try {
  const cat = await cargarCatalogo();
  iniciarChrome(cat.settings);
} catch { /* sin conexión: la página mostrará su propio aviso */ }
await mostrar(location.pathname + location.search + location.hash, { primera: true });
