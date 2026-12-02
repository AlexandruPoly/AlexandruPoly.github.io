import { CATEGORIES, enhanceCodeBlocks, renderMarkdown, slugify, WRITEUPS_DIR, type WriteupMeta } from '../content';
import { BRANCH, GitHub, REPO } from '../github';
import { openVault, type Vault } from '../vault';

/** Where write-ups live in the repo (Vite copies public/ to the site root). */
const REPO_DIR = `public/${WRITEUPS_DIR}`;
const SESSION_KEY = 'admin-token';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const today = () => new Date().toLocaleDateString('en-CA');

export async function renderAdmin(app: HTMLElement) {
  document.title = 'Admin — Write-ups';
  const token = sessionStorage.getItem(SESSION_KEY);
  if (token) {
    const gh = new GitHub(token);
    try {
      await gh.checkAccess();
      return dashboard(app, gh);
    } catch {
      sessionStorage.removeItem(SESSION_KEY);
    }
  }
  return login(app);
}

async function login(app: HTMLElement) {
  const vault: Vault | null = await fetch('/admin-key.json', { cache: 'no-cache' })
    .then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : null))
    .catch(() => null);

  if (!vault) {
    app.innerHTML = /* html */ `
    <section class="section page-top admin">
      <h1 class="page-title">Admin <em>not set up</em></h1>
      <div class="prose glass">
        <p>No <code>admin-key.json</code> is deployed yet. Run this once in the repo, then commit the file it writes:</p>
        <pre><code>npm run setup-admin</code></pre>
      </div>
    </section>`;
    return;
  }

  app.innerHTML = /* html */ `
  <section class="section page-top admin">
    <form class="login glass" autocomplete="off">
      <p class="mono-label"><span class="dot"></span>restricted area</p>
      <h1 class="page-title">sudo <em>edit</em></h1>
      <label class="field">
        <span>Password</span>
        <input type="password" name="password" autocomplete="current-password" required autofocus />
      </label>
      <button class="btn btn-primary" type="submit">Unlock</button>
      <p class="form-msg" role="status"></p>
    </form>
  </section>`;

  const form = app.querySelector('form')!;
  const msg = app.querySelector<HTMLElement>('.form-msg')!;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = form.querySelector('button')!;
    button.disabled = true;
    msg.className = 'form-msg';
    msg.textContent = 'Deriving key…';
    try {
      const password = (form.elements.namedItem('password') as HTMLInputElement).value;
      let token: string;
      try {
        token = await openVault(vault, password);
      } catch {
        // Constant extra delay makes online guessing a bit slower.
        await new Promise((r) => setTimeout(r, 800));
        throw new Error('Wrong password.');
      }
      msg.textContent = 'Checking GitHub access…';
      const gh = new GitHub(token);
      await gh.checkAccess();
      sessionStorage.setItem(SESSION_KEY, token);
      dashboard(app, gh);
    } catch (err) {
      msg.className = 'form-msg error';
      msg.textContent = (err as Error).message;
      button.disabled = false;
    }
  });
}

async function readIndex(gh: GitHub): Promise<WriteupMeta[]> {
  const raw = await gh.readText(`${REPO_DIR}/index.json`);
  return raw ? (JSON.parse(raw) as WriteupMeta[]) : [];
}

const sortIndex = (list: WriteupMeta[]) => [...list].sort((a, b) => b.date.localeCompare(a.date));

