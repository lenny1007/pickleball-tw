// 廚房線 dink 對決：第一人稱畫面、即時擊球、關卡流程。規則與球路在 engine.js。
import {
  NET_CENTER, NET_SIDE, KITCHEN, HALF, HALF_W, ME_Z, OPP_Z, OPPONENTS_X, ME_X, LEVELS,
  netHeight, fly, arrivalHeight, timingGrade, myDink, mySmash, attackable, judge,
  opponentReturn, whoTakes, starsFor, rng, clamp,
} from './engine.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#dl-canvas');
const ctx = canvas.getContext('2d');
const ui = {
  no: $('.dl-level-no'), name: $('.dl-level-name'), score: $('.dl-score'), combo: $('.dl-combo'),
  banner: $('.dl-banner'),
  msgTitle: $('.dl-msg-title'), msgText: $('.dl-msg-text'), msgActions: $('.dl-msg-actions'),
  overlay: $('.dl-overlay'), panelTitle: $('#dl-panel-title'), panelBody: $('.dl-panel-body'), panelActions: $('.dl-panel-actions'),
  sound: $('[data-act="sound"]'),
};
const embedded = window.parent !== window;
const params = new URLSearchParams(location.search);
const rand = rng((Date.now() ^ (Math.random() * 1e9)) >>> 0);
const STORE = 'dink-lab:stars';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- 顏色：全部從 token 混出來 ----------
let C = {};
const hex = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const toRgb = (c) => (c.startsWith('rgb') ? c.match(/\d+/g).slice(0, 3).map(Number) : hex(c));
const mix = (a, b, t) => { const A = toRgb(a), B = toRgb(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };
const alpha = (a, al) => `rgba(${toRgb(a).join(',')},${al})`;
function lightTokens(v) {
  const want = { paper: '--paper', ink: '--ink', court: '--court', kitchen: '--kitchen', apron: '--apron', fault: '--fault', ball: '--ball', ballInk: '--ball-ink', ok: '--ok', line: '--line' };
  let root = null;
  for (const sheet of document.styleSheets) {
    let rules; try { rules = sheet.cssRules; } catch { continue; }
    for (const r of rules) if (r.selectorText === ':root' && r.style.getPropertyValue('--court')) { root = r.style; break; }
    if (root) break;
  }
  const out = {};
  for (const [k, n] of Object.entries(want)) out[k] = (root?.getPropertyValue(n) || v(n)).trim();
  return out;
}
function readColors() {
  const cs = getComputedStyle(document.documentElement);
  const v = (n) => cs.getPropertyValue(n).trim();
  C = { font: v('--body') || 'system-ui', display: v('--display') || 'system-ui' };
  // 場景是戶外白天，固定用淺色模式的 token，不跟深色模式反轉：直接讀 global.css 最外層 :root 的值
  const L = lightTokens(v);
  C.scene = {
    skyTop: mix(L.kitchen, L.paper, 0.15), skyLow: mix(L.kitchen, L.paper, 0.75),
    hills: mix(L.apron, L.kitchen, 0.45), trees: mix(L.apron, L.ink, 0.45), trees2: mix(L.apron, L.ink, 0.25),
    fence: mix(L.apron, L.ink, 0.7), ground: mix(L.apron, L.paper, 0.1), groundFar: mix(L.apron, L.kitchen, 0.35),
    court: L.court, kitchen: L.kitchen, apron: L.apron, line: L.line, net: L.ink, post: L.ink,
    skin: mix(L.fault, L.paper, 0.68), skin2: mix(L.fault, L.ink, 0.45),
    oppShirt: mix(L.fault, L.paper, 0.1), oppShorts: L.ink,
    teamShirt: mix(L.ball, L.apron, 0.15), teamShorts: mix(L.ink, L.court, 0.3),
    hair: L.ink, shoe: L.paper, paddle: L.ink, paddleEdge: mix(L.ink, L.paper, 0.4), paddleFace: mix(L.court, L.ink, 0.35),
    ball: L.ball, ballInk: L.ballInk, ok: L.ok, fault: L.fault, ink: L.ink, paper: L.paper,
  };
}
readColors();

// ---------- 背景圖（沒有就用畫的） ----------
const bg = new Image();
let bgReady = false;
bg.onload = () => { bgReady = true; };
bg.src = '/dink-lab/backdrop.webp';

// ---------- 相機與投影 ----------
let W = 0, H = 0, F = 400, H0 = 0;
const cam = { x: ME_X * 0.55, y: 2.1, z: -5.4, pitch: 0.22 };
let cp = 1, sp = 0;
let shake = 0;
function resize() {
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = r.width; H = r.height;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const portrait = W < H;
  // 直式手機：鏡頭高一點、往下看多一點，畫面上下都用得到
  Object.assign(cam, portrait ? { x: 1.0, y: 2.55, z: -5.6, pitch: 0.3 } : { x: ME_X * 0.55, y: 2.05, z: -5.5, pitch: 0.2 });
  cp = Math.cos(cam.pitch); sp = Math.sin(cam.pitch);
  F = portrait ? W * 1.22 : Math.min(W * 0.9, H * 0.95);
  H0 = H * (portrait ? 0.43 : 0.43);
}
new ResizeObserver(resize).observe(canvas);
resize();
function P(x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const zc = dz * cp - dy * sp;
  const yc = dy * cp + dz * sp;
  const k = F / Math.max(zc, 0.05);
  return { x: W / 2 + dx * k, y: H0 - yc * k, k };
}
function unproject(sx, sy) {
  const u = (sx - W / 2) / F, v = (H0 - sy) / F;
  const d = { x: u, y: v * cp - sp, z: v * sp + cp };
  if (d.y >= -0.01) return null;
  const t = -cam.y / d.y;
  return { x: cam.x + d.x * t, z: cam.z + d.z * t };
}
const horizonY = () => H0 - F * (sp / cp);

// ---------- 狀態 ----------
let level = LEVELS[0];
let st = null;
let phase = 'menu';     // menu / incoming / outgoing / point / end
let flight = null;      // 目前在飛的球 { f, stop, who, kind, onEnd }
let simT = 0;
let ball = { x: OPPONENTS_X[0], y: 0.6, z: OPP_Z };
let trail = [];
let aim = { x: -1.3, z: 1.6 };
let pointer = null;
let floaters = [];
let labels = [];
let slowmo = 0;
let lastFrame = performance.now();
let rallyZones = [];
let pendingTimer = 0;
let soundOn = (() => { try { return localStorage.getItem('dink-lab:sound') !== 'off'; } catch { return true; } })();
const people = {
  opp: OPPONENTS_X.map((x) => ({ home: x, x, z: OPP_Z + 0.35, swing: 0, target: x })),
  partner: { x: -1.9, z: -2.5 },
};
let myPaddle = { x: cam.x + 0.35, y: 0.8, z: -2.2, swing: 0 };
let contactRef = null;

const stars = (() => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } })();
function saveStars(id, n) {
  if ((stars[id] || 0) >= n) return;
  stars[id] = n;
  try { localStorage.setItem(STORE, JSON.stringify(stars)); } catch {}
}
const cm = (h) => `${Math.round(h * 100)} 公分`;
const starSvg = (on) => `<svg class="star ${on ? 'on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>`;
const starRow = (n) => `<span class="dl-stars" aria-label="${n} 顆星">${[1, 2, 3].map((i) => starSvg(i <= n)).join('')}</span>`;

