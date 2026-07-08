/* ============================================================
   SMOKERT — app principal (modo Galería)
   three.js r128 (vendor) + OrbitControls r128 (vendor).
   La ciudad se construye UNA vez; al cambiar de frasco solo se
   reemplaza la nube de contaminante (misma ciudad, mismo aire,
   distinto veneno).
   ============================================================ */

let renderer, scene, camera, clock, controls;

// en portrait el FOV horizontal se estrecha mucho: compensar con FOV vertical mayor
function fovForAspect(){ return innerWidth/innerHeight < 0.8 ? 68 : 55; }
let city = null, pollutant = null, currentJar = null;
let animId = null, running = false;
let pendingPanelJar = null, wasRevealed = false;
let cityLoadToken = 0;
let cityLoading = false;

const CITY_IMAGES = [
  './assets/ciudad-co.jpg',
  './assets/ciudad-pm25.jpg',
  './assets/ciudad-o3.jpg',
  './assets/ciudad-no2.jpg',
  './assets/ciudad-cov.jpg',
  './assets/ciudad-so2.jpg',
];

// el relieve escaneado expone `revealed:false` hasta terminar su secuencia;
// la ciudad procedural no tiene esa propiedad (siempre "revelada")
function cityRevealed(){ return !cityLoading && (!city || city.revealed !== false); }

function disposeObject3D(root){
  if(!root) return;
  root.traverse(obj => {
    if(obj.geometry) obj.geometry.dispose();
    const mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
    mats.forEach(mat => {
      Object.keys(mat).forEach(k => {
        const v = mat[k];
        if(v && v.isTexture) v.dispose();
      });
      mat.dispose();
    });
  });
}

function setHint(text, autohideMs){
  const hint = document.getElementById('hint');
  hint.querySelector('span:last-child').textContent = text;
  hint.classList.add('show');
  clearTimeout(setHint._t);
  if(autohideMs) setHint._t = setTimeout(()=>hint.classList.remove('show'), autohideMs);
}

