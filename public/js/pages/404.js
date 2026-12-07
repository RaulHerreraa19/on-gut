// Página 404 en español.
import { h } from '../util.js';

export const titulo = 'No encontramos esa página · On Gut';

export default function noEncontrada(main) {
  main.replaceChildren(h('section', { class: 'pagina-simple contenedor' },
    h('img', { src: '/img/mascota.png', alt: '', width: 500, height: 530 }),
    h('h1', {}, 'No encontramos esa página'),
    h('p', {}, 'Puede que el enlace esté mal escrito o que ya no exista.'),
    h('a', { class: 'btn', href: '/' }, 'Volver a los sabores')));
}
