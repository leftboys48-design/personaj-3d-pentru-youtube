// Descrierea unei replici („Ninja se enervează și merge la Roșu, apoi Roșu fuge”) → plan de acțiuni pe personaje.
// Parser local (fără internet) + varianta cu Claude (capabilitatea „sample”), cu aceeași formă a rezultatului.
import { EXPRESSIONS, POSES } from './character.js';
import { VFX_TYPES } from './vfx.js';
import { SFX } from './audio.js';
import { parseLocal, norm } from './prompt.js';

export const MOVES = { to: 'merge la', away: 'pleacă din cadru', camera: 'vine spre cameră', home: 'revine la locul lui', turn: 'se întoarce cu spatele', center: 'merge în mijloc' };
export const PLAN_SHOTS = { wide: 'Larg', medium: 'Mediu', close: 'Prim-plan', ots: 'Peste umăr', low: 'De jos' };

// plan = { acts: [{ who: 0..3 | 'all', at: 0..0.9, expression, pose, move: {type, target, run}, vfx, sfx }], camera: { kind, on } }

const MOVE_RE = [
  [/\b(alearga|fuge|se repede|sare)\s+(?:la|spre|catre|langa|dupa|pe)\s+(\S+)/, 'to', true],
  [/\b(merge|vine|se duce|se apropie|paseste|se misca|se indreapta)\s+(?:la|spre|catre|langa|de|pana la)\s+(\S+)/, 'to', false],
  [/\b(vine|se apropie|merge|pasete)\s+(?:spre camera|in fata|spre noi|aproape de camera|in prim plan)/, 'camera', false],
  [/\b(se intoarce la loc|revine|se intoarce inapoi|inapoi la locul lui|inapoi la loc)/, 'home', false],
  [/\b(se intoarce cu spatele|ii intoarce spatele|intoarce spatele|se intoarce(?!\s+(?:spre|catre|la|inapoi)))\b/, 'turn', false],
  [/\b(merge|vine|se duce)\s+in mijloc/, 'center', false],
  [/\b(fuge|o ia la fuga|alearga|o zbugheste)\b(?!\s+(?:la|spre|catre|langa|dupa|pe)\b)/, 'away', true],
  [/\b(pleaca|iese din cadru|iese|se duce|dispare din cadru|paraseste)\b/, 'away', false],
];
const ALL = /\b(toti|toate|amandoi|amandoua|toata lumea|ceilalti|cei doi|cei trei)\b/;

// names: numele personajelor în ordine; speaker/listener: indici
export function planLocal(text, names, speaker, listener) {
  const nn = names.map(n => norm(n).trim()).map(n => n.split(/\s+/)[0]);
  const findNames = s => { const out = []; nn.forEach((n, i) => { if (!n) return; const m = s.match(new RegExp(`(^|[^a-z])${n.replace(/[^a-z0-9]/g, '')}(ul|ului|a|ei|lui)?(?=[^a-z]|$)`)); if (m) out.push([m.index, i]); }); return out.sort((a, b) => a[0] - b[0]).map(x => x[1]); };
  let t = ' ' + norm(text) + ' ';
  // pași în timp
  const parts = t.split(/[.;!?\n]+|,|\s(?=(?:apoi|dupa aceea|dupa care|in timp ce|iar|si apoi|la final|la sfarsit|la urma)\s)|\s+si\s+/).map(x => x && x.trim()).filter(Boolean);
  const acts = []; let who = speaker, step = 0, camera = null;
  for (let raw of parts) {
    let c = ' ' + raw + ' ';
    if (/^\s*(apoi|dupa aceea|dupa care|si apoi)\b/.test(c)) step++;
    let at = /^\s*(la final|la sfarsit|la urma)\b/.test(c) ? 0.8 : Math.min(0.85, step * 0.35);
    if (/\bla mijloc(ul replicii)?\b/.test(c)) at = 0.5;
    // subiectul
    const found = findNames(c);
    let subj = who, target = null;
    if (ALL.test(c) && !found.length) subj = 'all';
    else if (/\b(vorbitorul|cel care vorbeste)\b/.test(c)) subj = speaker;
    else if (/\b(celalalt|cealalta)\b/.test(c) && listener >= 0) subj = listener;
    if (found.length) {
      // subiectul = primul nume care NU stă după „la/spre/pe/de”
      const before = n => { const m = c.match(new RegExp(`\\b(la|spre|catre|langa|pe|de|cu|lui|pana la)\\s+${nn[n]}`)); return !!m; };
      const s0 = found.find(n => !before(n));
      if (s0 != null) subj = s0;
      target = found.find(n => n !== subj) ?? null;
    }
    if (subj !== 'all') who = subj;
    const act = { who: subj, at };
    // mișcare
    for (const [re, type, run] of MOVE_RE) {
      const m = c.match(re); if (!m) continue;
      if (type === 'to') {
        let tg = target;
        if (tg == null) { const w = m[2]; if (/^(el|ea|lui|ei|celalalt|cealalta)$/.test(w)) tg = subj === speaker ? listener : speaker; }
        if (tg == null || tg === subj) continue;
        act.move = { type, target: tg, run };
      } else act.move = { type, run };
      c = c.replace(m[0], ' ');
      break;
    }
    // restul: mimică, gest, efecte, sunete, cameră (vocabularul studioului)
    const { cmd } = parseLocal(c, names[0]);
    if (cmd.expression) act.expression = cmd.expression;
    if (cmd.pose && cmd.pose !== 'walk' && cmd.pose !== 'run' && cmd.pose !== 'idle') act.pose = cmd.pose;
    if (cmd.pose === 'idle' && !act.move) act.pose = 'idle';
    if (target != null && target !== subj && ['punch', 'kick', 'hug', 'point'].includes(act.pose)) act.target = target;
    if (cmd.vfx?.length) act.vfx = cmd.vfx[0];
    if (cmd.sfx?.length) act.sfx = cmd.sfx[0];
    if (cmd.camera && PLAN_SHOTS[cmd.camera]) camera = { kind: cmd.camera, on: subj === 'all' ? speaker : subj };
    if (act.move || act.expression || act.pose || act.vfx || act.sfx) acts.push(act);
  }
  return { acts, camera };
}

