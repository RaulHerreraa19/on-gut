// /pedido/OG-XXXXX: confirmación con folio, datos para transferir y botón de WhatsApp.
// El navegador guarda folio + últimos 4 dígitos al crear el pedido; en otro dispositivo se pide el formulario de rastreo.
import { h, api, dinero, icono, copiar, ETIQUETA_ESTADO } from '../util.js';
import { cargarCatalogo } from '../catalogo.js';
import { pedidosRecientes, guardarPedido } from '../cliente.js';

const FOLIO = /^OG-[A-Z0-9]{5}$/;

// ---------- Piezas ----------

function botonCopiar(texto, que) {
  return h('button', { class: 'btn-copiar', type: 'button', onclick: () => copiar(texto, que), 'aria-label': `Copiar ${que.toLowerCase()}` },
    icono('copiar', 18), h('span', {}, 'Copiar'));
}

function filaDato(etiqueta, valor, copiable) {
  return h('div', { class: 'dato' },
    h('div', {}, h('span', { class: 'dato-etiqueta' }, etiqueta), h('strong', { class: 'dato-valor' }, valor)),
    copiable && botonCopiar(valor, etiqueta));
}

// Mensaje para mandar el comprobante: "Hola, hice el pedido OG-X7K2P por $180..." + lista de productos.
export function mensajeComprobante(p) {
  const lista = p.items.map((i) => `- ${i.qty} x ${i.name}`).join('\n');
  return `Hola, hice el pedido ${p.folio} por ${dinero(p.total)}. Te envío mi comprobante de pago.\n\nPedido:\n${lista}`;
}

function datosPago(p) {
  const d = p.payment;
  if (!d || (!d.bankClabe && !d.bankCard)) {
    return h('p', {}, 'Te enviaremos los datos para pagar por WhatsApp.');
  }
  return h('div', { class: 'datos' },
    d.bankName && filaDato('Banco', d.bankName),
    d.bankHolder && filaDato('Titular', d.bankHolder),
    d.bankClabe && filaDato('CLABE', d.bankClabe, true),
    d.bankCard && filaDato('Tarjeta', d.bankCard, true),
    filaDato('Concepto', p.folio, true));
}

function desglose(p) {
  const fila = (t, v, clase = '') => [h('dt', { class: clase }, t), h('dd', { class: clase }, v)];
  return h('dl', { class: 'resumen-filas' },
    ...fila('Subtotal', dinero(p.subtotal)),
    ...(p.freeBags > 0 ? fila(`Bolsas gratis (${p.freeBags})`, `−${dinero(p.freeDiscount)}`, 'descuento') : []),
    ...(p.referralDiscount > 0 ? fila(`Código de amigo ${p.referralCode}`, `−${dinero(p.referralDiscount)}`, 'descuento') : []),
    ...fila('Envío', p.shipping > 0 ? dinero(p.shipping) : 'Sin costo'),
    ...fila('Total', dinero(p.total), 'total'));
}

// ---------- Vistas ----------

