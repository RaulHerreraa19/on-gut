// Lo que rodea a todas las páginas: menú, contador del carrito, barra fija, botón de WhatsApp y pie.
import { $, h, icono, dinero, bolsas } from './util.js';
import { alCambiar, lineas, totalBolsas } from './carrito.js';
import { catalogoActual } from './catalogo.js';

const MENSAJE_WA = '¡Hola On Gut! Quiero información de sus snacks 🌿';
let rutaActual = '/';

// ---- Menú móvil ----
const boton = $('#hamburguesa');
const menu = $('#menu');

function abrirMenu(abrir) {
  menu.classList.toggle('abierto', abrir);
  boton.setAttribute('aria-expanded', String(abrir));
  boton.setAttribute('aria-label', abrir ? 'Cerrar menú' : 'Abrir menú');
}
export const cerrarMenu = () => abrirMenu(false);

boton.addEventListener('click', () => abrirMenu(!menu.classList.contains('abierto')));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu.classList.contains('abierto')) { cerrarMenu(); boton.focus(); }
});
document.addEventListener('click', (e) => {
  if (menu.classList.contains('abierto') && !e.target.closest('#encabezado')) cerrarMenu();
});

// ---- Página actual marcada en el menú (aria-current="page") ----
function marcarMenu() {
  for (const a of document.querySelectorAll('#menu a, .pie-enlaces a')) {
    const destino = new URL(a.href).pathname;
    const actual = destino === '/' ? rutaActual === '/' : rutaActual === destino || rutaActual.startsWith(`${destino}/`);
    if (actual) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
}

// ---- Carrito: contador, barra fija y posición del botón de WhatsApp ----
const sinBarra = (ruta) => ruta === '/carrito' || ruta.startsWith('/pedido/');

function pintarCarrito() {
  const n = totalBolsas();
  const contador = $('#carrito-contador');
  contador.hidden = n === 0;
  contador.textContent = String(n);
  $('#carrito-icono').setAttribute('aria-label', `Carrito, ${bolsas(n)}`);

  const mostrarBarra = n > 0 && !sinBarra(rutaActual);
  const barra = $('#barra-carrito');
  barra.hidden = !mostrarBarra;
  document.body.classList.toggle('con-barra', mostrarBarra);
  if (mostrarBarra) {
    const productos = catalogoActual()?.products ?? [];
    const total = lineas().reduce((s, l) => s + l.qty * (productos.find((p) => p.id === l.id)?.price ?? 0), 0);
    $('#barra-texto').textContent = `Ver carrito · ${bolsas(n)} · ${dinero(total)}`;
  }
}

// ---- WhatsApp flotante y pie (solo si hay datos configurados) ----
function pintarContacto(settings) {
  const wa = /^\d{10,15}$/.test(settings.whatsapp) ? settings.whatsapp : '';
  const url = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(MENSAJE_WA)}` : '';
  const btnWa = $('#btn-whatsapp');
  if (url) btnWa.href = url;
  btnWa.hidden = !url || sinBarra(rutaActual);

  if (settings.tagline) $('#pie-lema').textContent = settings.tagline;
  const redes = $('#pie-redes');
  redes.replaceChildren();
  const enlace = (href, nombre, ic) => redes.append(
    h('a', { href, target: '_blank', rel: 'noopener noreferrer', 'aria-label': nombre }, icono(ic)));
  if (settings.instagram?.startsWith('https://')) enlace(settings.instagram, 'Instagram', 'instagram');
  if (settings.facebook?.startsWith('https://')) enlace(settings.facebook, 'Facebook', 'facebook');
  if (url) enlace(url, 'WhatsApp', 'whatsapp');
  redes.hidden = redes.children.length === 0;
}

let ajustes = null;
export function iniciarChrome(settings) {
  ajustes = settings;
  pintarContacto(settings);
  pintarCarrito();
}

// Se llama en cada cambio de página.
export function actualizarChrome(ruta) {
  rutaActual = ruta;
  cerrarMenu();
  marcarMenu();
  pintarCarrito();
  if (ajustes) pintarContacto(ajustes);
}

alCambiar(pintarCarrito);
