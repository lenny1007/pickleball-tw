// 廚房線 dink 對決：畫面、操作、關卡流程。規則與球路在 engine.js。
import {
  NET_H, KITCHEN, HALF, PLAYER_X, OPP_X, LEVELS, isHard,
  powerToSpeed, launch, fly, contactMoment, judge, opponentReturn, starsFor, rng, clamp,
} from './engine.js';

const $ = (s) => document.querySelector(s);
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
const ui = {
  no: $('.dl-level-no'), name: $('.dl-level-name'), score: $('.dl-score'),
  tip: $('.dl-aim-tip'),
  msgTitle: $('.dl-msg-title'), msgText: $('.dl-msg-text'), msgActions: $('.dl-msg-actions'),
  overlay: $('.dl-overlay'), panelTitle: $('#dl-panel-title'), panelBody: $('.dl-panel-body'), panelActions: $('.dl-panel-actions'),
};
const embedded = window.parent !== window;
const params = new URLSearchParams(location.search);
const rand = rng((Date.now() ^ (Math.random() * 1e9)) >>> 0);
const STORE = 'dink-lab:stars';

// ---------- 顏色（token） ----------
let C = {};
function readColors() {
  const cs = getComputedStyle(document.documentElement);
  const v = (n) => cs.getPropertyValue(n).trim();
  C = {
    paper: v('--paper'), ink: v('--ink'), muted: v('--muted'), court: v('--court'), kitchen: v('--kitchen'),
    apron: v('--apron'), line: v('--line'), ball: v('--ball'), ballInk: v('--ball-ink'), rule: v('--rule'),
    card: v('--card'), dark: v('--marker-dark'), light: v('--marker-light'), ok: v('--ok'), fault: v('--fault'),
    font: v('--body') || 'system-ui', display: v('--display') || 'system-ui',
  };
}
readColors();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { readColors(); });

// ---------- 版面 ----------
let W = 0, H = 0, S = 60, OX = 0, GY = 0; // S：每公尺幾 px；OX：網子的 x；GY：地面 y
function resize() {
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  W = r.width; H = r.height;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const viewW = W < H ? 5.7 : 6.4, viewH = 2.3;
  S = Math.min(W / viewW, (H - 60) / viewH, 125);
  OX = W / 2;
  GY = H - Math.max(28, (H - viewH * S) * (W < H ? 0.12 : 0.3));
}
const sx = (x) => OX + x * S;
const sy = (y) => GY - y * S;
new ResizeObserver(resize).observe(canvas);
resize();

// ---------- 狀態 ----------
let level = LEVELS[0];
let st = null;         // 這一關的進度
let phase = 'menu';    // menu / incoming / aim / outgoing / wait / end
let anim = null;       // { points, i0, i1, start, onDone }
let ball = { x: OPP_X, y: 0.6 };
let trail = [];
let marks = [];        // 落點圈、高度標記
let aim = { angle: 32, power: 0.36 };
let drag = null;
let contact = null;    // 這一拍的擊球點 { x, y, bounced }
let paddleBall = { me: null, opp: null };
let rallyZones = [];
let pendingTimer = 0;

const stars = (() => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } })();
function saveStars(id, n) {
  if ((stars[id] || 0) >= n) return;
  stars[id] = n;
  try { localStorage.setItem(STORE, JSON.stringify(stars)); } catch {}
}

const cm = (h) => `${Math.round(h * 100)} 公分`;
const starSvg = (on, cls = '') => `<svg class="star ${on ? 'on' : ''} ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>`;
const starRow = (n) => `<span class="dl-stars" aria-label="${n} 顆星">${[1, 2, 3].map((i) => starSvg(i <= n)).join('')}</span>`;

// ---------- 訊息 ----------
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

