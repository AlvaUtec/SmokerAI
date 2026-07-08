# SMOKERT - Proyecto de Arte y Tecnologia

WebAR que revela datos citados sobre el aire de Lima al apuntar el celular a cada frasco.
Sin app: corre en el navegador. 6 frascos = 6 contaminantes reales.

En modo Galeria, cada frasco abre **"La ciudad que no lo nota"**: una misma ciudad
convertida en maqueta 3D desde una imagen real de Lima, con pista, carriles, autos,
arboles, edificios y gente caminando indiferente mientras el contaminante del frasco
flota entre ellos.
Es intencional que la ciudad sea siempre la misma: mismo lugar, mismo aire, distinto
veneno — y nadie reacciona.

## Frascos / contaminantes (orden oficial)

No cambiar este orden: los `targetIndex` de MindAR dependen de el.

0. Madera quemada -> Monoxido de carbono (CO) — humo gris que sube
1. Filtro de aire -> Material Particulado Fino (PM2.5) — polvo fino denso a la altura de la gente
2. Hojas secas -> Ozono Troposferico (O3) — bruma que "se forma" pulsando con una luz de sol
3. Metal corroido -> Oxidos de Nitrogeno (NO2) — gas pardo-rojizo pegado a las calles
4. Pintura seca -> Compuestos Organicos Volatiles (COV) — vapor verdoso que emana de fachadas
5. Azufre puro -> Dioxido de Azufre (SO2) — gas amarillento bajo en remolinos

## Que cambio en la mejora visual

- **Escena 3D nueva (Galeria)**: se reemplazaron las particulas girando por una
  maqueta urbana escaneada desde una foto real de Lima. La app muestra una avenida
  3D con carriles, autos en movimiento, arboles, edificios laterales con contornos,
  cruces peatonales y personas
  caminando. Los edificios quedan fijos: el escaneo los revela en su posicion final,
  sin levantarlos ni desplazarlos.
  Si la foto no carga, `js/main.js` cae automaticamente a la ciudad procedural de
  respaldo (`js/city.js`).
- **Cambio de frasco**: al elegir otro frasco, la ficha cambia al contaminante
  correcto y la misma maqueta vuelve a ejecutar la animacion de escaneo/carga.
- **Autos y personas**: los autos avanzan por carriles con separacion por carril para
  evitar superposiciones visibles; las personas tienen cabeza, torso, brazos y piernas
  para que se lean mejor en primer plano.
- **Contaminante protagonista**: cada nube tiene mas densidad, particulas mas grandes
  y una bruma volumetrica translucida que ocupa la avenida, para que el frasco no se
  lea como puntitos aislados.
- **Interaccion**: orbita con arrastre, zoom con pellizco/rueda (OrbitControls con
  limites suaves y damping; gira sola hasta que el usuario toma el control). Tocar la
  nube de contaminante la hace pulsar/expandirse y abre o resalta la ficha de datos.
- **Ficha de datos**: rediseñada con IBM Plex Sans (300/400/600/700), jerarquia
  kicker/nombre/cifras grandes, los numeros cuentan hasta su valor (count-up que
  respeta el formato exacto del dato), el contenido entra por partes (stagger) y cada
  stat lleva una micro-visualizacion SVG/CSS (barras comparativas, fila de cigarrillos,
  grids de puntos, barras antes/despues, badges). En Galeria se abre despues de que la
  ciudad termina de escanear para no tapar la maqueta, y en pantallas anchas queda
  acoplada al lado izquierdo. **Ninguna cifra, texto ni fuente fue
  modificada**: las viz solo ilustran los datos ya citados.
- **Tipografia global**: IBM Plex Sans en toda la UI (intro, selector, botones, fichas),
  self-hosted (sin CDNs durante la expo).

### Decision sobre el AR (ar.html)

La ciudad completa **no** se integro al AR: MindAR ya consume CPU/GPU haciendo tracking
sobre el video en vivo, y sumarle la ciudad instanciada comprometeria la fluidez y la
estabilidad del tracking en celulares de gama media. `ar.html` conserva el efecto de
particulas flotantes por frasco (liviano, colores canonicos) y estrena la **tarjeta de
datos rediseñada**: IBM Plex Sans, count-up del dato principal, entrada por partes y
micro-visualizacion por contaminante. La escena "estrella" (la ciudad) vive en el modo
Galeria. Si mas adelante se comprueba que una version aligerada corre fluida sobre el
video, puede portarse.

## Archivos

- `index.html` - shell de la app principal (intro, HUD, ficha, selector).
- `css/app.css` - estilos globales, @font-face de IBM Plex, animaciones de la ficha y micro-viz.
- `js/data.js` - datos `JARS` (cifras/textos/fuentes verificados, **no tocar**) + metadata `viz` de presentacion.
- `js/relief.js` - foto de avenida -> maqueta 3D escaneada de Lima.
- `js/city.js` - ciudad low-poly procedural de respaldo si falta la foto aerea.
- `js/pollutants.js` - nube de contaminante por frasco (comportamiento por tipo) + pulso al tocarla.
- `js/panel.js` - ficha: render, count-up, stagger y micro-visualizaciones.
- `js/main.js` - three.js + OrbitControls, raycast del tap, modos, fondo de camara.
- `ar.html` - experiencia AR con A-Frame 1.5.0 + MindAR 1.2.5 y tarjeta rediseñada.
- `assets/ciudad-co.jpg` - foto local usada como base de la maqueta 3D compartida.
- `assets/ciudad-lima.png` y `assets/ciudad-lima.jpg` - fuentes locales de respaldo.
- `targets.mind` - targets compilados para los 6 frascos, en el orden oficial.
- `compile-targets.mjs` - compilador reproducible usando `mind-ar` + `@napi-rs/canvas`.
- `target-ratings.json` - reporte de puntos detectables y rating estimado por target.
- `vendor/` - runtimes locales fijados (ver abajo).
- `DATOS.md` - cifras y fuentes verificadas.

