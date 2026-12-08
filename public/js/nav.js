// Navegación entre páginas sin recargar. app.js registra la función real; las páginas solo llaman irA().
let manejador = (destino) => location.assign(destino);
export const irA = (destino) => manejador(destino);
export const registrarNavegador = (fn) => { manejador = fn; };