function hud() {
  ui.no.textContent = `第 ${level.id} 關`;
  ui.name.textContent = level.name;
  if (!st) { ui.score.textContent = ''; return; }
  if (level.mode === 'count') {
    const pips = (n, on, cls) => `<span class="dl-pips">${Array.from({ length: n }, (_, i) => `<span class="dl-pip ${cls} ${i < on ? 'on' : ''}"></span>`).join('')}</span>`;
    ui.score.innerHTML = `<span class="lbl">好球</span>${pips(level.target, st.count, '')}<span class="lbl">機會</span>${pips(level.lives, st.lives, 'life')}`;
    ui.score.setAttribute('aria-label', `好球 ${st.count} / ${level.target}，剩 ${st.lives} 次機會`);
  } else {
    ui.score.innerHTML = `<span class="lbl">你</span><span class="pts">${st.us}</span><span class="lbl">:</span><span class="pts">${st.them}</span><span class="lbl">對手</span>`;
    ui.score.setAttribute('aria-label', `比分 你 ${st.us}，對手 ${st.them}，先拿 ${level.target} 分過關`);
  }
}

// ---------- 關卡流程 ----------
function showMenu() {
  phase = 'menu';
  clearTimeout(pendingTimer);
  const items = LEVELS.map((l) => `<li><button type="button" data-level="${l.id}"><span class="no">${l.id}</span><span><span class="nm">${l.name}</span><span class="gl">${l.goal}</span></span>${starRow(stars[l.id] || 0)}</button></li>`).join('');
  panel('廚房線 dink 對決', `
    <p>你站在廚房線後，跟對手來回 dink。往後拖拉再放開就是擊球：拉越長越大力，方向決定球往哪飛。</p>
    <ul class="dl-rules">
      <li>球到對手面前時<strong>低於網子</strong>，對手只能由下往上撈。</li>
      <li>打太高會被殺球，太低會掛網，太大力會出界。</li>
      <li>對手撈高、球高過網子時，才是往下攻擊的機會。</li>
    </ul>
    <ul class="dl-levels">${items}</ul>
    <p class="muted">網高、廚房尺寸照官方規則；球速、彈跳和對手是簡化的模擬，球有放大。</p>`,
    embedded ? [['回到文章', backToArticle, true]] : [['看 dink 教學', () => { location.href = '/articles/pickleball-dink/'; }, true]]);
  ui.panelBody.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => startLevel(Number(b.dataset.level))));
  ui.panelBody.querySelector('[data-level]')?.focus();
}

function startLevel(id) {
  level = LEVELS.find((l) => l.id === id) || LEVELS[0];
  st = { count: 0, lives: level.lives || 0, us: 0, them: 0, cleared: false, low: Infinity, good: 0, winners: 0, shots: 0 };
  hud();
  panel(`第 ${level.id} 關・${level.name}`, `<p><strong>${level.goal}</strong></p><p>${level.intro}</p>
    <p class="muted">操作：在畫面上往左下拖拉、放開擊球。鍵盤可用方向鍵調角度和力道，空白鍵擊球。</p>`,
    [['開始', () => { closePanel(); newPoint(); }]]);
}

function newPoint(feedText) {
  rallyZones = [];
  marks = [];
  trail = [];
  // 開局：對手餵一顆中性的 dink
  const ret = opponentReturn({ ...level, err: 0, popup: 0, predict: false }, { h: 0.55 }, [], rand);
  opponentShot(ret, feedText);
}

function opponentShot(ret, note) {
  const f = fly(ret.x0, ret.h0, ret.vx, ret.vy, PLAYER_X);
  paddleBall.opp = { x: ret.x0, y: ret.h0 };
  paddleBall.me = null;
  if (ret.kind === 'error' || f.net) {
    phase = 'incoming';
    play(f.points, f.points.length - 1, () => {
      marks.push({ type: 'net', x: 0, y: f.points.at(-1).y });
      pointTo('us', '對手掛網，你得分', ret.h0 < 0.5 ? '球低到對手腳邊，他只能往上撈，撈不好就掛網。耐心換來的。' : '對手處理不好，球沒過網。');
    });
    return;
  }
  const c = contactMoment(f, PLAYER_X);
  if (ret.kind === 'press') say('對手猜到了', '同一區連打三顆，對手已經等在那裡，回了一顆又低又快的球。dink 要移來移去。', 'fault');
  else if (note) say(note.title, note.text, note.tone);
  phase = 'incoming';
  play(f.points, c.index, () => {
    contact = { x: c.x, y: c.y, bounced: c.bounced };
    beginAim();
  });
}

