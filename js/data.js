/* ============================================================
   SMOKERT — datos por frasco
   Todos los datos provienen de fuentes citadas (ver DATOS.md).
   NO modificar cifras, textos ni fuentes. El campo `viz` es solo
   metadata de presentación (micro-visualizaciones) y no introduce
   datos nuevos: deriva de la cifra ya citada en cada stat.
   ============================================================ */

const LIMA_PM = 17.1;          // µg/m³ Perú 2024 (IQAir World Air Quality Report)
const WORST_PM = 33;           // Santa Anita, distrito más contaminado de Lima (AAP 2025)
const OMS = 5;                 // límite anual OMS
const CIG_YEAR = Math.round(LIMA_PM/22*365);        // ≈284
const CIG_WORST = Math.round(WORST_PM/22*365);      // ≈548
const OMS_X = (LIMA_PM/OMS).toFixed(1);             // 3.4

const JARS = [
  {
    id:'madera', name:'Madera quemada', color:0xc9c9d2,
    kicker:'Monóxido de carbono (CO)',
    chem:'Un átomo de carbono enlazado a uno de oxígeno',
    scene:'smoke',
    stats:[
      {big:'200×', cls:'warn', lbl:'más afinidad tiene el CO que el oxígeno por tu hemoglobina: por eso asfixia sin que lo notes.',
        viz:{type:'compare', a:{label:'O₂', value:1, show:'1'}, b:{label:'CO', value:200, show:'200'}, note:'afinidad relativa por la hemoglobina'}},
      {big:'≈3 000', cls:'acc', lbl:'muertes prematuras al año en el Perú por humo de biomasa (leña, carbón) en interiores.',
        viz:{type:'dots', n:30, note:'1 punto = 100 muertes al año'}},
    ],
    mood:'El monóxido de carbono desplaza al oxígeno en la sangre. Menos oxígeno al cerebro se asocia con fatiga, dolores de cabeza, irritabilidad y niebla mental — el ánimo también se asfixia.',
    voice:'"Soy invisible e inodoro. Ya estabas cansado antes de darte cuenta de que estaba aquí."',
    src:'Afinidad CO–hemoglobina ~200–250× (fisiología estándar). Muertes por biomasa: revisión en Rev Peru Med Exp Salud Publica (Scielo), estimaciones OMS/MINSA.'
  },
  {
    id:'filtro', name:'Filtro de aire', color:0x8899aa,
    kicker:'Material particulado fino (PM2.5)',
    chem:'Partículas < 2.5 µm — unas 30× más finas que un cabello',
    scene:'mesh',
    stats:[
      {big:CIG_YEAR, cls:'warn', lbl:'cigarrillos "fumados" al año solo por respirar el aire de Lima (regla de Berkeley Earth). En Santa Anita serían '+CIG_WORST+'.',
        viz:{type:'cigs', n:14, note:'1 cigarrillo dibujado ≈ 20 reales'}},
      {big:'4.7', cls:'acc', lbl:'años de esperanza de vida que pierde en promedio un limeño por la contaminación (Instituto EPIC, U. de Chicago).',
        viz:{type:'scalebar', value:4.7, max:10, unit:'años', note:'años de vida perdidos, en una escala de 0 a 10'}},
    ],
    mood:'Lo que este filtro atrapó, tus pulmones también lo atrapan. El PM2.5 entra al torrente sanguíneo y llega al cerebro: los estudios lo vinculan a mayor riesgo de depresión (OR 1.16) y ansiedad (OR 1.61).',
    voice:'"Todo lo gris que ves lo saqué de un solo respiro de ciudad. Imagina un año entero."',
    src:'PM2.5 Perú 17.1 µg/m³ (IQAir 2024). Cigarrillos: Berkeley Earth (22 µg/m³·día ≈ 1 cig). Vida: EPIC/AQLI, U. de Chicago. Salud mental: Pun et al., EHP 2016.'
  },
  {
    id:'hojas', name:'Hojas secas', color:0xc2b280,
    kicker:'Ozono troposférico (O₃)',
    chem:'O₃ — el oxígeno en la forma que sí daña, a ras del suelo',
    scene:'leaves',
    stats:[
      {big:'5 000', cls:'warn', lbl:'casos de bronquitis aguda en niños de Lima cada año, asociados a la contaminación del aire (DIGESA).',
        viz:{type:'dots', n:50, note:'1 punto = 100 casos al año'}},
      {big:'10 días', cls:'acc', lbl:'seguidos de ozono alto (>120 µg/m³) elevan el riesgo de depresión y ansiedad (estudio, Alemania).',
        viz:{type:'ticks', n:10, note:'10 días seguidos de ozono alto'}},
    ],
    mood:'El ozono se forma cuando los gases del tráfico se "cocinan" bajo el sol de Lima. El mismo que amarilla las hojas inflama tus pulmones — y menos verde sano significa menos refugio mental frente al gris de la ciudad.',
    voice:'"Fui verde. El mismo aire que me secó es el que entra a tus pulmones cada mañana."',
    src:'Bronquitis infantil: DIGESA (vía AAP/Infobae 2025). Ozono y salud mental: estudio en Alemania (O₃ 8h > 120 µg/m³, RR depresión 1.010 / ansiedad 1.007).'
  },
  {
    id:'metal', name:'Metal corroído', color:0xb5651d,
    kicker:'Óxidos de nitrógeno (NO₂ / NOx)',
    chem:'NO₂ pardo-rojizo + NO incoloro que se transforma con el aire',
    scene:'rust',
    stats:[
      {big:'65%', cls:'warn', lbl:'bajó el NO₂ en la Av. Abancay al reordenar el tráfico: el mismo aire que corroe el metal tiene solución.',
        viz:{type:'reduction', percent:65, note:'NO₂ en Av. Abancay: antes → después del reordenamiento'}},
      {big:'+', cls:'acc', lbl:'el NO₂ es señalado como uno de los contaminantes más severos para los trastornos mentales en estudios multiciudad.',
        viz:{type:'badge', text:'NO₂ · entre los más severos para la salud mental'}},
    ],
    mood:'El NO₂ sale del tubo de escape de cada auto en el tráfico donde pasas horas. El mismo gas que oxida el metal se asocia a más ansiedad y depresión — inflamación y estrés oxidativo que llegan hasta el cerebro.',
    voice:'"Si puedo hacerle esto al metal, pregúntate qué le hago a lo que llevas por dentro."',
    src:'Reducción NO₂ 65% en Av. Abancay: Rev Peru Med Exp Salud Publica / DIGESA–U. Cayetano Heredia (2018). NO₂ y trastornos mentales: estudios multiciudad (China) y revisiones en Environment International.'
  },
  {
    id:'pintura', name:'Pintura seca', color:0x2e9e6b,
    kicker:'Compuestos Orgánicos Volátiles (COV)',
    chem:'Solventes que siguen evaporándose mucho después de secar',
    scene:'flakes',
    stats:[
      {big:'#1', cls:'warn', lbl:'Lima, la capital más contaminada de América Latina en material particulado (AQLI 2023).',
        viz:{type:'badge', text:'#1 · capital más contaminada de América Latina'}},
      {big:'→ O₃', cls:'acc', lbl:'los COV, junto a los gases del tráfico y el sol, son la receta del ozono del frasco vecino.',
        viz:{type:'badge', text:'COV + NOx + sol → O₃'}},
    ],
    mood:'Los COV siguen liberándose mucho después de secar, sin olor evidente. La exposición crónica se asocia a dolores de cabeza, cansancio y peor estado de ánimo — un veneno lento que compartes con el ambiente.',
    voice:'"Parezco terminada y quieta. Pero sigo soltando algo al aire que compartes conmigo."',
    src:'Ranking capital: Air Quality Life Index (AQLI), U. de Chicago, 2023. COV como precursores de ozono: US EPA. Exposición crónica y ánimo: literatura de salud ambiental.'
  },
  {
    id:'azufre', name:'Azufre puro', color:0xd4d400,
    kicker:'Dióxido de azufre (SO₂)',
    chem:'SO₂ — gas irritante de la quema de diésel e industria',
    scene:'gas',
    stats:[
      {big:'82%', cls:'warn', lbl:'bajó el SO₂ en la Av. Abancay al reordenar el tráfico: la mayor caída de todos los gases medidos.',
        viz:{type:'reduction', percent:82, note:'SO₂ en Av. Abancay: antes → después del reordenamiento'}},
      {big:'RR 1.07', cls:'acc', lbl:'de riesgo acumulado de trastornos mentales y del comportamiento asociado al SO₂.',
        viz:{type:'compare', a:{label:'riesgo base', value:100, show:'1.00'}, b:{label:'con SO₂', value:107, show:'1.07'}, note:'riesgo relativo acumulado'}},
    ],
    mood:'El SO₂ irrita las vías respiratorias y, combinado con el PM2.5, tiene un efecto acumulado sobre la depresión. Se acumula lento: el daño llega días después de la exposición.',
    voice:'"No huelo mucho al principio. Pero me quedo, y me sumo a todo lo demás que ya respiras."',
    src:'Reducción SO₂ 82% en Av. Abancay: Rev Peru Med Exp Salud Publica / DIGESA (2018). SO₂ y trastornos mentales (RR 1.068, lag 07): estudio en Shenyang, China (Frontiers).'
  },
];