// ---------- 音效（WebAudio 即時合成，不載入檔案） ----------
let audio = null;
function ac() {
  if (!soundOn) return null;
  try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  if (audio.state === 'suspended') audio.resume();
  return audio;
}
function tone(freq, dur, type = 'sine', gain = 0.2, slide = 0) {
  const a = ac(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, a.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), a.currentTime + dur);
  g.gain.setValueAtTime(gain, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
  o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + dur + 0.02);
}
function noise(dur, freq, gain = 0.25, q = 1.2) {
  const a = ac(); if (!a) return;
  const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain;
  s.connect(f).connect(g).connect(a.destination); s.start();
}
const sfx = {
  pop: (hard) => { noise(0.05, hard ? 1400 : 2200, hard ? 0.5 : 0.32, 1.5); tone(hard ? 520 : 760, 0.07, 'triangle', hard ? 0.22 : 0.14, 0.6); },
  bounce: () => { tone(170, 0.07, 'sine', 0.12, 0.6); noise(0.03, 900, 0.06); },
  net: () => { noise(0.18, 400, 0.25, 0.7); },
  good: () => { tone(880, 0.09, 'sine', 0.08); setTimeout(() => tone(1320, 0.12, 'sine', 0.07), 70); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.12), i * 90)),
  lose: () => { tone(330, 0.2, 'sawtooth', 0.06, 0.7); setTimeout(() => tone(247, 0.3, 'sawtooth', 0.06, 0.7), 160); },
  whoosh: () => noise(0.25, 700, 0.18, 0.5),
};

// ---------- 介面 ----------
function say(title, text, tone = '', actions = []) {
  ui.msgTitle.textContent = title;
  ui.msgTitle.className = 'dl-msg-title ' + tone;
  ui.msgText.textContent = text;
  ui.msgActions.replaceChildren(...actions.map(btn));
}
function btn([label, fn, ghost]) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'dl-btn' + (ghost ? ' ghost' : '');
  b.textContent = label;
  b.addEventListener('click', fn);
  return b;
}
function panel(title, html, actions) {
  ui.panelTitle.textContent = title;
  ui.panelBody.innerHTML = html;
  ui.panelActions.replaceChildren(...actions.map(btn));
  ui.overlay.hidden = false;
  (ui.panelActions.querySelector('button') || ui.panelBody.querySelector('button'))?.focus();
}
const closePanel = () => { ui.overlay.hidden = true; };
function banner(text, tone) {
  ui.banner.textContent = text;
  ui.banner.className = 'dl-banner show ' + (tone || '');
  clearTimeout(banner.t);
  banner.t = setTimeout(() => { ui.banner.className = 'dl-banner ' + (tone || ''); }, 1100);
}
function setCombo() {
  const n = st?.combo || 0;
  ui.combo.textContent = n >= 2 ? `連續 ${n} 顆好 dink` : '';
  ui.combo.classList.toggle('show', n >= 2);
  ui.combo.classList.remove('pulse'); void ui.combo.offsetWidth; if (n >= 2) ui.combo.classList.add('pulse');
}
function hud() {
  ui.no.textContent = `第 ${level.id} 關`;
  ui.name.textContent = level.name;
  if (!st) { ui.score.innerHTML = ''; return; }
  if (level.mode === 'count') {
    const pips = (n, on, cls) => `<span class="dl-pips">${Array.from({ length: n }, (_, i) => `<span class="dl-pip ${cls} ${i < on ? 'on' : ''}"></span>`).join('')}</span>`;
    ui.score.innerHTML = `<span class="lbl">好球</span>${pips(level.target, st.count, '')}<span class="lbl">機會</span>${pips(level.lives, st.lives, 'life')}`;
    ui.score.setAttribute('aria-label', `好球 ${st.count} / ${level.target}，剩 ${st.lives} 次機會`);
  } else {
    ui.score.innerHTML = `<span class="lbl">你</span><span class="pts">${st.us}</span><span class="sep">:</span><span class="pts">${st.them}</span><span class="lbl">對手</span>`;
    ui.score.setAttribute('aria-label', `比分 你 ${st.us}，對手 ${st.them}，先拿 ${level.target} 分過關`);
  }
}
function setSound(on) {
  soundOn = on;
  try { localStorage.setItem('dink-lab:sound', on ? 'on' : 'off'); } catch {}
  ui.sound.setAttribute('aria-pressed', String(on));
  ui.sound.setAttribute('aria-label', on ? '關閉音效' : '開啟音效');
  ui.sound.classList.toggle('off', !on);
}
ui.sound.addEventListener('click', () => { setSound(!soundOn); if (soundOn) sfx.pop(); });
setSound(soundOn);

// ---------- 關卡流程 ----------
function showMenu() {
  phase = 'menu';
  flight = null;
  st = null;
  clearTimeout(pendingTimer);
  hud(); setCombo();
  say('廚房線 dink 對決', '選一個關卡開始。');
  const items = LEVELS.map((l) => `<li><button type="button" data-level="${l.id}"><span class="no">${l.id}</span><span><span class="nm">${l.name}</span><span class="gl">${l.goal}</span></span>${starRow(stars[l.id] || 0)}</button></li>`).join('');
  panel('廚房線 dink 對決', `
    <p class="lead">你站在廚房線上，跟對面兩位對手來回 dink。</p>
    <ol class="dl-how">
      <li><b>按住</b>螢幕，黃色準星就是落點，移到對手的廚房裡。</li>
      <li>球飛到面前、<b>黃圈縮到最小</b>時放開。抓得準，球就貼網過去。</li>
      <li>對手撈高時畫面會變慢，手指<b>往前快速一刷</b>就是殺球。</li>
    </ol>
    <ul class="dl-levels">${items}</ul>
    <p class="muted">網高、廚房與球場尺寸照官方規則；球速、彈跳和對手是簡化的模擬，球有放大。</p>`,
    embedded ? [['回到文章', backToArticle, true]] : [['看 dink 教學', () => { location.href = '/articles/pickleball-dink/'; }, true]]);
  ui.panelBody.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => { ac(); startLevel(Number(b.dataset.level)); }));
  ui.panelBody.querySelector('[data-level]')?.focus();
}

