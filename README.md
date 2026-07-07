# SMOKERT - Proyecto de Arte y Tecnologia

WebAR que revela datos citados sobre el aire de Lima al apuntar el celular a cada frasco.
Sin app: corre en el navegador. 6 frascos = 6 contaminantes reales.

## Frascos / contaminantes (orden oficial)

No cambiar este orden: los `targetIndex` de MindAR dependen de el.

0. Madera quemada -> Monoxido de carbono (CO)
1. Filtro de aire -> Material Particulado Fino (PM2.5)
2. Hojas secas -> Ozono Troposferico (O3)
3. Metal corroido -> Oxidos de Nitrogeno (NO2)
4. Pintura seca -> Compuestos Organicos Volatiles (COV)
5. Azufre puro -> Dioxido de Azufre (SO2)

## Archivos

- `index.html` - app principal. Modo AR y modo Galeria/laptop.
- `ar.html` - experiencia AR con A-Frame 1.5.0 + MindAR 1.2.5.
- `targets.mind` - targets compilados para los 6 frascos, en el orden oficial.
- `compile-targets.mjs` - compilador reproducible usando `mind-ar` + `@napi-rs/canvas`.
- `target-ratings.json` - reporte de puntos detectables y rating estimado por target.
- `vendor/` - runtimes locales fijados: three.js r128, A-Frame 1.5.0 y MindAR 1.2.5.
- `DATOS.md` - cifras y fuentes verificadas.

Las imagenes imprimibles estan como `0_madera.png` ... `5_azufre.png` en la raiz. El script tambien acepta la misma lista dentro de `targets/` si se organiza asi despues.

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

`localhost` es un origen seguro para navegador, asi que `getUserMedia` debe funcionar. En celular, usa GitHub Pages o un tunel HTTPS hacia el servidor local.

## Abrir la version publicada

La app ya esta publicada por GitHub Pages:

- Launcher: https://alvautec.github.io/SmokerAI/
- AR directo: https://alvautec.github.io/SmokerAI/ar.html

En celular usa esas URLs por HTTPS para que la camara y MindAR funcionen correctamente.

## Uso

1. Abre `index.html` desde `localhost` o HTTPS.
2. El boton **Modo AR** abre `ar.html` si `targets.mind` esta presente.
3. Apunta la camara a cada etiqueta fisica.
4. Al detectar un target, aparece la escena 3D flotante y la tarjeta del contaminante correcto.
5. Al perder el target, la tarjeta se oculta. Con `maxTrack: 2`, si otro target sigue activo, la tarjeta cambia a ese target.

El Modo Galeria/laptop sigue disponible para ensayo sin reconocimiento de imagen. Puede activar el fondo de camara con `facingMode:{ideal:'environment'}`.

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

Ese comando extrae los scripts inline de `index.html` y `ar.html` y corre `node --check` sobre cada uno.

## Publicar en GitHub Pages

Si el proyecto ya esta en GitHub:

```bash
git add .
git commit -m "Finish SMOKERT WebAR"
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

GitHub Pages sirve por HTTPS, requisito para camara y MindAR en celular. Los runtimes WebAR se sirven desde `vendor/`, asi que la experiencia no depende de CDNs externos durante la expo.