function beginAim() {
  phase = 'aim';
  paddleBall.me = { x: contact.x, y: contact.y };
  const high = contact.y > NET_H + 0.04;
  if (level.hintAttack && high) ui.tip.textContent = `擊球點 ${cm(contact.y)}，高過網子：可以用力往下打！`;
  else if (level.hintAttack) ui.tip.textContent = `擊球點 ${cm(contact.y)}，比網子低：輕輕往上推過網`;
  else ui.tip.textContent = `擊球點 ${cm(contact.y)}`;
  if (st.shots === 0 && level.id === 1) say('換你了', '在畫面上往左下拖拉，看虛線決定角度和力道，放開就擊球。');
}

function hit() {
  if (phase !== 'aim') return;
  const speed = powerToSpeed(aim.power);
  const { vx, vy } = launch(aim.angle, speed, 1);
  const f = fly(contact.x, contact.y, vx, vy, OPP_X);
  const j = judge(level, contact.y, speed, f, rand, aim.angle);
  st.shots++;
  ui.tip.textContent = '';
  phase = 'outgoing';
  // 對手在擊球點接到就停；出界、掛網、太短就整條播完
  const stopAt = (j.result === 'net' || j.result === 'out' || !f.reach) ? f.points.length - 1
    : Math.max(1, f.points.findIndex((p) => p.x >= f.reach.x));
  paddleBall.opp = null;
  play(f.points, stopAt, () => afterShot(j, f, isHard(speed, aim.angle)));
}

function afterShot(j, f, hard) {
  const r = j.result;
  if (f.landX != null && (f.reach?.bounced || r === 'out' || !f.reach)) marks.push({ type: 'land', x: f.landX });
  if (j.h != null && f.reach) marks.push({ type: 'height', x: f.reach.x, y: j.h, ok: j.h <= NET_H });
  if (r === 'net') return lose('掛網', contact.y < NET_H ? '擊球點比網子低，球要先往上走才過得了網。角度再高一點，或多一點力道。' : '往下打得太陡，直接打進網子。');
  if (r === 'out') return lose('出界', hard ? '大力打低球，球只能往上飛，就飛出底線了。比網子低的球用推的。' : 'dink 要軟，讓球落在對手的廚房裡。力道小一點。');
  if (r === 'attacked') {
    smash(j.h);
    return lose('被殺球', `球到對手面前有 ${cm(j.h)} 高，比網子高，他直接往下殺。讓球低一點、早一點落地。`);
  }
  if (r === 'countered') {
    smash(Math.max(j.h, 1.0));
    return lose('被反擊', `從 ${cm(contact.y)} 的低點硬打，球只能往上飛，對手輕鬆擋回或反擊。比網子低的球先 dink，等高球再攻。`);
  }
  if (r === 'winner') {
    st.winners++;
    return win('攻擊得分', `擊球點 ${cm(contact.y)} 高過網子，往下打就有角度。這就是值得出手的球。`);
  }
  if (r === 'blocked') {
    say('對手擋回來了', '攻擊的時機是對的，對手剛好擋住。繼續 dink，等下一顆。', '');
    return continueRally({ ...j, h: 0.6 }, 'dink');
  }
  // 過網的 dink
  rallyZones.push(j.zone);
  if (r === 'high') {
    const text = level.attackH === Infinity
      ? `過網了，但到對手面前有 ${cm(j.h)} 高，比網子高。真正比賽時這顆會被攻擊，再低一點。`
      : `${cm(j.h)} 高，比網子高一點，對手沒攻擊算你運氣好。`;
    say('偏高', text, 'fault');
    return continueRally(j);
  }
  st.good++;
  st.low = Math.min(st.low, j.h);
  if (hard && contact.y <= NET_H + 0.04) {
    say('好險', `從低點加速還好球壓得低，到對手面前只有 ${cm(j.h)}。不過大多數時候這樣打會被反擊。`, 'ok');
  } else if (r === 'great') {
    say(j.zone === 'short' ? '近網小球' : '漂亮，落在腳邊', j.zone === 'short' ? '球在廚房裡彈兩下，對手要衝進來撈，很難回得好。' : `到對手面前只有 ${cm(j.h)} 高，他只能由下往上撈。`, 'ok');
  } else {
    say('好 dink', `到對手面前 ${cm(j.h)}，比網子低，對手只能往上打。`, 'ok');
  }
  if (level.mode === 'count') {
    st.count++;
    hud();
    if (st.count >= level.target) { st.cleared = true; return wait(700, endLevel); }
  }
  continueRally(j);
}