function startLevel(id) {
  level = LEVELS.find((l) => l.id === id) || LEVELS[0];
  st = { count: 0, lives: level.lives || 0, us: 0, them: 0, cleared: false, low: Infinity, good: 0, perfect: 0, winners: 0, combo: 0, best: 0 };
  flight = null;
  hud(); setCombo();
  panel(`第 ${level.id} 關・${level.name}`, `<p class="lead"><strong>${level.goal}</strong></p><p>${level.intro}</p>
    <p class="muted">鍵盤：方向鍵移動準星，空白鍵擊球，Shift＋空白鍵殺球。</p>`,
    [['開始', () => { ac(); closePanel(); newPoint(); }]]);
}

function newPoint() {
  rallyZones = [];
  labels = [];
  trail = [];
  flight = null;
  phase = 'serve';
  st.combo = 0; setCombo();
  say(level.hint ? '按住瞄準，黃圈最小時放開' : '準備', level.hint ? '準星放在對手的廚房裡（網子後面那塊亮起來的區域），越靠近對手腳邊越難接。' : '低球輕輕推，高球才殺。');
  const who = rand() < 0.5 ? 0 : 1;
  ball = { x: OPPONENTS_X[who], y: 0.55, z: OPP_Z };
  const ret = opponentReturn(level, { h: 0.55, x: OPPONENTS_X[who], z: OPP_Z }, [], rand, { feed: true });
  wait(700, () => opponentShot(ret, who));
}

function opponentShot(ret, who) {
  const f = fly(ret.from, ret.v, ME_Z);
  people.opp[who].swing = 1;
  sfx.pop(false);
  phase = 'incoming';
  contactRef = f.reach && !f.net ? { x: f.reach.x, y: f.reach.y, z: f.reach.z, t: f.reach.t } : null;
  const stop = contactRef ? f.points.findIndex((p) => p.t >= f.reach.t + level.window + 0.05) : f.points.length - 1;
  flight = { f, stop: stop < 0 ? f.points.length - 1 : stop, who: 'opp', kind: ret.kind };
  simT = 0;
  if (ret.kind === 'press') {
    say('對手猜到了', '同一區連打三顆，對手已經等在那裡，回了一顆又低又快的球。dink 要移來移去。', 'fault');
    rallyZones = [];
  } else if (ret.kind === 'popup' && contactRef && level.hint) {
    say('高球來了！', '這顆會高過網子：手指往前快速一刷，殺球！', 'ok');
  }
  if (!contactRef) {
    flight.onEnd = () => {
      sfx.net();
      pointTo('us', '對手掛網，你得分', '球低又貼網，對手只能往上撈，撈不好就掛網。耐心換來的。');
    };
  }
}

function release(kind) {
  if (phase !== 'incoming' || !flight || flight.who !== 'opp' || !contactRef) return;
  const dt = simT - contactRef.t;
  if (dt < -0.6) return; // 太早放開當作還在瞄準，不算出手
  const grade = timingGrade(dt, level);
  if (grade === 'late') return;
  hitBall(kind, grade);
}

function pointAt(pts, t) {
  let i = 0;
  while (i < pts.length - 1 && pts[i + 1].t <= t) i++;
  const a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)];
  const k = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, i };
}

function hitBall(kind, grade) {
  const from = pointAt(flight.f.points, simT);
  const contact = { x: from.x, y: Math.max(0.05, from.y), z: Math.min(from.z, -0.6) };
  const smash = kind === 'smash';
  const v = smash ? mySmash(contact, aim) : myDink(contact, aim, grade, rand);
  const f = fly(contact, v, OPP_Z);
  const j = judge(level, contact, f, smash ? 'smash' : 'dink', aim, rand);
  myPaddle = { x: contact.x, y: contact.y, z: contact.z, swing: 1 };
  sfx.pop(smash);
  if (smash) { shake = 10; sfx.whoosh(); floatText('殺！', contact, C.scene.ball); }
  else {
    const gradeText = { perfect: '完美！', good: '好時機', ok: '勉強', early: '太早了' }[grade];
    floatText(gradeText, contact, grade === 'perfect' ? C.scene.ball : grade === 'early' ? C.scene.fault : C.scene.paper);
  }
  if (grade === 'perfect') st.perfect++;
  const reachI = f.reach ? f.points.findIndex((p) => p.t >= f.reach.t) : -1;
  const stop = j.result === 'net' || j.result === 'out' || reachI < 0 ? f.points.length - 1 : reachI;
  const tx = f.reach ? f.reach.x : aim.x;
  const taker = whoTakes(tx);
  people.opp[taker].target = clamp(tx, people.opp[taker].home - 1.2, people.opp[taker].home + 1.2);
  const fl = { f, stop, who: 'me', kind, j, taker, grade, contact };
  fl.onEnd = () => afterShot(fl);
  flight = fl;
  simT = 0;
  phase = 'outgoing';
  slowmo = 0;
}

function afterShot(fl) {
  const { j, f, contact, kind } = fl;
  const r = j.result;
  if (f.reach && j.h != null && kind !== 'smash' && r !== 'net' && r !== 'out') labels.push({ x: f.reach.x, z: f.reach.z, h: j.h, ok: j.h <= NET_CENTER, life: 2.4 });
  const opp = people.opp[fl.taker];
  if (r === 'net') { sfx.net(); return lose('掛網', '球沒過網。出手晚了或球太低，球要先往上走才過得了網。'); }
  if (r === 'out') return lose('出界', kind === 'smash' ? '殺球出界了。殺球要往對手腳邊壓。' : '落點太遠或太偏。dink 要落在對手的廚房裡。');
  if (r === 'attacked') {
    opp.swing = 1; smashBack(f.reach);
    return lose('被殺球', `${fl.grade === 'early' ? '太早出手，球飛深了。' : ''}球到對手面前有 ${cm(j.h)} 高，比網子高，他直接往下殺。`);
  }
  if (r === 'countered') {
    opp.swing = 1; smashBack(f.reach);
    return lose('被反擊', `這顆球到你面前只有 ${cm(contact.y)}，比網子低，硬打只能往上飛，對手輕鬆反擊。低球先 dink，等高球再攻。`);
  }
  if (r === 'winner') {
    st.winners++; shake = 14;
    return win('殺球得分！', `擊球點 ${cm(contact.y)} 高過網子，往下打就有角度。這就是值得出手的球。`);
  }
  if (r === 'blocked') {
    say('對手擋回來了', attackable(contact) ? '攻擊的時機對了，對手剛好擋住。繼續 dink。' : '低球硬打，運氣好被擋回來。下次先 dink，等高球。', '');
    st.combo = 0; setCombo();
    opp.swing = 1;
    return continueRally({ h: 0.7, x: opp.x, z: OPP_Z }, true);
  }
  rallyZones.push(j.zone);
  if (r === 'high') {
    st.combo = 0; setCombo();
    say('偏高', level.attackH === Infinity
      ? `過網了，但到對手面前有 ${cm(j.h)} 高，比網子高。比賽時這顆會被攻擊，抓準時機讓球貼網。`
      : `${cm(j.h)} 高，比網子高一點，對手沒攻擊算你運氣好。`, 'fault');
    return continueRally({ h: j.h, x: f.reach.x, z: f.reach.z, middle: j.middle });
  }
  st.good++; st.combo++; st.best = Math.max(st.best, st.combo); setCombo();
  st.low = Math.min(st.low, j.h);
  sfx.good();
  if (j.middle) say('打中間', '兩位對手都可能接，常常讓兩人搶球或互相讓。', 'ok');
  else if (j.feet) say('落在腳邊', `到對手面前只有 ${cm(j.h)} 高，他只能由下往上撈。`, 'ok');
  else say(r === 'great' ? '漂亮' : '好 dink', `到對手面前 ${cm(j.h)}，比網子低，對手只能往上打。`, 'ok');
  if (level.mode === 'count') {
    st.count++; hud();
    if (st.count >= level.target) { st.cleared = true; phase = 'end'; sfx.win(); banner('過關！', 'ok'); return wait(900, endLevel); }
  }
  continueRally({ h: j.h, x: f.reach ? f.reach.x : aim.x, z: f.reach ? f.reach.z : OPP_Z, middle: j.middle, feet: j.feet, scoop: j.scoop });
}

