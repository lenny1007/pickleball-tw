// 廚房線 dink 對決：球路與對手的規則。純函式，瀏覽器和 node 測試共用。
// 座標：側面看球場，x 往右（對手方向）為正、網子在 x = 0；y 是離地高度。單位公尺、秒。
// 網高與非截擊區尺寸照 USA Pickleball 規則書；彈跳用規則書的球彈性範圍估算；
// 其餘（球速、對手失誤率、不計空氣阻力與旋轉）是教學用的簡化模擬。

export const NET_H = 0.864;      // 球網中間高 86.4 公分
export const KITCHEN = 2.13;     // 非截擊區深 2.13 公尺
export const HALF = 6.705;       // 半場長 6.705 公尺（全長 13.41）
export const G = 9.81;
// 規則書：從 198 公分落下要彈到 76～86 公分 → 垂直恢復係數約 0.62～0.66
export const BOUNCE = 0.64;
export const SKID = 0.75;        // 落地後保留的水平速度（簡化）
export const PLAYER_X = -2.0;    // 我方擊球點：站在廚房線後，球拍在身前
export const OPP_X = 2.0;        // 對手擊球點
export const HARD = 8;           // 出手速度超過這個就算加速攻擊（公尺／秒）
// 加速：又快又平（往上挑得很高的球再快也不算）
export const isHard = (speed, angleDeg) => speed >= HARD && angleDeg <= 35;
export const SPEED_MIN = 2.5;
export const SPEED_MAX = 14;
export const ANGLE_MIN = -40;
export const ANGLE_MAX = 75;

const DT = 1 / 240;

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// 拖拉長度比例（0～1）換成出手速度：短距離細，dink 大約落在 0.3～0.45。
export const powerToSpeed = (t) => SPEED_MIN + (SPEED_MAX - SPEED_MIN) * clamp(t, 0, 1) ** 1.6;
export const speedToPower = (v) => ((clamp(v, SPEED_MIN, SPEED_MAX) - SPEED_MIN) / (SPEED_MAX - SPEED_MIN)) ** (1 / 1.6);

export function launch(angleDeg, speed, dir = 1) {
  const a = (clamp(angleDeg, ANGLE_MIN, ANGLE_MAX) * Math.PI) / 180;
  return { vx: dir * speed * Math.cos(a), vy: speed * Math.sin(a) };
}

/**
 * 模擬一顆球，直到在對面落地出界、第二次落地，或飛過對面擊球點夠遠。
 * dir = 1 往對手飛，-1 往我方飛。contactX 是對面擊球點，記下球經過那裡的高度。
 */
export function fly(x, y, vx, vy, contactX, { keepPoints = true } = {}) {
  const dir = Math.sign(vx) || 1;
  const points = keepPoints ? [{ x, y, t: 0 }] : null;
  let t = 0;
  let bounces = 0;
  let landX = null;
  let net = false;
  let crossNet = false;
  let reach = null;   // 經過擊球點時的狀態
  let out = false;
  for (let i = 0; i < 240 * 6; i++) {
    const px = x, py = y;
    vy -= G * DT;
    x += vx * DT;
    y += vy * DT;
    t += DT;
    if (!crossNet && Math.sign(x) === dir && Math.sign(px) !== dir) {
      crossNet = true;
      const k = (0 - px) / (x - px);
      const yNet = py + (y - py) * k;
      if (yNet < NET_H) {
        net = true;
        x = 0; y = Math.max(0, yNet);
        if (points) points.push({ x, y, t });
        break;
      }
    }
    if (y <= 0) {
      const k = py / (py - y);
      const lx = px + (x - px) * k;
      bounces += 1;
      if (bounces === 1) {
        landX = lx;
        if (dir * lx > HALF) { out = true; x = lx; y = 0; if (points) points.push({ x, y, t }); break; }
        if (dir * lx < 0) { net = true; x = lx; y = 0; if (points) points.push({ x, y, t }); break; }
      }
      x = lx; y = 0;
      vy = -vy * BOUNCE;
      vx *= SKID;
      if (bounces >= 2) { if (points) points.push({ x, y, t }); break; }
    }
    if (!reach && dir * x >= dir * contactX) {
      reach = { x, y, vx, vy, t, bounced: bounces > 0 };
    }
    if (points) points.push({ x, y, t });
    if (reach && (bounces > 0 || dir * x > HALF + 1)) {
      // 已經到擊球點：再多算一小段讓畫面看得到球飛過去，然後停。
      if (t - reach.t > 0.25) break;
    }
  }
  return { points, net, out, landX, bounces, reach, t };
}

