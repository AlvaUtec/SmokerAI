/* ============================================================
   SMOKERT — relieve escaneado de la ciudad real
   Carga una foto aérea (assets/ciudad-lima.jpg), estima un mapa
   de alturas (bordes + oscuridad: las zonas con estructura densa
   y las torres suben; pistas, parques y playas quedan planas) y
   levanta un relieve de columnas instanciadas.

   Secuencia al entrar: la foto horizontal se ve plana → una línea de
   escaneo la recorre desde el borde cercano hacia el fondo y a su paso
   las columnas se levantan con un destello → queda un relieve con color,
   pistas/calles visibles y gente caminando.

   Si la imagen no carga, main.js cae a la ciudad procedural
   (city.js). El usuario puede reemplazar assets/ciudad-lima.jpg
   por cualquier foto aérea: todo se recalcula solo.
   ============================================================ */

const RELIEF = (() => {

  const WORLD_W = 18;      // ancho del mundo (misma escala que city.js)
  const GRID_W  = 108;     // columnas de la malla en x
  const MAX_H   = 2.8;     // altura máxima de columna
  const SCAN_DELAY = 1.4;  // s mostrando la foto antes de escanear
  const SCAN_DUR   = 4.0;  // s que tarda el barrido
  const RISE_DUR   = 0.7;  // s que tarda cada columna en subir
  const FADE_DUR   = 2.4;  // s del desvanecido foto → relieve

  /* ---- helpers geométricos (independientes de city.js) ---- */
  function mergeGeometries(geos){
    const nonIndexed = geos.map(g => g.index ? g.toNonIndexed() : g);
    let vCount = 0;
    nonIndexed.forEach(g => vCount += g.attributes.position.count);
    const pos = new Float32Array(vCount*3), nor = new Float32Array(vCount*3);
    let o = 0;
    nonIndexed.forEach(g => {
      pos.set(g.attributes.position.array, o*3);
      nor.set(g.attributes.normal.array, o*3);
      o += g.attributes.position.count;
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    return out;
  }
  const personGeometry = () => mergeGeometries([
    new THREE.CylinderGeometry(0.055,0.085,0.40,5).translate(0,0.20,0),
    new THREE.SphereGeometry(0.062,6,5).translate(0,0.485,0),
  ]);

  function loadImage(url){
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = () => rej(new Error('no se pudo cargar '+url));
      img.src = url;
    });
  }

  /* ---- foto → mapa de alturas ---- */
  function analyze(img){
    const gw = GRID_W;
    const gh = Math.max(24, Math.round(gw * img.height / img.width));
    const cv = document.createElement('canvas');
    cv.width = gw; cv.height = gh;
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0, gw, gh);
    const px = ctx.getImageData(0, 0, gw, gh).data;

    const N = gw*gh;
    const lum = new Float32Array(N);
    const col = new Float32Array(N*3);
    for(let i=0;i<N;i++){
      const r = px[i*4]/255, g = px[i*4+1]/255, b = px[i*4+2]/255;
      lum[i] = 0.2126*r + 0.7152*g + 0.0722*b;
      col[i*3] = r; col[i*3+1] = g; col[i*3+2] = b;
    }
    const at = (x,y) => lum[Math.min(gh-1,Math.max(0,y))*gw + Math.min(gw-1,Math.max(0,x))];

    // sobel: cuánta estructura hay alrededor de cada celda
    let edge = new Float32Array(N);
    for(let y=0;y<gh;y++) for(let x=0;x<gw;x++){
      const gx = (at(x+1,y-1)+2*at(x+1,y)+at(x+1,y+1)) - (at(x-1,y-1)+2*at(x-1,y)+at(x-1,y+1));
      const gy = (at(x-1,y+1)+2*at(x,y+1)+at(x+1,y+1)) - (at(x-1,y-1)+2*at(x,y-1)+at(x+1,y-1));
      edge[y*gw+x] = Math.hypot(gx,gy);
    }
    // suavizado (1 pasada de blur 3×3): coherencia sin tragarse las calles
    for(let pass=0;pass<1;pass++){
      const out = new Float32Array(N);
      for(let y=0;y<gh;y++) for(let x=0;x<gw;x++){
        let s=0,c=0;
        for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++){
          const xx=x+dx, yy=y+dy;
          if(xx>=0&&xx<gw&&yy>=0&&yy<gh){ s+=edge[yy*gw+xx]; c++; }
        }
        out[y*gw+x]=s/c;
      }
      edge = out;
    }
    // normaliza por percentil alto (robusto a outliers)
    const sorted = Float32Array.from(edge).sort();
    const p95 = sorted[Math.floor(N*0.95)] || 1;

    // altura: estructura densa sube; lo oscuro (torres/sombras) empuja más.
    // pistas, parques y playas son lisas → edge≈0 → quedan planas.
    const h = new Float32Array(N);
    const road = new Uint8Array(N);
    for(let i=0;i<N;i++){
      let e = Math.min(1, edge[i]/p95);
      const r = col[i*3], g = col[i*3+1], b = col[i*3+2];
      const mx = Math.max(r,g,b), mn = Math.min(r,g,b);
      const sat = mx - mn;
      const green = g - Math.max(r,b);
      // pistas/calles/plazas duras: grises, baja saturacion, poca textura.
      // parques tambien quedan planos para que la ciudad respire.
      const isRoad = (sat < 0.18 && lum[i] > 0.28 && lum[i] < 0.78 && e < 0.42) ||
        (green > 0.08 && lum[i] > 0.22 && e < 0.55);
      road[i] = isRoad ? 1 : 0;
      let v = Math.pow(e, 1.05) * (0.35 + 0.65*(1-lum[i]));
      // umbral mas alto: abre corredores de pista; curva menos agresiva para
      // que no todo el tejido urbano se vuelva torre.
      h[i] = (isRoad || v < 0.27) ? 0 : (0.04 + 0.96*Math.pow(v, 1.45)) * MAX_H;
    }
    return {gw, gh, h, road, col, canvas: cv};
  }

  /* ---- construcción de la escena ---- */
  async function load(url){
    const img = await loadImage(url);
    const {gw, gh, h, road, col} = analyze(img);

    const cell = WORLD_W/gw;
    const D = gh*cell;                 // profundidad del mundo
    const group = new THREE.Group();

    /* suelo oscuro + foto encima */
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD_W, D),
      new THREE.MeshLambertMaterial({color:new THREE.Color().setHSL(0.62,0.02,0.10)}));
    ground.rotation.x = -Math.PI/2; ground.position.y = -0.02;
    group.add(ground);

    const photoTex = new THREE.Texture(img);
    photoTex.needsUpdate = true;
    photoTex.minFilter = THREE.LinearFilter;
    const photoMat = new THREE.MeshBasicMaterial({map:photoTex, transparent:true, opacity:1});
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_W, D), photoMat);
    photo.rotation.x = -Math.PI/2; photo.position.y = 0.005;
    group.add(photo);

    /* capa de pistas/calles: se queda visible al final para que el plano urbano
       no se pierda debajo de las columnas */
    const roadCells = [];
    for(let y=0;y<gh;y++) for(let x=0;x<gw;x++){
      const i = y*gw+x;
      if(!road[i]) continue;
      roadCells.push({
        x: -WORLD_W/2 + (x+0.5)*cell,
        z: -D/2 + (y+0.5)*cell,
        c: new THREE.Color(col[i*3], col[i*3+1], col[i*3+2]).lerp(new THREE.Color(0xe7e0d2), 0.34),
      });
    }
    const roadGeo = new THREE.PlaneGeometry(cell*0.92, cell*0.92);
    roadGeo.rotateX(-Math.PI/2);
    const roadMat = new THREE.MeshBasicMaterial({transparent:true, opacity:0.0, side:THREE.DoubleSide});
    const roads = new THREE.InstancedMesh(roadGeo, roadMat, roadCells.length);
    const _rm = new THREE.Matrix4(), _rv = new THREE.Vector3();
    roadCells.forEach((r0,i)=>{
      _rm.makeTranslation(r0.x, 0.028, r0.z);
      roads.setMatrixAt(i, _rm);
      roads.setColorAt(i, r0.c);
    });
    group.add(roads);

    /* columnas del relieve */
    const cells = [];                  // {x,z,h,photoColor,reliefColor}
    for(let y=0;y<gh;y++) for(let x=0;x<gw;x++){
      const i = y*gw+x;
      if(h[i] <= 0) continue;
      cells.push({
        x: -WORLD_W/2 + (x+0.5)*cell,
        z: -D/2 + (y+0.5)*cell,
        h: h[i],
        pc: new THREE.Color(col[i*3], col[i*3+1], col[i*3+2]),
        rc: new THREE.Color(col[i*3], col[i*3+1], col[i*3+2])
          .lerp(new THREE.Color().setHSL(0.62, 0.05, 0.30 + 0.28*Math.pow(h[i]/MAX_H, 1.2)), 0.38),
      });
    }
    const boxGeo = new THREE.BoxGeometry(cell*0.86, 1, cell*0.86);
    boxGeo.translate(0, 0.5, 0);       // base en y=0
    const boxMat = new THREE.MeshLambertMaterial();
    const cols = new THREE.InstancedMesh(boxGeo, boxMat, cells.length);
    cols.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(),
          _v = new THREE.Vector3(), _s = new THREE.Vector3();
    const flash = new THREE.Color(0x9dffd9);
    const _c = new THREE.Color();
    cells.forEach((c0, i) => {
      _m.compose(_v.set(c0.x, 0, c0.z), _q, _s.set(1, 0.0001, 1));
      cols.setMatrixAt(i, _m);
      cols.setColorAt(i, c0.pc);
    });
    group.add(cols);

    /* línea de escaneo (pared de luz + línea de piso) */
    const scanGrp = new THREE.Group();
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD_W, 4.0),
      new THREE.MeshBasicMaterial({color:0x3ad6a0, transparent:true, opacity:0.10,
        blending:THREE.AdditiveBlending, side:THREE.DoubleSide, depthWrite:false}));
    // Foto horizontal: el barrido cruza todo el ancho y avanza desde el borde
    // cercano hacia el fondo, como un escaner recorriendo una mesa.
    wall.position.y = 2.0;
    const line = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD_W, 0.03, 0.09),
      new THREE.MeshBasicMaterial({color:0xbfffe6, transparent:true, opacity:0.9,
        blending:THREE.AdditiveBlending, depthWrite:false}));
    scanGrp.add(wall, line);
    scanGrp.visible = false;
    group.add(scanGrp);

    /* esfera para raycast del contaminante la aporta pollutants.js */

    /* gente sobre las zonas planas (indiferente, como siempre) */
    const flat = [];
    const isFlat = (x,y) => x>=0 && x<gw && y>=0 && y<gh && h[y*gw+x]<=0;
    for(let y=1;y<gh-1;y++) for(let x=1;x<gw-1;x++){
      if(isFlat(x,y) && isFlat(x+1,y) && isFlat(x-1,y) && isFlat(x,y+1) && isFlat(x,y-1))
        flat.push({x,y});
    }
    const NP = Math.min(36, flat.length);
    const people = new THREE.InstancedMesh(personGeometry(), new THREE.MeshLambertMaterial(), NP);
    people.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const cellPos = (cx,cy) => ({x:-WORLD_W/2+(cx+0.5)*cell, z:-D/2+(cy+0.5)*cell});
    const walkers = [];
    for(let i=0;i<NP;i++){
      const start = flat[Math.floor(Math.random()*flat.length)];
      walkers.push({cx:start.x, cy:start.y, tx:start.x, ty:start.y, k:1,
        speed:0.5+Math.random()*0.5, phase:Math.random()*6.28,
        scale:0.9+Math.random()*0.25, heading:0});
      people.setColorAt(i, new THREE.Color().setHSL(Math.random(), 0.04+Math.random()*0.06, 0.30+Math.random()*0.25));
    }
    function pickNext(w){
      const dirs = [[1,0],[-1,0],[0,1],[0,-1]].filter(d=>isFlat(w.cx+d[0], w.cy+d[1]));
      if(!dirs.length){ w.tx=w.cx; w.ty=w.cy; return; }
      // prefiere seguir derecho
      const cur = [w.tx-w.cx, w.ty-w.cy];
      dirs.sort((a,b)=>((b[0]===cur[0]&&b[1]===cur[1])?1:0)-((a[0]===cur[0]&&a[1]===cur[1])?1:0));
      const d = (Math.random()<0.65 && (dirs[0][0]||dirs[0][1])) ? dirs[0]
              : dirs[Math.floor(Math.random()*dirs.length)];
      w.tx = w.cx+d[0]; w.ty = w.cy+d[1];
    }
    walkers.forEach(pickNext);
    people.visible = false;            // aparece con el relieve
    group.add(people);

    /* luces (mismas que la ciudad procedural) */
    group.add(new THREE.HemisphereLight(0xaeb4c6, 0x14141a, 1.05));
    const sun = new THREE.DirectionalLight(0xfff2dd, 0.95);
    sun.position.set(5, 9, 4);
    group.add(sun);

    /* ---- animación ---- */
    let ts = null;                     // clock time en que empezó la secuencia
    const api = {group, revealed:false, update, rescan};

    function rescan(){
      ts = null;
      api.revealed = false;
      photoMat.opacity = 1;
      roadMat.opacity = 0;
      people.visible = false;
      cells.forEach((c0,i)=>{
        _m.compose(_v.set(c0.x,0,c0.z), _q, _s.set(1,0.0001,1));
        cols.setMatrixAt(i,_m);
        cols.setColorAt(i,c0.pc);
      });
      cols.instanceMatrix.needsUpdate = true;
      cols.instanceColor.needsUpdate = true;
    }

    const easeOutBack = k => { const c1=1.20; return 1 + (c1+1)*Math.pow(k-1,3) + c1*Math.pow(k-1,2); };

    function update(t, dt){
      if(ts === null) ts = t;          // arranca al primer frame visible
      const el = t - ts;

      /* barrido */
      const scanK = (el - SCAN_DELAY)/SCAN_DUR;
      if(scanK >= 0 && scanK <= 1 + RISE_DUR/SCAN_DUR){
        const scanZ = -D/2 + Math.min(1, scanK)*D;
        scanGrp.visible = scanK <= 1;
        scanGrp.position.z = scanZ;
        let touched = false;
        for(let i=0;i<cells.length;i++){
          const c0 = cells[i];
          const rise = (el - SCAN_DELAY - (c0.z+D/2)/D*SCAN_DUR)/RISE_DUR;
          if(rise <= 0 || rise > 1.15) continue;   // margen para el frame final
          const k = Math.min(1, rise);
          _m.compose(_v.set(c0.x,0,c0.z), _q, _s.set(1, Math.max(0.0001, c0.h*easeOutBack(k)), 1));
          cols.setMatrixAt(i,_m);
          // destello al levantarse, vuelve al color de la foto
          _c.copy(flash).lerp(c0.pc, Math.min(1,k*1.6));
          cols.setColorAt(i,_c);
          touched = true;
        }
        if(touched){
          cols.instanceMatrix.needsUpdate = true;
          cols.instanceColor.needsUpdate = true;
        }
      }else{
        scanGrp.visible = false;
      }

      /* la foto baja de opacidad, pero conserva color y las pistas quedan legibles */
      const fadeK = (el - SCAN_DELAY - SCAN_DUR - 0.6)/FADE_DUR;
      if(fadeK >= 0 && fadeK <= 1){
        const f = fadeK*fadeK*(3-2*fadeK);     // smoothstep
        photoMat.opacity = 1 - f*0.54;
        roadMat.opacity = 0.08 + f*0.82;
        for(let i=0;i<cells.length;i++){
          _c.copy(cells[i].pc).lerp(cells[i].rc, f);
          cols.setColorAt(i,_c);
        }
        cols.instanceColor.needsUpdate = true;
        if(!people.visible) people.visible = true;
      }
      if(fadeK > 1 && !api.revealed){
        api.revealed = true;
        photoMat.opacity = 0.46;
        roadMat.opacity = 0.90;
      }

      /* gente: paseo por las celdas planas */
      if(people.visible){
        for(let i=0;i<walkers.length;i++){
          const w = walkers[i];
          w.k += w.speed*dt/cell;              // velocidad constante en mundo
          if(w.k >= 1){ w.cx=w.tx; w.cy=w.ty; w.k=0; pickNext(w); }
          const a = cellPos(w.cx,w.cy), b = cellPos(w.tx,w.ty);
          const x = a.x+(b.x-a.x)*w.k, z = a.z+(b.z-a.z)*w.k;
          if(b.x!==a.x || b.z!==a.z) w.heading = Math.atan2(b.x-a.x, b.z-a.z);
          const bob = Math.sin(t*7+w.phase)*0.015;
          _q.setFromEuler(new THREE.Euler(0, w.heading, Math.sin(t*7+w.phase)*0.05));
          _m.compose(_v.set(x, bob, z), _q, _s.setScalar(w.scale));
          people.setMatrixAt(i,_m);
        }
        people.instanceMatrix.needsUpdate = true;
      }
    }

    return api;
  }

  return {load};
})();
