// 廚房線 dink 對決（public/dink-lab/engine.js）的規則與球路測試。
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../public/dink-lab/engine.js';

test('網高、球場與廚房尺寸跟站上規則文章一致', () => {
  assert.equal(E.NET_CENTER, 0.864);
  assert.equal(E.NET_SIDE, 0.914);
  assert.equal(E.KITCHEN, 2.13);
  assert.equal(+(E.HALF * 2).toFixed(2), 13.41);
  assert.equal(+(E.HALF_W * 2).toFixed(2), 6.1);
  assert.equal(E.netHeight(0), E.NET_CENTER);
  assert.equal(E.netHeight(E.HALF_W), E.NET_SIDE);
});

test('球從 198 公分落下，彈起高度在規則書的 76～86 公分內', () => {
  const f = E.fly({ x: 0, y: 1.98, z: 1 }, { vx: 0, vy: 0, vz: 1e-4 }, 99);
  let bounced = false, peak = 0;
  for (const p of f.points) {
    if (p.bounce) bounced = true;
    else if (bounced) peak = Math.max(peak, p.y);
  }
  assert.ok(peak >= 0.76 && peak <= 0.86, `彈起 ${peak}`);
});

// 收集對手各種回球，讓下面的測試共用
function returns(level, n, seed) {
  const rand = E.rng(seed);
  const out = [];
  for (let i = 0; i < n; i++) {
    const last = { h: 0.15 + rand() * 0.8, x: (rand() - 0.5) * 5, z: 1 + rand(), middle: rand() < 0.2, feet: rand() < 0.3, scoop: rand() < 0.1 };
    const zones = rand() < 0.3 ? ['left-kitchen', 'left-kitchen', 'left-kitchen'] : [];
    const r = E.opponentReturn(level, last, zones, rand);
    out.push({ r, f: E.fly(r.from, r.v, E.ME_Z) });
  }
  return out;
}

test('對手的回球：正常球都會過網、不出界、你接得到；失誤球過不了網', () => {
  for (const level of E.LEVELS) {
    for (const { r, f } of returns(level, 300, 7 + level.id)) {
      if (r.kind === 'error') { assert.ok(f.net, '失誤球應該掛網'); continue; }
      assert.ok(!f.net && !f.out && f.reach, `${r.kind} 掛網、出界或接不到`);
      if (r.kind === 'popup') assert.ok(E.attackable(f.reach), `撈高球應該高過網子，實際 ${f.reach.y}`);
      else assert.ok(f.reach.y < E.netHeight(f.reach.x), `dink 到你面前應該低於網子，實際 ${f.reach.y}`);
    }
  }
});

function myShots(level, grade, seed) {
  const rand = E.rng(seed);
  const counts = {};
  for (const { r, f } of returns(level, 200, seed)) {
    if (r.kind === 'error' || r.kind === 'popup') continue;
    const aim = { x: -2.4 + rand() * 4.8, z: 1.1 + rand() * 1.0 };
    const v = E.myDink(f.reach, aim, grade, rand);
    const g = E.fly(f.reach, v, E.OPP_Z);
    const j = E.judge(level, f.reach, g, 'dink', aim, rand);
    counts[j.result] = (counts[j.result] || 0) + 1;
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return { counts, total, share: (...ks) => ks.reduce((a, k) => a + (counts[k] || 0), 0) / total };
}

test('時機抓準、瞄對手廚房：幾乎都是好 dink', () => {
  const L = E.LEVELS[3];
  for (const g of ['perfect', 'good']) {
    const r = myShots(L, g, 11);
    assert.ok(r.share('good', 'great') >= 0.95, `${g}：${JSON.stringify(r.counts)}`);
  }
});

test('太晚出手會掛網；太早出手球飛深，強隊多半會殺', () => {
  const L = E.LEVELS[3];
  assert.equal(myShots(L, 'late', 12).share('net'), 1);
  const early = myShots(L, 'early', 13);
  assert.ok(early.share('attacked', 'high', 'out') >= 0.8, JSON.stringify(early.counts));
});

test('殺球：高球往下打會得分；比網子低的球硬打會被反擊', () => {
  const L = E.LEVELS[1];
  const high = { x: 1.2, y: 1.3, z: E.ME_Z };
  const low = { x: 1.2, y: 0.4, z: E.ME_Z };
  const aim = { x: -1.4, z: 2.2 };
  const fh = E.fly(high, E.mySmash(high, aim), E.OPP_Z);
  assert.ok(!fh.net && !fh.out, '高球殺球應該過網、在界內');
  assert.equal(E.judge(L, high, fh, 'smash', aim, () => 0.99).result, 'winner');
  const fl = E.fly(low, E.mySmash(low, aim), E.OPP_Z);
  assert.ok(fl.net || fl.out || E.judge(L, low, fl, 'smash', aim, () => 0.1).result === 'countered');
  if (fl.reach) assert.ok(E.arrivalHeight(fl.reach) > E.NET_CENTER, '低球硬打過網時應該偏高');
});

test('同一區連打三顆，會預判的對手就壓過來；第 1、2 關不會', () => {
  const rand = E.rng(3);
  const zones = ['middle-kitchen', 'middle-kitchen', 'middle-kitchen'];
  assert.equal(E.opponentReturn(E.LEVELS[2], { h: 0.4 }, zones, rand).kind, 'press');
  assert.notEqual(E.opponentReturn(E.LEVELS[2], { h: 0.4 }, ['middle-kitchen', 'left-kitchen', 'middle-kitchen'], rand).kind, 'press');
  assert.notEqual(E.opponentReturn(E.LEVELS[1], { h: 0.4 }, zones, rand).kind, 'press');
});

test('落點區域與擊球時機分級', () => {
  assert.equal(E.zoneOf(0.2, 1.8), 'middle-kitchen');
  assert.equal(E.zoneOf(-2.5, 0.5), 'wide-short');
  assert.equal(E.zoneOf(1.2, 3), 'right-deep');
  const L = E.LEVELS[0];
  assert.equal(E.timingGrade(0, L), 'perfect');
  assert.equal(E.timingGrade(-L.window * 0.6, L), 'good');
  assert.equal(E.timingGrade(L.window * 0.9, L), 'ok');
  assert.equal(E.timingGrade(-L.window * 1.5, L), 'early');
  assert.equal(E.timingGrade(L.window * 1.5, L), 'late');
});

test('星星：第 1 關看剩幾次機會，搶分關卡看失幾分', () => {
  assert.equal(E.starsFor(E.LEVELS[0], { cleared: true, lives: 2 }), 2);
  assert.equal(E.starsFor(E.LEVELS[1], { cleared: true, them: 0 }), 3);
  assert.equal(E.starsFor(E.LEVELS[1], { cleared: true, them: 2 }), 1);
  assert.equal(E.starsFor(E.LEVELS[3], { cleared: true, them: 3 }), 2);
  assert.equal(E.starsFor(E.LEVELS[3], { cleared: false, them: 5 }), 0);
});
