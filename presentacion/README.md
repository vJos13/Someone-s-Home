# Presentación · Someone's Home

Web de exposición (formato SPIDER) hecha **solo con HTML y CSS**. Sin JavaScript, sin npm, sin servidor.

## Cómo abrirla

**Opción 1 — doble clic:** abre `index.html` con Chrome, Edge, Brave u Opera.

**Opción 2 — desde la terminal:**

```bash
cd ~/Projects/unity/SomeonesHome/presentacion
xdg-open index.html            # Linux
# start index.html             # Windows
# open index.html              # macOS
```

**Opción 3 — servidor local** (por si el navegador bloquea algo al abrir el archivo directo):

```bash
cd ~/Projects/unity/SomeonesHome/presentacion
python -m http.server 8000
# luego abrir http://localhost:8000
```

Para exponer: `F11` pone el navegador en pantalla completa.

## Cómo exponer

- `Espacio` / `AvPág` / rueda del mouse: pasa a la siguiente sección (cada sección ocupa una pantalla).
- Barra **S P I D E R** arriba a la derecha: salta a cualquier sección.
- **PLAY** en la portada arranca el contador de la cinta (`PLAY ▶ SP 0:00:00`). El botón `❚❚` lo pausa.
- Abajo a la izquierda de cada sección está el tiempo sugerido (la Demo dura ≈ 2:00, todo junto ≈ 6:20).
- **Demo:** clic en un personaje para verlo girar, en los botones para ver cada animación del juego y en *Atardecer / Noche* para cambiar la hora (de noche se ve con la linterna).

Navegador recomendado: Chrome, Edge, Brave u Opera actualizados. En Firefox funciona todo, solo que la barra SPIDER se ilumina al hacer clic y no al desplazarse.

## Carpetas

```
presentacion/
├── index.html          la página
├── css/                main.css · animaciones.css · responsive.css
├── fonts/              Noto Sans Mono (la del OSD del juego) y Cormorant Garamond
├── img/
│   ├── fondos/         escena 3D del juego renderizada para cada sección
│   ├── personajes/     los 4 personajes animados (WebP animado)
│   └── capturas/       capturas reales de la build
└── fuente-3d/          versión Three.js que genera las imágenes (no hace falta para exponer)
```

## Regenerar las imágenes (opcional)

Solo si cambian los modelos del juego. Requiere Node y Blender:

```bash
cd presentacion/fuente-3d
npm install
npm run modelos                                  # FBX del juego → GLB
npx vite --port 5179 &                           # escena 3D
node tools/renderizar.mjs /tmp/frames            # renderiza fondos y cuadros
python tools/armar_webp.py /tmp/frames ../img/personajes
```

Los fondos quedan en `/tmp/frames/fondo_*.webp`; se copian a `img/fondos/` sin el prefijo `fondo_`.

## De dónde sale el contenido

README y `docs/` del proyecto, historial de git, informes de optimización y QA (`EVIDENCIAS_*`), y los modelos y capturas del propio juego.