function initThree(){
  const app = document.getElementById('app');
  renderer = new THREE.WebGLRenderer({antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  app.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(fovForAspect(), innerWidth/innerHeight, 0.1, 120);
  camera.position.set(9.5, 8, 9.5);

  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1.1, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 4.5;              // límites suaves: nunca se pierde la escena
  controls.maxDistance = 17;
  controls.maxPolarAngle = Math.PI/2 - 0.06; // no atravesar el suelo
  controls.autoRotate = true;              // gira sola hasta que el usuario toma el control
  controls.autoRotateSpeed = 0.5;
  controls.addEventListener('start', ()=>{ controls.autoRotate = false; });

  clock = new THREE.Clock();

  addEventListener('resize', ()=>{
    camera.aspect = innerWidth/innerHeight;
    camera.fov = fovForAspect();
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  initTap(renderer.domElement);
}

async function loadCityForJar(jar, index, openPanelNow){
  const token = ++cityLoadToken;
  cityLoading = true;
  wasRevealed = false;
  pendingPanelJar = openPanelNow ? null : jar;
  setHint('Escaneando la ciudad...', 0);

  let nextCity = null;
  try{
    nextCity = await RELIEF.load(CITY_IMAGES[index] || CITY_IMAGES[0], index);
  }catch(e){
    nextCity = CITY.build();
  }
  if(token !== cityLoadToken){
    if(nextCity && nextCity.group) disposeObject3D(nextCity.group);
    return;
  }
  if(city){
    scene.remove(city.group);
    if(city.dispose) city.dispose();
    else disposeObject3D(city.group);
  }
  city = nextCity;
  scene.add(city.group);
  cityLoading = false;
}

/* ---------- cambio de frasco: cambia el veneno y se recarga la ciudad ---------- */
function showJar(jar){
  if(pollutant){
    scene.remove(pollutant.group);
    pollutant.dispose();
    pollutant = null;
  }
  currentJar = jar;
  pollutant = POLLUTANTS.build(jar);
  scene.add(pollutant.group);
  if(!running){ running = true; clock.start(); loop(); }
}

function loop(){
  animId = requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.getElapsedTime();
  if(city) city.update(t, dt);
  if(pollutant){
    pollutant.group.visible = cityRevealed();   // el veneno aparece tras el escaneo
    if(pollutant.group.visible) pollutant.update(t, dt);
  }
  if(!wasRevealed && cityRevealed()){           // fin del escaneo
    wasRevealed = true;
    setHint('Arrastra para rotar · pellizca para zoom · toca la nube', 6500);
    if(pendingPanelJar){ PANEL.open(pendingPanelJar); pendingPanelJar = null; }
  }
  controls.update();
  renderer.render(scene, camera);
}

function stopLoop(){
  running = false;
  if(animId){ cancelAnimationFrame(animId); animId = null; }
}

/* ---------- tap en la nube (discriminado de la órbita) ---------- */
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function initTap(dom){
  let downX = 0, downY = 0, downT = 0;
  dom.addEventListener('pointerdown', e=>{
    downX = e.clientX; downY = e.clientY; downT = performance.now();
  });
  dom.addEventListener('pointerup', e=>{
    const moved = Math.hypot(e.clientX-downX, e.clientY-downY);
    const held = performance.now() - downT;
    if(moved > 9 || held > 400) return;      // fue arrastre/órbita, no tap
    if(!pollutant) return;
    ndc.x = (e.clientX/innerWidth)*2 - 1;
    ndc.y = -(e.clientY/innerHeight)*2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObject(pollutant.hitMesh, false);
    if(hits.length){
      pollutant.pulse(clock.getElapsedTime());
      if(PANEL.isOpen()) PANEL.flash();
      else PANEL.open(currentJar);
    }
  });
}

/* ---------- fondo de cámara (sin cambios de lógica) ---------- */
async function toggleCam(){
  const v = document.getElementById('camFeed'), btn = document.getElementById('camBtn');
  if(v.srcObject){                                   // apagar
    v.srcObject.getTracks().forEach(t=>t.stop());
    v.srcObject = null; v.style.display = 'none'; btn.classList.remove('on');
    btn.innerHTML = '📷 Cámara'; return;
  }
  try{                                               // encender (trasera si hay)
    const s = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}, audio:false});
    v.srcObject = s; v.style.display = 'block';
    btn.classList.add('on'); btn.innerHTML = '📷 Cámara ✓';
  }catch(e){
    alert('No pude acceder a la cámara: '+e.message+
      '\n\nLa cámara solo funciona en HTTPS o en localhost. En GitHub Pages funcionará bien.');
  }
}

/* ---------- modos ---------- */
async function startDemo(){
  document.getElementById('intro').style.display = 'none';
  document.getElementById('backBtn').classList.add('show');
  document.getElementById('camBtn').classList.add('show');

  const picker = document.getElementById('picker');
  picker.style.display = 'flex';
  picker.innerHTML = '';
  JARS.forEach((jar, i)=>{
    const chip = document.createElement('div');
    chip.className = 'jarChip' + (i===0 ? ' active' : '');
    chip.innerHTML = `<div class="n">${jar.name}</div><div class="c">${jar.kicker}</div>`;
    chip.onclick = ()=>{
      document.querySelectorAll('.jarChip').forEach(c=>c.classList.remove('active'));
      chip.classList.add('active');
      showJar(jar);
      PANEL.open(jar);
      loadCityForJar(jar, i, true);
    };
    picker.appendChild(chip);
  });

  if(!renderer) initThree();

  if(city){
    scene.remove(city.group);
    if(city.dispose) city.dispose();
    else disposeObject3D(city.group);
    city = null;
  }
  showJar(JARS[0]);
  await loadCityForJar(JARS[0], 0, false);
}

let arReady = false;

async function checkARReady(){
  const btn = document.getElementById('arBtn');
  const status = document.getElementById('arStatus');
  try{
    const res = await fetch('./targets.mind', {method:'HEAD', cache:'no-store'});
    arReady = res.ok;
  }catch(e){
    arReady = false;
  }
  if(arReady){
    btn.disabled = false;
    status.textContent = 'Reconoce las etiquetas con la cámara';
  }else{
    btn.disabled = true;
    status.textContent = 'Falta targets.mind: usa modo galería o compila targets';
  }
}

function startAR(){
  if(!arReady){
    alert('Falta targets.mind junto a ar.html.\n\nEjecuta npm run compile:targets y vuelve a abrir esta página desde localhost o HTTPS.');
    return;
  }
  location.href = 'ar.html';
}

function hidePanel(){ PANEL.hide(); }

function goHome(){
  PANEL.hide();
  const v = document.getElementById('camFeed');
  if(v.srcObject){
    v.srcObject.getTracks().forEach(t=>t.stop());
    v.srcObject = null; v.style.display = 'none';
    document.getElementById('camBtn').classList.remove('on');
    document.getElementById('camBtn').innerHTML = '📷 Cámara';
  }
  document.getElementById('picker').style.display = 'none';
  document.getElementById('backBtn').classList.remove('show');
  document.getElementById('camBtn').classList.remove('show');
  document.getElementById('hint').classList.remove('show');
  document.getElementById('intro').style.display = 'flex';
  if(pollutant){ scene.remove(pollutant.group); pollutant.dispose(); pollutant = null; }
  cityLoadToken++;
  if(city){
    scene.remove(city.group);
    if(city.dispose) city.dispose();
    else disposeObject3D(city.group);
    city = null;
  }
  stopLoop();
}

checkARReady();
