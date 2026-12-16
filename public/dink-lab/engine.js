// 廚房線 dink 對決：球路與對手的規則。純函式，瀏覽器和 node 測試共用。
// 座標（公尺）：x 左右（場地中線 0，右正）、y 離地高度、z 前後（網子 z = 0，你這邊是負的，對手那邊是正的）。
// 網高、球場與非截擊區尺寸照 USA Pickleball 規則書；彈跳用規則書的球彈性範圍估算；
// 其餘（擊球時機怎麼影響球高、對手失誤率、不計空氣阻力與旋轉）是教學用的簡化模擬。

export const NET_CENTER = 0.864; // 球網中間高 86.4 公分
export const NET_SIDE = 0.914;   // 邊線處高 91.4 公分
export const KITCHEN = 2.13;     // 非截擊區深 2.13 公尺
export const HALF = 6.705;       // 半場長（全長 13.41）
export const HALF_W = 3.05;      // 半場寬（全寬 6.10）
export const G = 9.81;
// 規則書：從 198 公分落下要彈到 76～86 公分 → 垂直恢復係數約 0.62～0.66
export const BOUNCE = 0.64;
export const SKID = 0.75;
export const ME_Z = -2.0;        // 你的擊球點：站在廚房線後，球拍在身前
export const OPP_Z = 2.0;
export const OPPONENTS_X = [-1.45, 1.45];
export const ME_X = 1.45;        // 你站右半場，搭檔在左

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;

/** 球網在 x 處的高度：中間低、邊線高。 */
export const netHeight = (x) => NET_CENTER + (NET_SIDE - NET_CENTER) * clamp(Math.abs(x) / HALF_W, 0, 1) ** 2;

/** 一個可重現的亂數產生器（測試用固定種子）。 */
export function rng(seed = Date.now()) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

/**
 * 解一條拋物線：從 p0 出發、過網時高出網子 clear 公尺、經過 (xL, yL, zL)（yL = 0 就是落點）。
 * 只受重力，所以和 fly() 的路線一致。回傳初速 {vx, vy, vz}；解不出來回傳 null。
 */
export function solveArc(p0, clear, xL, zL, yL = 0) {
  const { x: x0, y: h0, z: z0 } = p0;
  if (Math.sign(zL) === Math.sign(z0) || z0 === 0) return null;
  const tNet = (0 - z0) / (zL - z0);
  const xNet = x0 + (xL - x0) * tNet;
  const c = netHeight(xNet) + clear;
  // y = a z^2 + b z + c，過 (z0,h0)、(0,c)、(zL,yL)
  const det = z0 * z0 * zL - zL * zL * z0;
  const a = ((h0 - c) * zL - (yL - c) * z0) / det;
  const b = (z0 * z0 * (yL - c) - zL * zL * (h0 - c)) / det;
  if (!(a < 0)) return null;
  const vzAbs = Math.sqrt(-G / (2 * a));
  const vz = Math.sign(zL - z0) * vzAbs;
  const vy = (2 * a * z0 + b) * vz;
  const vx = ((xL - x0) / (zL - z0)) * vz;
  return { vx, vy, vz };
}

const DT = 1 / 240;

/**
 * 模擬一顆球直到對面接到、掛網、出界或彈第二次。
 * contactZ：對面擊球點；球落地彈起後掉到很低、還沒到擊球點，對面會上前接（落地後進廚房接球是合法的）。
 */
export function fly(p0, v, contactZ, { keepPoints = true } = {}) {
  let { x, y, z } = p0;
  let { vx, vy, vz } = v;
  const dir = Math.sign(vz) || 1;
  const points = keepPoints ? [{ x, y, z, t: 0 }] : null;
  let t = 0, bounces = 0, land = null, net = false, out = false, crossed = false;
  let reach = null;
  let after = 0;
  for (let i = 0; i < 240 * 6; i++) {
    const pz = z, py = y, px = x;
    vy -= G * DT;
    x += vx * DT; y += vy * DT; z += vz * DT; t += DT;
    if (!crossed && Math.sign(z) === dir && Math.sign(pz) !== dir) {
      crossed = true;
      const k = (0 - pz) / (z - pz);
      const yN = py + (y - py) * k, xN = px + (x - px) * k;
      if (yN < netHeight(xN) && Math.abs(xN) < HALF_W + 0.3) {
        net = true; x = xN; y = Math.max(0, yN); z = 0;
        points?.push({ x, y, z, t, net: true });
        break;
      }
    }
    if (y <= 0) {
      const k = py / (py - y);
      x = px + (x - px) * k; z = pz + (z - pz) * k; y = 0;
      bounces++;
      if (bounces === 1) {
        land = { x, z, t };
        if (dir * z < 0) { net = true; points?.push({ x, y, z, t, bounce: true }); break; }
        if (!reach && (dir * z > HALF || Math.abs(x) > HALF_W)) out = true;
      }
      vy = -vy * BOUNCE; vx *= SKID; vz *= SKID;
      points?.push({ x, y, z, t, bounce: true });
      if (bounces >= 2 && (!reach || out)) break;
      continue;
    }
    if (!reach && !out) {
      const atLine = dir * z >= dir * contactZ;
      const stepIn = bounces === 1 && vy < 0 && y < 0.38 && dir * z > 0.5;
      if (atLine || stepIn) reach = { x, y, z, vx, vy, vz, t, bounced: bounces > 0, stepIn: !atLine };
    }
    points?.push({ x, y, z, t });
    if (reach || out) { after += DT; if (after > 0.6) break; }
  }
  return { points, net, out, land, bounces, reach, t };
}