async function dashboard(app: HTMLElement, gh: GitHub) {
  app.innerHTML = /* html */ `
  <section class="section page-top admin">
    <div class="admin-bar">
      <h1 class="page-title">Write-ups <em>editor</em></h1>
      <div class="admin-actions">
        <button class="btn btn-primary" data-act="new">+ New write-up</button>
        <button class="btn btn-ghost" data-act="logout">Lock</button>
      </div>
    </div>
    <p class="muted mono-small">Commits go to <code>${REPO}@${BRANCH}</code>. The public site updates about a minute later, once the Pages deploy finishes.</p>
    <div class="admin-list glass"><p class="muted">Loading…</p></div>
  </section>`;

  app.querySelector('[data-act="logout"]')!.addEventListener('click', () => {
    sessionStorage.removeItem(SESSION_KEY);
    login(app);
  });
  app.querySelector('[data-act="new"]')!.addEventListener('click', () => editor(app, gh, null));

  const listEl = app.querySelector<HTMLElement>('.admin-list')!;
  let index: WriteupMeta[];
  try {
    index = sortIndex(await readIndex(gh));
  } catch (e) {
    listEl.innerHTML = `<p class="form-msg error">${esc((e as Error).message)}</p>`;
    return;
  }
  listEl.innerHTML = index.length
    ? index
        .map(
          (w) => `
      <div class="admin-row">
        <div>
          <span class="cat cat-${esc(w.category)}">${esc(w.category)}</span>
          ${w.draft ? '<span class="diff">draft</span>' : ''}
          <strong>${esc(w.title)}</strong>
          <span class="muted mono-small">${esc(w.ctf)} · ${esc(w.date)}</span>
        </div>
        <div class="row-actions">
          <a class="btn btn-link" href="#/writeups/${esc(w.slug)}" target="_blank">view</a>
          <button class="btn btn-ghost" data-edit="${esc(w.slug)}">edit</button>
          <button class="btn btn-danger" data-del="${esc(w.slug)}">delete</button>
        </div>
      </div>`,
        )
        .join('')
    : `<p class="muted">No write-ups yet. Create the first one.</p>`;

  listEl.addEventListener('click', async (e) => {
    const el = e.target as HTMLElement;
    const editSlug = el.dataset.edit;
    const delSlug = el.dataset.del;
    if (editSlug) editor(app, gh, index.find((w) => w.slug === editSlug)!);
    if (delSlug) {
      if (!confirm(`Delete "${delSlug}"? This commits the removal to the repo (still recoverable from git history).`)) return;
      el.textContent = '…';
      try {
        const fresh = (await readIndex(gh)).filter((w) => w.slug !== delSlug);
        await gh.commit(`writeup: delete ${delSlug}`, {
          [`${REPO_DIR}/${delSlug}.md`]: null,
          [`${REPO_DIR}/index.json`]: JSON.stringify(sortIndex(fresh), null, 2) + '\n',
        });
        dashboard(app, gh);
      } catch (err) {
        alert((err as Error).message);
        el.textContent = 'delete';
      }
    }
  });
}

