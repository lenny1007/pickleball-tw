// 廚房線 dink 對決（public/dink-lab/engine.js）的規則與球路測試。
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../public/dink-lab/engine.js';

const grid = (fn) => {
  for (let a = E.ANGLE_MIN; a <= E.ANGLE_MAX; a += 1) {
    for (let p = 0; p <= 1.0001; p += 0.01) fn(a, p);
  }
};
const shoot = (h0, a, p, x0 = E.PLAYER_X) => {
  const v = E.powerToSpeed(p);
  const { vx, vy } = E.launch(a, v, 1);
  return { v, f: E.fly(x0, h0, vx, vy, E.OPP_X, { keepPoints: false }) };
};

test('網高與廚房尺寸跟站上規則文章一致', () => {
  assert.equal(E.NET_H, 0.864);
  assert.equal(E.KITCHEN, 2.13);
  assert.equal(E.HALF * 2, 13.41);
});

test('球從 198 公分落下，彈起高度在規則書的 76～86 公分內', () => {
  const f = E.fly(0, 1.98, 1e-4, 0, 99);
  let bounced = false, peak = 0;
  for (const p of f.points) {
    if (p.y === 0) bounced = true;
    else if (bounced) peak = Math.max(peak, p.y);
  }
  assert.ok(peak >= 0.76 && peak <= 0.86, `彈起 ${peak}`);
});

test('對手的回球：正常球都會過網、不出界、讓你接得到；失誤球過不了網', () => {
  const rand = E.rng(7);
  for (const level of E.LEVELS) {
    for (let i = 0; i < 300; i++) {
      const last = { h: 0.1 + rand() * 0.9, x: 0.6 + rand() * 1.4, scoop: rand() < 0.1 };
      const zones = rand() < 0.3 ? ['mid', 'mid', 'mid'] : [];
      const r = E.opponentReturn(level, last, zones, rand);
      const f = E.fly(r.x0, r.h0, r.vx, r.vy, E.PLAYER_X);
      if (r.kind === 'error') { assert.ok(f.net, `失誤球應該掛網 ${JSON.stringify(r)}`); continue; }
      assert.ok(!f.net && !f.out, `${r.kind} 掛網或出界 ${JSON.stringify(r)} ${f.net} ${f.out}`);
      const c = E.contactMoment(f, E.PLAYER_X);
      assert.ok(c, `${r.kind} 沒有擊球點`);
      if (r.kind === 'popup') assert.ok(c.y > E.NET_H + 0.04, `撈高球應該高過網子，實際 ${c.y}`);
      if (r.kind === 'dink' || r.kind === 'press') assert.ok(c.y < E.NET_H, `dink 應該低於網子，實際 ${c.y}`);
    }
  }
});

test('不管擊球點多低，都有打得出好 dink 的角度與力道', () => {
  const L = E.LEVELS[0];
  for (const h0 of [0.03, 0.15, 0.3, 0.5, 0.7, 0.85]) {
    let found = 0;
    grid((a, p) => {
      const { v, f } = shoot(h0, a, p);
      const j = E.judge(L, h0, v, f, () => 0.99, a);
      if (j.result === 'good' || j.result === 'great') found++;
    });
    assert.ok(found >= 100, `擊球點 ${h0} 只有 ${found} 種打法是好 dink`);
  }
});

test('比網子低的球硬打：幾乎都掛網、出界或過網太高', () => {
  for (const h0 of [0.1, 0.3, 0.5, 0.7]) {
    let hard = 0, safe = 0;
    grid((a, p) => {
      const { v, f } = shoot(h0, a, p);
      if (!E.isHard(v, a)) return;
      hard++;
      if (f.net || f.out || !f.reach) return;
      const r = f.reach;
      const h = r.vy > 0 ? r.y + (r.vy * r.vy) / (2 * E.G) : r.y;
      if (h <= E.NET_H) safe++;
    });
    assert.ok(safe / hard < 0.05, `從 ${h0} 加速有 ${safe}/${hard} 種打法又快又低`);
  }
});

test('高過網子的球往下打可以得分；第 1 關不會被殺球', () => {
  const L = E.LEVELS[1];
  let winners = 0;
  grid((a, p) => {
    const { v, f } = shoot(1.25, a, p);
    if (E.judge(L, 1.25, v, f, () => 0.99, a).result === 'winner') winners++;
  });
  assert.ok(winners > 20, `只有 ${winners} 種攻擊打法會得分`);
  const { v, f } = shoot(0.5, 70, 0.6);
  const r = E.judge(E.LEVELS[0], 0.5, v, f, () => 0.99, 70).result;
  assert.notEqual(r, 'attacked');
});

test('同一區連打三顆，會預判的對手就壓過來；第 1、2 關不會', () => {
  const rand = E.rng(3);
  const zones = ['feet', 'feet', 'feet'];
  assert.equal(E.opponentReturn(E.LEVELS[2], { h: 0.4 }, zones, rand).kind, 'press');
  assert.notEqual(E.opponentReturn(E.LEVELS[2], { h: 0.4 }, ['feet', 'mid', 'feet'], rand).kind, 'press');
  assert.notEqual(E.opponentReturn(E.LEVELS[1], { h: 0.4 }, zones, rand).kind, 'press');
});

test('星星：第 1 關看剩幾次機會，搶分關卡看失幾分', () => {
  assert.equal(E.starsFor(E.LEVELS[0], { cleared: true, lives: 2 }), 2);
  assert.equal(E.starsFor(E.LEVELS[1], { cleared: true, them: 0 }), 3);
  assert.equal(E.starsFor(E.LEVELS[1], { cleared: true, them: 2 }), 1);
  assert.equal(E.starsFor(E.LEVELS[3], { cleared: true, them: 3 }), 2);
  assert.equal(E.starsFor(E.LEVELS[3], { cleared: false, them: 5 }), 0);
});