function continueRally(last, neutral) {
  const ret = opponentReturn(level, last, neutral ? [] : rallyZones, rand, { feed: !!neutral });
  const who = whoTakes(last.x);
  if (ret.kind === 'error' && last.middle) wait(60, () => say('兩人搶球！', '打中間，兩位對手都伸拍，結果撈不好。', 'ok'));
  phase = 'between';
  wait(80, () => opponentShot(ret, who));
}

function lose(title, text) {
  sfx.lose();
  st.combo = 0; setCombo();
  banner('失分', 'fault');
  phase = 'point';
  if (level.mode === 'count') {
    st.lives--; hud();
    if (st.lives <= 0) { phase = 'end'; return wait(1100, () => endLevel(title, text)); }
    say(title, text, 'fault', [['下一球', () => newPoint()]]);
    return;
  }
  pointTo('them', title, text);
}
function win(title, text) { sfx.win(); pointTo('us', title, text); }

function pointTo(who, title, text) {
  phase = 'point';
  if (level.mode === 'count') {
    if (who === 'us') banner('對手失誤', 'ok');
    say(title, text, who === 'us' ? 'ok' : 'fault', [['下一球', () => newPoint()]]);
    return;
  }
  if (who === 'us') banner('得分！', 'ok');
  st[who]++;
  hud();
  if (st.us >= level.target || st.them >= level.target) {
    st.cleared = st.us >= level.target;
    phase = 'end';
    say(title, text, who === 'us' ? 'ok' : 'fault');
    return wait(1300, endLevel);
  }
  say(title, text, who === 'us' ? 'ok' : 'fault', [['下一分', () => newPoint()]]);
}

function wait(ms, fn) { clearTimeout(pendingTimer); pendingTimer = setTimeout(fn, ms); }

function endLevel(lastTitle, lastText) {
  phase = 'end';
  flight = null;
  const n = starsFor(level, st);
  if (st.cleared) saveStars(level.id, n);
  const next = LEVELS.find((l) => l.id === level.id + 1);
  const lines = [];
  if (st.low < Infinity) lines.push(`最低一顆 dink 到對手面前只有 <b>${cm(st.low)}</b>`);
  if (st.best >= 2) lines.push(`最多連續 <b>${st.best}</b> 顆好 dink`);
  if (st.perfect) lines.push(`完美時機 <b>${st.perfect}</b> 次`);
  if (st.winners) lines.push(`殺球得分 <b>${st.winners}</b> 次`);
  const title = st.cleared ? `第 ${level.id} 關過關！` : `第 ${level.id} 關沒過`;
  const head = st.cleared ? `<div class="dl-big-stars">${[1, 2, 3].map((i) => starSvg(i <= n)).join('')}</div>` : '';
  const why = !st.cleared && lastTitle ? `<p>最後一球：${lastTitle}。${lastText}</p>` : '';
  const score = level.mode === 'race' ? `<p class="dl-final">${st.us} : ${st.them}</p>` : '';
  const actions = [];
  if (st.cleared && next) actions.push([`下一關：${next.name}`, () => startLevel(next.id)]);
  actions.push(['再玩一次', () => startLevel(level.id), st.cleared && !!next]);
  actions.push(embedded ? ['回到文章', backToArticle, true] : ['選關卡', showMenu, true]);
  panel(title, head + score + why + (lines.length ? `<ul class="dl-stats">${lines.map((l) => `<li>${l}</li>`).join('')}</ul>` : ''), actions);
  if (embedded) {
    window.parent.postMessage({
      type: 'dink-lab:result', level: level.id, cleared: st.cleared, stars: n,
      low: st.low < Infinity ? Math.round(st.low * 100) : null, good: st.good, winners: st.winners, best: st.best,
    }, location.origin === 'null' ? '*' : location.origin);
  }
}

function backToArticle() {
  if (embedded) window.parent.postMessage({ type: 'dink-lab:close' }, location.origin === 'null' ? '*' : location.origin);
  else location.href = '/articles/pickleball-dink/';
}

// 對手殺回來：一顆又快又平的球從你身邊飛過
function smashBack(from) {
  const start = { x: from.x, y: Math.max(arrivalHeight(from), 1.05), z: from.z };
  const target = { x: cam.x + (rand() - 0.5) * 1.2, z: -3.4 };
  const t = Math.hypot(target.x - start.x, target.z - start.z) / 15;
  const v = { vx: (target.x - start.x) / t, vy: (0.3 - start.y + 4.9 * t * t) / t, vz: (target.z - start.z) / t };
  const f = fly(start, v, -99);
  flight = { f, stop: f.points.length - 1, who: 'opp', kind: 'smash' };
  simT = 0;
  shake = 12;
  sfx.pop(true); sfx.whoosh();
}

function floatText(text, p, color) {
  floaters.push({ text, x: p.x, y: p.y + 0.25, z: p.z, color, life: 1 });
}

