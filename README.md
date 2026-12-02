# Emulador GBA para navegador (GitHub Pages)

Página sencilla que carga **una ROM .gba que tú proporcionas** y la ejecuta con
[gba.js](https://github.com/endrift/gbajs) (BSD-2-Clause). Todo el código es
JavaScript ES5 sin WebAssembly, pensado para Safari de iOS 12 (iPad mini 2).

## Publicar en GitHub Pages
1. Crea un repositorio nuevo y sube **el contenido de esta carpeta** (que `index.html` quede en la raíz).
2. En el repositorio: **Settings → Pages → Build and deployment**.
3. Source: *Deploy from a branch*, rama `main`, carpeta `/ (root)` → Save.
4. Espera un minuto y abre `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.

## Uso en el iPad
- Abre la URL en Safari → botón compartir → **Añadir a pantalla de inicio** (así se ve a pantalla completa).
- **Cargar ROM** → elige tu archivo `.gba` (sin comprimir) desde Archivos.
- Los controles táctiles aceptan varios dedos a la vez. Con teclado físico: Z/X = A/B, A/S = L/R, Enter = Start, \\ = Select, flechas.
- Las partidas guardadas (batería/SRAM) se guardan solas en el navegador (localStorage), por ROM.
- Si no hay sonido, toca cualquier botón una vez (iOS exige un toque para activar el audio).

## Notas
- La ROM nunca se sube a ningún sitio: se lee localmente en tu navegador.
- Usa ROMs de tus propios cartuchos.
- Rendimiento: iPad mini 2 es modesto; algunos juegos pueden ir a menos de 60 FPS (se muestra en la barra superior).
- Incluye una BIOS de reemplazo libre (`resources/bios.bin`), por lo que unos pocos juegos podrían no ser compatibles.