/** 對手可以等球彈到最高點再打，所以「到對手面前的高度」取經過時和之後還會彈多高的大者。 */
export function arrivalHeight(reach) {
  if (!reach) return 0.15;
  return reach.vy > 0 ? reach.y + (reach.vy * reach.vy) / (2 * G) : reach.y;
}

/** 擊球時機：放開的時間減掉球到擊球點的時間（秒）→ 等級。 */
export function timingGrade(dt, level) {
  const a = Math.abs(dt);
  const w = level.window;
  if (a <= w * 0.35) return 'perfect';
  if (a <= w * 0.7) return 'good';
  if (a <= w) return 'ok';
  return dt < 0 ? 'early' : 'late';
}

/** 落點區域：左右（外側、中間、兩人各自那半）＋深淺。用來判斷是不是一直打同一點。 */
export function zoneOf(x, z) {
  const ax = Math.abs(x);
  const lat = ax < 0.55 ? 'middle' : ax > 2.1 ? 'wide' : x < 0 ? 'left' : 'right';
  const d = Math.abs(z);
  const depth = d < 0.9 ? 'short' : d <= KITCHEN ? 'kitchen' : 'deep';
  return `${lat}-${depth}`;
}

export const LEVELS = [
  {
    id: 1, name: '穩住', goal: '打出 6 顆好 dink',
    intro: '對手會餵你穩定的 dink。手指按住瞄準對手廚房裡的落點，等球飛到面前、黃圈縮到最小時放開。',
    mode: 'count', target: 6, lives: 3, attackH: Infinity, window: 0.26, speed: 0.8,
    popup: 0, err: 0, predict: false, hint: true,
  },
  {
    id: 2, name: '等那顆高球', goal: '先拿 3 分',
    intro: '對手偶爾會把球撈高，畫面會變慢。低球繼續 dink；高過網子的球，手指往前快速一刷就是殺球。',
    mode: 'race', target: 3, attackH: 1.3, window: 0.22, speed: 0.9,
    popup: 0.25, err: 0.06, predict: false, hint: true, block: 0.15, counter: 0.7,
  },
  {
    id: 3, name: '別讓對手猜到', goal: '先拿 3 分',
    intro: '對手會記住你的落點，同一區連打三顆，他就等在那裡。外側、中間、腳邊換著打；打中間常讓兩人搶球。',
    mode: 'race', target: 3, attackH: 1.12, window: 0.2, speed: 1,
    popup: 0.16, err: 0.05, predict: true, hint: false, block: 0.3, counter: 0.8,
  },
  {
    id: 4, name: '廚房線決戰', goal: '先拿 5 分',
    intro: '強隊對手：球更快、時機更窄，稍微高一點就被殺。耐心等機會。',
    mode: 'race', target: 5, attackH: 1.0, window: 0.17, speed: 1.12,
    popup: 0.12, err: 0.035, predict: true, hint: false, block: 0.4, counter: 0.85,
  },
];

export function starsFor(level, s) {
  if (!s.cleared) return 0;
  if (level.mode === 'count') return s.lives;
  if (level.target === 3) return s.them === 0 ? 3 : s.them === 1 ? 2 : 1;
  return s.them <= 1 ? 3 : s.them <= 3 ? 2 : 1;
}

// 時機 → 過網高度（公尺）。抓得準就能貼網過；太早球就浮起來，太晚就掛網。
export const CLEAR = {
  perfect: [0.07, 0.16],
  good: [0.16, 0.3],
  ok: [-0.1, 0.55],
  early: [0.45, 0.75],
  late: [-0.35, -0.05],
};

/** 你的 dink：從擊球點打向你瞄準的落點。aim：{x,z}（對面地面）；grade：timingGrade 的結果。 */
export function myDink(contact, aim, grade, rand) {
  const [lo, hi] = CLEAR[grade] || CLEAR.ok;
  let clear = lerp(lo, hi, rand());
  if (contact.y < 0.3 && clear > 0) clear += 0.06; // 從很低的地方往上撈
  // 太早出手，拍面還沒準備好，球會飛深
  const zL = clamp(aim.z + (grade === 'early' ? lerp(1.4, 2.2, rand()) : 0), 0.25, 8);
  let v = solveArc(contact, clear, aim.x, zL);
  let tries = 0;
  while (!v && tries++ < 10) { clear += 0.1; v = solveArc(contact, clear, aim.x, zL); }
  return v || { vx: 0, vy: 3, vz: 4 };
}