export function aiPlanRequest(items, names) {
  const L = o => Object.keys(o).join(', ');
  return `Ești regizorul unui desen animat 3D scurt (YouTube Shorts). Sunetul e dintr-un clip real; personajele joacă peste el.
Personajele (index: nume): ${names.map((n, i) => `${i}: ${n}`).join(', ')}.
Pentru fiecare replică de mai jos primești o descriere scrisă de regizor în română. Transformă fiecare descriere în acțiuni concrete.
Răspunde DOAR cu JSON valid de forma:
{"plans":[{"n":numărul replicii,"acts":[{"who":index sau "all","at":0-0.9 (momentul în replică, 0 = la început),"expression":"...","pose":"...","target":index (pe cine lovește/îmbrățișează),"move":{"type":"...","target":index,"run":true/false},"vfx":"...","sfx":"..."}],"camera":{"kind":"...","on":index} sau null}]}
Valori permise:
- expression: ${L(EXPRESSIONS)}
- pose: ${L(POSES)} (nu folosi walk/run: pentru deplasare folosește move)
- move.type: to (merge la personajul target), away (pleacă din cadru), camera (vine spre cameră), home (revine la locul lui), turn (se întoarce cu spatele), center (merge în mijloc)
- vfx: ${L(VFX_TYPES)}
- sfx: ${L(SFX)}
- camera.kind: ${L(PLAN_SHOTS)}
Un pumn (punch) sau un șut (kick) îl poate dărâma pe cel lovit (cade moale, apoi se ridică); pune "target". Pentru cineva care cade singur folosește pose "fall". Pune doar ce reiese din descriere; o acțiune poate avea mai multe câmpuri. Ordinea în timp o dai prin "at". Dacă descrierea nu numește pe cineva, e vorba de cel care vorbește.

Replicile:
${items.map(it => `#${it.n} (vorbește ${it.speaker}: ${names[it.speaker]}${it.listener >= 0 ? `, ascultă ${it.listener}: ${names[it.listener]}` : ''}): ${it.text}`).join('\n')}`;
}

export function sanitizePlan(p, count) {
  const out = { acts: [], camera: null }; if (!p || typeof p !== 'object') return out;
  const idx = v => Number.isInteger(v) && v >= 0 && v < count ? v : null;
  for (const a of Array.isArray(p.acts) ? p.acts.slice(0, 16) : []) {
    if (!a || typeof a !== 'object') continue;
    const who = a.who === 'all' ? 'all' : idx(a.who); if (who == null) continue;
    const act = { who, at: typeof a.at === 'number' && isFinite(a.at) ? Math.max(0, Math.min(0.9, a.at)) : 0 };
    if (a.expression in EXPRESSIONS) act.expression = a.expression;
    if (a.pose in POSES && a.pose !== 'walk' && a.pose !== 'run') act.pose = a.pose;
    if (a.move && a.move.type in MOVES) { const tg = idx(a.move.target); if (a.move.type !== 'to' || (tg != null && tg !== who)) act.move = { type: a.move.type, target: tg ?? undefined, run: !!a.move.run }; }
    if (idx(a.target) != null && idx(a.target) !== who) act.target = idx(a.target);
    if (a.vfx in VFX_TYPES) act.vfx = a.vfx;
    if (a.sfx in SFX) act.sfx = a.sfx;
    if (act.expression || act.pose || act.move || act.vfx || act.sfx) out.acts.push(act);
  }
  if (p.camera && p.camera.kind in PLAN_SHOTS) out.camera = { kind: p.camera.kind, on: idx(p.camera.on) ?? 0 };
  out.acts.sort((a, b) => a.at - b.at);
  return out;
}

export function describePlan(plan, names) {
  if (!plan || (!plan.acts.length && !plan.camera)) return '';
  const parts = plan.acts.map(a => {
    const w = a.who === 'all' ? 'Toți' : names[a.who];
    const bits = [];
    if (a.expression) bits.push(EXPRESSIONS[a.expression].label.toLowerCase());
    if (a.pose) bits.push(POSES[a.pose].label.toLowerCase());
    if (a.move) bits.push((a.move.run && a.move.type === 'to' ? 'aleargă la' : MOVES[a.move.type]) + (a.move.type === 'to' ? ' ' + names[a.move.target] : ''));
    if (a.vfx) bits.push('efect: ' + VFX_TYPES[a.vfx].toLowerCase());
    if (a.sfx) bits.push('sunet: ' + SFX[a.sfx].toLowerCase());
    return (a.at > 0 ? `[${Math.round(a.at * 100)}%] ` : '') + w + ': ' + bits.join(', ');
  });
  if (plan.camera) parts.push('cameră: ' + PLAN_SHOTS[plan.camera.kind].toLowerCase() + ' pe ' + names[plan.camera.on]);
  return parts.join(' · ');
}
