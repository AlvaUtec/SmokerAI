/* ============================================================
   SMOKERT — ficha de datos
   - Los números cuentan hasta su valor (count-up) respetando el
     formato original del dato (decimales, miles con espacio, ≈, %, ×…).
   - El contenido entra por partes (stagger).
   - Cada stat lleva una micro-visualización (SVG/CSS ligero)
     declarada en data.js. Nunca se alteran las cifras: solo se
     ilustran.
   ============================================================ */

const PANEL = (() => {

  const el = id => document.getElementById(id);

  /* ---------- count-up ---------- */
  // Separa "≈3 000" → {prefix:'≈', value:3000, sep:' ', dec:0, suffix:''}
  // Si no hay dígitos ('+', '→ O₃'), devuelve null y el dato solo hace fade.
  function parseBig(big){
    const s = String(big);
    const m = s.match(/(\d[\d\s ]*(?:[.,]\d+)?)/);
    if(!m) return null;
    const raw = m[1].replace(/[\s ]+$/,'');   // sin espacio final: queda en el sufijo
    const prefix = s.slice(0, m.index);
    const suffix = s.slice(m.index + raw.length);
    const dm = raw.match(/[.,](\d+)$/);
    const dec = dm ? dm[1].length : 0;
    const intPart = dm ? raw.slice(0, dm.index) : raw;
    const sep = /[\s ]/.test(intPart) ? ' ' : '';
    const value = parseFloat(raw.replace(/[\s ]/g,'').replace(',','.'));
    if(!isFinite(value)) return null;
    return {prefix, suffix, value, dec, sep,
      decSep: dm ? raw[dm.index] : '.'};
  }

  function formatBig(v, spec){
    let s = v.toFixed(spec.dec);
    let [i, d] = s.split('.');
    if(spec.sep) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, spec.sep);
    return spec.prefix + i + (d !== undefined ? spec.decSep + d : '') + spec.suffix;
  }

  const easeOut = k => 1 - Math.pow(1-k, 3);

  function countUp(node, big, dur=1100, delay=0){
    const spec = parseBig(big);
    if(!spec){ node.textContent = big; return; }
    node.textContent = formatBig(0, spec);
    const t0 = performance.now() + delay;
    function step(now){
      const k = Math.min(1, Math.max(0, (now - t0)/dur));
      node.textContent = formatBig(spec.value * easeOut(k), spec);
      if(k < 1) requestAnimationFrame(step);
      else node.textContent = String(big);   // texto final EXACTO al dato original
    }
    requestAnimationFrame(step);
  }

  /* ---------- micro-visualizaciones ---------- */
  function div(cls, html){
    const d = document.createElement('div');
    d.className = cls;
    if(html !== undefined) d.innerHTML = html;
    return d;
  }

  function vizBarRow(label, widthPct, show, tone){
    const row = div('vz-row');
    row.appendChild(div('vz-lbl', label));
    const track = div('vz-track');
    const fill = div('vz-fill '+tone);
    fill.style.width = '0%';
    track.appendChild(fill);
    row.appendChild(track);
    row.appendChild(div('vz-val', show));
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      fill.style.width = Math.max(1.5, widthPct) + '%';
    }));
    return row;
  }

  const CIG_SVG = '<svg viewBox="0 0 26 8" class="vz-cig"><rect x="0" y="1" width="20" height="6" rx="1.4" fill="#d8d8dd"/><rect x="20" y="1" width="6" height="6" rx="1.4" fill="#c96b3a"/></svg>';

  function renderViz(viz, tone){
    if(!viz) return null;
    const box = div('viz');
    if(viz.type === 'compare'){
      const max = Math.max(viz.a.value, viz.b.value);
      box.appendChild(vizBarRow(viz.a.label, viz.a.value/max*100, viz.a.show, 'dim'));
      box.appendChild(vizBarRow(viz.b.label, viz.b.value/max*100, viz.b.show, tone));
    }else if(viz.type === 'reduction'){
      box.appendChild(vizBarRow('antes', 100, '100%', tone));
      box.appendChild(vizBarRow('después', 100-viz.percent, (100-viz.percent)+'%', 'ok'));
    }else if(viz.type === 'dots'){
      const wrap = div('vz-dots');
      for(let i=0;i<viz.n;i++){
        const d = div('vz-dot '+tone);
        d.style.animationDelay = (i*22)+'ms';
        wrap.appendChild(d);
      }
      box.appendChild(wrap);
    }else if(viz.type === 'cigs'){
      const wrap = div('vz-cigs');
      for(let i=0;i<viz.n;i++){
        const s = document.createElement('span');
        s.className = 'vz-cigwrap';
        s.style.animationDelay = (i*55)+'ms';
        s.innerHTML = CIG_SVG;
        wrap.appendChild(s);
      }
      box.appendChild(wrap);
    }else if(viz.type === 'scalebar'){
      const row = div('vz-scale');
      const track = div('vz-track');
      const fill = div('vz-fill '+tone);
      fill.style.width = '0%';
      track.appendChild(fill);
      row.appendChild(track);
      const axis = div('vz-axis');
      axis.appendChild(div('', '0'));
      axis.appendChild(div('', viz.max + ' ' + viz.unit));
      row.appendChild(axis);
      box.appendChild(row);
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        fill.style.width = (viz.value/viz.max*100) + '%';
      }));
    }else if(viz.type === 'ticks'){
      const wrap = div('vz-ticks');
      for(let i=0;i<viz.n;i++){
        const tk = div('vz-tick '+tone);
        tk.style.animationDelay = (i*70)+'ms';
        wrap.appendChild(tk);
      }
      box.appendChild(wrap);
    }else if(viz.type === 'badge'){
      box.appendChild(div('vz-badge '+tone, viz.text));
    }
    if(viz.note) box.appendChild(div('vz-note', viz.note));
    return box;
  }

  /* ---------- render de la ficha ---------- */
  function stage(node, i){
    node.classList.add('seq');
    node.style.animationDelay = (i*110)+'ms';
    return node;
  }

  function render(jar){
    el('pKicker').textContent = jar.kicker;
    el('pName').textContent = jar.name;
    el('pChem').textContent = jar.chem;
    ['pKicker','pName','pChem'].forEach((id,i)=>{
      const n = el(id);
      n.classList.remove('seq'); void n.offsetWidth;   // reinicia la animación
      stage(n, i);
    });

    const body = el('pBody');
    body.innerHTML = '';
    let i = 3;
    jar.stats.forEach(s=>{
      const stat = div('stat');
      const tone = s.cls === 'warn' ? 'warn' : 'acc';
      const big = div('big '+s.cls);
      stat.appendChild(big);
      stat.appendChild(div('lbl', s.lbl));
      const viz = renderViz(s.viz, tone);
      if(viz) stat.appendChild(viz);
      body.appendChild(stage(stat, i));
      countUp(big, s.big, 1100, i*110);
      i++;
    });
    body.appendChild(stage(div('divider'), i++));
    const mood = div('mood', `<div class="mt">Cómo afecta tu ánimo</div><p>${jar.mood}</p>`);
    body.appendChild(stage(mood, i++));
    body.appendChild(stage(div('voice', jar.voice), i++));
    const src = el('pSrc');
    src.innerHTML = '<b>Fuentes:</b> ' + jar.src;
    src.classList.remove('seq'); void src.offsetWidth;
    stage(src, i);
    body.scrollTop = 0;
  }

  function open(jar){
    render(jar);
    el('panel').classList.add('show');
  }
  function prepare(jar){ render(jar); }
  function hide(){ el('panel').classList.remove('show'); }
  function isOpen(){ return el('panel').classList.contains('show'); }
  function flash(){
    const p = el('panel');
    p.classList.remove('flash'); void p.offsetWidth;
    p.classList.add('flash');
  }

  return {open, prepare, hide, isOpen, flash};
})();