// ---------- 輸入 ----------
const playing = () => phase === 'incoming' || phase === 'outgoing' || phase === 'between' || phase === 'serve';
function setAimFromScreen(sx, sy, touch) {
  const g = unproject(sx, sy - (touch ? 46 : 0));
  if (!g) return;
  aim = { x: clamp(g.x, -HALF_W - 0.6, HALF_W + 0.6), z: clamp(g.z, 0.25, HALF + 0.8) };
}
canvas.addEventListener('pointerdown', (e) => {
  if (phase === 'point' && e.isPrimary) { ui.msgActions.querySelector('button')?.click(); return; }
  if (!playing()) return;
  ac();
  canvas.setPointerCapture(e.pointerId);
  const r = canvas.getBoundingClientRect();
  const x = e.clientX - r.left, y = e.clientY - r.top;
  const a = P(aim.x, 0, aim.z);
  pointer = { id: e.pointerId, touch: e.pointerType !== 'mouse', x0: x, y0: y, ax: a.x, ay: a.y, hist: [{ x, y, t: performance.now() }] };
  if (!pointer.touch) setAimFromScreen(x, y, false);
});
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  const x = e.clientX - r.left, y = e.clientY - r.top;
  if (!pointer) { if (e.pointerType === 'mouse' && playing()) setAimFromScreen(x, y, false); return; }
  if (pointer.id !== e.pointerId) return;
  pointer.hist.push({ x, y, t: performance.now() });
  if (pointer.hist.length > 14) pointer.hist.shift();
  if (isFlick()) return;
  // 觸控：手指在哪裡都可以，拖拉多少準星就移多少（不會擋住畫面）；滑鼠：準星就在游標下
  if (pointer.touch) setAimFromScreen(pointer.ax + (x - pointer.x0) * 1.25, pointer.ay + (y - pointer.y0) * 1.25, false);
  else setAimFromScreen(x, y, false);
});
function isFlick() {
  const h = pointer?.hist;
  if (!h || h.length < 2) return false;
  const now = performance.now();
  const recent = h.filter((p) => now - p.t < 160);
  if (recent.length < 2) return false;
  const a = recent[0], b = recent[recent.length - 1];
  const vy = (a.y - b.y) / Math.max(1, b.t - a.t);
  return vy > 0.9 && a.y - b.y > 45;
}
canvas.addEventListener('pointerup', (e) => {
  if (!pointer || pointer.id !== e.pointerId) return;
  const flick = isFlick();
  pointer = null;
  release(flick ? 'smash' : 'dink');
});
canvas.addEventListener('pointercancel', () => { pointer = null; });

document.addEventListener('keydown', (e) => {
  if (!ui.overlay.hidden) {
    if (e.key === 'Escape' && phase !== 'menu') { closePanel(); showMenu(); }
    return;
  }
  if (e.key === 'Escape') { embedded ? backToArticle() : showMenu(); return; }
  if (phase === 'point' && (e.key === 'Enter' || e.key === ' ')) { ui.msgActions.querySelector('button')?.click(); e.preventDefault(); return; }
  const k = e.key;
  if (k === 'ArrowLeft') aim.x = clamp(aim.x - 0.25, -HALF_W - 0.6, HALF_W + 0.6);
  else if (k === 'ArrowRight') aim.x = clamp(aim.x + 0.25, -HALF_W - 0.6, HALF_W + 0.6);
  else if (k === 'ArrowUp') aim.z = clamp(aim.z + 0.2, 0.25, HALF + 0.8);
  else if (k === 'ArrowDown') aim.z = clamp(aim.z - 0.2, 0.25, HALF + 0.8);
  else if (k === ' ' || k === 'Enter') { ac(); release(e.shiftKey ? 'smash' : 'dink'); }
  else return;
  e.preventDefault();
});
$('[data-act="menu"]').addEventListener('click', showMenu);

// ---------- 主迴圈 ----------
function update(dtReal) {
  let scale = level.speed;
  if (phase === 'incoming' && flight?.kind === 'popup' && contactRef && !reduceMotion) {
    const left = contactRef.t - simT;
    slowmo = left < 0.8 && left > -0.25 ? Math.min(1, slowmo + dtReal * 4) : Math.max(0, slowmo - dtReal * 3);
  } else slowmo = Math.max(0, slowmo - dtReal * 3);
  scale *= 1 - 0.65 * slowmo;
  if (flight) {
    simT += dtReal * scale;
    const pts = flight.f.points;
    const end = pts[flight.stop].t;
    const p = pointAt(pts, Math.min(simT, end));
    for (let i = (flight.lastI ?? 0) + 1; i <= p.i; i++) if (pts[i].bounce) sfx.bounce();
    flight.lastI = p.i;
    ball = { x: p.x, y: p.y, z: p.z };
    trail.push({ ...ball });
    if (trail.length > 10) trail.shift();
    if (flight.who === 'opp' && phase === 'incoming' && contactRef && simT > contactRef.t + level.window) {
      const was = pointer;
      contactRef = null;
      flight = { ...flight, stop: flight.f.points.length - 1, onEnd: null, kind: 'missed' };
      lose(was ? '太晚了' : '漏接', '球到面前時要放開手指擊球。看黃圈：縮到最小、變亮的那一下就是時機。');
    } else if (simT >= end) {
      const done = flight.onEnd;
      if (flight.who === 'me' || flight.kind === 'smash' || flight.kind === 'missed') flight = null;
      else flight.onEnd = null;
      if (done) done();
    }
  }
  for (const o of people.opp) {
    const tx = phase === 'outgoing' ? o.target : o.home;
    o.x += (tx - o.x) * Math.min(1, dtReal * 4);
    o.swing = Math.max(0, o.swing - dtReal * 3.5);
  }
  myPaddle.swing = Math.max(0, myPaddle.swing - dtReal * 3);
  if (!myPaddle.swing) {
    const rest = phase === 'incoming' && contactRef ? { x: contactRef.x, y: contactRef.y, z: -2.2 } : { x: cam.x + 0.35, y: 0.8, z: -2.2 };
    myPaddle.x += (rest.x - myPaddle.x) * Math.min(1, dtReal * 6);
    myPaddle.y += (rest.y - myPaddle.y) * Math.min(1, dtReal * 6);
    myPaddle.z = rest.z;
  }
  floaters = floaters.filter((f) => (f.life -= dtReal * 0.9) > 0);
  labels = labels.filter((l) => (l.life -= dtReal) > 0);
  shake = Math.max(0, shake - dtReal * 40);
}

let idleT = 0;
function idle(dt) {
  idleT += dt;
  // 選單時球在兩邊來回，畫面不會死板
  const k = (Math.sin(idleT * 1.3) + 1) / 2;
  ball = { x: -1.2 + 2.4 * k, y: 0.35 + Math.sin(k * Math.PI) * 0.9, z: -1.9 + 3.8 * k };
}
function loop(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (st) update(dt); else idle(dt);
  draw();
  requestAnimationFrame(loop);
}