Las imagenes imprimibles estan como `0_madera.png` ... `5_azufre.png` en la raiz.

## Librerias y fuentes vendorizadas (trazabilidad)

Todo se sirve desde `vendor/` para que la expo no dependa de CDNs externos:

- `vendor/three.r128.min.js` - three.js r128 (paquete npm `three@0.128.0`).
- `vendor/OrbitControls.r128.js` - copiado sin cambios de
  `node_modules/three/examples/js/controls/OrbitControls.js` del paquete npm
  `three@0.128.0` (equivalente a
  https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js).
- `vendor/fonts/ibm-plex-sans-latin-{300,400,600,700}-normal.woff2` - copiados de
  `node_modules/@fontsource/ibm-plex-sans/files/` del paquete npm
  `@fontsource/ibm-plex-sans@5.2.5` (fijado como devDependency exacta en package.json;
  equivalente a
  https://cdn.jsdelivr.net/npm/@fontsource/ibm-plex-sans@5.2.5/files/ibm-plex-sans-latin-400-normal.woff2 etc.).
- `vendor/aframe-v1.5.0.min.js` - A-Frame 1.5.0.
- `vendor/mindar-image-aframe-1.2.5.prod.js` - MindAR 1.2.5.

## Probar en local

Instala dependencias:

```bash
npm install
```

Levanta servidor local:

```bash
npm run serve
```

Abre:

- `http://localhost:4173/` para el launcher.
- `http://localhost:4173/ar.html` para AR directo.

`localhost` es un origen seguro para navegador, asi que `getUserMedia` debe funcionar.
En celular, usa GitHub Pages o un tunel HTTPS hacia el servidor local.

## Abrir la version publicada

La app ya esta publicada por GitHub Pages:

- Launcher: https://alvautec.github.io/SmokerAI/
- AR directo: https://alvautec.github.io/SmokerAI/ar.html

En celular usa esas URLs por HTTPS para que la camara y MindAR funcionen correctamente.

## Uso

### Modo Galeria (la ciudad)

1. Abre el launcher y elige **Modo galeria / laptop**.
2. Elige un frasco en el selector inferior: aparece la ciudad con su contaminante.
   Cada cambio de frasco vuelve a escanear/cargar la ciudad.
3. **Arrastra** para rotar, **pellizca o usa la rueda** para hacer zoom.
4. **Toca la nube de contaminante**: pulsa/se expande y abre (o resalta) la ficha.
5. El boton **Camara** enciende la camara trasera como fondo (requiere HTTPS/localhost).

### Modo AR

1. El boton **Modo AR** abre `ar.html` si `targets.mind` esta presente.
2. Apunta la camara a cada etiqueta fisica.
3. Al detectar un target, aparece la escena flotante y la tarjeta del contaminante
   correcto, con count-up y micro-visualizacion.
4. Al perder el target, la tarjeta se oculta. Con `maxTrack: 2`, si otro target sigue
   activo, la tarjeta cambia a ese target.

## Recompilar targets.mind

```bash
npm run compile:targets
```

El script:

- Carga las 6 imagenes en orden canonico.
- Preprocesa solo para compilacion las etiquetas circulares `2_hojas`, `4_pintura` y `5_azufre` con contraste/nitidez.
- No modifica los PNG imprimibles.
- Genera `targets.mind` en la raiz.
- Escribe `target-ratings.json` con el rating estimado.

Rating de esta compilacion:

| Target | Frasco | Rating estimado | Puntos |
| --- | --- | --- | ---: |
| 0 | Madera quemada / CO | 5/5 | 2635 |
| 1 | Filtro de aire / PM2.5 | 5/5 | 2609 |
| 2 | Hojas secas / O3 | 5/5 | 2620 |
| 3 | Metal corroido / NO2 | 5/5 | 2446 |
| 4 | Pintura seca / COV | 5/5 | 3072 |
| 5 | Azufre puro / SO2 | 5/5 | 2923 |

## Validacion

```bash
npm run check:html-js
```

Ese comando extrae los scripts inline de `index.html` y `ar.html` y corre `node --check`
sobre cada uno, y tambien sobre todos los modulos de `js/`.

## Publicar en GitHub Pages

Si el proyecto ya esta en GitHub:

```bash
git add .
git commit -m "Ciudad 3D + ficha rediseñada"
git push
```

Luego en GitHub: **Settings -> Pages -> Build and deployment -> Deploy from a branch**, branch `main`, carpeta `/ (root)`.

La URL final tendra esta forma:

```text
https://TU_USUARIO.github.io/NOMBRE_DEL_REPO/
```

Verifica tambien:

```text
https://TU_USUARIO.github.io/NOMBRE_DEL_REPO/ar.html
```

GitHub Pages sirve por HTTPS, requisito para camara y MindAR en celular. Los runtimes
WebAR y las fuentes se sirven desde `vendor/`, asi que la experiencia no depende de
CDNs externos durante la expo.
