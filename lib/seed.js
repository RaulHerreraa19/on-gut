// Datos iniciales (se usan solo cuando no existe data/db.json).
// Los datos de contacto y banco van VACÍOS a propósito: ver docs/05-datos-pendientes.md.

const FOTO = '/img/productos/';

const productos = [
  {
    id: 'jicama-fuego', name: 'Jícama Sabor Fuego', kind: 'Chips de jícama',
    description: 'Crujiente, rojita y con un picante que te hace querer otra más. Nuestro sabor más pedido.',
    grams: 90, price: 40, stock: 4, image: FOTO + 'jicama-fuego.jpg', active: true, soldOut: false, order: 1,
  },
  {
    id: 'jicama-tajin', name: 'Jícama con Tajín', kind: 'Chips de jícama',
    description: 'Limón, sal y chile en su punto, sobre jícama bien crujiente. Ligera y muy fresca.',
    grams: 90, price: 40, stock: 0, image: FOTO + 'jicama-tajin.jpg',
    active: false, // oculto: aún no hay existencia; se activa desde el admin
    soldOut: false, order: 2,
  },
  {
    id: 'jicama-jalapeno', name: 'Jícama Jalapeño', kind: 'Chips de jícama',
    description: 'Verde, con el sabor del jalapeño y un picor suave. Para quien le gusta el chile pero sin exagerar.',
    grams: 90, price: 40, stock: 8, image: FOTO + 'jicama-jalapeno.jpg', active: true, soldOut: false, order: 3,
  },
  {
    id: 'jicama-adobado', name: 'Jícama Adobada', kind: 'Chips de jícama',
    description: 'Sazón de adobo, ahumado y con cuerpo. Un antojo que sabe a comida casera.',
    grams: 90, price: 40, stock: 8, image: FOTO + 'jicama-adobado.jpg', active: true, soldOut: false, order: 4,
  },
  {
    id: 'jicama-salsa-negra', name: 'Jícama Salsa Negra', kind: 'Chips de jícama',
    description: 'Intensa y profunda, con ese toque de salsa negra que deja ganas de más.',
    grams: 40, price: 40, stock: 0, image: null, active: true, soldOut: true, order: 5, // sin foto todavía
  },
  {
    id: 'takis-coliflor-fuego', name: 'Takis de Coliflor Fuego', kind: 'Takis de coliflor',
    description: 'Enrollados de coliflor deshidratada con chile y limón. Crujen como los de siempre, pero sin culpa.',
    grams: 50, price: 40, stock: 8, image: FOTO + 'takis-coliflor-fuego.jpg', active: true, soldOut: false, order: 6,
  },
];

const ajustes = {
  businessName: 'On Gut',
  tagline: 'Alimenta tu bienestar, un snack a la vez.',
  whatsapp: '', instagram: '', facebook: '',
  bankName: '', bankHolder: '', bankClabe: '', bankCard: '',
  shippingCost: 60,
  deliveryZone: 'Colima y Villa de Álvarez',
  deliveryDays: '',
  referralPercent: 10,
  loyaltyBags: 5,
  referralMonthlyCap: 5,
  commissionPercent: 10,
  siteUrl: '',
};

const puntosDeVenta = [
  {
    id: 'mercado-organico', name: 'Mercado Orgánico de Colima', address: 'Centro, Colima',
    hours: 'Sábados 9:00 – 14:00', mapsUrl: '', confirmed: true, pickup: true,
  },
  {
    id: 'cafe-local', name: 'Café local', address: 'Col. Jardines de Vista Hermosa',
    hours: 'Lun a sáb 8:00 – 20:00', mapsUrl: '', confirmed: false, pickup: false,
  },
  {
    id: 'gimnasio-aliado', name: 'Gimnasio aliado', address: 'Villa de Álvarez',
    hours: 'Lun a vie 6:00 – 22:00', mapsUrl: '', confirmed: false, pickup: false,
  },
];

export function crearBaseInicial() {
  return structuredClone({
    settings: ajustes,
    products: productos,
    venues: puntosDeVenta,
    orders: [],
    customers: [],
    reviews: [],
  });
}
