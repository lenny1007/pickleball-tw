import type data from '../data/diagnosis.json';

type Questions = Pick<typeof data.items[number], 'qs' | 'routes'>;
type Screen =
  | { view: 'home' | 'library' }
  | { view: 'question'; id: string; first?: number }
  | { view: 'result'; key: string; answers?: string[] };

const root = document.querySelector<HTMLElement>('#diagnosis')!;
const get = (selector: string) => root.querySelector<HTMLElement>(selector)!;
const all = (selector: string) => root.querySelectorAll<HTMLElement>(selector);
const scene = (id: string) => get(`[data-menu] [data-case="${id}"]`);
const questions = (id: string): Questions => JSON.parse(scene(id).dataset.questions!);
const tip = (key: string) => document.getElementById(key) as HTMLTemplateElement;
const valid = (key: unknown): key is string =>
  typeof key === 'string' && /^tip-[a-z]+-[0-3]$/.test(key) && tip(key) instanceof HTMLTemplateElement;

const storageKey = 'pickleball.diagnosis.bookmarks.v1';
let saved: string[] = [];
let persistent = true;
try {
  const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
  if (Array.isArray(stored)) saved = [...new Set(stored.filter(valid))];
} catch { persistent = false; }

let screen: Screen = { view: 'home' };
function refreshBookmarks() {
  const active = screen.view === 'result' && saved.includes(screen.key);
  get('[data-count]').textContent = saved.length ? String(saved.length) : '';
  get('[data-save]').setAttribute('aria-pressed', String(active));
  get('[data-save] span').textContent = active ? '已收藏' : '收藏練習';
  get('[data-notice]').textContent = persistent ? '' : '瀏覽器無法儲存收藏。這次的變更只會保留到關閉或重新整理此頁。';
}

function showLibrary() {
  const list = get('[data-list]');
  list.replaceChildren();
  for (const key of saved) {
    const row = scene(key.split('-')[1]).cloneNode(true) as HTMLButtonElement;
    const heading = row.querySelector('strong')!;
    row.querySelector('.dx-text span')!.textContent = heading.textContent;
    heading.textContent = tip(key).dataset.title!;
    row.dataset.open = key;
    delete row.dataset.case;
    delete row.dataset.questions;
    row.hidden = false;
    list.append(row);
  }
  get('.dx-empty').hidden = saved.length > 0;
}

function showQuestion(id: string, first?: number) {
  const row = scene(id);
  const index = first === undefined ? 0 : 1;
  const q = questions(id).qs[index];
  get('[data-map]').replaceChildren(row.querySelector('svg')!.cloneNode(true));
  get('[data-zone]').textContent = row.dataset.category!;
  get('[data-name]').textContent = row.querySelector('strong')!.textContent;
  get('[data-number]').textContent = `第 ${index + 1} 題，共 2 題`;
  get('.dx-progress').classList.toggle('second', index === 1);
  get('.dx-question h1').textContent = q.q;
  all('[data-choice] span').forEach((label, i) => { label.textContent = q.options[i] ?? '不確定'; });
}

function render(next: Screen, focus = true) {
  screen = next;
  const { view } = next;
  all('[data-view]').forEach(el => { el.hidden = el.dataset.view !== view; });
  all('[data-breadcrumb]').forEach(el => { el.hidden = view !== 'home'; });
  get('[data-shelf]').hidden = view === 'result' || view === 'library';
  get('[data-save]').hidden = view !== 'result';
  get('[data-back]').hidden = view === 'home';
  const from = history.state?.from;
  let back = '回到情境';
  get('[data-outcome]').replaceChildren();

  if (next.view === 'question') {
    showQuestion(next.id, next.first);
    if (next.first !== undefined) back = '上一題';
    else if (from === 'result') back = '返回練習';
  } else if (next.view === 'result') {
    back = next.answers ? '修改答案' : '我的練習';
    // 只掛載這個結果的影片，其他縮圖留在 inert template。
    get('[data-outcome]').append(tip(next.key).content.cloneNode(true));
    for (const answer of next.answers ?? []) {
      const tag = document.createElement('span');
      tag.textContent = answer;
      get('[data-recap]').append(tag);
    }
  } else if (next.view === 'library') {
    if (from === 'question') back = '繼續回答';
    showLibrary();
  }
  get('[data-back] span').textContent = back;
  refreshBookmarks();
  if (focus) {
    window.scrollTo(0, 0);
    get(`[data-view="${view}"] h1`).focus({ preventScroll: true });
  }
}

// 計算離情境清單有幾步，讓「換個情境」也能退回原來的清單，不重複堆入歷史紀錄。
function depth(): number { return history.state?.diagnosis ? history.state.depth : 0; }
function go(next: Screen) {
  history.pushState({ diagnosis: next, depth: depth() + 1, from: screen.view }, '');
  render(next);
}
window.addEventListener('popstate', event => render(event.state?.diagnosis ?? { view: 'home' }));

function answer(index: number) {
  if (screen.view !== 'question') return;
  const { id, first } = screen;
  if (first === undefined) return go({ view: 'question', id, first: index });
  const { qs, routes } = questions(id);
  go({
    view: 'result', key: `tip-${id}-${routes[first][index]}`,
    answers: [first, index].map((value, i) => qs[i].options[value] ?? '不確定'),
  });
}

root.addEventListener('click', event => {
  const button = (event.target as Element).closest('button');
  if (!button) return;
  const d = button.dataset;
  if (d.group) {
    all('[data-group]').forEach(el => el.setAttribute('aria-pressed', String(el === button)));
    all('[data-menu] [data-case]').forEach(row => {
      row.hidden = d.group !== '全部' && d.group !== row.dataset.category;
    });
  } else if (d.case) go({ view: 'question', id: d.case });
  else if (d.open) go({ view: 'result', key: d.open });
  else if (d.choice !== undefined) answer(Number(d.choice));
  else if ('shelf' in d) go({ view: 'library' });
  else if ('home' in d) history.go(-depth());
  else if ('back' in d) history.back();
  else if (screen.view === 'result') {
    const { key } = screen;
    if ('again' in d) {
      if (screen.answers) history.go(-2);
      else go({ view: 'question', id: key.split('-')[1] });
    }
    if ('save' in d) {
      saved = saved.includes(key) ? saved.filter(entry => entry !== key) : [key, ...saved];
      try {
        localStorage.setItem(storageKey, JSON.stringify(saved));
        persistent = true;
      } catch { persistent = false; }
      refreshBookmarks();
    }
  }
});
root.addEventListener('error', event => {
  if (event.target instanceof HTMLImageElement) event.target.hidden = true;
}, true);
get('[data-menu]').hidden = false;
get('.dx-filters').hidden = false;
const initial = history.state?.diagnosis;
const canRestore = (initial?.view === 'result' && valid(initial.key)) ||
  (initial?.view === 'question' && scene(initial.id)) || initial?.view === 'library';
render(canRestore ? initial : { view: 'home' }, false);
