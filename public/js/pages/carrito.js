// /carrito: productos, entrega, datos, código de amigo, resumen (lo calcula el servidor) y confirmar.
import { h, api, dinero, bolsas } from '../util.js';
import { cargarCatalogo, maxPara } from '../catalogo.js';
import { alCambiar, lineas, vaciar, fijar } from '../carrito.js';
import { foto, selectorCantidad } from '../componentes.js';
import { leerDatos, guardarDatos, guardarPedido, normalizarTelefono } from '../cliente.js';
import { irA } from '../nav.js';

export const titulo = 'Tu carrito · On Gut';

// Campo de formulario: etiqueta, control, ayuda y mensaje de error enlazados para lectores de pantalla.
function campo({ id, etiqueta, control, ayuda, opcional = false }) {
  const error = h('p', { class: 'campo-error', id: `${id}-error`, hidden: true });
  const descripcion = [ayuda && `${id}-ayuda`, `${id}-error`].filter(Boolean).join(' ');
  control.id = id;
  control.setAttribute('aria-describedby', descripcion);
  return {
    control,
    raiz: h('div', { class: 'campo' },
      h('label', { for: id }, etiqueta, opcional && h('span', { class: 'opcional' }, ' (opcional)')),
      control,
      ayuda && h('p', { class: 'campo-ayuda', id: `${id}-ayuda` }, ayuda),
      error),
    error(mensaje) {
      error.textContent = mensaje ?? '';
      error.hidden = !mensaje;
      control.setAttribute('aria-invalid', mensaje ? 'true' : 'false');
    },
  };
}

function vacio() {
  return h('section', { class: 'pagina-simple' },
    h('img', { src: '/img/mascota.png', alt: '', width: 500, height: 530 }),
    h('h1', {}, 'Tu carrito está vacío'),
    h('p', {}, 'Elige tus sabores favoritos y arma tu pedido.'),
    h('a', { class: 'btn', href: '/' }, 'Ver sabores'));
}