async function editor(app: HTMLElement, gh: GitHub, existing: WriteupMeta | null) {
  const isNew = !existing;
  const meta: WriteupMeta = existing
    ? { ...existing }
    : { slug: '', title: '', ctf: '', category: 'web', difficulty: '', date: today(), tags: [], summary: '', draft: false };
  let body = existing ? ((await gh.readText(`${REPO_DIR}/${existing.slug}.md`)) ?? '') : TEMPLATE;
  /** Images added in this session, not committed yet: site path -> base64. */
  const pendingImages = new Map<string, { base64: string; dataUrl: string }>();

  const draftKey = `draft:${existing?.slug ?? '__new__'}`;
  const saved = localStorage.getItem(draftKey);
  if (saved) {
    const d = JSON.parse(saved) as { meta: WriteupMeta; body: string };
    if (d.body !== body && confirm('An unsaved local draft exists for this write-up. Restore it?')) {
      Object.assign(meta, d.meta);
      body = d.body;
    } else localStorage.removeItem(draftKey);
  }

  app.innerHTML = /* html */ `
  <section class="section page-top admin admin-editor">
    <div class="admin-bar">
      <button class="btn btn-link" data-act="back">← all write-ups</button>
      <div class="admin-actions">
        <label class="check"><input type="checkbox" name="draft" ${meta.draft ? 'checked' : ''}/> draft (hidden)</label>
        <button class="btn btn-primary" data-act="save">${isNew ? 'Publish' : 'Save'} <span class="kbd">Ctrl+S</span></button>
      </div>
    </div>
    <p class="form-msg" role="status"></p>
    <div class="meta-grid glass">
      <label class="field wide"><span>Title</span><input name="title" value="${esc(meta.title)}" required /></label>
      <label class="field"><span>Slug (URL)</span><input name="slug" value="${esc(meta.slug)}" ${isNew ? '' : 'readonly'} pattern="[a-z0-9-]+" /></label>
      <label class="field"><span>CTF / event</span><input name="ctf" value="${esc(meta.ctf)}" placeholder="e.g. NorthSec 2026" /></label>
      <div class="field combo">
        <span>Category</span>
        <input name="category" value="${esc(meta.category)}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="cat-list" />
        <button type="button" class="combo-toggle" tabindex="-1" aria-label="Show categories">▾</button>
        <ul class="combo-list" id="cat-list" role="listbox" hidden></ul>
      </div>
      <label class="field"><span>Difficulty</span><input name="difficulty" value="${esc(meta.difficulty ?? '')}" placeholder="easy / medium / hard / 450 pts" /></label>
      <label class="field"><span>Date</span><input name="date" type="date" value="${esc(meta.date)}" /></label>
      <label class="field"><span>Tags (comma-separated)</span><input name="tags" value="${esc(meta.tags.join(', '))}" placeholder="sqli, jwt" /></label>
      <label class="field wide"><span>Summary (shown on cards)</span><input name="summary" value="${esc(meta.summary)}" /></label>
    </div>
    <div class="editor-tabs">
      <button class="chip active" data-view="split">split</button>
      <button class="chip" data-view="write">write</button>
      <button class="chip" data-view="preview">preview</button>
      <button class="chip cs-toggle" type="button" title="Show / hide the Markdown cheatsheet" hidden>? aide</button>
      <label class="chip upload">+ image<input type="file" accept="image/*" multiple hidden /></label>
      <span class="muted mono-small">Paste or drop screenshots straight into the editor.</span>
    </div>
    <div class="editor-panes view-split">
      <textarea class="md-input glass" spellcheck="false"></textarea>
      <div class="prose glass md-preview"></div>
      <aside class="md-cheatsheet glass">
        <p class="mono-label">Markdown cheatsheet</p>
        <p class="muted mono-small">Click to insert. With text selected, it is applied to the selection.</p>
        ${CHEATSHEET.map(
          ([group, rows]) => `
          <h4>${group}</h4>
          ${rows.map((sn) => `<button type="button" class="cs-row" data-group="${esc(group)}" data-label="${esc(sn.label)}"><span>${esc(sn.label)}</span><code>${esc(sn.show)}</code></button>`).join('')}`,
        ).join('')}
      </aside>
    </div>
  </section>`;

  const $ = <T extends Element>(s: string) => app.querySelector<T>(s)!;
  const textarea = $<HTMLTextAreaElement>('.md-input');
  const preview = $<HTMLElement>('.md-preview');
  const msg = $<HTMLElement>('.form-msg');
  const input = (name: string) => $<HTMLInputElement>(`[name="${name}"]`);
  textarea.value = body;

  const resolveImage = (src: string) => {
    const pending = pendingImages.get(src);
    if (pending) return pending.dataUrl;
    // Images committed but not deployed yet: read them straight from the repo.
    if (src.startsWith(`/${WRITEUPS_DIR}/`)) return `https://raw.githubusercontent.com/${REPO}/${BRANCH}/public${src}`;
    return undefined;
  };

  const collect = (): WriteupMeta => ({
    slug: input('slug').value.trim(),
    title: input('title').value.trim(),
    ctf: input('ctf').value.trim(),
    category: slugify(input('category').value) || 'misc',
    difficulty: input('difficulty').value.trim() || undefined,
    date: input('date').value || today(),
    tags: input('tags')
      .value.split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    summary: input('summary').value.trim(),
    draft: input('draft').checked || undefined,
  });

  let previewTimer = 0;
  const update = () => {
    clearTimeout(previewTimer);
    previewTimer = window.setTimeout(() => {
      preview.innerHTML = renderMarkdown(textarea.value, resolveImage);
      enhanceCodeBlocks(preview);
      localStorage.setItem(draftKey, JSON.stringify({ meta: collect(), body: textarea.value }));
    }, 150);
  };
  update();
  textarea.addEventListener('input', update);
  app.querySelectorAll('.meta-grid input, [name="draft"]').forEach((el) => el.addEventListener('input', update));

  const known = [...new Set([...CATEGORIES, ...(await readIndex(gh).catch(() => [])).map((w) => w.category)])];
  setupCategoryCombo(app.querySelector<HTMLElement>('.combo')!, known, update);

  if (isNew) {
    let slugTouched = false;
    input('slug').addEventListener('input', () => (slugTouched = true));
    input('title').addEventListener('input', () => {
      if (!slugTouched) input('slug').value = slugify(input('title').value);
    });
  }

  // View toggles
  app.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
    b.addEventListener('click', () => {
      app.querySelectorAll('[data-view]').forEach((x) => x.classList.toggle('active', x === b));
      const p = $<HTMLElement>('.editor-panes');
      p.className = `editor-panes view-${b.dataset.view}${p.classList.contains('cs-hidden') ? ' cs-hidden' : ''}`;
      $<HTMLButtonElement>('.cs-toggle').hidden = b.dataset.view !== 'write';
    }),
  );

  // Cheatsheet visibility, remembered between sessions.
  const panes = $<HTMLElement>('.editor-panes');
  const csToggle = $<HTMLButtonElement>('.cs-toggle');
  const applyCheatsheet = (show: boolean) => {
    panes.classList.toggle('cs-hidden', !show);
    csToggle.classList.toggle('active', show);
    localStorage.setItem('cheatsheet', show ? '1' : '0');
  };
  applyCheatsheet(localStorage.getItem('cheatsheet') !== '0');
  csToggle.addEventListener('click', () => {
    const show = panes.classList.contains('cs-hidden');
    applyCheatsheet(show);
  });

  // Cheatsheet: apply the entry to the selection, or insert it at the cursor.
  const sheet = app.querySelector<HTMLElement>('.md-cheatsheet')!;
  sheet.addEventListener('mousedown', (e) => e.preventDefault()); // keep the textarea selection
  sheet.addEventListener('click', (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('.cs-row');
    if (!row) return;
    const snip = CHEATSHEET.find(([g]) => g === row.dataset.group)?.[1].find((x) => x.label === row.dataset.label);
    if (!snip) return;
    applySnippet(textarea, snip);
    update();
  });

  // Tab inserts spaces instead of leaving the textarea.
  textarea.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      textarea.setRangeText('    ', textarea.selectionStart, textarea.selectionEnd, 'end');
      update();
    }
  });

  // Images
  const addImages = async (files: Iterable<File>) => {
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      if (file.size > 5 * 1024 * 1024) {
        alert(`${file.name} is over 5 MB.`);
        continue;
      }
      const dataUrl = await new Promise<string>((res) => {
        const fr = new FileReader();
        fr.onload = () => res(fr.result as string);
        fr.readAsDataURL(file);
      });
      const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace('svg+xml', 'svg');
      const stem = slugify(file.name.replace(/\.[^.]+$/, '')) || 'image';
      const slug = input('slug').value || 'writeup';
      const sitePath = `/${WRITEUPS_DIR}/img/${slug}-${stem}-${Date.now().toString(36)}.${ext}`;
      pendingImages.set(sitePath, { base64: dataUrl.split(',')[1], dataUrl });
      textarea.setRangeText(`\n![${stem}](${sitePath})\n`, textarea.selectionStart, textarea.selectionEnd, 'end');
    }
    update();
  };
  $<HTMLInputElement>('.upload input').addEventListener('change', (e) => {
    addImages((e.target as HTMLInputElement).files ?? []);
  });
  textarea.addEventListener('paste', (e) => {
    const files = [...(e.clipboardData?.files ?? [])];
    if (files.length) {
      e.preventDefault();
      addImages(files);
    }
  });
  textarea.addEventListener('dragover', (e) => e.preventDefault());
  textarea.addEventListener('drop', (e) => {
    const files = [...(e.dataTransfer?.files ?? [])];
    if (files.length) {
      e.preventDefault();
      addImages(files);
    }
  });

  // Save
  let saving = false;
  const save = async () => {
    if (saving) return;
    const m = collect();
    if (!m.title || !/^[a-z0-9-]+$/.test(m.slug)) {
      msg.className = 'form-msg error';
      msg.textContent = 'A title and a slug made of a-z, 0-9 and "-" are required.';
      return;
    }
    saving = true;
    msg.className = 'form-msg';
    msg.textContent = 'Committing…';
    try {
      const index = await readIndex(gh);
      if (isNew && index.some((w) => w.slug === m.slug)) throw new Error(`Slug "${m.slug}" already exists.`);
      const next = sortIndex([...index.filter((w) => w.slug !== m.slug), m]);
      const md = textarea.value.endsWith('\n') ? textarea.value : textarea.value + '\n';
      const changes: Record<string, string | { base64: string }> = {
        [`${REPO_DIR}/${m.slug}.md`]: md,
        [`${REPO_DIR}/index.json`]: JSON.stringify(next, null, 2) + '\n',
      };
      for (const [path, img] of pendingImages) {
        if (md.includes(path)) changes[`public${path}`] = { base64: img.base64 };
      }
      const sha = await gh.commit(`writeup: ${isNew ? 'add' : 'update'} ${m.slug}`, changes);
      pendingImages.clear();
      localStorage.removeItem(draftKey);
      msg.className = 'form-msg ok';
      msg.innerHTML = `Committed <a href="https://github.com/${REPO}/commit/${sha}" target="_blank">${sha.slice(0, 7)}</a>. Live in ~1 min.`;
      if (isNew) {
        // Further saves of this write-up are updates.
        editor(app, gh, m).then(() => {
          const el = app.querySelector<HTMLElement>('.form-msg');
          if (el) {
            el.className = 'form-msg ok';
            el.innerHTML = msg.innerHTML;
          }
        });
      }
    } catch (err) {
      msg.className = 'form-msg error';
      msg.textContent = (err as Error).message;
    } finally {
      saving = false;
    }
  };
  $('[data-act="save"]').addEventListener('click', save);
  const onKey = (e: KeyboardEvent) => {
    if (!textarea.isConnected) return removeEventListener('keydown', onKey);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      save();
    }
  };
  addEventListener('keydown', onKey);

  $('[data-act="back"]').addEventListener('click', () => dashboard(app, gh));
}

