// Inicio: portada, catálogo, detalle de producto, cómo pedir, reseñas destacadas y cliente frecuente.
import { h, api, dinero, bolsas, icono, estrellas, toast } from '../util.js';
import { cargarCatalogo, maxPara } from '../catalogo.js';
import { alCambiar, cantidad, fijar } from '../carrito.js';

export const titulo = 'On Gut · Chips de jícama y takis de coliflor';

// ---------- Piezas ----------

function foto(p, { alt = '' } = {}) {
  if (p.image) return h('div', { class: 'foto' }, h('img', { src: p.image, alt, width: 800, height: 600, loading: 'lazy' }));
  // Sin foto: nunca se repite la de otro sabor.
  return h('div', { class: 'foto' }, h('div', { class: 'foto-vacia' },
    h('img', { class: 'mascota', src: '/img/mascota.png', alt: '', width: 500, height: 530, loading: 'lazy' }),
    h('span', {}, 'Foto próximamente')));
}

// Botón "Agregar" o selector − cantidad + (o "Agotado"). Se vuelve a pintar cuando cambia el carrito.
function pintarAcciones(cont, p) {
  const tenia = cont.contains(document.activeElement);
  const qty = cantidad(p.id);
  const max = maxPara(p);
  let nuevo;
  if (p.soldOut) {
    nuevo = h('button', { class: 'btn', type: 'button', disabled: true }, 'Agotado');
  } else if (qty === 0) {
    nuevo = h('button', { class: 'btn', type: 'button', onclick: () => { fijar(p.id, 1, max); toast(`Agregado: ${p.name}`); } }, 'Agregar');
  } else {
    nuevo = h('div', { class: 'selector', role: 'group', 'aria-label': `Cantidad de ${p.name}` },
      h('button', { type: 'button', 'aria-label': `Quitar una bolsa de ${p.name}`, onclick: () => fijar(p.id, qty - 1, max) }, '−'),
      h('output', { 'aria-live': 'polite' }, String(qty)),
      h('button', { type: 'button', disabled: qty >= max, 'aria-label': qty >= max ? `Ya tienes todas las bolsas disponibles de ${p.name}` : `Sumar una bolsa de ${p.name}`, onclick: () => fijar(p.id, qty + 1, max) }, '+'));
  }
  cont.replaceChildren(nuevo);
  // El botón que tenía el foco desaparece al re-pintar: el foco pasa al nuevo control.
  if (tenia) (nuevo.querySelector('button:not([disabled])') ?? nuevo).focus?.();
}

const textoGramos = (p) => (p.grams ? `Bolsa ${p.grams} g` : '');
const quedan = (p) => (!p.soldOut && p.stock > 0 && p.stock <= 5 ? `Quedan ${p.stock}` : '');

function tarjeta(p, abrir, signal) {
  const acciones = h('div', { class: 'acciones' });
  pintarAcciones(acciones, p);
  alCambiar(() => pintarAcciones(acciones, p), signal);
  return h('li', { class: `tarjeta-producto${p.soldOut ? ' agotado' : ''}` },
    h('button', { class: 'tarjeta-abrir', type: 'button', 'aria-haspopup': 'dialog', onclick: () => abrir(p) },
      foto(p),
      h('div', { class: 'tarjeta-cuerpo' },
        h('div', { class: 'tipo' }, p.kind),
        h('h3', {}, p.name),
        textoGramos(p) && h('div', { class: 'meta' }, textoGramos(p)),
        h('div', { class: 'precio' }, dinero(p.price)),
        quedan(p) && h('span', { class: 'quedan' }, quedan(p)))),
    acciones);
}

// Detalle del producto: <dialog> nativo (trampa de foco y Esc incluidos). Hoja inferior en celular.
function abrirDetalle(p) {
  const control = new AbortController();
  const acciones = h('div', { class: 'detalle-acciones' });
  const dialogo = h('dialog', { class: 'detalle', 'aria-labelledby': 'detalle-titulo' },
    h('button', { class: 'detalle-cerrar', type: 'button', 'aria-label': 'Cerrar', onclick: () => dialogo.close() }, icono('cerrar')),
    foto(p, { alt: `Bolsa de ${p.name}` }),
    h('div', { class: 'detalle-cuerpo' },
      h('div', { class: 'tipo' }, p.kind),
      h('h2', { id: 'detalle-titulo' }, p.name),
      h('div', { class: 'meta' }, [textoGramos(p), quedan(p)].filter(Boolean).join(' · ')),
      h('p', { class: 'descripcion' }, p.description),
      h('div', { class: 'precio' }, dinero(p.price)),
      acciones));
  pintarAcciones(acciones, p);
  alCambiar(() => pintarAcciones(acciones, p), control.signal);
  // Un toque en el fondo oscuro también cierra.
  dialogo.addEventListener('click', (e) => { if (e.target === dialogo) dialogo.close(); });
  dialogo.addEventListener('close', () => { control.abort(); dialogo.remove(); });
  document.body.append(dialogo);
  dialogo.showModal();
}

function paso(ic, titulo, texto) {
  return h('li', { class: 'paso' }, h('div', { class: 'paso-icono' }, icono(ic, 26)), h('div', {}, h('h3', {}, titulo), h('p', {}, texto)));
}

function beneficio(ic, titulo, texto) {
  return h('div', { class: 'beneficio' }, icono(ic, 28), h('div', {}, h('strong', {}, titulo), h('span', {}, texto)));
}