export default async function carrito(main, { signal }) {
  main.replaceChildren(h('p', { class: 'cargando' }, 'Cargando tu carrito…'));
  let cat;
  try {
    cat = await cargarCatalogo(true); // existencias al día; también ajusta el carrito si algo se agotó
  } catch (e) {
    main.replaceChildren(h('div', { class: 'error-carga contenedor' }, h('p', {}, e.message),
      h('p', { style: 'margin-top:12px' }, h('button', { class: 'btn', type: 'button', onclick: () => location.reload() }, 'Intentar de nuevo'))));
    return;
  }
  if (signal.aborted) return;

  const s = cat.settings;
  const puntos = cat.venues.filter((v) => v.pickup);
  const raiz = h('div', { class: 'contenedor carrito' });
  main.replaceChildren(raiz);

  let formulario = null;               // se crea solo si hay productos
  alCambiar(() => (lineas().length === 0 ? mostrarVacio() : formulario?.alCambiarCarrito()), signal);

  function mostrarVacio() { formulario = null; raiz.replaceChildren(vacio()); }
  if (lineas().length === 0) mostrarVacio(); else formulario = construir();

  // ---------------------------------------------------------------- Formulario
  function construir() {
    const guardado = leerDatos();
    const estado = { entrega: 'domicilio', quote: null, errorQuote: '', enviando: false };

    // 1. Productos
    const listaEl = h('ul', { class: 'lineas' });
    const tituloProductos = h('h2', { tabindex: '-1', id: 'tit-productos' }, 'Tu pedido');
    function pintarLineas() {
      const foco = document.activeElement?.dataset?.foco;
      listaEl.replaceChildren(...lineas().map((l) => {
        const p = cat.products.find((x) => x.id === l.id);
        if (!p) return null;
        return h('li', { class: 'linea' },
          h('div', { class: 'linea-foto' }, foto(p)),
          h('div', { class: 'linea-info' },
            h('strong', {}, p.name),
            h('span', { class: 'meta' }, `${dinero(p.price)} c/u`),
            h('div', { class: 'linea-controles' },
              selectorCantidad(p, l.qty, maxPara(p)),
              h('button', { class: 'enlace-boton', type: 'button', 'data-foco': `quitar-${p.id}`, 'aria-label': `Quitar ${p.name} del carrito`, onclick: () => fijar(p.id, 0) }, 'Quitar'))),
          h('div', { class: 'linea-total' }, dinero(p.price * l.qty)));
      }).filter(Boolean));
      // Al re-pintar, el foco vuelve al mismo control (o al título si ese producto ya no está).
      if (foco) (listaEl.querySelector(`[data-foco="${CSS.escape(foco)}"]:not(:disabled)`) ?? tituloProductos).focus();
    }

    // 2. Entrega
    const radio = (valor, titulo, texto, marcado) => {
      const input = h('input', { type: 'radio', name: 'entrega', value: valor, checked: marcado });
      input.addEventListener('change', () => cambiarEntrega(valor));
      return h('label', { class: 'opcion' }, input, h('span', {}, h('strong', {}, titulo), h('small', {}, texto)));
    };
    const fDireccion = campo({ id: 'direccion', etiqueta: 'Dirección (calle y número)', control: h('input', { type: 'text', name: 'address', autocomplete: 'street-address', maxlength: '160' }) });
    const fColonia = campo({ id: 'colonia', etiqueta: 'Colonia', control: h('input', { type: 'text', name: 'colonia', autocomplete: 'address-level3', maxlength: '80' }) });
    const selectPunto = h('select', { name: 'venue' }, h('option', { value: '' }, 'Elige un punto…'),
      puntos.map((v) => h('option', { value: v.id }, [v.name, v.hours].filter(Boolean).join(' · '))));
    const fPunto = campo({ id: 'punto', etiqueta: 'Punto de venta', control: selectPunto, ayuda: 'Recoges tu pedido ahí, sin costo de envío.' });
    const bloqueDomicilio = h('div', { class: 'entrega-campos' },
      s.deliveryZone && h('p', { class: 'campo-ayuda' }, `Entregamos en ${s.deliveryZone}.`), fDireccion.raiz, fColonia.raiz);
    const bloquePunto = h('div', { class: 'entrega-campos', hidden: true }, fPunto.raiz);
    fDireccion.control.value = guardado.address;
    fColonia.control.value = guardado.colonia;
    if (puntos.length === 1) selectPunto.value = puntos[0].id;

    function cambiarEntrega(valor) {
      estado.entrega = valor;
      bloqueDomicilio.hidden = valor !== 'domicilio';
      bloquePunto.hidden = valor !== 'punto';
      cotizar(0);
    }

    // 3. Tus datos
    const fNombre = campo({ id: 'nombre', etiqueta: 'Nombre', control: h('input', { type: 'text', name: 'name', autocomplete: 'name', maxlength: '80' }) });
    const fTelefono = campo({ id: 'telefono', etiqueta: 'WhatsApp (10 dígitos)', ayuda: 'Te avisamos de tu pedido por aquí.',
      control: h('input', { type: 'tel', name: 'phone', inputmode: 'numeric', autocomplete: 'tel-national', maxlength: '20' }) });
    const fNotas = campo({ id: 'notas', etiqueta: 'Notas para el repartidor', opcional: true, control: h('textarea', { name: 'notes', rows: '2', maxlength: '300' }) });
    fNombre.control.value = guardado.name;
    fTelefono.control.value = guardado.phone;
    fTelefono.control.addEventListener('input', () => cotizar(400));

    // 4. Código de amigo (se valida al escribir, con una pausa de 400 ms)
    const fCodigo = campo({ id: 'codigo', etiqueta: 'Código de amigo', opcional: true,
      control: h('input', { type: 'text', name: 'code', autocomplete: 'off', autocapitalize: 'characters', maxlength: '20', class: 'mayusculas' }) });
    const mensajeCodigo = h('p', { class: 'codigo-mensaje', 'aria-live': 'polite' });
    fCodigo.control.addEventListener('input', () => { mensajeCodigo.textContent = ''; cotizar(400); });
    fCodigo.raiz.append(mensajeCodigo);

    // 5. Resumen (todo viene de /api/quote)
    const resumen = h('dl', { class: 'resumen-filas', 'aria-live': 'polite' });
    const fila = (texto, valor, clase = '') => [h('dt', { class: clase }, texto), h('dd', { class: clase }, valor)];
    function pintarResumen() {
      const q = estado.quote;
      if (!q) { resumen.replaceChildren(h('p', { class: 'meta' }, estado.errorQuote || 'Calculando…')); return; }
      resumen.replaceChildren(
        ...fila(`Subtotal (${bolsas(q.bags)})`, dinero(q.subtotal)),
        ...(q.freeBags > 0 ? fila(`Bolsas gratis (${q.freeBags})`, `−${dinero(q.freeDiscount)}`, 'descuento') : []),
        ...(q.referral.discount > 0 ? fila(`Código de amigo ${q.referral.code}`, `−${dinero(q.referral.discount)}`, 'descuento') : []),
        ...fila('Envío', q.shipping > 0 ? dinero(q.shipping) : 'Sin costo'),
        ...fila('Total', dinero(q.total), 'total'));
      avisoGratis.textContent = q.freeBags > 0 ? `Tienes ${q.freeBags} ${q.freeBags === 1 ? 'bolsa gratis, ya descontada' : 'bolsas gratis, ya descontadas'}.` : '';
      avisoGratis.hidden = q.freeBags === 0;

      // Resultado del código de amigo
      const r = q.referral;
      mensajeCodigo.className = 'codigo-mensaje';
      if (!r.code) mensajeCodigo.textContent = '';
      else if (r.error) { mensajeCodigo.textContent = r.error; mensajeCodigo.classList.add('malo'); }
      else if (!normalizarTelefono(fTelefono.control.value)) { mensajeCodigo.textContent = 'Código válido. Escribe tu WhatsApp para confirmar tu descuento.'; }
      else { mensajeCodigo.textContent = `Código aplicado: ${s.referralPercent}% de descuento (−${dinero(r.discount)}).`; mensajeCodigo.classList.add('bueno'); }
    }
    const avisoGratis = h('p', { class: 'aviso-gratis', hidden: true });
    const errorQuote = h('p', { class: 'campo-error', role: 'alert', hidden: true });

    let turno = 0, temporizador = 0;
    function cotizar(retraso) {
      clearTimeout(temporizador);
      temporizador = setTimeout(async () => {
        const mio = ++turno;
        resumen.setAttribute('aria-busy', 'true');
        try {
          const q = await api('/api/quote', { metodo: 'POST', cuerpo: {
            items: lineas().map((l) => ({ productId: l.id, qty: l.qty })),
            phone: fTelefono.control.value, referralCode: fCodigo.control.value, delivery: estado.entrega } });
          if (mio !== turno || signal.aborted) return;
          estado.quote = q; estado.errorQuote = '';
        } catch (e) {
          if (mio !== turno || signal.aborted) return;
          estado.errorQuote = e.message;
        }
        resumen.removeAttribute('aria-busy');
        errorQuote.textContent = estado.errorQuote; errorQuote.hidden = !estado.errorQuote;
        if (estado.errorQuote) estado.quote = null;
        pintarResumen();
      }, retraso);
    }

    // 6. Confirmar
    const errorGeneral = h('p', { class: 'campo-error', role: 'alert', hidden: true });
    const botonConfirmar = h('button', { class: 'btn btn-grande', type: 'submit' }, 'Confirmar pedido');

    function validar() {
      const malos = [];
      const marca = (f, mensaje) => { f.error(mensaje); if (mensaje) malos.push(f.control); };
      marca(fNombre, fNombre.control.value.trim() ? '' : 'Escribe tu nombre');
      marca(fTelefono, normalizarTelefono(fTelefono.control.value) ? '' : 'Escribe tu WhatsApp de 10 dígitos');
      const domicilio = estado.entrega === 'domicilio';
      marca(fDireccion, !domicilio || fDireccion.control.value.trim() ? '' : 'Escribe tu dirección (calle y número)');
      marca(fColonia, !domicilio || fColonia.control.value.trim() ? '' : 'Escribe tu colonia');
      marca(fPunto, domicilio || selectPunto.value ? '' : 'Elige un punto de venta');
      return malos[0];
    }

    async function enviar(e) {
      e.preventDefault();
      if (estado.enviando) return;
      errorGeneral.hidden = true;
      const primerMalo = validar();
      if (primerMalo) { primerMalo.focus(); return; }

      estado.enviando = true;
      botonConfirmar.disabled = true; botonConfirmar.textContent = 'Enviando…';
      const datos = {
        items: lineas().map((l) => ({ productId: l.id, qty: l.qty })),
        name: fNombre.control.value, phone: fTelefono.control.value, delivery: estado.entrega,
        address: fDireccion.control.value, colonia: fColonia.control.value, venueId: selectPunto.value,
        notes: fNotas.control.value, referralCode: fCodigo.control.value,
      };
      try {
        const pedido = await api('/api/orders', { metodo: 'POST', cuerpo: datos });
        guardarDatos({ name: datos.name.trim(), phone: normalizarTelefono(datos.phone), address: datos.address.trim(), colonia: datos.colonia.trim() });
        guardarPedido({ folio: pedido.folio, last4: normalizarTelefono(datos.phone).slice(-4), createdAt: pedido.createdAt });
        irA(`/pedido/${pedido.folio}`); // primero navegar (desconecta esta página), luego vaciar: así no se ve el "carrito vacío"
        vaciar();
      } catch (err) {
        estado.enviando = false;
        botonConfirmar.disabled = false; botonConfirmar.textContent = 'Confirmar pedido';
        errorGeneral.textContent = err.message; errorGeneral.hidden = false;
        errorGeneral.scrollIntoView({ block: 'center' });
        cargarCatalogo(true).then(() => { if (!signal.aborted) { pintarLineas(); cotizar(0); } }).catch(() => {}); // por si cambió la existencia
      }
    }

    const tarjeta = (idTitulo, titulo, ...contenido) =>
      h('section', { class: 'bloque', 'aria-labelledby': idTitulo }, h('h2', { id: idTitulo }, titulo), ...contenido);

    const form = h('form', { class: 'checkout', novalidate: true, onsubmit: enviar },
      h('h1', { class: 'solo-lectores' }, 'Tu carrito'),
      h('div', { class: 'checkout-campos' },
        h('section', { class: 'bloque', 'aria-labelledby': 'tit-productos' }, tituloProductos, listaEl),
        h('fieldset', { class: 'bloque' }, h('legend', {}, 'Entrega'),
          radio('domicilio', `Entrega a domicilio (${dinero(s.shippingCost)})`, 'A tu puerta', true),
          puntos.length > 0 && radio('punto', 'Recoger en un punto de venta (sin costo)', 'Tú pasas por tu pedido', false),
          bloqueDomicilio, bloquePunto),
        tarjeta('tit-datos', 'Tus datos', fNombre.raiz, fTelefono.raiz, fNotas.raiz),
        s.referralPercent > 0 && tarjeta('tit-codigo', 'Código de amigo',
          h('p', { class: 'campo-ayuda' }, `Si un amigo te compartió su código, tienes ${s.referralPercent}% de descuento en tu primera compra.`), fCodigo.raiz)),
      h('aside', { class: 'checkout-resumen' },
        h('section', { class: 'bloque bloque-resumen', 'aria-labelledby': 'tit-resumen' },
          h('h2', { id: 'tit-resumen' }, 'Resumen'), resumen, avisoGratis,
          errorQuote, errorGeneral, botonConfirmar,
          h('p', { class: 'nota' }, 'Pagas por transferencia después de confirmar. Te damos los datos en la siguiente pantalla.'))));

    raiz.replaceChildren(form);
    pintarLineas();
    pintarResumen();
    cotizar(0);

    return {
      // El carrito cambió (cantidad o producto quitado): se re-pintan las líneas y se recalcula.
      alCambiarCarrito() { pintarLineas(); cotizar(0); },
    };
  }
}