/**
 * Category picker: always lists every known category (matches first),
 * and offers to create the typed value when it is new.
 */
function setupCategoryCombo(root: HTMLElement, known: string[], onChange: () => void) {
  const input = root.querySelector('input')!;
  const list = root.querySelector<HTMLUListElement>('.combo-list')!;
  let active = 0;
  let items: { value: string; label: string }[] = [];

  const draw = () => {
    const q = slugify(input.value);
    const matches = known.filter((c) => q && c.includes(q));
    items = [...matches, ...known.filter((c) => !matches.includes(c))].map((c) => ({ value: c, label: c }));
    if (q && !known.includes(q)) items.unshift({ value: q, label: `+ new category “${q}”` });
    active = Math.min(active, items.length - 1);
    list.innerHTML = items
      .map(
        (it, i) =>
          `<li role="option" data-i="${i}" class="${i === active ? 'active' : ''} ${it.value === q && known.includes(q) ? 'current' : ''} ${it.label.startsWith('+') ? 'new' : ''}"><span class="cat cat-${esc(it.value)}">${esc(it.label.startsWith('+') ? 'new' : it.value)}</span>${it.label.startsWith('+') ? `<span class="muted">${esc(q)}</span>` : ''}</li>`,
      )
      .join('');
  };
  const open = () => {
    active = 0;
    draw();
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };
  const close = () => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
  };
  const pick = (i: number) => {
    const it = items[i];
    if (!it) return;
    input.value = it.value;
    if (!known.includes(it.value)) known.push(it.value);
    close();
    onChange();
  };

  input.addEventListener('focus', open);
  input.addEventListener('input', () => {
    active = 0;
    if (list.hidden) open();
    else draw();
  });
  input.addEventListener('blur', () => setTimeout(close, 120));
  input.addEventListener('keydown', (e) => {
    if (list.hidden && e.key === 'ArrowDown') return open();
    if (list.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      draw();
      list.children[active]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(active);
    } else if (e.key === 'Escape') close();
  });
  // mousedown fires before blur, so the click is not lost.
  list.addEventListener('mousedown', (e) => {
    const li = (e.target as HTMLElement).closest<HTMLElement>('li');
    if (li) {
      e.preventDefault();
      pick(Number(li.dataset.i));
    }
  });
  root.querySelector('.combo-toggle')!.addEventListener('mousedown', (e) => {
    e.preventDefault();
    if (list.hidden) {
      input.focus();
      open();
    } else close();
  });
}

