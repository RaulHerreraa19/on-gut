// Piezas visuales que se usan en varias páginas.
import { h } from './util.js';
import { fijar } from './carrito.js';

// Foto 4:3 del producto; sin foto muestra la mascota (nunca la foto de otro sabor).
export function foto(p, { alt = '' } = {}) {
  if (p.image) return h('div', { class: 'foto' }, h('img', { src: p.image, alt, width: 800, height: 600, loading: 'lazy' }));
  return h('div', { class: 'foto' }, h('div', { class: 'foto-vacia' },
    h('img', { class: 'mascota', src: '/img/mascota.png', alt: '', width: 500, height: 530, loading: 'lazy' }),
    h('span', {}, 'Foto próximamente')));
}

// Selector  −  cantidad  +  que cambia el carrito. `data-foco` permite devolver el foco al re-pintar.
export function selectorCantidad(p, qty, max) {
  return h('div', { class: 'selector', role: 'group', 'aria-label': `Cantidad de ${p.name}` },
    h('button', { type: 'button', 'data-foco': `menos-${p.id}`, 'aria-label': `Quitar una bolsa de ${p.name}`, onclick: () => fijar(p.id, qty - 1, max) }, '−'),
    h('output', { 'aria-live': 'polite' }, String(qty)),
    h('button', { type: 'button', 'data-foco': `mas-${p.id}`, disabled: qty >= max,
      'aria-label': qty >= max ? `Ya tienes todas las bolsas disponibles de ${p.name}` : `Sumar una bolsa de ${p.name}`,
      onclick: () => fijar(p.id, qty + 1, max) }, '+'));
}
