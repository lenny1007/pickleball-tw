import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { articleScore, searchTextMatches } from '../src/lib/site-search.mjs';

const articleDirectory = new URL('../src/content/articles/', import.meta.url);
const articles = readdirSync(articleDirectory)
  .filter((filename) => /\.mdx?$/.test(filename))
  .flatMap((filename) => {
    const frontmatter = readFileSync(new URL(filename, articleDirectory), 'utf8').split(/^---\s*$/m)[1];
    if (/^draft: true\s*$/m.test(frontmatter)) return [];
    return [{
      id: filename.replace(/\.mdx?$/, ''),
      title: /^title: (.+)$/m.exec(frontmatter)[1],
      description: /^description: (.+)$/m.exec(frontmatter)[1],
    }];
  });

const queries = [
  ['雙彈跳', 'pickleball-rules'],
  ['碳纖維球拍', 'how-to-choose-paddle'],
  ['dink 小球', 'pickleball-dink'],
  ['非截擊區可以踩線嗎？', 'non-volley-zone'],
  ['計分', 'pickleball-scoring'],
  ['台北', 'where-to-play-taipei'],
  ['臺北', 'where-to-play-taipei'],
  ['新手', 'first-time-pickleball'],
  ['球場尺寸', 'pickleball-court-size'],
  ['雙打計分', 'pickleball-scoring'],
  ['匹克球怎麼計分？', 'pickleball-scoring'],
  ['發球規則', 'pickleball-serve'],
  ['挑球拍', 'how-to-choose-paddle'],
  ['新手入門', 'first-time-pickleball'],
  ['找球場', 'where-to-play-taiwan'],
  ['臺北球場', 'where-to-play-taipei'],
  ['台中球場', 'where-to-play-taichung'],
  ['高雄球場', 'where-to-play-kaohsiung'],
];

for (const [query, id] of queries) {
  test(`「${query}」優先找到 ${id}`, () => {
    const matches = articles.map((article) => ({ id: article.id, score: articleScore(query, article) }))
      .filter(({ score }) => score > 0).sort((a, b) => b.score - a.score);
    assert.equal(matches[0]?.id, id);
  });
}

test('搜尋忽略字母大小寫與全形差異，所有詞都須吻合', () => {
  assert.equal(searchTextMatches(' ＤＩＮＫ 小球 ', '網前小球（dink）的打法'), true);
  assert.equal(searchTextMatches('dink 球拍', '網前小球（dink）的打法'), false);
});

test('空白和無關搜尋不命中文章', () => {
  for (const article of articles) {
    assert.equal(articleScore(' ', article), 0);
    assert.equal(articleScore('紫色河馬', article), 0);
  }
});

test('雙彈跳只顯示含該詞的技術卡，保留兩個已知範例', () => {
  const cards = JSON.parse(readFileSync(new URL('../src/content/knowledge/cards.json', import.meta.url), 'utf8'));
  const matches = cards.filter(({ title, what, how = [] }) =>
    searchTextMatches('雙彈跳', [title, what, ...how].join(' ')));
  const titles = new Set(matches.map(({ title }) => title));
  assert.ok(titles.has('雙彈跳規則與發球方退守'));
  assert.ok(titles.has('雙彈跳規則運作方式'));
  assert.ok(matches.every(({title, what, how = []}) => [title, what, ...how].some(text => text.includes('雙彈跳'))));
});