function bloqueResenas(datos) {
  if (!datos || datos.count === 0) return null; // sin reseñas, la sección se oculta
  const mes = (iso) => new Date(iso).toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
  const recientes = [...datos.reviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  return h('section', { class: 'seccion', 'aria-labelledby': 'tit-resenas' },
    h('h2', { class: 'seccion-titulo', id: 'tit-resenas' }, 'Lo que dicen nuestros clientes'),
    h('div', { class: 'resumen-resenas' }, estrellas(datos.average), h('strong', {}, String(datos.average)),
      h('span', {}, `(${datos.count} ${datos.count === 1 ? 'reseña' : 'reseñas'})`)),
    h('ul', { class: 'resenas-lista' }, recientes.map((r) => h('li', { class: 'resena' },
      estrellas(r.stars),
      r.comment && h('p', {}, r.comment), // textContent: seguro con lo que escriba el cliente
      h('footer', {}, [r.name, r.flavor, mes(r.createdAt)].filter(Boolean).join(' · '))))),
    h('p', { style: 'margin-top:14px' }, h('a', { href: '/resenas' }, 'Ver todas las reseñas')));
}

// ---------- Página ----------

export default async function inicio(main, { signal, primera }) {
  main.replaceChildren(h('p', { class: 'cargando' }, 'Cargando sabores…'));

  let cat;
  try {
    cat = await cargarCatalogo(!primera); // en la primera carga ya lo pidió app.js
  } catch (e) {
    main.replaceChildren(h('div', { class: 'error-carga contenedor' },
      h('p', {}, e.message),
      h('p', { style: 'margin-top:12px' }, h('button', { class: 'btn', type: 'button', onclick: () => location.reload() }, 'Intentar de nuevo'))));
    return;
  }
  const resenas = await api('/api/reviews').catch(() => null);
  if (signal.aborted) return;

  const s = cat.settings;
  const n = s.loyaltyBags;
  const bloqueDeResenas = bloqueResenas(resenas);
  main.replaceChildren(...[
    // 1. Portada corta
    h('section', { class: 'portada contenedor' },
      h('div', { class: 'portada-grid' },
        h('span', { class: 'etiqueta' }, '100% natural · Hecho en Colima'),
        h('h1', {}, 'Alimenta tu bienestar, ', h('em', {}, 'un snack a la vez.')),
        h('picture', { class: 'portada-img' },
          h('source', { media: '(min-width: 900px)', srcset: '/img/sabores.jpg', width: 720, height: 900 }),
          h('img', { src: '/img/mascota-snack.png', alt: 'La jícama de On Gut comiendo chips', width: 500, height: 518 })),
        h('p', { class: 'portada-texto' }, 'Chips de jícama y takis de coliflor deshidratados. Crujientes, picositos y sin culpa.'),
        h('div', { class: 'portada-botones' },
          h('a', { class: 'btn', href: '/#catalogo' }, 'Ver catálogo'),
          h('a', { class: 'btn btn-secundario', href: '/cliente-frecuente' }, 'Cliente frecuente'))),
      h('div', { class: 'beneficios', role: 'list' },
        beneficio('envio', 'Envío local en Colima', `${dinero(s.shippingCost)} por pedido`),
        beneficio('regalo', `Compra ${n}, la ${n + 1}ª gratis`, 'Junta sellos con tu WhatsApp'),
        s.referralPercent > 0 && beneficio('etiqueta', `${s.referralPercent}% en tu primera compra`, 'Con el código de un amigo'))),

    // 2. Catálogo
    h('section', { class: 'seccion contenedor', id: 'catalogo', 'aria-labelledby': 'tit-catalogo' },
      h('h2', { class: 'seccion-titulo', id: 'tit-catalogo' }, 'Nuestros sabores'),
      h('p', { class: 'seccion-sub' }, 'Elige tus favoritos y arma tu pedido.'),
      h('ul', { class: 'catalogo-grid' }, cat.products.map((p) => tarjeta(p, abrirDetalle, signal)))),

    // 4. Cómo pedir
    h('section', { class: 'seccion contenedor', 'aria-labelledby': 'tit-como' },
      h('h2', { class: 'seccion-titulo', id: 'tit-como' }, 'Cómo pedir'),
      h('p', { class: 'seccion-sub' }, 'Tres pasos y listo.'),
      h('ol', { class: 'pasos' },
        paso('carrito', 'Arma tu pedido', 'Elige tus sabores y agrégalos al carrito.'),
        paso('celular', 'Transfiere y manda tu comprobante', 'Pagas por transferencia y nos mandas tu comprobante por WhatsApp.'),
        paso('caja', 'Te lo llevamos', `Entregamos en ${s.deliveryZone || 'Colima'}.`))),

    // 5. Reseñas destacadas (se oculta si no hay)
    bloqueDeResenas && h('div', { class: 'contenedor' }, bloqueDeResenas),

    // 6. Cliente frecuente y referidos
    h('section', { class: 'seccion contenedor', 'aria-labelledby': 'tit-lealtad' },
      h('div', { class: 'lealtad' },
        h('img', { src: '/img/jicama-icono.png', alt: '', width: 138, height: 232, loading: 'lazy' }),
        h('div', {},
          h('h2', { id: 'tit-lealtad', style: 'font-size:24px' }, 'Cliente frecuente'),
          h('p', { style: 'margin-top:4px' }, `Compra ${n} bolsas y la ${n + 1}ª es gratis.`,
            s.referralPercent > 0 ? ` Comparte tu código y tu amigo ahorra ${s.referralPercent}%.` : '')),
        h('a', { class: 'btn', href: '/cliente-frecuente' }, 'Conocer más'))),
  ].filter(Boolean));
}