// ---------- 繪圖 ----------
function draw() {
  ctx.save();
  if (shake && !reduceMotion) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  drawBackdrop();
  drawCourt();
  drawAimMarker();
  const objs = [];
  people.opp.forEach((o, i) => objs.push({ z: o.z, draw: () => person(o.x, o.z, 'toward', C.scene.oppShirt, C.scene.oppShorts, o.swing, i) }));
  objs.push({ z: 0, draw: drawNet });
  objs.push({ z: ball.z, draw: drawBall });
  objs.push({ z: people.partner.z, draw: () => person(people.partner.x, people.partner.z, 'away', C.scene.teamShirt, C.scene.teamShorts, 0, 2) });
  objs.sort((a, b) => b.z - a.z);
  for (const o of objs) o.draw();
  drawLabels();
  drawTiming();
  drawMyPaddle();
  drawFloaters();
  if (st && level.hint && playing() && !pointer && W < H) {
    ctx.font = `600 14px ${C.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    outlineText('在下方空白處按住，拖拉移動準星', W / 2, H * 0.8, C.scene.paper);
  }
  if (slowmo > 0.05) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, alpha(C.scene.ink, 0)); g.addColorStop(1, alpha(C.scene.ink, 0.5 * slowmo));
    ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
  }
  ctx.restore();
}

function drawBackdrop() {
  const hy = horizonY();
  if (bgReady) {
    // 背景圖（Codex 生成）圍網底部約在圖高 46.5%：對齊到場地後方圍網的位置
    const fy = P(0, 0, HALF + 3).y;
    const s = Math.max(W / bg.width, fy / 0.465 / bg.height);
    const iw = bg.width * s, ih = bg.height * s;
    ctx.drawImage(bg, (W - iw) / 2, fy - ih * 0.465, iw, ih);
    if (fy - ih * 0.465 + ih < H) { ctx.fillStyle = mix(C.scene.court, C.scene.apron, 0.4); ctx.fillRect(-20, fy - ih * 0.465 + ih - 1, W + 40, H); }
    return;
  }
  const sky = ctx.createLinearGradient(0, 0, 0, hy);
  sky.addColorStop(0, C.scene.skyTop); sky.addColorStop(1, C.scene.skyLow);
  ctx.fillStyle = sky; ctx.fillRect(-20, -20, W + 40, hy + 22);
  ctx.fillStyle = alpha(C.scene.line, 0.55);
  [[0.18, 0.2, 1], [0.62, 0.12, 1.4], [0.86, 0.3, 0.8]].forEach(([fx, fy, s]) => {
    const x = W * fx, y = hy * fy, r = Math.min(W, H) * 0.05 * s;
    ctx.beginPath(); ctx.ellipse(x, y, r * 2.2, r * 0.5, 0, 0, Math.PI * 2); ctx.ellipse(x + r * 0.8, y - r * 0.3, r * 1.2, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = C.scene.hills;
  ctx.beginPath(); ctx.moveTo(-20, hy);
  for (let i = 0; i <= 24; i++) ctx.lineTo((W * i) / 24, hy - (14 + 12 * Math.sin(i * 0.9) + 7 * Math.sin(i * 2.3)) * (F / 400));
  ctx.lineTo(W + 20, hy); ctx.fill();
  const zf = HALF + 5;
  for (const [col, hBase, seed] of [[C.scene.trees2, 7, 1.3], [C.scene.trees, 5, 2.1]]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    const a = P(-16, 0, zf);
    ctx.moveTo(a.x, a.y);
    for (let x = -16; x <= 16; x += 0.4) {
      const hh = hBase + 1.3 * Math.sin(x * seed) + 0.8 * Math.sin(x * seed * 2.7 + 1) + 0.4 * Math.sin(x * 7.1);
      const p = P(x, hh, zf); ctx.lineTo(p.x, p.y);
    }
    const b = P(16, 0, zf); ctx.lineTo(b.x, b.y); ctx.closePath(); ctx.fill();
  }
  const fz = HALF + 3;
  const f1 = P(-10, 0, fz), f2 = P(10, 0, fz), f3 = P(10, 3, fz), f4 = P(-10, 3, fz);
  ctx.fillStyle = C.scene.fence;
  ctx.beginPath(); ctx.moveTo(f1.x, f1.y); ctx.lineTo(f2.x, f2.y); ctx.lineTo(f3.x, f3.y); ctx.lineTo(f4.x, f4.y); ctx.fill();
  ctx.strokeStyle = alpha(C.scene.ink, 0.5); ctx.lineWidth = 1;
  for (let x = -10; x <= 10; x += 2.5) { const a = P(x, 0, fz), b = P(x, 3.2, fz); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  for (const x of [-8.5, 8.5]) {
    const a = P(x, 0, fz + 0.5), b = P(x, 9, fz + 0.5);
    ctx.strokeStyle = C.scene.fence; ctx.lineWidth = Math.max(2, a.k * 0.15);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.fillStyle = C.scene.paper; ctx.fillRect(b.x - b.k * 0.5, b.y - b.k * 0.2, b.k, b.k * 0.3);
  }
  const g = ctx.createLinearGradient(0, f1.y, 0, H);
  g.addColorStop(0, C.scene.groundFar); g.addColorStop(1, C.scene.ground);
  ctx.fillStyle = g; ctx.fillRect(-20, f1.y, W + 40, H - f1.y + 20);
}

function quad(a, b, c, d, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.fill();
}
function ground(x1, z1, x2, z2, fill) { quad(P(x1, 0, z1), P(x2, 0, z1), P(x2, 0, z2), P(x1, 0, z2), fill); }
function gline(x1, z1, x2, z2, w = 0.05) {
  const a = P(x1, 0, z1), b = P(x2, 0, z2);
  ctx.strokeStyle = C.scene.line;
  ctx.lineWidth = Math.max(1, ((a.k + b.k) / 2) * w);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
}
function drawCourt() {
  const zNear = Math.max(-HALF, cam.z + 0.6);
  ground(-HALF_W - 2, zNear, HALF_W + 2, HALF + 2.4, bgReady ? alpha(C.scene.court, 0.35) : mix(C.scene.court, C.scene.ink, 0.12));
  ground(-HALF_W, zNear, HALF_W, HALF, C.scene.court);
  ground(-HALF_W, -KITCHEN, HALF_W, KITCHEN, C.scene.kitchen);
  if (st && level.hint && playing()) {
    const pulse = 0.16 + 0.1 * Math.sin(performance.now() / 260);
    ground(-HALF_W, 0.05, HALF_W, KITCHEN, alpha(C.scene.ball, pulse));
  }
  ctx.lineCap = 'round';
  gline(-HALF_W, HALF, HALF_W, HALF);
  gline(-HALF_W, zNear, -HALF_W, HALF);
  gline(HALF_W, zNear, HALF_W, HALF);
  gline(-HALF_W, KITCHEN, HALF_W, KITCHEN);
  gline(-HALF_W, -KITCHEN, HALF_W, -KITCHEN);
  gline(0, KITCHEN, 0, HALF);
  gline(0, zNear, 0, -KITCHEN);
}

function drawNet() {
  const L = -HALF_W - 0.3, R = HALF_W + 0.3, n = 24;
  const top = (x) => P(x, Math.abs(x) > HALF_W ? NET_SIDE : netHeight(x), 0);
  const topPath = () => { for (let i = 0; i <= n; i++) { const x = L + ((R - L) * i) / n, p = top(x); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } };
  ctx.beginPath(); topPath();
  const br = P(R, 0.04, 0), bl = P(L, 0.04, 0);
  ctx.lineTo(br.x, br.y); ctx.lineTo(bl.x, bl.y); ctx.closePath();
  ctx.fillStyle = alpha(C.scene.ink, 0.32); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = alpha(C.scene.ink, 0.45); ctx.lineWidth = 1;
  for (let x = L; x <= R; x += 0.1) { const a = top(x), b = P(x, 0, 0); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  for (let y = 0.1; y < 0.92; y += 0.1) { const a = P(L, y, 0), b = P(R, y, 0); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = C.scene.line; ctx.lineWidth = Math.max(2, P(0, 0.9, 0).k * 0.05);
  ctx.beginPath(); topPath(); ctx.stroke();
  for (const x of [L, R]) {
    const a = P(x, 0, 0), b = P(x, NET_SIDE + 0.03, 0);
    ctx.strokeStyle = C.scene.post; ctx.lineWidth = Math.max(3, a.k * 0.06);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
}

function capsule(a, b, w, col) {
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
}
function person(x, z, facing, shirt, shorts, swing, seed) {
  const s = P(x, 0, z).k;
  const t = performance.now() / 1000 + seed;
  const bob = Math.sin(t * 3.2) * 0.015;
  const toward = facing === 'toward';
  const at = (dx, y) => P(x + dx, y + bob, z);
  const footL = P(x - 0.24, 0, z), footR = P(x + 0.24, 0, z);
  const kneeL = at(-0.22, 0.42), kneeR = at(0.22, 0.42);
  const hipL = at(-0.12, 0.8), hipR = at(0.12, 0.8);
  ctx.fillStyle = alpha(C.scene.ink, 0.22);
  ctx.beginPath(); ctx.ellipse((footL.x + footR.x) / 2, footL.y, s * 0.45, s * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  capsule(footL, kneeL, s * 0.12, C.scene.skin2); capsule(kneeL, hipL, s * 0.15, C.scene.skin);
  capsule(footR, kneeR, s * 0.12, C.scene.skin2); capsule(kneeR, hipR, s * 0.15, C.scene.skin);
  ctx.fillStyle = C.scene.shoe;
  for (const p of [footL, footR]) { ctx.beginPath(); ctx.ellipse(p.x, p.y - s * 0.03, s * 0.09, s * 0.05, 0, 0, Math.PI * 2); ctx.fill(); }
  quad(at(-0.21, 0.64), at(0.21, 0.64), at(0.2, 0.95), at(-0.2, 0.95), shorts);
  const lean = toward ? 0 : 0;
  const t0 = at(-0.21, 0.92), t1 = at(0.21, 0.92), t2 = at(0.23 + lean, 1.42), t3 = at(-0.23 + lean, 1.42);
  const sg = ctx.createLinearGradient(t3.x, 0, t2.x, 0);
  sg.addColorStop(0, mix(shirt, C.scene.paper, 0.18)); sg.addColorStop(1, mix(shirt, C.scene.ink, 0.22));
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.moveTo(t0.x, t0.y); ctx.lineTo(t1.x, t1.y); ctx.lineTo(t2.x, t2.y);
  ctx.quadraticCurveTo((t2.x + t3.x) / 2, t2.y - s * 0.06, t3.x, t3.y); ctx.closePath(); ctx.fill();
  ctx.lineWidth = Math.max(1, s * 0.012); ctx.strokeStyle = alpha(C.scene.ink, 0.35); ctx.stroke();
  const neck = at(0, 1.44);
  capsule(neck, at(0, 1.5), s * 0.08, C.scene.skin);
  const head = at(lean, 1.6);
  ctx.fillStyle = C.scene.skin; ctx.beginPath(); ctx.arc(head.x, head.y, s * 0.115, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C.scene.hair; ctx.beginPath();
  if (toward) ctx.arc(head.x, head.y - s * 0.02, s * 0.12, Math.PI * 1.02, Math.PI * 1.98);
  else ctx.arc(head.x, head.y + s * 0.01, s * 0.12, Math.PI * 0.9, Math.PI * 2.1);
  ctx.fill();
  if (toward) { // 帽簷
    ctx.fillStyle = mix(shirt, C.scene.ink, 0.3);
    ctx.beginPath(); ctx.ellipse(head.x, head.y - s * 0.08, s * 0.14, s * 0.035, 0, 0, Math.PI * 2); ctx.fill();
  }
  // 拿拍的手（面向你的人，右手在畫面左邊）
  const side = toward ? -1 : 1;
  const sw = swing > 0 ? Math.sin((1 - swing) * Math.PI) : 0;
  const shoulder = at(side * 0.22, 1.36);
  const elbow = at(side * (0.36 + 0.05 * sw), 1.1 + 0.15 * sw);
  const hand = at(side * (0.32 + 0.12 * sw), 0.92 + 0.38 * sw);
  capsule(shoulder, elbow, s * 0.085, C.scene.skin); capsule(elbow, hand, s * 0.075, C.scene.skin);
  const off = at(-side * 0.22, 1.36), offElbow = at(-side * 0.34, 1.12), offHand = at(-side * 0.2, 1.02);
  capsule(off, offElbow, s * 0.08, C.scene.skin); capsule(offElbow, offHand, s * 0.07, C.scene.skin);
  ctx.save();
  ctx.translate(hand.x, hand.y);
  ctx.rotate(side * (0.25 - sw * 0.7));
  ctx.fillStyle = C.scene.paddle;
  ctx.fillRect(-s * 0.02, -s * 0.03, s * 0.04, s * 0.13);
  ctx.beginPath(); roundRectPath(-s * 0.095, -s * 0.33, s * 0.19, s * 0.3, s * 0.07);
  ctx.fillStyle = toward ? C.scene.paddleFace : C.scene.paddle; ctx.fill();
  ctx.lineWidth = Math.max(1, s * 0.015); ctx.strokeStyle = C.scene.paddleEdge; ctx.stroke();
  ctx.restore();
}

function ballRadius(k) { return Math.max(4, 0.037 * 1.7 * k); }
function drawBall() {
  const g = P(ball.x, 0, ball.z);
  const r = ballRadius(g.k);
  ctx.fillStyle = alpha(C.scene.ink, clamp(0.38 - ball.y * 0.14, 0.08, 0.38));
  ctx.beginPath(); ctx.ellipse(g.x, g.y, r * 1.15, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  trail.forEach((p, i) => {
    const q = P(p.x, p.y, p.z);
    ctx.fillStyle = alpha(C.scene.ball, 0.1 + 0.25 * (i / trail.length));
    ctx.beginPath(); ctx.arc(q.x, q.y, ballRadius(q.k) * (0.4 + 0.5 * (i / trail.length)), 0, Math.PI * 2); ctx.fill();
  });
  const b = P(ball.x, ball.y, ball.z);
  const br = ballRadius(b.k);
  const grad = ctx.createRadialGradient(b.x - br * 0.35, b.y - br * 0.35, br * 0.15, b.x, b.y, br);
  grad.addColorStop(0, C.scene.paper); grad.addColorStop(0.3, C.scene.ball); grad.addColorStop(1, mix(C.scene.ball, C.scene.ballInk, 0.35));
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(b.x, b.y, br, 0, Math.PI * 2); ctx.fill();
  if (br > 6) {
    ctx.fillStyle = alpha(C.scene.ballInk, 0.45);
    for (const [dx, dy] of [[-0.35, -0.1], [0.3, 0.2], [0.05, -0.45], [-0.1, 0.42]]) { ctx.beginPath(); ctx.arc(b.x + dx * br, b.y + dy * br, br * 0.11, 0, Math.PI * 2); ctx.fill(); }
  }
}

function drawAimMarker() {
  if (!st || !playing()) return;
  const p = P(aim.x, 0, aim.z);
  const r = Math.max(12, p.k * 0.3);
  const active = !!pointer;
  const inKitchen = aim.z > 0 && aim.z <= KITCHEN && Math.abs(aim.x) <= HALF_W;
  const col = inKitchen ? C.scene.ball : C.scene.paper;
  ctx.save();
  ctx.translate(p.x, p.y); ctx.scale(1, 0.4);
  ctx.strokeStyle = col; ctx.lineWidth = active ? 4 : 2.5;
  ctx.setLineDash(active ? [] : [6, 5]);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
  ctx.restore();
}

function drawTiming() {
  if (phase !== 'incoming' || !flight || flight.who !== 'opp' || !contactRef) return;
  const left = contactRef.t - simT;
  if (left > 1.2) return;
  const c = P(contactRef.x, contactRef.y, contactRef.z);
  const br = ballRadius(c.k);
  const b = P(ball.x, ball.y, ball.z);
  const inWin = Math.abs(left) <= level.window * 0.7;
  const perfect = Math.abs(left) <= level.window * 0.35;
  ctx.strokeStyle = alpha(C.scene.paper, 0.9); ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.arc(c.x, c.y, br * 2, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  const rr = br * 2 + Math.max(0, left) * c.k * 0.6;
  ctx.strokeStyle = perfect ? C.scene.ball : inWin ? alpha(C.scene.ball, 0.75) : alpha(C.scene.paper, 0.75);
  ctx.lineWidth = perfect ? 6 : 3;
  ctx.beginPath(); ctx.arc(b.x, b.y, rr, 0, Math.PI * 2); ctx.stroke();
  if (flight.kind === 'popup' && attackable(contactRef)) {
    ctx.font = `700 ${Math.round(clamp(c.k * 0.15, 16, 26))}px ${C.display}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    outlineText(level.hint ? '高球！往前刷殺球' : '高球！', c.x, c.y - br * 2.6, C.scene.ball);
  }
}