function continueRally(j, force) {
  const last = { h: j.h ?? 0.6, x: Math.min(OPP_X, Math.max(0.6, j.x ?? OPP_X)), scoop: j.scoop };
  let ret = opponentReturn(level, last, rallyZones, rand);
  if (force) ret = opponentReturn({ ...level, err: 0, popup: 0, predict: false }, last, [], rand);
  if (ret.kind === 'press') rallyZones = [];
  wait(380, () => opponentShot(ret));
}

function lose(title, text) {
  if (level.mode === 'count') {
    st.lives--;
    hud();
    if (st.lives <= 0) return wait(900, () => endLevel(title, text));
    say(title, text, 'fault', [['下一球', () => newPoint()]]);
    phase = 'wait';
    return;
  }
  pointTo('them', title, text);
}
function win(title, text) { pointTo('us', title, text); }

function pointTo(who, title, text) {
  phase = 'wait';
  st[who]++;
  hud();
  const done = level.mode === 'race' && (st.us >= level.target || st.them >= level.target);
  if (done) {
    st.cleared = st.us >= level.target;
    say(title, text, who === 'us' ? 'ok' : 'fault');
    return wait(1100, endLevel);
  }
  say(title, text, who === 'us' ? 'ok' : 'fault', [['下一分', () => newPoint()]]);
}

function wait(ms, fn) { clearTimeout(pendingTimer); pendingTimer = setTimeout(fn, ms); }

function endLevel(lastTitle, lastText) {
  phase = 'end';
  const n = starsFor(level, st);
  if (st.cleared) saveStars(level.id, n);
  const next = LEVELS.find((l) => l.id === level.id + 1);
  const lines = [];
  if (st.low < Infinity) lines.push(`最低的一顆 dink 到對手面前只有 ${cm(st.low)}。`);
  if (st.winners) lines.push(`攻擊得分 ${st.winners} 次。`);
  const title = st.cleared ? `第 ${level.id} 關過關！` : `第 ${level.id} 關沒過`;
  const head = st.cleared ? `<div class="dl-big-stars">${[1, 2, 3].map((i) => starSvg(i <= n)).join('')}</div>` : '';
  const why = !st.cleared && lastTitle ? `<p>最後一球：${lastTitle}。${lastText}</p>` : '';
  const score = level.mode === 'race' ? `<p>比分 ${st.us} : ${st.them}</p>` : '';
  const actions = [];
  if (st.cleared && next) actions.push([`下一關：${next.name}`, () => startLevel(next.id)]);
  actions.push(['再玩一次', () => startLevel(level.id), st.cleared && !!next]);
  if (embedded) actions.push(['回到文章', backToArticle, true]);
  else actions.push(['選關卡', showMenu, true]);
  panel(title, head + score + why + lines.map((l) => `<p>${l}</p>`).join(''), actions);
  say(title, st.cleared ? '可以挑戰下一關，或回文章看看什麼時候該 speed up。' : '再試一次：低過網子的球輕輕推，高過網子的球才攻擊。', st.cleared ? 'ok' : 'fault');
  if (embedded) {
    window.parent.postMessage({
      type: 'dink-lab:result', level: level.id, cleared: st.cleared, stars: n,
      low: st.low < Infinity ? Math.round(st.low * 100) : null, good: st.good, winners: st.winners,
    }, location.origin === 'null' ? '*' : location.origin);
  }
}

function backToArticle() {
  if (embedded) window.parent.postMessage({ type: 'dink-lab:close' }, location.origin === 'null' ? '*' : location.origin);
  else location.href = '/articles/pickleball-dink/';
}

