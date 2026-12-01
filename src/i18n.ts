import { T } from './strings';

export type Lang = 'en' | 'fr';
export type Key = keyof (typeof T)['en'];

const stored = localStorage.getItem('lang');
let lang: Lang = stored === 'fr' || stored === 'en' ? stored : navigator.language.startsWith('fr') ? 'fr' : 'en';
const listeners = new Set<() => void>();

export const getLang = () => lang;

export function t(key: Key): string {
  return T[lang][key] ?? T.en[key] ?? key;
}

export function setLang(next: Lang) {
  lang = next;
  localStorage.setItem('lang', next);
  applyI18n(document);
  listeners.forEach((fn) => fn());
}

export function onLangChange(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Fills every [data-i18n] element under root with the current language. */
export function applyI18n(root: ParentNode) {
  document.documentElement.lang = lang;
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n as Key);
  });
  root.querySelectorAll<HTMLInputElement>('[data-i18n-ph]').forEach((el) => {
    el.placeholder = t(el.dataset.i18nPh as Key);
  });
  document.querySelectorAll<HTMLButtonElement>('.lang-toggle button').forEach((b) => {
    b.classList.toggle('active', b.dataset.lang === lang);
  });
}
