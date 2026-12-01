import {
  enhanceCodeBlocks,
  loadIndex,
  loadWriteup,
  readingMinutes,
  renderMarkdown,
  type WriteupMeta,
} from '../content';
import { applyI18n, getLang, t } from '../i18n';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function formatDate(iso: string) {
  const d = new Date(`${iso}T12:00:00`);
  if (isNaN(+d)) return iso;
  return d.toLocaleDateString(getLang() === 'fr' ? 'fr-CA' : 'en-CA', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function writeupCard(w: WriteupMeta) {
  return /* html */ `
  <a class="writeup-card glass reveal" href="#/writeups/${esc(w.slug)}">
    <div class="wc-top">
      <span class="cat cat-${esc(w.category)}">${esc(w.category)}</span>
      ${w.difficulty ? `<span class="diff">${esc(w.difficulty)}</span>` : ''}
    </div>
    <h3>${esc(w.title)}</h3>
    <p class="wc-ctf">${esc(w.ctf)} · ${formatDate(w.date)}</p>
    <p class="wc-summary">${esc(w.summary)}</p>
    <div class="tags">${w.tags.map((x) => `<span class="tag">#${esc(x)}</span>`).join('')}</div>
  </a>`;
}

export function renderWriteupList(app: HTMLElement) {
  app.innerHTML = /* html */ `
  <section class="section page-top">
    <div class="section-head reveal"><span class="section-num">~/</span><span class="section-label" data-i18n="writeups.label"></span></div>
    <h1 class="page-title reveal"><span data-i18n="writeups.title"></span> <em data-i18n="writeups.titleem"></em></h1>
    <p class="page-intro reveal" data-i18n="writeups.intro"></p>
    <div class="filters reveal">
      <input type="search" class="search" data-i18n-ph="writeups.search" />
      <div class="chips"></div>
    </div>
    <div class="writeup-grid" id="writeup-list"><p class="muted" data-i18n="writeups.loading"></p></div>
  </section>`;
  applyI18n(app);

  const list = app.querySelector<HTMLElement>('#writeup-list')!;
  const chips = app.querySelector<HTMLElement>('.chips')!;
  const search = app.querySelector<HTMLInputElement>('.search')!;
  let active = 'all';

  loadIndex().then((all) => {
    if (!all.length) {
      list.innerHTML = `<p class="muted" data-i18n="writeups.empty"></p>`;
      applyI18n(list);
      return;
    }
    const cats = ['all', ...new Set(all.map((w) => w.category))];
    const draw = () => {
      chips.innerHTML = cats
        .map(
          (c) =>
            `<button class="chip ${c === active ? 'active' : ''}" data-cat="${esc(c)}">${c === 'all' ? t('writeups.all') : esc(c)}</button>`,
        )
        .join('');
      const q = search.value.trim().toLowerCase();
      const shown = all.filter(
        (w) =>
          (active === 'all' || w.category === active) &&
          (!q || [w.title, w.ctf, w.summary, ...w.tags].join(' ').toLowerCase().includes(q)),
      );
      list.innerHTML = shown.length ? shown.map(writeupCard).join('') : `<p class="muted">${t('writeups.none')}</p>`;
      list.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
    };
    chips.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.chip');
      if (!btn) return;
      active = btn.dataset.cat!;
      draw();
    });
    search.addEventListener('input', draw);
    draw();
  });
}

export async function renderWriteup(app: HTMLElement, slug: string) {
  app.innerHTML = `<section class="section page-top"><p class="muted">${t('writeups.loading')}</p></section>`;
  const [index, md] = await Promise.all([loadIndex(), loadWriteup(slug)]);
  const meta = index.find((w) => w.slug === slug);
  if (!md || !meta) {
    app.innerHTML = `<section class="section page-top"><p>${t('writeups.notFound')}</p><a class="btn btn-ghost" href="#/writeups">← ${t('writeups.back')}</a></section>`;
    return;
  }
  document.title = `${meta.title} — Write-up`;
  app.innerHTML = /* html */ `
  <article class="section page-top writeup">
    <a class="back" href="#/writeups">← <span data-i18n="writeups.back"></span></a>
    <header class="writeup-head">
      <div class="wc-top">
        <span class="cat cat-${esc(meta.category)}">${esc(meta.category)}</span>
        ${meta.difficulty ? `<span class="diff">${esc(meta.difficulty)}</span>` : ''}
      </div>
      <h1 class="page-title">${esc(meta.title)}</h1>
      <p class="wc-ctf">${esc(meta.ctf)} · ${formatDate(meta.date)} · ${readingMinutes(md)} <span data-i18n="writeups.read"></span></p>
      <div class="tags">${meta.tags.map((x) => `<span class="tag">#${esc(x)}</span>`).join('')}</div>
    </header>
    <div class="prose glass">${renderMarkdown(md)}</div>
  </article>`;
  applyI18n(app);
  enhanceCodeBlocks(app);
}
