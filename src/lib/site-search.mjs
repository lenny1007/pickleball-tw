/** @type {Record<string, string[]>} */
const articleKeywords = {
  'how-to-choose-paddle': ['挑球拍', '挑拍', '選球拍', '新手球拍', '碳纖維球拍', '玻璃纖維球拍'],
  'first-time-pickleball': ['新手', '新手入門', '第一次打', '入門'],
  'pickleball-scoring': ['雙打計分', '雙打報分', '怎麼計分', '怎麼算分', '比分', '計分規則'],
  'pickleball-serve': ['發球規則', '發球方式', '怎麼發球'],
  'where-to-play-taiwan': ['球場', '找球場', '哪裡打', '哪裡可以打', '全台球場'],
  'where-to-play-taipei': ['台北球場', '台北場地'],
  'where-to-play-taichung': ['台中球場', '台中場地'],
  'where-to-play-kaohsiung': ['高雄球場', '高雄場地'],
  'non-volley-zone': ['非截擊區可以踩線', '廚房區可以踩線', '非截擊區踩線', '廚房區踩線', 'nvz'],
  'pickleball-court-size': ['球場尺寸', '球場大小', '場地大小'],
  'pickleball-dink': ['dink 小球', '網前小球'],
  'pickleball-rules': ['兩次落地', 'two bounce rule'],
};

/** @param {string} text */
function normalize(text) {
  return text.normalize('NFKC').toLowerCase().replace(/臺/g, '台')
    .replace(/(\p{Script=Han})([a-z0-9])/gu, '$1 $2')
    .replace(/([a-z0-9])(\p{Script=Han})/gu, '$1 $2')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
}

/**
 * @param {string} query
 * @param {{id: string, title: string, description: string}} article
 */
export function articleScore(query, article) {
  const phrase = normalize(query).replace(/^匹克球(?!拍)(?=.{2})/u, '').replace(/嗎$/, '').trim();
  if (!phrase) return 0;

  const terms = phrase.split(' ');
  const title = normalize(article.title);
  const description = normalize(article.description);
  const keywords = Object.hasOwn(articleKeywords, article.id) ? articleKeywords[article.id] : [];
  const fields = [title, description, ...keywords];
  if (!terms.every((term) => fields.some((field) => field.includes(term)))) return 0;

  let score = 1;
  if (title.includes(phrase)) score += 12;
  if (title.replace(/^匹克球/, '').startsWith(phrase)) score += 5;
  if (description.includes(phrase)) score += 4;
  // 人工標示的同義詞完全符合時，優先於同時在標題和摘要提到該詞的文章。
  if (keywords.includes(phrase)) score += 24;
  return score;
}

/** @param {string} query @param {string} text */
export function searchTextMatches(query, text) {
  const phrase = normalize(query);
  if (!phrase) return false;
  const field = normalize(text);
  return phrase.split(' ').every((term) => field.includes(term));
}