function vistaPedido(p, whatsapp) {
  const esperaPago = p.status === 'recibido';
  const wa = /^\d{10,15}$/.test(whatsapp ?? '') ? whatsapp : '';
  return h('div', { class: 'confirmacion contenedor' },
    h('section', { class: 'gracias' },
      h('img', { src: '/img/mascota-snack.png', alt: '', width: 500, height: 518 }),
      h('h1', {}, p.status === 'cancelado' ? 'Pedido cancelado' : '¡Gracias por tu pedido!'),
      h('p', { class: 'estado-pedido' }, ETIQUETA_ESTADO[p.status] ?? p.status)),

    h('section', { class: 'bloque folio-caja', 'aria-labelledby': 'tit-folio' },
      h('h2', { id: 'tit-folio', class: 'etiqueta-chica' }, 'Tu folio'),
      h('div', { class: 'folio-fila' }, h('strong', { class: 'folio' }, p.folio), botonCopiar(p.folio, 'Folio')),
      h('p', { class: 'campo-ayuda' }, 'Guarda tu folio. Para rastrear tu pedido te pediremos también los últimos 4 dígitos de tu WhatsApp.'),
      h('a', { class: 'btn btn-secundario', href: `/rastrear?folio=${p.folio}` }, 'Rastrear mi pedido')),

    esperaPago && h('section', { class: 'bloque', 'aria-labelledby': 'tit-pagar' },
      h('h2', { id: 'tit-pagar' }, 'Paga por transferencia'),
      h('p', { class: 'total-pagar' }, 'Total a pagar ', h('strong', {}, dinero(p.total))),
      datosPago(p),
      wa
        ? h('a', { class: 'btn btn-grande', target: '_blank', rel: 'noopener noreferrer',
            href: `https://wa.me/${wa}?text=${encodeURIComponent(mensajeComprobante(p))}` }, icono('whatsapp', 22), 'Enviar comprobante por WhatsApp')
        : h('p', { class: 'campo-ayuda' }, 'Te contactaremos por WhatsApp.')),

    h('section', { class: 'bloque', 'aria-labelledby': 'tit-detalle' },
      h('h2', { id: 'tit-detalle' }, 'Tu pedido'),
      h('ul', { class: 'detalle-lista' }, p.items.map((i) => h('li', {}, h('span', {}, `${i.qty} × ${i.name}`), h('span', {}, dinero(i.qty * i.price))))),
      desglose(p),
      h('p', { class: 'meta', style: 'margin-top:10px' },
        p.delivery === 'punto' ? `Recoges en: ${p.venueName}` : `Entrega: ${p.address}, ${p.colonia}`)),

    h('p', { style: 'text-align:center;margin-top:8px' }, h('a', { href: '/' }, 'Volver a los sabores')));
}

// Formulario para ver el pedido en otro dispositivo (folio + últimos 4 dígitos).
function vistaFormulario(folio, alEncontrar, mensaje = '') {
  const inputFolio = h('input', { id: 'f-folio', type: 'text', value: folio, autocapitalize: 'characters', autocomplete: 'off', maxlength: '12' });
  const inputUlt = h('input', { id: 'f-last4', type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: '4', 'aria-describedby': 'f-error' });
  const error = h('p', { id: 'f-error', class: 'campo-error', role: 'alert', hidden: !mensaje }, mensaje);
  const boton = h('button', { class: 'btn', type: 'submit' }, 'Ver mi pedido');
  const form = h('form', { class: 'bloque', novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    error.hidden = true; boton.disabled = true;
    try {
      const p = await api('/api/orders/track', { metodo: 'POST', cuerpo: { folio: inputFolio.value, last4: inputUlt.value } });
      guardarPedido({ folio: p.folio, last4: inputUlt.value.trim(), createdAt: p.createdAt });
      alEncontrar(p);
    } catch (err) {
      error.textContent = err.message; error.hidden = false; inputUlt.focus();
    } finally { boton.disabled = false; }
  } },
    h('h2', {}, 'Consulta tu pedido'),
    h('p', { class: 'campo-ayuda' }, 'Escribe tu folio y los últimos 4 dígitos del WhatsApp con el que hiciste el pedido.'),
    h('div', { class: 'campo' }, h('label', { for: 'f-folio' }, 'Folio'), inputFolio),
    h('div', { class: 'campo' }, h('label', { for: 'f-last4' }, 'Últimos 4 dígitos de tu WhatsApp'), inputUlt),
    error, boton);
  return h('div', { class: 'confirmacion contenedor' }, form);
}

// ---------- Página ----------

export default async function pedidoPagina(main, { ruta, signal }) {
  const folio = decodeURIComponent(ruta.split('/')[2] ?? '').toUpperCase();
  if (!FOLIO.test(folio)) return (await import('./404.js')).default(main);

  main.replaceChildren(h('p', { class: 'cargando' }, 'Buscando tu pedido…'));
  const cat = await cargarCatalogo().catch(() => null);
  const whatsapp = cat?.settings.whatsapp;
  document.title = `Tu pedido ${folio} · On Gut`;

  const mostrar = (p) => main.replaceChildren(vistaPedido(p, whatsapp));
  const guardado = pedidosRecientes().find((p) => p.folio === folio);
  if (guardado) {
    try {
      const p = await api('/api/orders/track', { metodo: 'POST', cuerpo: { folio, last4: guardado.last4 } });
      if (!signal.aborted) mostrar(p);
      return;
    } catch { /* si ya no coincide, se pide el formulario */ }
  }
  if (!signal.aborted) main.replaceChildren(vistaFormulario(folio, mostrar));
}