/** 對手（或我方）在 contact 點前、球第一次落地後下墜到很低時就會上前接：回傳應該停下來擊球的那一刻。 */
export function contactMoment(flight, contactX) {
  const dir = Math.sign(contactX);
  if (flight.net || flight.out) return null;
  const pts = flight.points;
  let bounceAt = -1;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i], q = pts[i - 1];
    if (dir * p.x >= dir * contactX) return { ...p, index: i, bounced: bounceAt >= 0 };
    if (bounceAt < 0 && p.y === 0 && q.y > 0) { bounceAt = i; continue; }
    // 短球：彈起過了最高點、快掉下去了，就上前接（落地後進廚房接球是合法的）
    if (bounceAt >= 0 && i > bounceAt + 2 && p.y < q.y && p.y < 0.4) {
      return { ...p, index: i, bounced: true, stepIn: true };
    }
  }
  return null;
}

/** 落點區域：用來判斷是不是一直打同一點。 */
export function zoneOf(flight, contactX) {
  if (!flight.reach || !flight.reach.bounced) return 'air';
  const d = Math.abs(flight.landX);
  if (d < 0.75) return 'short';
  if (d < 1.5) return 'mid';
  if (d <= KITCHEN) return 'feet';
  return 'deep';
}

export const LEVELS = [
  {
    id: 1, name: '穩住', goal: '打出 6 顆好 dink',
    intro: '對手會餵你穩定的 dink。把球回到對手的廚房，讓球到他面前時低於網子。',
    mode: 'count', target: 6, lives: 3, attackH: Infinity, preview: 0.55,
    popup: 0, err: 0, predict: false, hintAttack: true,
  },
  {
    id: 2, name: '等那顆高球', goal: '先拿 3 分',
    intro: '對手偶爾會把球撈高。低球繼續 dink，高過網子的球才往下打。',
    mode: 'race', target: 3, attackH: 1.3, preview: 0.4,
    popup: 0.25, err: 0.07, predict: false, hintAttack: true, block: 0.15, counter: 0.6,
  },
  {
    id: 3, name: '別讓對手猜到', goal: '先拿 3 分',
    intro: '對手會記住你的落點。同一區連打三顆，他就等在那裡。近網、中間、腳邊換著打。',
    mode: 'race', target: 3, attackH: 1.1, preview: 0.3,
    popup: 0.15, err: 0.04, predict: true, hintAttack: false, block: 0.3, counter: 0.75,
  },
  {
    id: 4, name: '廚房線決戰', goal: '先拿 5 分',
    intro: '強隊對手：稍微高一點就被殺，球路提示也更短。耐心等機會。',
    mode: 'race', target: 5, attackH: 1.0, preview: 0.2,
    popup: 0.12, err: 0.03, predict: true, hintAttack: false, block: 0.4, counter: 0.85,
  },
];

export function starsFor(level, s) {
  if (level.mode === 'count') return s.cleared ? s.lives : 0;
  if (!s.cleared) return 0;
  const lost = s.them;
  if (level.target === 3) return lost === 0 ? 3 : lost === 1 ? 2 : 1;
  return lost <= 1 ? 3 : lost <= 3 ? 2 : 1;
}

/**
 * 解一條拋物線：從 (x0, h0) 出發，過網時高出網子 clear 公尺，落在 xL。回傳出手速度。
 * 不計空氣阻力，所以和 fly() 的路線一致。
 */
export function solveShot(x0, h0, clear, x2, y2 = 0) {
  // y = a x^2 + b x + c，過三點 (x0,h0)、(0,NET_H+clear)、(x2,y2)
  const c = NET_H + clear;
  const det = x0 * x0 * x2 - x2 * x2 * x0;
  const a = ((h0 - c) * x2 - (y2 - c) * x0) / det;
  const b = (x0 * x0 * (y2 - c) - x2 * x2 * (h0 - c)) / det;
  if (!(a < 0)) return null;
  const vxAbs = Math.sqrt(-G / (2 * a));
  const vx = Math.sign(x2 - x0) * vxAbs;
  const slope = 2 * a * x0 + b;
  return { vx, vy: slope * vx };
}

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

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * 對手怎麼回球。
 * last：你上一顆到對手面前的狀態 { h, zone, scoop }；history：你最近的落點區域。
 * 回傳 { kind, x0, h0, vx, vy, note }，kind 是 error（對手失誤）、popup（撈高）、dink、press（預判後壓過來）。
 */
