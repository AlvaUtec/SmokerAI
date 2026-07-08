/* ============================================================
   SMOKERT — "La ciudad que no lo nota"
   Una sola ciudad low-poly compartida por los 6 frascos.
   Lo único que cambia entre frascos es el contaminante que flota
   (ver pollutants.js). La gente camina en loops, indiferente:
   esa indiferencia es el punto narrativo.

   Presupuesto móvil: todo instanciado (edificios, autos, gente),
   materiales Lambert, sin sombras. < 10 draw calls.
   ============================================================ */

const CITY = (() => {

  const ROAD_HALF = 1.15;      // media anchura de cada calle (cruz)
  const CITY_HALF = 9;         // media extensión del suelo
  const PLAZA_R   = 2.6;       // radio despejado de la plaza central

  /* ---- utilidades ---- */
  function mergeGeometries(geos){
    // r128 no trae BufferGeometryUtils en el bundle: merge manual (no indexado)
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

  const gray = (l, sat=0.02, hue=0.62) => new THREE.Color().setHSL(hue, sat, l);

  /* ---- caminos en loop para la gente ---- */
  function makeLoop(points){
    const segs = [], lens = [];
    let total = 0;
    for(let i=0;i<points.length;i++){
      const a = points[i], b = points[(i+1)%points.length];
      const len = Math.hypot(b[0]-a[0], b[1]-a[1]);
      segs.push([a,b,len]); lens.push(total); total += len;
    }
    return {
      total,
      at(d, out){
        d = ((d % total) + total) % total;
        for(let i=segs.length-1;i>=0;i--){
          if(d >= lens[i]){
            const [a,b,len] = segs[i], k = len ? (d-lens[i])/len : 0;
            out.x = a[0]+(b[0]-a[0])*k;
            out.z = a[1]+(b[1]-a[1])*k;
            out.heading = Math.atan2(b[0]-a[0], b[1]-a[1]);
            return out;
          }
        }
        return out;
      }
    };
  }

  // Veredas alrededor de las 4 manzanas + circuito de plaza. [x,z]
  const S = ROAD_HALF + 0.45;   // borde interior de vereda
  const E = CITY_HALF - 1.2;    // borde exterior
  const LOOPS = [
    makeLoop([[ S, S],[ E, S],[ E, E],[ S, E]]),
    makeLoop([[-S, S],[-S, E],[-E, E],[-E, S]]),
    makeLoop([[-S,-S],[-E,-S],[-E,-E],[-S,-E]]),
    makeLoop([[ S,-S],[ S,-E],[ E,-E],[ E,-S]]),
    // circuito octogonal por la plaza
    makeLoop([[2.1,0],[1.5,1.5],[0,2.1],[-1.5,1.5],[-2.1,0],[-1.5,-1.5],[0,-2.1],[1.5,-1.5]]),
    makeLoop([[ S,-S],[ S, S],[-S, S],[-S,-S]]),  // vuelta al cruce central
  ];

  function build(){
    const g = new THREE.Group();
    const walkers = [], cars = [];

    /* ---- suelo, calles y plaza ---- */
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(CITY_HALF*2, CITY_HALF*2),
      new THREE.MeshLambertMaterial({color:gray(0.14)}));
    ground.rotation.x = -Math.PI/2;
    g.add(ground);

    const roadMat = new THREE.MeshLambertMaterial({color:gray(0.055)});
    const roadX = new THREE.Mesh(new THREE.PlaneGeometry(CITY_HALF*2, ROAD_HALF*2), roadMat);
    roadX.rotation.x = -Math.PI/2; roadX.position.y = 0.01; g.add(roadX);
    const roadZ = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF*2, CITY_HALF*2), roadMat);
    roadZ.rotation.x = -Math.PI/2; roadZ.position.y = 0.01; g.add(roadZ);

    // líneas discontinuas de la calle (instanciadas)
    const dashGeo = new THREE.PlaneGeometry(0.5, 0.05);
    const dashMat = new THREE.MeshBasicMaterial({color:gray(0.32)});
    const dashes = new THREE.InstancedMesh(dashGeo, dashMat, 28);
    {
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1,1,1);
      const down = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,0,0));
      const rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,0,Math.PI/2));
      let i = 0;
      for(let d=-8; d<=8 && i<28; d+=1.3){
        if(Math.abs(d) < ROAD_HALF+0.4) continue;
        m.compose(new THREE.Vector3(d,0.02,0), down, sc); dashes.setMatrixAt(i++, m);
        m.compose(new THREE.Vector3(0,0.02,d), rot, sc);  dashes.setMatrixAt(i++, m);
      }
      dashes.count = i;
    }
    g.add(dashes);

    const plaza = new THREE.Mesh(
      new THREE.CircleGeometry(PLAZA_R, 24),
      new THREE.MeshLambertMaterial({color:gray(0.17)}));
    plaza.rotation.x = -Math.PI/2; plaza.position.y = 0.015; g.add(plaza);

    /* ---- edificios (1 InstancedMesh) ---- */
    const bGeo = new THREE.BoxGeometry(1,1,1);
    bGeo.translate(0, 0.5, 0);   // base en y=0, escalar altura sin hundirse
    const bMat = new THREE.MeshLambertMaterial();
    const MAXB = 90;
    const buildings = new THREE.InstancedMesh(bGeo, bMat, MAXB);
    {
      const m = new THREE.Matrix4(), q = new THREE.Quaternion();
      let i = 0;
      const rnd = mulberry(20260707);  // determinista: la misma ciudad siempre
      for(let gx=-3; gx<=3 && i<MAXB; gx++){
        for(let gz=-3; gz<=3 && i<MAXB; gz++){
          const x = gx*2.35 + (rnd()-0.5)*0.7;
          const z = gz*2.35 + (rnd()-0.5)*0.7;
          if(Math.abs(x) < ROAD_HALF+0.9 || Math.abs(z) < ROAD_HALF+0.9) continue; // calles
          if(Math.hypot(x,z) < PLAZA_R+1.4) continue;                               // plaza
          if(Math.abs(x) > CITY_HALF-0.9 || Math.abs(z) > CITY_HALF-0.9) continue;
          const near = Math.hypot(x,z);
          const h = 0.7 + rnd()*rnd()*3.2 + (near>6 ? rnd()*0.7 : 0);
          const w = 0.75 + rnd()*0.85, d = 0.75 + rnd()*0.85;
          m.compose(new THREE.Vector3(x,0,z), q, new THREE.Vector3(w,h,d));
          buildings.setMatrixAt(i, m);
          buildings.setColorAt(i, gray(0.26 + rnd()*0.16, 0.015 + rnd()*0.03));
          i++;
        }
      }
      buildings.count = i;
    }
    g.add(buildings);

    /* ---- árboles apagados de la plaza (mergeados, 1 mesh) ---- */
    {
      const parts = [];
      const rnd = mulberry(99);
      for(let k=0;k<5;k++){
        const a = k/5*Math.PI*2 + 0.4;
        const x = Math.cos(a)*(PLAZA_R-0.55), z = Math.sin(a)*(PLAZA_R-0.55);
        const trunk = new THREE.CylinderGeometry(0.03,0.045,0.28,5);
        trunk.translate(x,0.14,z);
        const crown = new THREE.ConeGeometry(0.22+rnd()*0.08, 0.5+rnd()*0.2, 6);
        crown.translate(x,0.62,z);
        parts.push(trunk, crown);
      }
      const trees = new THREE.Mesh(mergeGeometries(parts),
        new THREE.MeshLambertMaterial({color:new THREE.Color().setHSL(0.35,0.12,0.16)}));
      g.add(trees);
      parts.forEach(p=>p.dispose());
    }

    /* ---- autos (1 InstancedMesh, loops por las calles) ---- */
    const carGeo = mergeGeometries([
      new THREE.BoxGeometry(0.44,0.13,0.22).translate(0,0.085,0),
      new THREE.BoxGeometry(0.22,0.10,0.20).translate(-0.02,0.20,0),
    ]);
    const carMesh = new THREE.InstancedMesh(carGeo, new THREE.MeshLambertMaterial(), 8);
    {
      const rnd = mulberry(7);
      for(let i=0;i<8;i++){
        const axis = i%2 ? 'x' : 'z';
        const lane = (i%4<2 ? 1 : -1) * 0.55;
        cars.push({axis, lane, dir: lane>0?1:-1, speed:1.6+rnd()*1.3, pos:(i/8)*CITY_HALF*2});
        carMesh.setColorAt(i, gray(0.22+rnd()*0.24, 0.03+rnd()*0.05, rnd()));
      }
    }
    g.add(carMesh);

    /* ---- gente (1 InstancedMesh): cuerpo + cabeza, silueta mínima ---- */
    const personGeo = mergeGeometries([
      new THREE.CylinderGeometry(0.055,0.085,0.40,5).translate(0,0.20,0),
      new THREE.SphereGeometry(0.062,6,5).translate(0,0.485,0),
    ]);
    const NPEOPLE = 48;
    const people = new THREE.InstancedMesh(personGeo, new THREE.MeshLambertMaterial(), NPEOPLE);
    {
      const rnd = mulberry(41);
      for(let i=0;i<NPEOPLE;i++){
        const loop = LOOPS[i % LOOPS.length];
        walkers.push({
          loop,
          d: rnd()*loop.total,
          speed: (0.35+rnd()*0.4) * (rnd()<0.5?1:-1),   // ambos sentidos
          phase: rnd()*Math.PI*2,
          scale: 0.9+rnd()*0.25,
        });
        // ropa apagada: grises fríos con muy poca saturación
        people.setColorAt(i, gray(0.26+rnd()*0.26, 0.03+rnd()*0.07, rnd()));
      }
    }
    people.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    g.add(people);

    /* ---- luces ---- */
    g.add(new THREE.HemisphereLight(0xaeb4c6, 0x14141a, 1.05));
    const sun = new THREE.DirectionalLight(0xfff2dd, 0.95);
    sun.position.set(5,9,4);
    g.add(sun);

    /* ---- animación por frame ---- */
    const _p = {x:0,z:0,heading:0};
    const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(),
          _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();

    function update(t, dt){
      // gente: avanza por su loop, bob sutil, mira hacia donde camina
      for(let i=0;i<walkers.length;i++){
        const w = walkers[i];
        w.d += w.speed*dt;
        w.loop.at(w.d, _p);
        const bob = Math.sin(t*7 + w.phase)*0.015;
        const sway = Math.sin(t*7 + w.phase)*0.05;
        _e.set(0, _p.heading + (w.speed<0?Math.PI:0), sway);
        _q.setFromEuler(_e);
        _v.set(_p.x, bob, _p.z);
        _s.setScalar(w.scale);
        _m.compose(_v,_q,_s);
        people.setMatrixAt(i,_m);
      }
      people.instanceMatrix.needsUpdate = true;

      // autos: recorren la cruz y reaparecen al salir
      for(let i=0;i<cars.length;i++){
        const c = cars[i];
        c.pos += c.speed*dt;
        const along = ((c.pos % (CITY_HALF*2)) + CITY_HALF*2) % (CITY_HALF*2) - CITY_HALF;
        const p = c.dir*along;
        // la carrocería está modelada a lo largo de X: sin giro sobre la calle X,
        // 90° sobre la calle Z
        if(c.axis==='x'){ _v.set(p, 0, c.lane); _e.set(0, c.dir>0?0:Math.PI, 0); }
        else            { _v.set(c.lane, 0, p); _e.set(0, c.dir>0?-Math.PI/2:Math.PI/2, 0); }
        _q.setFromEuler(_e);
        _s.setScalar(1);
        _m.compose(_v,_q,_s);
        carMesh.setMatrixAt(i,_m);
      }
      carMesh.instanceMatrix.needsUpdate = true;
    }

    return {group:g, update};
  }

  /* PRNG determinista (mulberry32) para que la ciudad sea idéntica en cada visita */
  function mulberry(seed){
    let a = seed>>>0;
    return function(){
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a>>>15, 1 | a);
      t = t + Math.imul(t ^ t>>>7, 61 | t) ^ t;
      return ((t ^ t>>>14) >>> 0) / 4294967296;
    };
  }

  return {build, PLAZA_R, ROAD_HALF, CITY_HALF};
})();
