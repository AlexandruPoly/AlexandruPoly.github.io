import { Marked } from 'marked';
import DOMPurify from 'dompurify';
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import c from 'highlight.js/lib/languages/c';
import cpp from 'highlight.js/lib/languages/cpp';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import php from 'highlight.js/lib/languages/php';
import plaintext from 'highlight.js/lib/languages/plaintext';
import python from 'highlight.js/lib/languages/python';
import sql from 'highlight.js/lib/languages/sql';
import typescript from 'highlight.js/lib/languages/typescript';
import x86asm from 'highlight.js/lib/languages/x86asm';
import xml from 'highlight.js/lib/languages/xml';
import http from 'highlight.js/lib/languages/http';
import rust from 'highlight.js/lib/languages/rust';
import go from 'highlight.js/lib/languages/go';

const langs = { bash, c, cpp, javascript, json, php, plaintext, python, sql, typescript, x86asm, xml, http, rust, go };
for (const [name, def] of Object.entries(langs)) hljs.registerLanguage(name, def);
hljs.registerAliases(['sh', 'shell', 'zsh', 'console'], { languageName: 'bash' });
hljs.registerAliases(['py'], { languageName: 'python' });
hljs.registerAliases(['js'], { languageName: 'javascript' });
hljs.registerAliases(['ts'], { languageName: 'typescript' });
hljs.registerAliases(['asm', 'nasm'], { languageName: 'x86asm' });
hljs.registerAliases(['html'], { languageName: 'xml' });
hljs.registerAliases(['text', 'txt'], { languageName: 'plaintext' });

export type WriteupMeta = {
  slug: string;
  title: string;
  ctf: string;
  category: string;
  difficulty?: string;
  date: string; // YYYY-MM-DD
  tags: string[];
  summary: string;
  draft?: boolean;
};

export const CATEGORIES = ['web', 'pwn', 'crypto', 'reverse', 'forensics', 'osint', 'misc'];

/** Path of the content inside the repo and on the deployed site. */
export const WRITEUPS_DIR = 'writeups';

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

export function slugify(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/**
 * Renders write-up Markdown to sanitized HTML.
 * `resolveImage` lets the editor show images that are not committed yet.
 */
export function renderMarkdown(md: string, resolveImage?: (src: string) => string | undefined) {
  const marked = new Marked({ gfm: true });
  marked.use({
    renderer: {
      code({ text, lang }) {
        const language = (lang || '').split(/\s/)[0];
        const known = language && hljs.getLanguage(language);
        const html = known ? hljs.highlight(text, { language }).value : escapeHtml(text);
        const label = language ? `<span class="code-lang">${escapeHtml(language)}</span>` : '';
        return `<div class="code-block">${label}<button class="code-copy" type="button">copy</button><pre><code class="hljs">${html}</code></pre></div>`;
      },
      heading({ tokens, depth }) {
        const text = this.parser.parseInline(tokens);
        const id = slugify(text.replace(/<[^>]+>/g, ''));
        return `<h${depth} id="h-${id}">${text}</h${depth}>`;
      },
      image({ href, title, text }) {
        const src = resolveImage?.(href) ?? href;
        const t = title ? ` title="${escapeHtml(title)}"` : '';
        return `<img src="${escapeHtml(src)}" alt="${escapeHtml(text)}"${t} loading="lazy" />`;
      },
    },
  });
  const raw = marked.parse(md, { async: false }) as string;
  return DOMPurify.sanitize(raw, { ADD_ATTR: ['loading'], ADD_DATA_URI_TAGS: ['img'] });
}

/** Wires up the "copy" buttons inside rendered markdown. */
export function enhanceCodeBlocks(root: HTMLElement) {
  root.querySelectorAll<HTMLButtonElement>('.code-copy').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const code = btn.parentElement?.querySelector('code')?.textContent ?? '';
      await navigator.clipboard.writeText(code);
      btn.textContent = 'copied';
      setTimeout(() => (btn.textContent = 'copy'), 1400);
    });
  });
}

export function readingMinutes(md: string) {
  return Math.max(1, Math.round(md.split(/\s+/).length / 220));
}

// Public site: read the deployed static files.
// Fetched again on every page view (revalidated with the server), so a
// write-up published from the editor shows up without reloading the tab.
export function loadIndex(): Promise<WriteupMeta[]> {
  return fetch(`/${WRITEUPS_DIR}/index.json`, { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : []))
    .then((list: WriteupMeta[]) =>
      list.filter((w) => !w.draft).sort((a, b) => b.date.localeCompare(a.date)),
    )
    .catch(() => []);
}

export async function loadWriteup(slug: string): Promise<string | null> {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  const r = await fetch(`/${WRITEUPS_DIR}/${slug}.md`, { cache: 'no-cache' });
  // The dev server answers unknown paths with index.html, so check the type too.
  if (!r.ok || (r.headers.get('content-type') ?? '').includes('text/html')) return null;
  return r.text();
}