export function opponentReturn(level, last, history, rand) {
  const h0 = clamp(last ? last.h : 0.55, 0.2, 1.1);
  const x0 = last && last.x != null ? last.x : OPP_X;
  const quality = last ? clamp(1 - last.h / NET_H, 0, 1) : 0.3; // 越低越難接
  const recent = history.slice(-3);
  const predicted = level.predict && recent.length === 3 && recent.every((z) => z === recent[0]);
  let kind = 'dink';
  if (predicted) kind = 'press';
  else {
    const scoop = last && last.scoop ? 0.12 : 0;
    const pErr = level.err ? level.err + 0.16 * quality ** 2 + scoop : 0;
    const pPop = level.popup ? level.popup + 0.25 * quality ** 2 + scoop * 2 : 0;
    const r = rand();
    if (r < pErr) kind = 'error';
    else if (r < pErr + pPop) kind = 'popup';
  }
  let clear, xL, yL = 0;
  if (kind === 'error') { clear = -lerp(0.08, 0.3, rand()); xL = -0.6; }
  else if (kind === 'popup') { clear = lerp(0.45, 0.75, rand()); xL = PLAYER_X; yL = lerp(1.1, 1.45, rand()); }
  else if (kind === 'press') { clear = lerp(0.04, 0.1, rand()); xL = -lerp(1.7, 2.05, rand()); }
  else { clear = lerp(0.12, 0.32, rand()); xL = -lerp(0.9, 1.95, rand()); }
  let shot;
  if (kind === 'error') {
    // 掛網：球打到網子中下段
    const t = Math.max(0.15, x0 / 3);
    const yNet = NET_H * lerp(0.3, 0.75, rand());
    shot = { vx: -3, vy: (yNet - h0 + 0.5 * G * t * t) / t };
  } else {
    shot = solveShot(x0, h0, clear, xL, yL);
    let tries = 0;
    while (!shot && tries++ < 8) { clear += 0.08; shot = solveShot(x0, h0, clear, xL, yL); }
    if (!shot) shot = { vx: -4, vy: 2.5 };
  }
  return { kind, x0, h0, ...shot, predicted };
}

/**
 * 判斷你這一球的結果。
 * contactH：你擊球時球的高度；speed：出手速度；flight：fly() 的結果。
 * 回傳 { result, h, zone, ... }：
 *  net / out / attacked / countered（硬打低球被反擊）→ 你失分
 *  winner（攻擊得分）
 *  high（過網但偏高，第 1 關不扣分）
 *  good / great（好 dink）
 */
export function judge(level, contactH, speed, flight, rand, angle = 0) {
  if (flight.net) return { result: 'net' };
  if (flight.out) return { result: 'out' };
  const reach = flight.reach;
  const zone = zoneOf(flight, OPP_X);
  const hard = isHard(speed, angle);
  if (!reach) {
    // 球在對手的廚房裡彈兩次：超短 dink，對手衝進廚房才撈得到
    return { result: 'great', h: 0.15, zone: 'short', scoop: true, x: Math.max(0.6, flight.landX ?? 0.6) };
  }
  // 對手可以等球彈到最高點再打，所以看「經過擊球點時的高度」和「之後還會彈多高」取大的
  const h = reach.vy > 0 ? reach.y + (reach.vy * reach.vy) / (2 * G) : reach.y;
  const attackable = contactH > NET_H + 0.04;
  if (hard) {
    if (!attackable) {
      if (rand() < (level.counter ?? 0)) return { result: 'countered', h, zone };
    } else if (h <= level.attackH || level.attackH === Infinity) {
      if (rand() >= (level.block ?? 0)) return { result: 'winner', h, zone };
      return { result: 'blocked', h: Math.min(h, 0.7), zone };
    }
  }
  if (h > level.attackH) return { result: 'attacked', h, zone };
  if (h > NET_H) return { result: 'high', h, zone };
  const great = reach.bounced && h < 0.45;
  return { result: great ? 'great' : 'good', h, zone, scoop: great && h < 0.3 };
}
