import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { items, refs } = JSON.parse(readFileSync(new URL('../src/data/diagnosis.json', import.meta.url), 'utf8'));
const cards = JSON.parse(readFileSync(new URL('../src/content/knowledge/cards.json', import.meta.url), 'utf8'));
const cardsById = new Map(cards.map(card => [card.id, card]));
const casesById = new Map(items.map(item => [item.id, item]));

test('球友診斷有 10 個情境、90 個答案組合及 40 個練習與觀察結果', () => {
  assert.equal(items.length, 10);
  assert.equal(casesById.size, items.length);

  let routeCount = 0;
  let tipCount = 0;
  for (const item of items) {
    assert.equal(item.qs.length, 2, item.id);
    assert.ok(item.qs.every(({ options }) => options.length === 2), item.id);
    assert.equal(item.routes.length, 3, item.id);
    assert.equal(item.tips.length, 4, item.id);
    assert.equal(item.routes[2][2], 3, item.id);

    for (const route of item.routes) {
      assert.equal(route.length, 3, item.id);
      for (const tipIndex of route) {
        assert.ok(Number.isInteger(tipIndex) && item.tips[tipIndex], item.id);
        routeCount++;
      }
    }
    assert.deepEqual(new Set(item.routes.flat()), new Set([0, 1, 2, 3]), item.id);

    for (const tip of item.tips) {
      assert.ok(tip.title && tip.why && tip.check, item.id);
      assert.equal(tip.steps.length, 3, item.id);
      assert.ok(tip.refs.length > 0, item.id);
      tipCount++;
    }
  }
  assert.equal(routeCount, 90);
  assert.equal(tipCount, 40);
});

test('47 個實際使用的引用皆對照站上知識卡，涵蓋 25 部影片', () => {
  const usedRefs = new Set(items.flatMap(({ tips }) => tips.flatMap(tip => tip.refs)));
  assert.equal(usedRefs.size, 47);
  assert.deepEqual(usedRefs, new Set(Object.keys(refs)));

  const videoIds = new Set();
  for (const [id, ref] of Object.entries(refs)) {
    const card = cardsById.get(id);
    assert.ok(card, id);
    assert.match(card.source_video_id, /^[\w-]{11}$/, id);
    assert.ok(card.source_channel && card.source_title, id);
    videoIds.add(card.source_video_id);

    assert.deepEqual(Object.keys(ref).sort(), ['extra', 'label', 'quote', 'time'], id);
    assert.ok(Array.isArray(ref.extra), id);
    assert.match(ref.label, /\p{Script=Han}/u, id);
    const wordCount = ref.quote.trim().split(/\s+/).length;
    assert.ok(wordCount >= 6 && wordCount <= 15, id);

    const times = [ref.time, ...ref.extra];
    for (const time of times) assert.match(time, /^\d{2,}:[0-5]\d$/, id);
    assert.equal(new Set(times).size, times.length, id);
  }
  assert.equal(videoIds.size, 25);
});

test('保留試玩版的主要與補充時間錨點', () => {
  assert.equal(refs['cj-zprdhhft8rq-0548'].time, '06:53');
  assert.equal(cardsById.get('cj-zprdhhft8rq-0548').timestamp, '05:48');
  assert.deepEqual(
    Object.entries(refs).filter(([, ref]) => ref.extra.length).map(([id, { time, extra }]) => [id, time, extra]),
    [
      ['bp-pyj2l4uhga0-0126', '01:28', ['03:13']],
      ['cj-fxtdmqmtsji-0229', '02:22', ['03:35']],
    ],
  );
});

test('net/0/0 與 drop/1/1 各指向對應的練習和原片片段', () => {
  const net = casesById.get('net');
  const netTip = net.tips[net.routes[0][0]];
  assert.equal(netTip.title, '退半步把球留在身前');
  assert.deepEqual(netTip.refs, ['cj-zprdhhft8rq-0548', 'tr-ns9jxbcuolw-0219']);
  assert.deepEqual(netTip.refs.map(id => refs[id].time), ['06:53', '03:32']);

  const drop = casesById.get('drop');
  const dropTip = drop.tips[drop.routes[1][1]];
  assert.equal(dropTip.title, '用肩膀帶球拍輕送');
  assert.deepEqual(dropTip.refs, ['bp-2kpmmi7-fnw-0202', 'bp-2kpmmi7-fnw-0616']);
  assert.deepEqual(dropTip.refs.map(id => refs[id].time), ['02:00', '06:55']);
  assert.equal(cardsById.get(dropTip.refs[0]).source_video_id, cardsById.get(dropTip.refs[1]).source_video_id);
});
