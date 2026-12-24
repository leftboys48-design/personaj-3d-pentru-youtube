// Transformă un prompt scris (română sau engleză) în comenzi pentru scenă.
// 1) parser local, instant, fără internet; 2) opțional Claude (capabilitatea „sample”) pentru prompturi libere.
import { EXPRESSIONS, POSES } from './character.js';
import { LOCATIONS, OBJECTS } from './world.js';
import { WEATHER } from './weather.js';
import { VFX_TYPES } from './vfx.js';
import { SFX, MUSIC } from './audio.js';

export const CAMERAS = { wide: 'Larg', medium: 'Mediu', close: 'Prim-plan', low: 'De jos', top: 'De sus', side: 'Lateral', back: 'Din spate', ots: 'Peste umăr' };

export const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ș|ş/g, 's').replace(/ț|ţ/g, 't');

// [fraze, categorie, valoare]
const D = [];
const add = (cat, val, words) => words.split(',').forEach(w => D.push([w.trim(), cat, val]));
// locații
add('location', 'field', 'camp,campie,campia,pajiste,iarba,livada,dealuri,field,meadow,countryside');
add('location', 'forest', 'padure,padurea,codru,forest,woods,jungla,jungle');
add('location', 'beach', 'plaja,plaje,mare,marea,ocean,oceanul,beach,sea,insula,tropical,tropice');
add('location', 'city', 'oras,orasul,strada,strazi,city,street,urban,metropola,centru');
add('location', 'desert', 'desert,desertul,sahara,dune,canion');
add('location', 'winter', 'iarna,peisaj de iarna,polul nord,arctic,winter,inzapezit');
add('location', 'space', 'pe luna,spatiu,cosmos,space,moon,planeta,astronaut');
add('location', 'campfire', 'tabara,tabara de corturi,camping,campsite');
add('location', 'studio', 'studio,platou');
add('location', 'greenscreen', 'green screen,greenscreen,ecran verde,fundal verde,chroma key,chroma');
// timp
add('time', 6.4, 'zori,zorii,rasarit,rasaritul,sunrise,dawn');
add('time', 8, 'dimineata,dimineața,morning');
add('time', 12.5, 'amiaza,pranz,ziua,in timpul zilei,noon,daytime,miezul zilei');
add('time', 15.5, 'dupa-amiaza,dupa amiaza,afternoon');
add('time', 17.6, 'apus,apusul,asfintit,golden hour,ora de aur,sunset');
add('time', 18.3, 'seara,amurg,dusk,evening');
add('time', 23, 'noapte,noaptea,night,intuneric');
add('time', 0, 'miezul noptii,midnight');
add('cycle', true, 'ciclu zi noapte,ciclu zi/noapte,timelapse,trece timpul');
// vreme
add('weather', 'rain', 'ploaie,ploua,ploioasa,ploios,rain,raining,rainy,burnita');
add('weather', 'snow', 'ninge,ninsoare,zapada,fulgi,snow,snowing,viscol,blizzard');
add('weather', 'storm', 'furtuna,fulgere,tunete,storm,thunderstorm,thunder,lightning storm');
add('weather', 'fog', 'ceata,negura,fog,foggy,mist,misterios');
add('weather', 'cloudy', 'innorat,nori,noros,cloudy,overcast,cer gri');
add('weather', 'clear', 'senin,soare,insorit,insorita,sunny,clear,frumos afara,vreme buna');
add('intensity', 1, 'puternic,puternica,torential,torentiala,heavy,violent,abundent');
add('intensity', 0.3, 'usor,usoara,putin,putina,light,slab,slaba');
add('wind', 0.8, 'vant,vantos,wind,windy,rafale');
// mimici
add('expression', 'happy', 'fericit,fericita,vesel,vesela,bucuros,bucuroasa,zambeste,zambet,happy,smile,smiling,multumit');
add('expression', 'laugh', 'rade,rad,ras,izbucneste in ras,hohote,se amuza,laugh,laughing,lol');
add('expression', 'sad', 'trist,trista,se intristeaza,suparat,suparata,abatut,sad,upset,dezamagit');
add('expression', 'cry', 'plange,plang,izbucneste in plans,lacrimi,cry,crying');
add('expression', 'angry', 'furios,furioasa,nervos,nervoasa,manios,angry,mad,enervat,enervata,se enerveaza,se infurie,se supara,tipa,urla');
add('expression', 'surprised', 'surprins,surprinsa,se mira,ramane surprins,ramane socat,uimit,uimita,mirat,socat,socata,wow,surprised,shocked');
add('expression', 'scared', 'speriat,speriata,se sperie,ii e frica,frica,ingrozit,ingrozita,scared,afraid,terified,panicat');
add('expression', 'thinking', 'ganditor,ganditoare,se intreaba,confuz,confuza,curios,thinking,pensive,nedumerit');
add('expression', 'wink', 'face cu ochiul,wink,winks');
add('expression', 'love', 'indragostit,indragostita,se indragosteste,iubire,dragoste,in love,love');
add('expression', 'sleepy', 'somnoros,obosit,obosita,adormit,sleepy,tired,casca');
add('expression', 'smug', 'smecher,smechera,sigur pe el,smug,cool');
add('expression', 'disgust', 'dezgustat,scarbit,dezgust,disgusted,bleah');
add('expression', 'neutral', 'neutru,serios,neutral,fara expresie');
// poziții
add('pose', 'wave', 'face cu mana,salut cu mana,saluta,wave,waves,waving');
add('pose', 'walk', 'merge,se plimba,plimbare,walk,walking,paseste');
add('pose', 'run', 'alearga,fuge,run,running,sprint');
add('pose', 'dance', 'danseaza,dans,dansul,dance,dancing,petrecere,party');
add('pose', 'jump', 'sare,sarituri,topaie,jump,jumping,opaie');
add('pose', 'sit', 'sta jos,se aseaza,sezand,asezat,sit,sitting');
add('pose', 'point', 'arata spre,arata cu degetul,indica,point,pointing');
add('pose', 'think', 'se gandeste,gandeste,think,thinks,meditating');
add('pose', 'clap', 'aplauda,bate din palme,clap,clapping');
add('pose', 'celebrate', 'sarbatoreste,victorie,a castigat,celebrate,celebrates,yay,ura');
add('pose', 'shrug', 'ridica din umeri,nu stie,shrug,shrugs');
add('pose', 'bow', 'se inclina,reverenta,plecaciune,bow,bows');
add('pose', 'scared', 'se fereste,se ascunde,se apara,cower,cowers');
add('pose', 'hips', 'maini in sold,mainile in sold,in solduri,hands on hips,mandru,mandra');
add('pose', 'facepalm', 'palma pe fata,palma peste fata,facepalm');
add('pose', 'katana', 'scoate sabia,scoate katana,sabia,sabie,katana,sword,draws sword');
add('pose', 'ninja', 'in garda,pozitie de lupta,pozitie ninja,se lupta,lupta,fight,fighting stance,karate');
add('pose', 'meditate', 'mediteaza,meditatie,meditatia,lotus,yoga,meditate,meditating');
add('pose', 'punch', 'loveste,da un pumn,pumn,pumni,il loveste,punch');
add('pose', 'kick', 'da cu piciorul,suteaza,un sut,kick');
add('pose', 'hug', 'imbratiseaza,imbratisare,se imbratiseaza,hug');
add('pose', 'coverface', 'isi acopera fata,isi ascunde fata,plange in maini');
add('pose', 'nod', 'aproba din cap,da din cap,aproba,nod,nods');
add('pose', 'headshake', 'neaga din cap,clatina din cap,neaga,da din cap ca nu');
add('pose', 'armscross', 'brate incrucisate,isi incruciseaza bratele,mainile incrucisate,bratele incrucisate,arms crossed');
add('pose', 'talk', 'gesticuleaza,vorbeste cu mainile,da din maini');
add('style', 'ninja', 'ca ninja,model ninja,devine ninja');
add('style', 'bear', 'ursulet,ca ursulet,model ursulet,teddy');
add('pose', 'fall', 'cade,cade jos,se prabuseste,lesina,lesinat,se impiedica,se trantesc,fall,falls,trips,faints');
add('wobble', 0.85, 'ragdoll,gang beasts,moale,moi,clatinat,clatinati,ca de gelatina,wobbly');
add('wobble', 0, 'rigid,rigizi,fara ragdoll,no ragdoll');
add('pose', 'idle', 'sta in picioare,stai,idle,standing,relaxat');
add('come', true, 'vine spre camera,vine in fata,vine spre noi,se apropie,come closer,comes to camera');
// VFX
add('vfx', 'explosion', 'explozie,explozii,exploda,explodeaza,bum,boom,bubuitura,explosion,blast');
add('vfx', 'fire', 'foc,flacari,arde,incendiu,fire,flames,burning');
add('vfx', 'smoke', 'fum,fumul,smoke');
add('vfx', 'sparkles', 'sclipici,stralucire,sclipiri,scantei,sparkle,sparkles,glitter');
add('vfx', 'magic', 'magie,vraja,magic,spell,teleport');
add('vfx', 'confetti', 'confetti,confeti');
add('vfx', 'fireworks', 'artificii,focuri de artificii,fireworks');
add('vfx', 'hearts', 'inimioare,inimi,hearts');
add('vfx', 'dust', 'praf,nor de praf,dust');
add('vfx', 'bubbles', 'baloane de sapun,bule,bubbles');
add('vfx', 'vanish', 'bomba de fum,dispare,dispara,se teleporteaza,vanish,disappears,smoke bomb');
add('vfx', 'lightning', 'fulger,un fulger,trasnet,lightning bolt');
add('clearVfx', true, 'opreste efectele,fara efecte,stop effects');
// sunete
add('sfx', 'applause', 'aplauze,applause');
add('sfx', 'drumroll', 'tobe,rafala de tobe,drumroll');
add('sfx', 'ding', 'ding,clopotel');
add('sfx', 'fail', 'trombon,trombon trist,esec,fail');
add('sfx', 'boing', 'boing');
add('sfx', 'pop', 'pop');
add('sfx', 'whoosh', 'whoosh,swoosh');
add('sfx', 'coin', 'moneda,monede,coin');
add('sfx', 'thunder', 'tunet');
add('sfx', 'laugh', 'rasete,hahaha');
add('sfx', 'step', 'pasi,footsteps');
add('sfx', 'explosion', 'sunet explozie,sunet de explozie');
// muzică
add('music', 'happy', 'muzica vesela,muzica,happy music,music');
add('music', 'chill', 'muzica relaxanta,muzica lenta,lofi,lo-fi,chill');
add('music', 'epic', 'muzica epica,epic,epica,cinematic');
add('music', 'spooky', 'muzica misterioasa,muzica de groaza,spooky,horror,infricosator');
add('music', 'adventure', 'muzica de aventura,aventura,adventure');
add('music', 'off', 'fara muzica,opreste muzica,liniste,stop music,no music');
// cameră
add('camera', 'close', 'prim-plan,prim plan,close-up,closeup,close up,de aproape');
add('camera', 'medium', 'plan mediu,cadru mediu,medium shot');
add('camera', 'wide', 'cadru larg,plan larg,larg,wide,panoramic,de departe');
add('camera', 'top', 'de sus,vedere de sus,top view,drone');
add('camera', 'low', 'de jos,unghi jos,low angle,eroic');
add('camera', 'side', 'din lateral,profil,side view');
add('camera', 'back', 'din spate,behind');
add('camera', 'ots', 'peste umar,over the shoulder');
add('orbit', true, 'camera se roteste,rotire camera,orbit,invarte camera');
// obiecte
const OBJ_WORDS = { tree: 'copac,copaci,arbore,arbori,tree,trees', pine: 'brad,brazi,pine,pines', palm: 'palmier,palmieri,palm,palms', bush: 'tufis,tufisuri,bush,bushes',
  flower: 'flori,floare,flowers,flower', rock: 'stanca,stanci,piatra,pietre,bolovan,bolovani,rock,rocks', mushroom: 'ciuperca,ciuperci,mushroom,mushrooms', house: 'casa,case,casuta,house,houses',
  tent: 'cort,corturi,tent', car: 'masina,masini,car,cars', lamp: 'felinar,felinare,stalp,lamp', bench: 'banca,banci,bench', table: 'masa,mese,table', crate: 'lada,lazi,cutie,cutii,crate,box',
  chest: 'cufar,comoara,comori,treasure,chest', ball: 'minge,mingi,ball', balloon: 'baloane,balon,balloons', campfire: 'foc de tabara,campfire', cactus: 'cactus,cactusi,cacti',
  snowman: 'om de zapada,oameni de zapada,snowman', umbrella: 'umbrela,umbrele,umbrella', sign: 'panou,pancarta,semn,sign', fence: 'gard,garduri,fence', rocket: 'racheta,rocket',
  building: 'cladire,cladiri,bloc,blocuri,building', cone: 'con,conuri,cone', duck: 'ratusca,ratuste,rata,duck', mic: 'microfon pe stativ,microfon,microphone' };