// 對手殺球：一顆又快又平的球從你旁邊飛過
function smash(h) {
  const start = { x: OPP_X, y: Math.max(h, 1.05) };
  const f = fly(start.x, start.y, -13, 0, -99);
  paddleBall.opp = { ...start };
  phase = 'wait';
  play(f.points, f.points.length - 1, () => {});
}

// ---------- 動畫 ----------
function play(points, stopIndex, onDone) {
  anim = { points, stop: Math.max(1, stopIndex), t0: performance.now(), onDone };
}
function stepAnim(now) {
  if (!anim) return;
  const p = anim.points;
  const t = (now - anim.t0) / 1000;
  let i = 0;
  while (i < anim.stop && p[i + 1].t <= t) i++;
  ball = { x: p[i].x, y: p[i].y };
  trail.push({ ...ball });
  if (trail.length > 14) trail.shift();
  if (i > 0 && p[i].y === 0 && p[i - 1].y > 0) marks.push({ type: 'land', x: p[i].x, temp: true });
  if (i >= anim.stop) {
    const done = anim.onDone;
    anim = null;
    done && done();
  }
}

// ---------- 輸入 ----------
function dragRef() { return clamp(Math.min(W, H) * 0.42, 110, 220); }
canvas.addEventListener('pointerdown', (e) => {
  if (phase !== 'aim') return;
  canvas.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const dx = drag.x - e.clientX, dy = e.clientY - drag.y; // 往左下拉 → 往右上打
  const len = Math.hypot(dx, dy);
  if (len < 6) return;
  drag.moved = true;
  aim.power = clamp(len / dragRef(), 0, 1);
  aim.angle = clamp((Math.atan2(dy, Math.max(dx, 0.01)) * 180) / Math.PI, -40, 75);
});
function endDrag(e, fire) {
  if (!drag || drag.id !== e.pointerId) return;
  const moved = drag.moved;
  drag = null;
  if (fire && moved && aim.power > 0.04) hit();
}
canvas.addEventListener('pointerup', (e) => endDrag(e, true));
canvas.addEventListener('pointercancel', (e) => endDrag(e, false));

document.addEventListener('keydown', (e) => {
  if (!ui.overlay.hidden) {
    if (e.key === 'Escape' && phase !== 'menu') { closePanel(); showMenu(); }
    return;
  }
  if (e.key === 'Escape' && embedded) { backToArticle(); return; }
  if (phase !== 'aim') {
    if ((e.key === 'Enter' || e.key === ' ') && phase === 'wait' && document.activeElement === document.body) {
      ui.msgActions.querySelector('button')?.click(); e.preventDefault();
    }
    return;
  }
  const k = e.key;
  if (k === 'ArrowLeft') aim.angle = clamp(aim.angle + 1, -40, 75);
  else if (k === 'ArrowRight') aim.angle = clamp(aim.angle - 1, -40, 75);
  else if (k === 'ArrowUp') aim.power = clamp(aim.power + 0.02, 0, 1);
  else if (k === 'ArrowDown') aim.power = clamp(aim.power - 0.02, 0, 1);
  else if (k === ' ' || k === 'Enter') hit();
  else return;
  e.preventDefault();
});
document.querySelector('[data-act="menu"]').addEventListener('click', showMenu);

