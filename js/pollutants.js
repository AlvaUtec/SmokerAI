/* ============================================================
   SMOKERT — el contaminante que flota sobre la ciudad
   Una nube de partículas por frasco: mismo escenario, distinto
   veneno. Color, densidad y comportamiento según el orden
   canónico (data.js). Actualización en CPU: a estos conteos
   (≤1200 puntos) es fluido en gama media.

   Al tocar la nube (raycast contra una esfera invisible) llama
   pulse(): la masa se expande y late ~0.8 s.
   ============================================================ */

const POLLUTANTS = (() => {

  /* sprite circular suave compartido por todas las nubes */
  let spriteTex = null;
  function sprite(){
    if(spriteTex) return spriteTex;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const grd = ctx.createRadialGradient(32,32,2, 32,32,30);
    grd.addColorStop(0,'rgba(255,255,255,0.9)');
    grd.addColorStop(0.4,'rgba(255,255,255,0.35)');
    grd.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle = grd; ctx.fillRect(0,0,64,64);
    spriteTex = new THREE.CanvasTexture(c);
    return spriteTex;
  }

  /* parámetros por tipo de escena (campo `scene` de cada frasco) */
  const KINDS = {
    // 0 CO — columnas de humo gris que suben desde fuentes y se abren
    smoke:  {n:900, size:0.52, opacity:0.68},
    // 1 PM2.5 — polvo fino denso suspendido a la altura de la gente
    mesh:   {n:1800, size:0.16, opacity:0.90},
    // 2 O₃ — bruma que "se forma": late con una luz cálida tipo sol
    leaves: {n:1050, size:0.58, opacity:0.52},
    // 3 NO₂ — gas pardo-rojizo pegado a las calles, arrastrado por el tráfico
    rust:   {n:1300, size:0.42, opacity:0.68},
    // 4 COV — vapor verdoso que emana de las fachadas y asciende
    flakes: {n:1100, size:0.40, opacity:0.74},
    // 5 SO₂ — gas amarillento bajo, remolinos lentos e irritantes
    gas:    {n:1450, size:0.50, opacity:0.66},
  };

  const SMOKE_SOURCES = [[-3.4,-3.2],[3.6,2.8],[-2.6,4.0],[4.4,-4.2]];
  const VOC_SOURCES   = [[-3.2,2.6],[2.8,-3.0],[4.6,3.8],[-4.4,-4.6]];

  function makeAura(kind, color){
    const group = new THREE.Group();
    const c = new THREE.Color(color);
    const isLow = kind==='rust' || kind==='gas' || kind==='mesh';
    const baseOpacity = kind==='smoke' ? 0.20 : kind==='leaves' ? 0.22 : kind==='flakes' ? 0.24 : 0.17;
    const floorSize = kind==='mesh' ? [12.5, 9.5] : kind==='rust' ? [5.2, 10.8] : kind==='gas' ? [8.4, 7.2] : [10.5, 8.0];

    const floorMat = new THREE.MeshBasicMaterial({
      color:c, map:sprite(), transparent:true, opacity:baseOpacity,
      depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(floorSize[0], floorSize[1]), floorMat);
    floor.rotation.x = -Math.PI/2;
    floor.position.y = kind==='mesh' ? 0.48 : isLow ? 0.72 : 1.05;
    group.add(floor);

    const spriteMats = [];
    const coords = kind==='smoke' ? [
      [-3.4,2.7,-3.2,3.1,5.3], [3.6,2.8,2.8,3.2,5.1],
      [-2.6,2.5,4.0,2.9,4.6], [4.4,2.4,-4.2,2.8,4.4]
    ] : kind==='mesh' ? [
      [0,0.9,0,11.8,2.1], [-2.8,1.0,-1.8,6.2,1.7], [2.8,1.0,1.8,6.2,1.7]
    ] : kind==='leaves' ? [
      [0,3.2,0,8.2,4.5], [-2.8,2.8,-1.6,4.8,3.1], [2.8,2.8,1.6,4.8,3.1]
    ] : kind==='rust' ? [
      [0,0.9,0,4.4,9.8], [-1.4,0.95,0,2.4,8.4], [1.4,0.95,0,2.4,8.4]
    ] : kind==='flakes' ? [
      [-3.4,2.2,2.5,3.3,3.9], [3.2,2.2,-2.8,3.3,3.9],
      [4.4,2.4,3.4,2.8,3.4], [-4.2,2.4,-3.8,2.8,3.4]
    ] : [
      [0,1.1,0,8.4,2.6], [-2.8,1.25,-1.2,5.2,2.0], [2.8,1.25,1.2,5.2,2.0]
    ];
    coords.forEach((p, i)=>{
      const mat = new THREE.SpriteMaterial({
        map:sprite(), color:c, transparent:true, opacity:baseOpacity*(i ? 0.72 : 1.0),
        depthWrite:false, blending:THREE.AdditiveBlending
      });
      const sp = new THREE.Sprite(mat);
      sp.position.set(p[0], p[1], p[2]);
      sp.scale.set(p[3], p[4], 1);
      sp.userData.baseScale = new THREE.Vector2(p[3], p[4]);
      sp.userData.phase = i*1.7;
      spriteMats.push(mat);
      group.add(sp);
    });

    group.userData.update = (t, pulseEnv)=>{
      const breath = 0.78 + 0.22*Math.sin(t*0.55);
      floorMat.opacity = baseOpacity * breath * (1 + pulseEnv*0.75);
      group.children.forEach(obj=>{
        if(!obj.isSprite) return;
        const b = obj.userData.baseScale;
        const k = 1 + 0.08*Math.sin(t*0.7 + obj.userData.phase) + pulseEnv*0.28;
        obj.scale.set(b.x*k, b.y*k, 1);
        obj.material.opacity = baseOpacity * (0.68 + 0.28*Math.sin(t*0.45 + obj.userData.phase)) * (1 + pulseEnv*0.9);
      });
    };
    group.userData.dispose = ()=>{
      floor.geometry.dispose();
      floorMat.dispose();
      spriteMats.forEach(m=>m.dispose());
    };
    return group;
  }

  function build(jar){
    const kind = jar.scene;
    const cfg = KINDS[kind] || KINDS.gas;
    const N = cfg.n;

    const pos = new Float32Array(N*3);
    const vel = new Float32Array(N*3);
    const seed = new Float32Array(N);
    const life = new Float32Array(N);

    const rnd = Math.random;

    function respawn(i, initial){
      const i3 = i*3;
      seed[i] = rnd()*Math.PI*2;
      life[i] = rnd();
      if(kind==='smoke'){
        const s = SMOKE_SOURCES[i % SMOKE_SOURCES.length];
        pos[i3]   = s[0] + (rnd()-0.5)*0.5;
        pos[i3+1] = initial ? rnd()*4.6 : 0.1;
        pos[i3+2] = s[1] + (rnd()-0.5)*0.5;
        vel[i3]   = (rnd()-0.5)*0.12;
        vel[i3+1] = 0.5 + rnd()*0.5;
        vel[i3+2] = (rnd()-0.5)*0.12;
      }else if(kind==='mesh'){
        pos[i3]   = (rnd()-0.5)*11;
        pos[i3+1] = 0.15 + rnd()*2.1;
        pos[i3+2] = (rnd()-0.5)*11;
        vel[i3]   = (rnd()-0.5)*0.10;
        vel[i3+1] = (rnd()-0.5)*0.04;
        vel[i3+2] = (rnd()-0.5)*0.10;
      }else if(kind==='leaves'){
        pos[i3]   = (rnd()-0.5)*10;
        pos[i3+1] = 0.5 + rnd()*3.0;
        pos[i3+2] = (rnd()-0.5)*10;
        vel[i3]   = (rnd()-0.5)*0.06;
        vel[i3+1] = (rnd()-0.5)*0.03;
        vel[i3+2] = (rnd()-0.5)*0.06;
      }else if(kind==='rust'){
        // nace sobre las calles (la cruz), a poca altura
        const onX = rnd()<0.5;
        const along = (rnd()-0.5)*15, lane = (rnd()-0.5)*2.0;
        pos[i3]   = onX ? along : lane;
        pos[i3+2] = onX ? lane : along;
        pos[i3+1] = 0.06 + rnd()*1.1;
        vel[i3]   = onX ? (rnd()<0.5?-1:1)*(0.25+rnd()*0.35) : (rnd()-0.5)*0.05;
        vel[i3+2] = onX ? (rnd()-0.5)*0.05 : (rnd()<0.5?-1:1)*(0.25+rnd()*0.35);
        vel[i3+1] = rnd()*0.05;
      }else if(kind==='flakes'){
        const s = VOC_SOURCES[i % VOC_SOURCES.length];
        pos[i3]   = s[0] + (rnd()-0.5)*0.9;
        pos[i3+1] = initial ? rnd()*3.4 : 0.2 + rnd()*0.4;
        pos[i3+2] = s[1] + (rnd()-0.5)*0.9;
        vel[i3]   = (rnd()-0.5)*0.08;
        vel[i3+1] = 0.22 + rnd()*0.25;
        vel[i3+2] = (rnd()-0.5)*0.08;
      }else{ // gas (SO₂)
        const a = rnd()*Math.PI*2, r = 1 + rnd()*5.5;
        pos[i3]   = Math.cos(a)*r;
        pos[i3+1] = 0.1 + rnd()*1.7;
        pos[i3+2] = Math.sin(a)*r;
        vel[i3] = vel[i3+1] = vel[i3+2] = 0;
      }
    }
    for(let i=0;i<N;i++) respawn(i, true);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));

    const mat = new THREE.PointsMaterial({
      color: jar.color,
      size: cfg.size,
      map: sprite(),
      transparent: true,
      opacity: cfg.opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;

    // esfera invisible para el raycast del tap (tocar puntos sueltos es impreciso)
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(6.2, 12, 8),
      new THREE.MeshBasicMaterial({visible:false}));
    hit.position.y = 1.9;
    hit.userData.isPollutant = true;

    const aura = makeAura(kind, jar.color);
    const group = new THREE.Group();
    group.add(aura, points, hit);

    /* luz "sol" solo para el ozono: la bruma se forma cuando pega el sol */
    let sunPulse = null;
    if(kind==='leaves'){
      sunPulse = new THREE.PointLight(0xffd9a0, 0.0, 24);
      sunPulse.position.set(0, 7, 0);
      group.add(sunPulse);
    }

    let pulseAt = -10;   // momento del último tap

    function update(t, dt){
      const p = geo.attributes.position.array;

      for(let i=0;i<N;i++){
        const i3 = i*3;
        if(kind==='smoke'){
          p[i3]   += (vel[i3] + Math.sin(t*0.8+seed[i])*0.05 * (p[i3+1]*0.3)) * dt;
          p[i3+1] += vel[i3+1]*dt;
          p[i3+2] += (vel[i3+2] + Math.cos(t*0.7+seed[i])*0.05 * (p[i3+1]*0.3)) * dt;
          if(p[i3+1] > 4.8) respawn(i,false);
        }else if(kind==='mesh'){
          p[i3]   += (vel[i3] + Math.sin(t*0.5+seed[i])*0.03) * dt;
          p[i3+1] += vel[i3+1]*dt;
          p[i3+2] += (vel[i3+2] + Math.cos(t*0.4+seed[i])*0.03) * dt;
          if(p[i3]>5.6) p[i3]=-5.6; else if(p[i3]<-5.6) p[i3]=5.6;
          if(p[i3+2]>5.6) p[i3+2]=-5.6; else if(p[i3+2]<-5.6) p[i3+2]=5.6;
          if(p[i3+1]>2.4||p[i3+1]<0.1) vel[i3+1]*=-1;
        }else if(kind==='leaves'){
          p[i3]   += vel[i3]*dt;
          p[i3+1] += (vel[i3+1] + Math.sin(t*0.3+seed[i])*0.02) * dt;
          p[i3+2] += vel[i3+2]*dt;
          if(p[i3]>5.4) p[i3]=-5.4; else if(p[i3]<-5.4) p[i3]=5.4;
          if(p[i3+2]>5.4) p[i3+2]=-5.4; else if(p[i3+2]<-5.4) p[i3+2]=5.4;
          if(p[i3+1]>3.8) p[i3+1]=0.5; else if(p[i3+1]<0.3) p[i3+1]=3.6;
        }else if(kind==='rust'){
          p[i3]   += vel[i3]*dt;
          p[i3+1] += (vel[i3+1] + Math.sin(t+seed[i])*0.02) * dt;
          p[i3+2] += vel[i3+2]*dt;
          if(p[i3+1] > 1.6){ p[i3+1] = 0.1; }
          if(Math.abs(p[i3])>8 || Math.abs(p[i3+2])>8) respawn(i,false);
        }else if(kind==='flakes'){
          p[i3]   += (vel[i3] + Math.sin(t*1.1+seed[i])*0.06) * dt;
          p[i3+1] += vel[i3+1]*dt;
          p[i3+2] += (vel[i3+2] + Math.cos(t*0.9+seed[i])*0.06) * dt;
          if(p[i3+1] > 3.6) respawn(i,false);
        }else{ // gas: remolino lento alrededor de la plaza
          const x = p[i3], z = p[i3+2];
          const r = Math.hypot(x,z) || 0.001;
          const w = 0.22 + 0.5/r;                     // gira más rápido cerca del centro
          const a = Math.atan2(z,x) + w*dt;
          const rr = r + Math.sin(t*0.4+seed[i])*0.15*dt;
          p[i3]   = Math.cos(a)*rr;
          p[i3+2] = Math.sin(a)*rr;
          p[i3+1] += Math.sin(t*0.6+seed[i])*0.1*dt;
          if(p[i3+1]<0.08) p[i3+1]=0.08; else if(p[i3+1]>2.0) p[i3+1]=2.0;
        }
      }

      /* pulso al tocar: la nube se hincha y se aviva, luego vuelve */
      const k = (t - pulseAt) / 0.8;
      let pulseEnv = 0;
      if(k >= 0 && k <= 1){
        const env = Math.sin(Math.PI*Math.min(k,1));      // 0→1→0
        pulseEnv = env;
        mat.size = cfg.size * (1 + pulseEnv*1.15);
        mat.opacity = Math.min(1, cfg.opacity * (1 + pulseEnv*0.8));
      }else{
        mat.size = cfg.size;
        mat.opacity = cfg.opacity;
      }

      /* respiración global de la bruma de ozono con su "sol" */
      if(kind==='leaves'){
        const breathe = 0.5 + 0.5*Math.sin(t*0.55);
        if(!(k>=0 && k<=1)) mat.opacity = cfg.opacity*(0.55 + 0.65*breathe);
        sunPulse.intensity = 0.55*breathe;
      }

      aura.userData.update(t, pulseEnv);
      geo.attributes.position.needsUpdate = true;
    }

    function pulse(clockTime){ pulseAt = clockTime; }

    function dispose(){
      geo.dispose(); mat.dispose();
      hit.geometry.dispose(); hit.material.dispose();
      aura.userData.dispose();
    }

    return {group, update, pulse, dispose, hitMesh: hit};
  }

  return {build};
})();
