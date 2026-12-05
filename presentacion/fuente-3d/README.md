# Someone's Home · Presentación (SPIDER)

Página web para exponer **Someone's Home · Relato 01: Across the River** en 7 minutos, con el marco
**S**ituation · **P**illars · **I**mplementation · **D**emo · **E**volution · **R**eflection.

La escena 3D usa los **modelos reales del juego** (personajes con esqueleto y animaciones, casa, columpio,
árboles y rocas generados con los scripts de Blender del proyecto). Nada del juego se modifica: esta carpeta es
independiente.

## Ejecutar

```bash
cd presentacion
npm install
npm run dev          # abre http://localhost:5173
```

Para una versión estática (por ejemplo, para llevarla en un USB o subirla a un hosting):

```bash
npm run build        # genera dist/
npm run preview      # sirve dist/ en http://localhost:4173
```

> `dist/` necesita un servidor (los modelos se cargan por HTTP); abrir `dist/index.html` con doble clic no funciona.
> Si `npm install` se queda colgado, el archivo `.npmrc` de esta carpeta ya apunta al espejo `registry.yarnpkg.com`.

## Durante la exposición

| Tecla | Acción |
|---|---|
| `→` · `Espacio` · `AvPág` | Siguiente sección (la primera vez también arranca el cronómetro) |
| `←` · `RePág` | Sección anterior |
| `1` … `6` | Saltar a S, P, I, D, E, R |
| `↑` `↓` (en la demo) | Cambiar de personaje |
| `P` | Pausar o reanudar el cronómetro |
| `R` | Reiniciar el cronómetro |
| `F` | Pantalla completa |

- **Cronómetro**: el OSD de la cinta (arriba a la izquierda) cuenta el tiempo total. Abajo a la izquierda se ve
  el tiempo de la sección actual frente al sugerido; se pone ámbar si te pasas.
  Reparto: intro 0:20 · S 0:45 · P 0:50 · I 1:00 · **D 2:00** · E 0:50 · R 0:45.
- **Demo**: arrastra para girar al personaje y usa la rueda para acercar. Cada botón reproduce una animación del
  juego. «Noche» enciende la linterna y «Recorrer el escenario» suelta la cámara alrededor del río.
  El panel «Juego en vivo» recuerda los controles para pasar a la build.
- La hora de abajo a la derecha sigue el relato: del atardecer del 14 de agosto de 1998 a la madrugada del 15.

## Rendimiento

- En equipos modestos (≤ 4 núcleos o pantallas angostas) se desactivan sombras, pasto y antialiasing y se dibuja
  a resolución 1×. Se puede forzar con `?low` en la URL.
- La animación se detiene cuando la pestaña no está visible.
- Sin WebGL, cada sección muestra una captura real del juego como fondo.
- `?clean` muestra solo la escena 3D (útil para revisar encuadres).

## Estructura

```
presentacion/
├── index.html               contenido de las secciones
├── src/
│   ├── main.js              navegación, OSD, cronómetro y la demo
│   ├── styles/              main.css · animations.css · responsive.css
│   └── three/
│       ├── scene.js         renderer, cielo, terreno, río, pasto y escenario
│       ├── presets.js       atmósfera de cada sección (tarde → atardecer → noche)
│       ├── characters.js    personajes, animaciones y fichas de la demo
│       └── controls.js      planos de cámara y OrbitControls
├── public/
│   ├── models/              GLB convertidos desde los FBX del juego
│   ├── images/              capturas de la build (WebP)
│   └── fonts/               Noto Sans Mono (la misma del OSD del juego, licencia OFL)
└── tools/exportar_modelos.py
```

## Volver a exportar los modelos

Si cambian los FBX del juego, se regeneran los GLB (solo lee `Assets/`, escribe en `public/models/`):

```bash
npm run modelos      # equivale a: blender -b --factory-startup --python presentacion/tools/exportar_modelos.py
```

## Fuentes del contenido

Todo el texto sale del proyecto: `README.md`, `docs/DISENO.md`, `docs/RELATO_01_EL_RIO.md`,
`docs/SISTEMAS_JUGABLES.md`, el historial de git y las mediciones de `EVIDENCIAS_OPTIMIZACION/` y `EVIDENCIAS_QA_U4/`.
La sección «Con un mes más» está marcada como **no implementada**.