/**
 * Cheatsheet entries. With text selected, the entry is applied to it
 * (wrapped, prefixed line by line, or put in a block); otherwise a
 * placeholder is inserted and selected so you can type over it.
 */
type Snip = { label: string; show: string } & (
  | { kind: 'wrap'; before: string; after: string; ph: string }
  | { kind: 'line'; prefix: (i: number) => string; ph: string; strip?: RegExp }
  | { kind: 'block'; open: string; close: string; ph: string }
  | { kind: 'insert'; text: string; ownLine?: boolean }
);

const HEADING = /^#{1,6}\s+/;
const LIST = /^(\s*)([-*+]|\d+\.)\s+(\[[ xX]\]\s+)?/;
const code = (lang: string, label: string): Snip => ({ label, show: '```' + lang, kind: 'block', open: '```' + lang, close: '```', ph: '' });

const CHEATSHEET: [string, Snip[]][] = [
  [
    'Titres',
    [
      { label: 'Section', show: '## Titre', kind: 'line', prefix: () => '## ', ph: 'Titre', strip: HEADING },
      { label: 'Sous-section', show: '### Sous-titre', kind: 'line', prefix: () => '### ', ph: 'Sous-titre', strip: HEADING },
    ],
  ],
  [
    'Texte',
    [
      { label: 'Gras', show: '**texte**', kind: 'wrap', before: '**', after: '**', ph: 'texte' },
      { label: 'Italique', show: '*texte*', kind: 'wrap', before: '*', after: '*', ph: 'texte' },
      { label: 'Barré', show: '~~texte~~', kind: 'wrap', before: '~~', after: '~~', ph: 'texte' },
      { label: 'Code inline', show: '`texte`', kind: 'wrap', before: '`', after: '`', ph: 'texte' },
      { label: 'Lien', show: '[texte](url)', kind: 'wrap', before: '[', after: '](https://)', ph: 'texte' },
      { label: 'Saut de ligne', show: '\\ en fin de ligne', kind: 'insert', text: '\\\n' },
    ],
  ],
  [
    'Blocs',
    [
      { label: 'Liste', show: '- item', kind: 'line', prefix: () => '- ', ph: 'item', strip: LIST },
      { label: 'Sous-liste', show: '    - item', kind: 'line', prefix: () => '    - ', ph: 'sous-item', strip: LIST },
      { label: 'Liste numérotée', show: '1. étape', kind: 'line', prefix: (i) => `${i + 1}. `, ph: 'étape', strip: LIST },
      { label: 'Checklist', show: '- [ ] tâche', kind: 'line', prefix: () => '- [ ] ', ph: 'tâche', strip: LIST },
      { label: 'Citation', show: '> texte', kind: 'line', prefix: () => '> ', ph: 'texte' },
      { label: 'Séparateur', show: '---', kind: 'insert', text: '---\n', ownLine: true },
    ],
  ],
  ['Code', [code('python', 'Python'), code('bash', 'Bash'), code('c', 'C'), code('asm', 'Asm x86'), code('text', 'Sortie brute')]],
  [
    'Autres',
    [
      { label: 'Tableau', show: '| a | b |', kind: 'insert', text: '| Col 1 | Col 2 |\n|-------|-------|\n| a     | b     |\n', ownLine: true },
      { label: 'Image', show: '![alt](chemin)', kind: 'wrap', before: '![', after: '](/writeups/img/fichier.png)', ph: 'alt' },
      { label: 'Flag', show: '`FLAG{...}`', kind: 'wrap', before: '`FLAG{', after: '}`', ph: '...' },
    ],
  ],
];