for (const [k, v] of Object.entries(OBJ_WORDS)) add('object', k, v);
add('clearObjects', true, 'sterge obiectele,fara obiecte,curata scena,clear objects,goleste scena');
// pălării și culori
add('hat', 'cap', 'sapca,cap'); add('hat', 'top', 'joben,top hat'); add('hat', 'crown', 'coroana,crown'); add('hat', 'beanie', 'fes,caciula,beanie'); add('hat', 'wizard', 'palarie de vrajitor,vrajitor,wizard'); add('hat', 'none', 'fara palarie,fara caciula,no hat');
add('scale', 1.6, 'urias,gigant,mai mare,giant'); add('scale', 0.65, 'mititel,mai mic,tiny');

D.sort((a, b) => b[0].length - a[0].length);

const NUM = { un: 1, o: 1, unu: 1, doi: 2, doua: 2, trei: 3, patru: 4, cinci: 5, sase: 6, sapte: 7, opt: 8, noua: 9, zece: 10, cativa: 3, cateva: 3, multi: 8, multe: 8, mai: 3, two: 2, three: 3, four: 4, five: 5, many: 8, some: 3, several: 4 };
const COLORS = { rosu: '#e63946', rosie: '#e63946', red: '#e63946', albastru: '#3b82f6', albastra: '#3b82f6', blue: '#3b82f6', verde: '#3fa34d', green: '#3fa34d', galben: '#ffd23f', galbena: '#ffd23f', yellow: '#ffd23f',
  mov: '#8f5bd6', violet: '#8f5bd6', purple: '#8f5bd6', roz: '#ff7eb6', pink: '#ff7eb6', portocaliu: '#ff8a3d', portocalie: '#ff8a3d', orange: '#ff8a3d', negru: '#2b2b2b', neagra: '#2b2b2b', black: '#2b2b2b',
  alb: '#f5f5f5', alba: '#f5f5f5', white: '#f5f5f5', gri: '#8a8f99', grey: '#8a8f99', gray: '#8a8f99', maro: '#8b5a2b', brown: '#8b5a2b', turcoaz: '#2ec4b6', auriu: '#e8b923', gold: '#e8b923' };