// ---------- 繪圖 ----------
function draw() {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, W, H);
  const left = (W / 2) / S;
  // 地面：場外、球場、廚房
  const band = Math.max(10, S * 0.12);
  ctx.fillStyle = C.court;
  ctx.fillRect(sx(-HALF), GY, sx(HALF) - sx(-HALF), band);
  ctx.fillStyle = C.kitchen;
  ctx.fillRect(sx(-KITCHEN), GY, sx(KITCHEN) - sx(-KITCHEN), band);
  if (left > HALF) {
    ctx.fillStyle = C.apron;
    ctx.fillRect(0, GY, sx(-HALF), band);
    ctx.fillRect(sx(HALF), GY, W - sx(HALF), band);
  }
  ctx.fillStyle = C.line;
  for (const x of [-KITCHEN, KITCHEN, -HALF, HALF]) ctx.fillRect(sx(x) - 1.5, GY, 3, band);

  // 廚房標籤
  ctx.font = `${Math.round(clamp(S * 0.2, 11, 15))}px ${C.font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = C.light;
  ctx.fillText('廚房', sx(-KITCHEN / 2), GY + band / 2 + 0.5);
  ctx.fillText('廚房', sx(KITCHEN / 2), GY + band / 2 + 0.5);

  // 網高參考線
  ctx.save();
  ctx.strokeStyle = C.muted;
  ctx.globalAlpha = 0.55;
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(8, sy(NET_H)); ctx.lineTo(W - 8, sy(NET_H)); ctx.stroke();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `${Math.round(clamp(S * 0.19, 11, 14))}px ${C.font}`;
  halo('網子高度 86 公分', sx(-1.0), sy(NET_H) + 5, C.muted);

  // 球網
  const nw = Math.max(4, S * 0.06);
  ctx.save();
  ctx.fillStyle = C.ink;
  ctx.globalAlpha = 0.18;
  ctx.fillRect(sx(0) - nw / 2, sy(NET_H), nw, NET_H * S);
  ctx.restore();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1;
  ctx.save();
  ctx.globalAlpha = 0.35;
  for (let y = 0.1; y < NET_H; y += 0.1) { ctx.beginPath(); ctx.moveTo(sx(0) - nw / 2, sy(y)); ctx.lineTo(sx(0) + nw / 2, sy(y)); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = C.ink;
  ctx.fillRect(sx(0) - 1.5, sy(NET_H), 3, NET_H * S);
  ctx.fillStyle = C.line;
  ctx.strokeStyle = C.ink;
  ctx.fillRect(sx(0) - nw / 2 - 1, sy(NET_H) - 3, nw + 2, 5);
  ctx.strokeRect(sx(0) - nw / 2 - 1, sy(NET_H) - 3, nw + 2, 5);

  // 球員
  player(-KITCHEN - 0.2, 1, paddleBall.me && (phase === 'aim' || phase === 'outgoing') ? paddleBall.me : null, C.dark, C.light);
  player(KITCHEN + 0.2, -1, paddleBall.opp, C.light, C.dark);

  // 標記
  for (const m of marks) {
    if (m.type === 'land') {
      ctx.strokeStyle = C.ball; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(sx(m.x), GY, 9, 3.5, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (m.type === 'height') {
      const col = m.ok ? C.ok : C.fault;
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx(m.x) - 10, sy(m.y)); ctx.lineTo(sx(m.x) + 10, sy(m.y)); ctx.stroke();
      ctx.font = `${Math.round(clamp(S * 0.22, 12, 16))}px ${C.font}`;
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      halo(cm(m.y), sx(m.x) - 14, sy(m.y), col);
    } else if (m.type === 'net') {
      ctx.strokeStyle = C.fault; ctx.lineWidth = 3;
      const x = sx(0), y = sy(m.y);
      ctx.beginPath(); ctx.moveTo(x - 7, y - 7); ctx.lineTo(x + 7, y + 7); ctx.moveTo(x + 7, y - 7); ctx.lineTo(x - 7, y + 7); ctx.stroke();
    }
  }

  // 瞄準
  if (phase === 'aim') drawAim();

  // 球
  const r = Math.max(6, 0.037 * 2.2 * S);
  ctx.save();
  ctx.fillStyle = C.ink; ctx.globalAlpha = 0.18;
  ctx.beginPath(); ctx.ellipse(sx(ball.x), GY - 1, r * clamp(1 - ball.y / 3, 0.4, 1), r * 0.35, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = C.ball;
  trail.forEach((p, i) => { ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y) - r, r * (i / trail.length) * 0.8, 0, Math.PI * 2); ctx.fill(); });
  ctx.restore();
  ctx.fillStyle = C.ball; ctx.strokeStyle = C.ballInk; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(sx(ball.x), sy(ball.y) - r, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}

function halo(text, x, y, col) {
  ctx.lineWidth = 4; ctx.strokeStyle = C.paper; ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = col; ctx.fillText(text, x, y);
}

function player(x, face, hitAt, fill, stroke) {
  // 簡單的人形：屈膝、身體前傾、球拍在身前
  const hip = { x: x, y: 0.8 }, sh = { x: x + face * 0.12, y: 1.32 }, head = { x: x + face * 0.16, y: 1.55 };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke; ctx.fillStyle = fill;
  // 腿
  ctx.lineWidth = Math.max(5, S * 0.11);
  ctx.strokeStyle = stroke;
  ctx.beginPath();
  ctx.moveTo(sx(x - face * 0.22), sy(0)); ctx.lineTo(sx(x - face * 0.05), sy(0.42)); ctx.lineTo(sx(hip.x), sy(hip.y));
  ctx.moveTo(sx(x + face * 0.26), sy(0)); ctx.lineTo(sx(x + face * 0.2), sy(0.42)); ctx.lineTo(sx(hip.x), sy(hip.y));
  ctx.stroke();
  ctx.lineWidth = Math.max(3, S * 0.08);
  ctx.strokeStyle = fill;
  ctx.stroke();
  // 身體
  ctx.lineWidth = Math.max(9, S * 0.2);
  ctx.strokeStyle = stroke;
  ctx.beginPath(); ctx.moveTo(sx(hip.x), sy(hip.y)); ctx.lineTo(sx(sh.x), sy(sh.y)); ctx.stroke();
  ctx.lineWidth = Math.max(6, S * 0.16);
  ctx.strokeStyle = fill;
  ctx.stroke();
  // 頭
  ctx.beginPath(); ctx.arc(sx(head.x), sy(head.y), Math.max(6, S * 0.12), 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = stroke; ctx.stroke();
  // 手與球拍
  const target = hitAt ? { x: hitAt.x - face * 0.08, y: clamp(hitAt.y, 0.08, 1.9) } : { x: x + face * 0.38, y: 0.9 };
  if (face > 0) target.x = clamp(target.x, x + 0.15, x + 1.0); else target.x = clamp(target.x, x - 1.0, x - 0.15);
  ctx.lineWidth = Math.max(3, S * 0.06);
  ctx.strokeStyle = stroke;
  ctx.beginPath(); ctx.moveTo(sx(sh.x), sy(sh.y - 0.05)); ctx.lineTo(sx(target.x), sy(target.y)); ctx.stroke();
  // 拍面
  ctx.save();
  ctx.translate(sx(target.x + face * 0.06), sy(target.y));
  ctx.fillStyle = C.ink;
  ctx.strokeStyle = C.paper;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, Math.max(3, S * 0.04), Math.max(8, S * 0.15), 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawAim() {
  const r = Math.max(6, 0.037 * 2.2 * S);
  const bx = sx(contact.x), by = sy(contact.y) - r;
  const speed = powerToSpeed(aim.power);
  const { vx, vy } = launch(aim.angle, speed, 1);
  const f = fly(contact.x, contact.y, vx, vy, OPP_X);
  // 預覽：只畫出手後前一小段
  ctx.save();
  ctx.strokeStyle = C.ball;
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  let started = false;
  for (const p of f.points) {
    if (p.t > level.preview) break;
    const X = sx(p.x), Y = sy(p.y) - r;
    if (!started) { ctx.moveTo(X, Y); started = true; } else ctx.lineTo(X, Y);
  }
  ctx.stroke();
  ctx.restore();
  // 拉弓的線
  const L = aim.power * dragRef();
  const a = (aim.angle * Math.PI) / 180;
  ctx.save();
  ctx.strokeStyle = C.ink; ctx.globalAlpha = 0.5; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - Math.cos(a) * L, by + Math.sin(a) * L); ctx.stroke();
  ctx.restore();
  // 力道條
  const hard = isHard(speed, aim.angle);
  ctx.font = `${Math.round(clamp(S * 0.2, 12, 15))}px ${C.font}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  halo(`力道 ${Math.round(aim.power * 100)}%${hard ? '・加速' : ''}`, 10, 10 + 26, hard ? C.fault : C.ink);
}

// ---------- 主迴圈 ----------
function loop(now) {
  stepAnim(now);
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// ---------- 開始 ----------
hud();
say('廚房線 dink 對決', '選一個關卡開始。');
const start = Number(params.get('level'));
if (LEVELS.some((l) => l.id === start)) startLevel(start);
else showMenu();
