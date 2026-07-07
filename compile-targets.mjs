import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createCanvas, loadImage } from '@napi-rs/canvas';
import { CompilerBase } from './node_modules/mind-ar/src/image-target/compiler-base.js';
import { buildTrackingImageList } from './node_modules/mind-ar/src/image-target/image-list.js';
import { extractTrackingFeatures } from './node_modules/mind-ar/src/image-target/tracker/extract-utils.js';
import './node_modules/mind-ar/src/image-target/detector/kernels/cpu/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const TARGETS = [
  { index: 0, file: '0_madera.png', name: 'Madera quemada / CO' },
  { index: 1, file: '1_filtro.png', name: 'Filtro de aire / PM2.5' },
  { index: 2, file: '2_hojas.png', name: 'Hojas secas / O3', enhance: true },
  { index: 3, file: '3_metal.png', name: 'Metal corroído / NO2' },
  { index: 4, file: '4_pintura.png', name: 'Pintura seca / COV', enhance: true },
  { index: 5, file: '5_azufre.png', name: 'Azufre puro / SO2', enhance: true },
];

class NapiCanvasCompiler extends CompilerBase {
  createProcessCanvas(img) {
    return createCanvas(img.width, img.height);
  }

  compileTrack({ progressCallback, targetImages, basePercent }) {
    const percentPerImage = (100 - basePercent) / targetImages.length;
    let percent = 0;
    const list = [];

    for (const targetImage of targetImages) {
      const imageList = buildTrackingImageList(targetImage);
      const percentPerAction = percentPerImage / imageList.length;
      const trackingData = extractTrackingFeatures(imageList, () => {
        percent += percentPerAction;
        progressCallback(basePercent + percent);
      });
      list.push(trackingData);
    }

    return Promise.resolve(list);
  }
}

function resolveTargetPath(file) {
  const inTargetsDir = path.join(__dirname, 'targets', file);
  if (existsSync(inTargetsDir)) return inTargetsDir;
  return path.join(__dirname, file);
}

function percentile(values, pct) {
  const sorted = Array.from(values).sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * pct)));
  return sorted[index];
}

function enhanceForCompiler(img) {
  const source = createCanvas(img.width, img.height);
  const sctx = source.getContext('2d');
  sctx.fillStyle = '#fff';
  sctx.fillRect(0, 0, source.width, source.height);
  sctx.drawImage(img, 0, 0);

  const input = sctx.getImageData(0, 0, source.width, source.height);
  const grey = new Uint8ClampedArray(source.width * source.height);
  for (let i = 0; i < grey.length; i++) {
    const offset = i * 4;
    grey[i] = Math.round(
      input.data[offset] * 0.299 + input.data[offset + 1] * 0.587 + input.data[offset + 2] * 0.114,
    );
  }

  const low = percentile(grey, 0.02);
  const high = percentile(grey, 0.98);
  const span = Math.max(1, high - low);
  const stretched = new Uint8ClampedArray(grey.length);
  for (let i = 0; i < grey.length; i++) {
    const normalized = (grey[i] - low) / span;
    const contrasted = (normalized - 0.5) * 1.45 + 0.5;
    stretched[i] = Math.max(0, Math.min(255, Math.round(contrasted * 255)));
  }

  const sharpened = new Uint8ClampedArray(stretched.length);
  const w = source.width;
  const h = source.height;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const center = stretched[i] * 5;
      const left = stretched[y * w + Math.max(0, x - 1)];
      const right = stretched[y * w + Math.min(w - 1, x + 1)];
      const up = stretched[Math.max(0, y - 1) * w + x];
      const down = stretched[Math.min(h - 1, y + 1) * w + x];
      sharpened[i] = Math.max(0, Math.min(255, center - left - right - up - down));
    }
  }

  const output = createCanvas(source.width, source.height);
  const octx = output.getContext('2d');
  const out = octx.createImageData(output.width, output.height);
  for (let i = 0; i < sharpened.length; i++) {
    const offset = i * 4;
    out.data[offset] = sharpened[i];
    out.data[offset + 1] = sharpened[i];
    out.data[offset + 2] = sharpened[i];
    out.data[offset + 3] = 255;
  }
  octx.putImageData(out, 0, 0);
  return output;
}

function featureCount(targetData) {
  return targetData.matchingData.reduce((sum, frame) => (
    sum + frame.maximaPoints.length + frame.minimaPoints.length
  ), 0);
}

function starRating(count) {
  if (count >= 500) return 5;
  if (count >= 350) return 4;
  if (count >= 220) return 3;
  if (count >= 120) return 2;
  if (count > 0) return 1;
  return 0;
}

async function main() {
  const images = [];
  for (const target of TARGETS) {
    const imagePath = resolveTargetPath(target.file);
    if (!existsSync(imagePath)) {
      throw new Error(`No existe ${target.file}. Busque en targets/ y en la raiz del proyecto.`);
    }
    const image = await loadImage(imagePath);
    images.push(target.enhance ? enhanceForCompiler(image) : image);
    console.log(`${target.index}: ${target.file}${target.enhance ? ' (preprocesada solo para compiler)' : ''}`);
  }

  const compiler = new NapiCanvasCompiler();
  let lastProgress = -1;
  const data = await compiler.compileImageTargets(images, (progress) => {
    const rounded = Math.floor(progress);
    if (rounded !== lastProgress && rounded % 10 === 0) {
      lastProgress = rounded;
      console.log(`Progreso: ${rounded}%`);
    }
  });

  const buffer = compiler.exportData();
  await writeFile(path.join(__dirname, 'targets.mind'), buffer);

  const ratings = data.map((targetData, i) => {
    const count = featureCount(targetData);
    const stars = starRating(count);
    return { ...TARGETS[i], count, stars };
  });
  await writeFile(
    path.join(__dirname, 'target-ratings.json'),
    `${JSON.stringify(ratings, null, 2)}\n`,
  );

  console.log('\nStar rating estimado por puntos detectables:');
  for (const item of ratings) {
    console.log(`${item.index} ${item.name}: ${'★'.repeat(item.stars)}${'☆'.repeat(5 - item.stars)} (${item.count} puntos)`);
  }
  console.log('\nListo: targets.mind generado en la raiz.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
