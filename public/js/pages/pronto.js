// Temporal: páginas que se construyen en los pasos 5 y 6.
import { h } from '../util.js';

export const titulo = 'Muy pronto · On Gut';

export default function pronto(main) {
  main.replaceChildren(h('section', { class: 'pagina-simple contenedor' },
    h('img', { src: '/img/mascota.png', alt: '', width: 500, height: 530 }),
    h('h1', {}, 'Muy pronto'),
    h('p', {}, 'Estamos terminando esta página.'),
    h('a', { class: 'btn', href: '/' }, 'Volver a los sabores')));
}