/** 你的加速攻擊：又快又平地打向瞄準點附近對手的腳。從比網子低的地方加速，球一定得往上走才過得了網。 */
export function mySmash(contact, aim) {
  const target = { x: aim.x, y: 0.2, z: clamp(aim.z, 1.2, 4) };
  const dx = target.x - contact.x, dz = target.z - contact.z;
  const speed = 13;
  const t = Math.hypot(dx, dz) / speed;
  let vy = (target.y - contact.y + 0.5 * G * t * t) / t;
  const tNet = (0 - contact.z) / (dz / t);
  const yNet = contact.y + vy * tNet - 0.5 * G * tNet * tNet;
  const need = netHeight(contact.x + (dx / t) * tNet) + 0.05;
  if (yNet < need) vy += (need - yNet) / tNet;
  return { vx: dx / t, vy, vz: dz / t };
}

/** 球到你面前時是不是高過網子（可以攻擊）。 */
export const attackable = (c) => c.y > netHeight(c.x) + 0.04;

/**
 * 判斷你這一球。kind：'dink' 或 'smash'。
 *  net / out / attacked（太高被殺）/ countered（低球硬打被反擊）→ 你失分
 *  winner（攻擊得分）、blocked（攻擊被擋回，繼續）
 *  high（過網但偏高，第 1 關不扣分）、good / great（好 dink）
 */
export function judge(level, contact, flight, kind, aim, rand) {
  if (flight.net) return { result: 'net' };
  if (flight.out) return { result: 'out' };
  const zone = zoneOf(aim.x, aim.z);
  const middle = Math.abs(aim.x) < 0.55;
  if (!flight.reach) return { result: 'great', h: 0.12, zone, scoop: true, middle };
  const h = arrivalHeight(flight.reach);
  if (kind === 'smash') {
    if (!attackable(contact)) {
      if (rand() < (level.counter ?? 0)) return { result: 'countered', h, zone };
      return { result: 'blocked', h: 0.75, zone };
    }
    if (rand() >= (level.block ?? 0)) return { result: 'winner', h, zone };
    return { result: 'blocked', h: 0.7, zone };
  }
  if (h > level.attackH) return { result: 'attacked', h, zone };
  if (h > NET_CENTER) return { result: 'high', h, zone, middle };
  const feet = flight.reach.bounced && Math.abs(flight.land?.z ?? 0) > 1.45;
  const great = flight.reach.bounced && h < 0.45;
  return { result: great ? 'great' : 'good', h, zone, feet, middle };
}

/** 哪位對手接：左半邊是 0 號，右半邊是 1 號。 */
export const whoTakes = (x) => (x < 0 ? 0 : 1);

/**
 * 對手怎麼回球。last：你上一球到對手面前的狀態 { h, x, z, middle, feet, scoop }；history：你最近的落點區域。
 * 回傳 { kind, from:{x,y,z}, v:{vx,vy,vz} }，kind 是 error（掛網）、popup（撈高）、dink、press（預判後壓過來）。
 */
export function opponentReturn(level, last, history, rand, { feed = false } = {}) {
  const from = {
    x: clamp(last?.x ?? OPPONENTS_X[0], -HALF_W, HALF_W),
    y: clamp(last ? last.h : 0.55, 0.2, 1.1),
    z: clamp(last?.z ?? OPP_Z, 0.6, OPP_Z),
  };
  const quality = last ? clamp(1 - last.h / NET_CENTER, 0, 1) : 0.3;
  const recent = history.slice(-3);
  const predicted = !feed && level.predict && recent.length === 3 && recent.every((z) => z === recent[0]);
  let kind = 'dink';
  if (predicted) kind = 'press';
  else if (!feed) {
    const bonus = (last?.scoop ? 0.1 : 0) + (last?.middle ? 0.08 : 0) + (last?.feet ? 0.05 : 0);
    const pErr = level.err ? level.err + 0.14 * quality ** 2 + bonus : 0;
    const pPop = level.popup ? level.popup + 0.22 * quality ** 2 + bonus * 1.5 : 0;
    const r = rand();
    if (r < pErr) kind = 'error';
    else if (r < pErr + pPop) kind = 'popup';
  }
  const xL = lerp(0.2, 2.2, rand());
  let v;
  if (kind === 'error') {
    const t = Math.max(0.18, from.z / 3);
    const yNet = netHeight(from.x) * lerp(0.3, 0.75, rand());
    v = { vx: (xL - from.x) * 0.1, vy: (yNet - from.y + 0.5 * G * t * t) / t, vz: -3 };
  } else if (kind === 'popup') {
    v = solveArc(from, lerp(0.45, 0.75, rand()), lerp(0.7, 2.0, rand()), ME_Z, lerp(1.12, 1.45, rand()));
  } else if (kind === 'press') {
    v = solveArc(from, lerp(0.03, 0.09, rand()), lerp(0.8, 2.2, rand()), -lerp(1.75, 2.05, rand()));
  } else {
    v = solveArc(from, lerp(0.12, 0.32, rand()), xL, -lerp(0.9, 1.95, rand()));
  }
  let tries = 0;
  while (!v && tries++ < 10) v = solveArc(from, 0.3 + tries * 0.1, xL, -1.4);
  return { kind, from, v, predicted };
}
