/* ============================================================
   SMOKERT - maqueta escaneada de Lima

   Usa una foto de avenida como base visual y construye encima una
   maqueta 3D reconocible: pista central, carriles, cruces, autos,
   arboles y edificios laterales. Mantiene la API RELIEF.load(url)
   usada por main.js.
   ============================================================ */

const RELIEF = (() => {
  const WORLD_W = 18;
  const WORLD_D = 12;
  const SCAN_DELAY = 0.9;
  const SCAN_DUR = 3.2;
  const REVEAL_DUR = 1.3;

  const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
  const lerp = (a,b,k) => a + (b-a)*k;
  const smooth = k => k*k*(3-2*k);

  function mulberry32(seed){
    return function(){
      let t = seed += 0x6D2B79F5;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function loadImage(url){
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = () => rej(new Error('no se pudo cargar '+url));
      img.src = url;
    });
  }

  function baseBoxGeometry(w=1,d=1){
    const g = new THREE.BoxGeometry(w, 1, d);
    g.translate(0, 0.5, 0);
    return g;
  }

  function makeCarGeometry(){
    const body = new THREE.BoxGeometry(0.42,0.16,0.78).translate(0,0.12,0);
    const cab = new THREE.BoxGeometry(0.30,0.14,0.34).translate(0,0.27,-0.04);
    return mergeGeometries([body, cab]);
  }

  function mergeGeometries(geos){
    const nonIndexed = geos.map(g => g.index ? g.toNonIndexed() : g);
    let vCount = 0;
    nonIndexed.forEach(g => vCount += g.attributes.position.count);
    const pos = new Float32Array(vCount*3);
    const nor = new Float32Array(vCount*3);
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
    new THREE.CylinderGeometry(0.035,0.055,0.24,6).translate(0,0.28,0),
    new THREE.SphereGeometry(0.048,8,6).translate(0,0.45,0),
    new THREE.CylinderGeometry(0.014,0.018,0.20,5).rotateZ(0.16).translate(-0.035,0.10,0),
    new THREE.CylinderGeometry(0.014,0.018,0.20,5).rotateZ(-0.16).translate(0.035,0.10,0),
    new THREE.CylinderGeometry(0.010,0.012,0.18,5).rotateZ(0.62).translate(-0.062,0.29,0),
    new THREE.CylinderGeometry(0.010,0.012,0.18,5).rotateZ(-0.62).translate(0.062,0.29,0),
  ]);

  function addPlane(group, w, d, color, opacity, x, y, z){
    const m = new THREE.MeshBasicMaterial({
      color, transparent: opacity < 1, opacity, side: THREE.DoubleSide,
      depthWrite: opacity >= 0.95
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w,d), m);
    mesh.rotation.x = -Math.PI/2;
    mesh.position.set(x,y,z);
    group.add(mesh);
    return {mesh, mat:m};
  }

  function load(url){
    return loadImage(url).then(img => {
      const group = new THREE.Group();
      const rand = mulberry32(20260707);

      const photoTex = new THREE.Texture(img);
      photoTex.needsUpdate = true;
      photoTex.minFilter = THREE.LinearFilter;
      photoTex.magFilter = THREE.LinearFilter;

      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(WORLD_W, WORLD_D),
        new THREE.MeshLambertMaterial({color:0x121419})
      );
      ground.rotation.x = -Math.PI/2;
      ground.position.y = -0.035;
      group.add(ground);

      const photoMat = new THREE.MeshBasicMaterial({
        map: photoTex, transparent:true, opacity:1, side:THREE.DoubleSide
      });
      const photo = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_W, WORLD_D), photoMat);
      photo.rotation.x = -Math.PI/2;
      photo.position.y = 0.0;
      group.add(photo);

      const model = new THREE.Group();
      group.add(model);

      const mats = {
        road: new THREE.MeshLambertMaterial({color:0x161a1d, transparent:true, opacity:0.46}),
        sidewalk: new THREE.MeshLambertMaterial({color:0xc7c1ad, transparent:true, opacity:0.34}),
        stripe: new THREE.MeshBasicMaterial({color:0xf6f3e8, transparent:true, opacity:0.0}),
        green: new THREE.MeshLambertMaterial({color:0x2f6d47})
      };

      const road = new THREE.Mesh(new THREE.PlaneGeometry(4.35, WORLD_D), mats.road);
      road.rotation.x = -Math.PI/2;
      road.position.y = 0.018;
      model.add(road);

      [-3.1,3.1].forEach(x => {
        const s = new THREE.Mesh(new THREE.PlaneGeometry(0.72, WORLD_D), mats.sidewalk);
        s.rotation.x = -Math.PI/2;
        s.position.set(x,0.021,0);
        model.add(s);
      });

      [-1.55,0,1.55].forEach(x => {
        for(let z=-5.2; z<5.4; z+=0.82){
          const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.04,0.34), mats.stripe);
          stripe.rotation.x = -Math.PI/2;
          stripe.position.set(x,0.035,z);
          model.add(stripe);
        }
      });

      [-5.05,4.45].forEach(z => {
        for(let x=-2.0; x<=2.0; x+=0.34){
          const cross = new THREE.Mesh(new THREE.PlaneGeometry(0.20,0.72), mats.stripe);
          cross.rotation.x = -Math.PI/2;
          cross.position.set(x,0.04,z);
          model.add(cross);
        }
      });

      const buildings = [];
      function pushBlock(side, z, lane, big=false){
        const depth = big ? lerp(0.62,0.98,rand()) : lerp(0.36,0.72,rand());
        const width = big ? lerp(0.62,1.05,rand()) : lerp(0.30,0.62,rand());
        const near = 1 - ((z + WORLD_D/2) / WORLD_D);
        const h = (big ? lerp(2.0,4.3,rand()) : lerp(0.62,2.35,rand())) * (0.55 + near*0.48);
        const x = side * (3.45 + lane*0.78 + rand()*0.22);
        const hue = rand() < 0.45 ? 0.09 : 0.58;
        const col = new THREE.Color().setHSL(hue, 0.08 + rand()*0.10, 0.34 + rand()*0.24);
        buildings.push({x,z,width,depth,h,col,e:1});
      }
      for(let z=-5.3; z<=5.3; z+=0.55){
        pushBlock(-1,z,0,rand()<0.30);
        pushBlock( 1,z,0,rand()<0.26);
        if(rand()<0.70) pushBlock(-1,z+rand()*0.25,1,rand()<0.12);
        if(rand()<0.78) pushBlock( 1,z+rand()*0.25,1,rand()<0.14);
      }

      const boxGeo = baseBoxGeometry(1,1);
      const boxMat = new THREE.MeshLambertMaterial();
      const boxes = new THREE.InstancedMesh(boxGeo, boxMat, buildings.length);
      boxes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const boxWire = new THREE.InstancedMesh(
        boxGeo,
        new THREE.MeshBasicMaterial({color:0x101820, wireframe:true, transparent:true, opacity:0.28}),
        buildings.length
      );
      boxWire.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
      buildings.forEach((b,i)=>{
        m4.compose(v.set(b.x,0,b.z), q, s.set(0.0001,0.0001,0.0001));
        boxes.setMatrixAt(i,m4);
        boxWire.setMatrixAt(i,m4);
        boxes.setColorAt(i,b.col);
      });
      model.add(boxes, boxWire);

      const windowGeo = new THREE.PlaneGeometry(0.11,0.055);
      const winMat = new THREE.MeshBasicMaterial({color:0xdde7ee, transparent:true, opacity:0.0, side:THREE.DoubleSide});
      const windows = [];
      buildings.forEach((b,bi)=>{
        const side = b.x < 0 ? 1 : -1;
        const floors = Math.min(12, Math.floor(b.h/0.36));
        const cols = Math.max(2, Math.floor(b.width/0.18));
        for(let f=1; f<floors; f++){
          for(let c=0; c<cols; c++){
            if(rand()<0.32) continue;
            windows.push({
              bi, x:b.x + side*(b.width*0.5+0.006),
              y:0.28 + f*0.31,
              z:b.z - b.depth*0.32 + (c+0.5)*b.depth*0.64/cols,
              side
            });
          }
        }
      });
      const winMesh = new THREE.InstancedMesh(windowGeo, winMat, windows.length);
      function updateWindowMatrices(){
        windows.forEach((w,i)=>{
          const b = buildings[w.bi];
          const e = b.revealed ? 1 : 0;
          q.setFromEuler(new THREE.Euler(0, w.side > 0 ? Math.PI/2 : -Math.PI/2, 0));
          m4.compose(v.set(w.x, Math.max(0.02, w.y*e), w.z), q, s.set(1, Math.max(0.001,e), 1));
          winMesh.setMatrixAt(i,m4);
        });
        winMesh.instanceMatrix.needsUpdate = true;
      }
      updateWindowMatrices();
      model.add(winMesh);

      const carColors = [0xf2c230,0xffffff,0xc8d0d5,0xc0392b,0x30343a,0xf7f7f2];
      const cars = [];
      const lanes = [-1.82,-1.18,-0.42,0.42,1.18,1.82];
      lanes.forEach((x,li)=>{
        const dir = x < 0 ? 1 : -1;
        const laneSpeed = lerp(0.52,0.86,rand());
        let z = -5.65 + rand()*0.55;
        while(z <= 5.65){
          if(rand() < (Math.abs(x)>1.7 ? 0.82 : 0.66)){
            cars.push({x:x+lerp(-0.035,0.035,rand()), z, lane:li, dir,
              speed:laneSpeed, gap:1.20,
              c:new THREE.Color(carColors[Math.floor(rand()*carColors.length)])});
          }
          z += 1.22 + rand()*0.55;
        }
      });
      const carGeo = makeCarGeometry();
      const carMesh = new THREE.InstancedMesh(carGeo, new THREE.MeshLambertMaterial(), cars.length);
      const carWire = new THREE.InstancedMesh(
        carGeo,
        new THREE.MeshBasicMaterial({color:0x11151a, wireframe:true, transparent:true, opacity:0.36}),
        cars.length
      );
      carMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      carWire.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      cars.forEach((c,i)=>{
        q.setFromEuler(new THREE.Euler(0, c.dir > 0 ? 0 : Math.PI, 0));
        m4.compose(v.set(c.x,0.06,c.z), q, s.setScalar(1.22));
        carMesh.setMatrixAt(i,m4);
        carWire.setMatrixAt(i,m4);
        carMesh.setColorAt(i,c.c);
      });
      model.add(carMesh, carWire);

      const treePos = [];
      for(let z=-5.4; z<=5.4; z+=0.55){
        if(rand()<0.94) treePos.push({x:-2.46+lerp(-0.10,0.10,rand()), z:z+lerp(-0.15,0.15,rand())});
        if(rand()<0.94) treePos.push({x: 2.46+lerp(-0.10,0.10,rand()), z:z+lerp(-0.15,0.15,rand())});
      }
      const trees = treePos.slice(0,42);
      const treeTrunk = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.035,0.045,0.42,6),
        new THREE.MeshLambertMaterial({color:0x4f3827}),
        trees.length
      );
      const treeTop = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.22,9,7),
        new THREE.MeshLambertMaterial({color:0x34764b}),
        trees.length
      );
      trees.forEach((p,i)=>{
        m4.compose(v.set(p.x,0.21,p.z), new THREE.Quaternion(), s.setScalar(1));
        treeTrunk.setMatrixAt(i,m4);
        m4.compose(v.set(p.x,0.68,p.z), new THREE.Quaternion(), s.setScalar(1.16));
        treeTop.setMatrixAt(i,m4);
      });
      model.add(treeTrunk, treeTop);

      const people = new THREE.InstancedMesh(personGeometry(), new THREE.MeshLambertMaterial(), 42);
      const walkers = [];
      for(let i=0;i<42;i++){
        const side = rand()<0.5 ? -1 : 1;
        walkers.push({
          x: side*lerp(2.55,3.35,rand()),
          z: lerp(-5.4,5.4,rand()),
          speed: lerp(0.22,0.48,rand()) * (rand()<0.5 ? -1 : 1),
          phase: rand()*6.28
        });
        people.setColorAt(i, new THREE.Color().setHSL(rand(),0.18,0.44));
      }
      model.add(people);

      const scanGrp = new THREE.Group();
      const scanMat = new THREE.MeshBasicMaterial({
        color:0x46e0aa, transparent:true, opacity:0.16,
        blending:THREE.AdditiveBlending, side:THREE.DoubleSide, depthWrite:false
      });
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_W, 4.0), scanMat);
      wall.position.y = 2.0;
      const line = new THREE.Mesh(
        new THREE.BoxGeometry(WORLD_W,0.035,0.08),
        new THREE.MeshBasicMaterial({color:0xcffff0, transparent:true, opacity:0.95,
          blending:THREE.AdditiveBlending, depthWrite:false})
      );
      scanGrp.add(wall,line);
      scanGrp.visible = false;
      group.add(scanGrp);

      group.add(new THREE.HemisphereLight(0xd5e2ee, 0x1b1715, 1.0));
      const sun = new THREE.DirectionalLight(0xffefd8, 1.35);
      sun.position.set(-4, 8, -5);
      group.add(sun);

      let ts = null;
      const api = {group, revealed:false, update, rescan};

      function revealBuildings(scanZ){
        let changed = false;
        buildings.forEach((b,i)=>{
          const shouldReveal = b.z <= scanZ;
          if(b.revealed === shouldReveal) return;
          b.revealed = shouldReveal;
          const scale = shouldReveal ? s.set(b.width,b.h,b.depth) : s.set(0.0001,0.0001,0.0001);
          m4.compose(v.set(b.x,0,b.z), q, scale);
          boxes.setMatrixAt(i,m4);
          boxWire.setMatrixAt(i,m4);
          changed = true;
        });
        if(changed){
          boxes.instanceMatrix.needsUpdate = true;
          boxWire.instanceMatrix.needsUpdate = true;
          updateWindowMatrices();
        }
      }

      function updateCars(dt){
        cars.forEach((c,i)=>{
          c.z += c.dir * c.speed * dt;
          if(c.z > WORLD_D/2 + 0.7) c.z = -WORLD_D/2 - 0.7;
          if(c.z < -WORLD_D/2 - 0.7) c.z = WORLD_D/2 + 0.7;
          q.setFromEuler(new THREE.Euler(0, c.dir > 0 ? 0 : Math.PI, 0));
          m4.compose(v.set(c.x,0.06,c.z), q, s.setScalar(1.22));
          carMesh.setMatrixAt(i,m4);
          carWire.setMatrixAt(i,m4);
        });
        carMesh.instanceMatrix.needsUpdate = true;
        carWire.instanceMatrix.needsUpdate = true;
      }

      function setModelOpacity(k){
        mats.stripe.opacity = k;
        winMat.opacity = 0.78*k;
        carMesh.visible = k > 0.16;
        carWire.visible = k > 0.16;
        treeTrunk.visible = k > 0.20;
        treeTop.visible = k > 0.20;
        people.visible = k > 0.35;
      }

      function rescan(){
        ts = null;
        api.revealed = false;
        photoMat.opacity = 1;
        scanGrp.visible = false;
        setModelOpacity(0);
        buildings.forEach((b,i)=>{
          b.revealed = false;
          m4.compose(v.set(b.x,0,b.z), q, s.set(0.0001,0.0001,0.0001));
          boxes.setMatrixAt(i,m4);
          boxWire.setMatrixAt(i,m4);
        });
        boxes.instanceMatrix.needsUpdate = true;
        boxWire.instanceMatrix.needsUpdate = true;
        updateWindowMatrices();
      }
      rescan();

      function update(t, dt){
        if(ts === null) ts = t;
        const el = t - ts;
        const scanK = (el - SCAN_DELAY) / SCAN_DUR;

        if(scanK >= 0 && scanK <= 1){
          scanGrp.visible = true;
          const scanZ = lerp(-WORLD_D/2, WORLD_D/2, scanK);
          scanGrp.position.z = scanZ;
          revealBuildings(scanZ);
        }else{
          scanGrp.visible = false;
        }

        const revealK = clamp((el - SCAN_DELAY - SCAN_DUR + 0.25) / REVEAL_DUR, 0, 1);
        const r = smooth(revealK);
        photoMat.opacity = lerp(1, 0.68, r);
        setModelOpacity(r);
        if(carMesh.visible) updateCars(dt);

        if(people.visible){
          walkers.forEach((p,i)=>{
            p.z += p.speed * dt;
            if(p.z > 5.8) p.z = -5.8;
            if(p.z < -5.8) p.z = 5.8;
            q.setFromEuler(new THREE.Euler(0, p.speed > 0 ? 0 : Math.PI, Math.sin(t*8+p.phase)*0.08));
            m4.compose(v.set(p.x,0.03+Math.sin(t*8+p.phase)*0.015,p.z), q, s.setScalar(1));
            people.setMatrixAt(i,m4);
          });
          people.instanceMatrix.needsUpdate = true;
        }

        if(revealK >= 1 && !api.revealed){
          api.revealed = true;
          revealBuildings(WORLD_D/2 + 1);
          photoMat.opacity = 0.68;
          setModelOpacity(1);
        }
      }

      return api;
    });
  }

  return {load};
})();