/** Applies a cheatsheet entry to the textarea's selection (or cursor). */
function applySnippet(ta: HTMLTextAreaElement, snip: Snip) {
  const { value } = ta;
  let s = ta.selectionStart;
  let e = ta.selectionEnd;
  let text: string;
  let sel: [number, number] | null = null; // range to select afterwards, relative to the insert

  if (snip.kind === 'wrap') {
    const inner = value.slice(s, e) || snip.ph;
    text = snip.before + inner + snip.after;
    if (s === e) sel = [snip.before.length, snip.before.length + inner.length];
  } else if (snip.kind === 'line') {
    // Work on whole lines: the selected ones, or the line the cursor is on.
    const lastChar = e > s && value[e - 1] === '\n' ? e - 1 : e;
    s = value.lastIndexOf('\n', s - 1) + 1;
    e = value.indexOf('\n', lastChar);
    if (e < 0) e = value.length;
    const lines = value.slice(s, e);
    if (!lines.trim()) {
      text = snip.prefix(0) + snip.ph;
      sel = [text.length - snip.ph.length, text.length];
    } else {
      let n = 0;
      text = lines
        .split('\n')
        .map((l) => (l.trim() ? snip.prefix(n++) + (snip.strip ? l.replace(snip.strip, '') : l.trimStart()) : l))
        .join('\n');
    }
  } else if (snip.kind === 'block') {
    const inner = value.slice(s, e).replace(/\n$/, '');
    const lead = s > 0 && value[s - 1] !== '\n' ? '\n' : '';
    text = `${lead}${snip.open}\n${inner || snip.ph}\n${snip.close}${value[e] === '\n' ? '' : '\n'}`;
    if (!inner) {
      const at = lead.length + snip.open.length + 1;
      sel = [at, at + snip.ph.length];
    }
  } else {
    s = e; // never overwrite a selection with a fixed insert
    const lead = snip.ownLine && s > 0 && value[s - 1] !== '\n' ? '\n' : '';
    text = lead + snip.text;
  }

  ta.focus();
  ta.setRangeText(text, s, e, 'end');
  if (sel) ta.setSelectionRange(s + sel[0], s + sel[1]);
}

const TEMPLATE = `## TL;DR

One or two lines: the bug and how it was exploited.

## Challenge

> Paste the challenge description here.

## Recon

What I looked at first and what stood out.

## Exploitation

\`\`\`python
from pwn import *

r = remote("challenge.ctf", 1337)
r.interactive()
\`\`\`

## Flag

\`FLAG{...}\`

## Takeaways

- What I learned
`;