function drawMyPaddle() {
  if (!st) return;
  const sw = myPaddle.swing > 0 ? Math.sin((1 - myPaddle.swing) * Math.PI) : 0;
  const p = P(myPaddle.x + 0.05, myPaddle.y + sw * 0.12, myPaddle.z + sw * 0.35);
  const s = p.k;
  // 只畫前臂：從握把往右下伸出畫面
  const grip = { x: p.x + s * 0.06, y: p.y + s * 0.2 };
  capsule(grip, { x: grip.x + s * 0.22, y: grip.y + s * 0.42 }, s * 0.1, C.scene.skin);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-0.3 + sw * 0.45);
  ctx.fillStyle = C.scene.paddle;
  ctx.fillRect(-s * 0.022, 0, s * 0.044, s * 0.15);
  ctx.beginPath(); roundRectPath(-s * 0.1, -s * 0.3, s * 0.2, s * 0.31, s * 0.075);
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = C.scene.paddleFace; ctx.fill();
  ctx.lineWidth = Math.max(2, s * 0.018); ctx.strokeStyle = C.scene.paddle; ctx.stroke();
  ctx.restore();
}

function drawLabels() {
  for (const l of labels) {
    const p = P(l.x, l.h, l.z), q = P(l.x, 0, l.z);
    const col = l.ok ? C.scene.ok : C.scene.fault;
    ctx.globalAlpha = Math.min(1, l.life);
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.setLineDash([]);
    ctx.font = `600 ${Math.round(clamp(p.k * 0.12, 13, 17))}px ${C.font}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    pill(`到對手面前 ${cm(l.h)}`, p.x, p.y - 6, col);
    ctx.globalAlpha = 1;
  }
}
function pill(text, x, y, col) {
  const fs = parseInt(ctx.font.match(/(\d+)px/)[1], 10);
  const w = ctx.measureText(text).width + 16, h = fs + 10;
  const cx = clamp(x, w / 2 + 6, W - w / 2 - 6);
  ctx.fillStyle = col; ctx.beginPath(); roundRectPath(cx - w / 2, y - h, w, h, h / 2); ctx.fill();
  ctx.fillStyle = C.scene.paper; ctx.fillText(text, cx, y - 5);
}
function roundRectPath(x, y, w, h, r) {
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function outlineText(text, x, y, col) {
  ctx.lineWidth = 5; ctx.strokeStyle = alpha(C.scene.ink, 0.75); ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y); ctx.fillStyle = col; ctx.fillText(text, x, y);
}
function drawFloaters() {
  for (const f of floaters) {
    const p = P(f.x, f.y + (1 - f.life) * 0.5, f.z);
    ctx.globalAlpha = Math.min(1, f.life * 1.5);
    ctx.font = `700 ${Math.round(clamp(p.k * 0.16, 18, 32))}px ${C.display}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    outlineText(f.text, clamp(p.x, 60, W - 60), p.y, f.color);
    ctx.globalAlpha = 1;
  }
}

requestAnimationFrame(loop);

// 自動測試用：?debug=1 才開放讀狀態
if (params.has('debug')) window.__dink = { get: () => ({ phase, simT, contactRef, st, flightWho: flight?.who, kind: flight?.kind }), setAim: (x, z) => { aim = { x, z }; }, release, level: () => level };

// ---------- 開始 ----------
hud();
const start = Number(params.get('level'));
if (LEVELS.some((l) => l.id === start)) startLevel(start);
else showMenu();