export function parseLocal(raw, charName = 'pipo') {
  const cmd = {}; const hits = [];
  // text vorbit: între ghilimele sau după „spune:”
  let say = null;
  const q = raw.match(/["„“”«]([^"„“”«»]+)["„“”»]/) || raw.match(/(?:spune|zice|zice:|spune:|says?)\s*:\s*(.+)$/i);
  if (q) { say = q[1].trim(); raw = raw.replace(q[0], ' '); }
  let t = ' ' + norm(raw).replace(/[.,;!?()]/g, ' ').replace(/\s+/g, ' ') + ' ';
  const signBefore = say && /(panou|pancarta|semn|scris|sign)/.test(t);
  if (say) { if (signBefore) cmd.signText = say; else cmd.say = say; }

  // ora exactă: „ora 15”, „la 7:30”
  const hm = t.match(/\b(?:ora|la ora|la|at)\s+(\d{1,2})(?:[:.](\d{2}))?\b/);
  if (hm && +hm[1] <= 24) { cmd.time = +hm[1] + (hm[2] ? +hm[2] / 60 : 0); hits.push('ora ' + hm[1]); t = t.replace(hm[0], ' '); }

  // culoare personaj
  const cn = norm(charName);
  const cm = t.match(new RegExp(`(?:personaj\\w*|${cn}|corpul|blana)\\s+(?:\\w+\\s+){0,2}?(${Object.keys(COLORS).join('|')})\\b`));
  if (cm) { cmd.colors = { body: COLORS[cm[1]] }; hits.push('culoare ' + cm[1]); t = t.replace(cm[1], ' '); }
  const mm = t.match(new RegExp(`(masca|banda|mask)\\s+(?:\\w+\\s+)?(${Object.keys(COLORS).join('|')})\\b`));
  if (mm) { (cmd.colors ||= {}).mask = COLORS[mm[2]]; hits.push('mască ' + mm[2]); t = t.replace(mm[0], ' '); }

  for (const [phrase, cat, val] of D) {
    const re = new RegExp(`(^|\\s)${phrase.replace(/[-/]/g, m => '\\' + m)}(?=\\s)`);
    let m;
    while ((m = t.match(re))) {
      const before = t.slice(0, m.index + m[1].length).trim().split(' ').slice(-3);
      t = t.slice(0, m.index) + ' ' + '_'.repeat(phrase.length) + t.slice(m.index + m[0].length);
      hits.push(phrase);
      switch (cat) {
        case 'object': {
          let count = 1, color = null;
          for (const w of [...before].reverse()) { if (w.includes('_')) break; if (/^\d+$/.test(w)) { count = Math.min(30, +w); break; } if (NUM[w]) { count = NUM[w]; break; } }
          const after = t.slice(m.index).split(' ').slice(1, 4).find(w => COLORS[w]); if (after) color = COLORS[after];
          (cmd.add ||= []).push({ type: val, count, color, text: val === 'sign' ? cmd.signText : undefined }); break; }
        case 'vfx': (cmd.vfx ||= []).includes(val) || cmd.vfx.push(val); break;
        case 'sfx': (cmd.sfx ||= []).includes(val) || cmd.sfx.push(val); break;
        default: if (cmd[cat] === undefined) cmd[cat] = val;
      }
    }
  }
  // „ploaie puternică” → intensitate
  if (cmd.weather && cmd.intensity === undefined) cmd.intensity = cmd.weather === 'storm' ? 0.85 : 0.6;
  return { cmd, hits };
}

export function aiRequest(text, state) {
  const list = o => Object.keys(o).join(', ');
  return `Ești regizorul unui studio 3D de desene animate pentru clipuri YouTube. Personajul se numește ${state.name}.
Transformă cererea utilizatorului în comenzi JSON pentru scenă. Răspunde DOAR cu un obiect JSON valid, fără text în plus.

Starea curentă: ${JSON.stringify(state)}

Câmpuri permise (toate opționale, pune doar ce se schimbă):
- "location": una din [${list(LOCATIONS)}]  SAU
- "customLocation": pentru un loc care nu e în listă: {"label":"nume scurt","ground":"#hex culoare sol","type":"grass|sand|snow|asphalt|moon","fog":"#hex","fogDensity":0.005-0.05,"sky":true,"background":"#hex (doar dacă sky=false)","extras":[subset din: hills, mesas, ocean, road, buildings, dunes, craters, earth],"props":[["tipObiect",număr 1-60, razaMin 3-20, razaMax 10-80], ...],"amb":[subset din: birds, wind, waves, gulls, city, leaves, crickets, fire, space],"snowy":false}
  tipObiect din: [${list(OBJECTS)}]
- "time": ora 0-24 (6.4 răsărit, 12 amiază, 17.6 apus, 18.3 amurg, 23 noapte); "azimuth": 0-360 direcția soarelui; "autoCycle": true/false
- "weather": una din [${list(WEATHER)}]; "intensity": 0-1; "clouds": 0-1; "wind": 0-1; "fog": 0-1
- "expression": una din [${list(EXPRESSIONS)}]
- "pose": una din [${list(POSES)}]
- "come": true (personajul vine spre cameră)
- "say": text scurt pe care îl spune personajul (în limba cererii)
- "vfx": listă din [${list(VFX_TYPES)}]
- "sfx": listă din [${list(SFX)}]
- "music": una din [${list(MUSIC)}]
- "camera": una din [${list(CAMERAS)}]; "orbit": true/false
- "add": [{"type":"tipObiect","count":1-20,"color":"#hex opțional","text":"doar pentru sign"}]; "clearObjects": true
- "style": ninja|bear (modelul personajului)
- "colors": {"body":"#hex costum","belly":"#hex mâini/fașă","pants":"#hex","shoes":"#hex","mask":"#hex mască","mask2":"#hex marginea măștii"}; "hat": none|cap|top|crown|beanie|wizard; "scale": 0.5-2
- "note": o propoziție scurtă în română care spune ce ai făcut

Fii creativ dar folosește doar valorile de mai sus. Pentru un loc nou, alege culori și obiecte care îl sugerează clar.

Cererea: ${text}`;
}

// curăță ce vine de la AI: păstrează doar valori cunoscute
export function sanitize(c) {
  const out = {}, inSet = (v, o) => typeof v === 'string' && v in o ? v : undefined, num = (v, a, b) => typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : undefined;
  const hex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined;
  out.location = inSet(c.location, LOCATIONS);
  if (c.customLocation && typeof c.customLocation === 'object') {
    const L = c.customLocation;
    out.customLocation = {
      label: String(L.label || 'Loc nou').slice(0, 40), ground: hex(L.ground) || '#6dbb4f', type: ['grass', 'sand', 'snow', 'asphalt', 'moon'].includes(L.type) ? L.type : 'grass',
      fog: hex(L.fog) || '#cfe6ff', fogDensity: num(L.fogDensity, 0.002, 0.06) ?? 0.012, sky: L.sky !== false, background: hex(L.background), snowy: !!L.snowy,
      extras: (Array.isArray(L.extras) ? L.extras : []).filter(e => ['hills', 'mesas', 'ocean', 'road', 'buildings', 'dunes', 'craters', 'earth'].includes(e)),
      props: (Array.isArray(L.props) ? L.props : []).filter(p => Array.isArray(p) && p[0] in OBJECTS).slice(0, 12).map(p => [p[0], num(p[1], 1, 60) ?? 5, num(p[2], 3, 30) ?? 6, num(p[3], 8, 90) ?? 40]),
      amb: (Array.isArray(L.amb) ? L.amb : []).filter(a => ['birds', 'wind', 'waves', 'gulls', 'city', 'leaves', 'crickets', 'fire', 'space'].includes(a)),
      seed: Math.floor(Math.random() * 1e6),
    };
  }
  out.time = num(c.time, 0, 24); out.azimuth = num(c.azimuth, 0, 360); if (typeof c.autoCycle === 'boolean') out.cycle = c.autoCycle;
  out.weather = inSet(c.weather, WEATHER); out.intensity = num(c.intensity, 0, 1); out.clouds = num(c.clouds, 0, 1); out.wind = num(c.wind, 0, 1); out.fog = num(c.fog, 0, 1);
  out.expression = inSet(c.expression, EXPRESSIONS); out.pose = inSet(c.pose, POSES); if (c.come === true) out.come = true;
  if (typeof c.say === 'string') out.say = c.say.slice(0, 300);
  if (Array.isArray(c.vfx)) out.vfx = c.vfx.filter(v => v in VFX_TYPES);
  if (Array.isArray(c.sfx)) out.sfx = c.sfx.filter(v => v in SFX);
  out.music = inSet(c.music, MUSIC); out.camera = inSet(c.camera, CAMERAS); if (typeof c.orbit === 'boolean') out.orbit = c.orbit;
  if (Array.isArray(c.add)) out.add = c.add.filter(a => a && a.type in OBJECTS).slice(0, 10).map(a => ({ type: a.type, count: num(a.count, 1, 20) ?? 1, color: hex(a.color), text: typeof a.text === 'string' ? a.text.slice(0, 40) : undefined }));
  if (c.clearObjects === true) out.clearObjects = true;
  if (c.colors && typeof c.colors === 'object') { out.colors = {}; for (const k of ['body', 'belly', 'pants', 'shoes', 'mask', 'mask2']) if (hex(c.colors[k])) out.colors[k] = c.colors[k]; }
  if (['none', 'cap', 'top', 'crown', 'beanie', 'wizard'].includes(c.hat)) out.hat = c.hat;
  if (c.style === 'ninja' || c.style === 'bear') out.style = c.style;
  out.scale = num(c.scale, 0.5, 2);
  if (typeof c.note === 'string') out.note = c.note.slice(0, 200);
  for (const k in out) if (out[k] === undefined) delete out[k];
  return out;
}
