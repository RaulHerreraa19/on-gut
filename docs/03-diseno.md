# Diseño y marca

La marca es tranquila, natural y artesanal: verde olivo sobre crema, letras serif, ilustraciones de línea de una jícama sonriente. Mira `marca-original/` antes de diseñar (solo como referencia; no se sirven en el sitio).

## Colores (definirlos como variables CSS en `:root`)

| Variable | Valor | Uso |
|---|---|---|
| `--crema` | `#F4F0E4` | fondo de la página |
| `--crema-2` | `#EAE4D2` | secciones alternas, fondo de fotos sin imagen |
| `--tarjeta` | `#FBF9F2` | tarjetas y formularios |
| `--olivo` | `#84904F` | color del logo, detalles, íconos |
| `--olivo-fuerte` | `#5F6B32` | botones principales (texto blanco), enlaces |
| `--tinta` | `#3D4224` | texto principal |
| `--suave` | `#6B6D58` | texto secundario |
| `--linea` | `#DCD5BF` | bordes y separadores |
| `--error` | `#A3402B` | errores |
| `--exito` | `#4F7A3A` | confirmaciones |
| `--whatsapp` | `#25D366` | solo el botón de WhatsApp |

Revisa contraste AA: texto normal ≥ 4.5:1. No uses `--olivo` para texto pequeño sobre crema (no alcanza); úsalo para íconos, bordes y títulos grandes.

No hay modo oscuro: el sitio siempre es crema (es parte de la marca). Declara `color-scheme: light`.

## Tipografía

- Títulos: **Newsreader** (Google Fonts), peso 500–600. Se parece a la serif del logo.
- Texto y formularios: **DM Sans**, 400/500/700.
- Tamaño base 16 px (inputs de 16 px para que iPhone no haga zoom). Títulos de página 28–34 px en celular.

## Imágenes ya preparadas en `public/img/`

| Archivo | Qué es | Dónde usarlo |
|---|---|---|
| `logo.png` | Logo completo "On Gut" + jícama, fondo transparente | pie de página, admin login |
| `logo-texto.png` | Solo "On Gut", transparente | donde no quepa el logo completo |
| `jicama-icono.png` | Solo la jícama de línea, transparente | encabezado, sellos de cliente frecuente, viñetas |
| `mascota.png` | Mascota saludando, transparente | 404, carrito vacío, "foto próximamente" |
| `mascota-snack.png` | Mascota comiendo de una bolsa On Gut | portada, confirmación de pedido |
| `productos/*.jpg` | Foto 4:3 (800×600) de cada sabor recortada de la foto de estudio | tarjetas de producto |
| `sabores.jpg` | Foto de estudio con todos los sabores (4:5) | portada en escritorio o sección "Nuestros sabores" |
| `og-image.jpg` | 1200×630 logo + sabores | vista previa al compartir el link |
| `favicon.png`, `apple-touch-icon.png`, `icono-192.png`, `icono-512.png` | íconos | `<head>` y manifest |

Falta la foto de **Salsa Negra**: usa el estado "Foto próximamente" con la mascota hasta que la dueña suba una desde el admin.

## Reglas de diseño

- **Móvil primero** (390 px). Margen lateral de 16 px. Sin scroll horizontal en ningún ancho.
- Ancho máximo del contenido ~1100 px en escritorio.
- Tarjetas con esquinas de 14–16 px, borde `--linea` de 1 px, sombra muy suave o ninguna.
- Botones: altura mínima 48 px, esquinas redondeadas tipo píldora, texto en DM Sans 500. Primario `--olivo-fuerte` con texto blanco; secundario con borde.
- Áreas táctiles de al menos 44×44 px (selectores de cantidad, estrellas, menú).
- Foco visible en todo lo que se puede tocar (`:focus-visible` con contorno olivo).
- Respeta `prefers-reduced-motion` (sin animaciones si está activado).
- La barra fija de carrito usa `env(safe-area-inset-bottom)` para el iPhone; el contenido de la página debe tener espacio abajo para que la barra no tape nada.
- Íconos en SVG en línea (carrito, menú, WhatsApp, Instagram, Facebook, copiar). Nada de emojis como logo.
- Avisos breves tipo "toast" al agregar al carrito o copiar ("Agregado: Jícama Jalapeño").
- Imágenes con `width`/`height` y `loading="lazy"` debajo del primer pantallazo.
