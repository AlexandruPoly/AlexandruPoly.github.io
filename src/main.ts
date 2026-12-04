import './style.css';
import 'highlight.js/styles/github-dark.css';
import { applyI18n, setLang, type Lang } from './i18n';
import { startScene } from './scene';
import { renderHome } from './pages/home';
import { renderWriteup, renderWriteupList } from './pages/writeups';

const app = document.getElementById('app')!;
const scene = startScene(document.getElementById('scene') as HTMLCanvasElement);
document.getElementById('year')!.textContent = String(new Date().getFullYear());

document.querySelectorAll<HTMLButtonElement>('.lang-toggle button').forEach((b) =>
  b.addEventListener('click', () => {
    setLang(b.dataset.lang as Lang);
    // Write-up pages hold formatted dates and chips: re-render them.
    if (currentView.startsWith('writeup')) route();
  }),
);

// Reveal-on-scroll for anything with .reveal, including content added later.
const io = new IntersectionObserver(
  (entries) =>
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    }),
  { rootMargin: '0px 0px -8% 0px' },
);
new MutationObserver(() => app.querySelectorAll('.reveal:not(.in)').forEach((el) => io.observe(el))).observe(app, {
  childList: true,
  subtree: true,
});

const HOME_SECTIONS = new Set(['about', 'experience', 'projects', 'contact']);
let cleanup: (() => void) | void;
let currentView = '';

async function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const [first = '', second] = parts;
  const view = HOME_SECTIONS.has(first) || first === '' ? 'home' : first === 'writeups' && second ? `writeup:${second}` : first;
  const sameView = view === currentView;
  currentView = view;

  document.querySelectorAll<HTMLAnchorElement>('.nav-links a').forEach((a) =>
    a.classList.toggle('active', a.getAttribute('href') === `#/${first}` || (first === 'writeups' && a.getAttribute('href') === '#/writeups')),
  );

  if (view === 'home') {
    scene?.setMode('home');
    if (!sameView || !app.querySelector('.hero')) {
      cleanup?.();
      document.title = 'Alexandru Râmbu — Computer Engineering Student';
      cleanup = renderHome(app);
    }
    const target = first ? document.getElementById(first) : null;
    if (target) target.scrollIntoView({ behavior: sameView ? 'smooth' : 'auto' });
    else if (!sameView) scrollTo(0, 0);
    return;
  }

  cleanup?.();
  cleanup = undefined;
  scene?.setMode('page');
  scrollTo(0, 0);
  if (first === 'writeups' && second) await renderWriteup(app, second);
  else if (first === 'writeups') renderWriteupList(app);
  else if (first === 'admin') {
    // The editor is only downloaded when someone opens /admin.
    const { renderAdmin } = await import('./pages/admin');
    await renderAdmin(app);
  } else {
    location.hash = '#/';
  }
}

addEventListener('hashchange', route);
applyI18n(document);
route();

// Nav background once the page scrolls.
const nav = document.querySelector('.nav')!;
addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 20), { passive: true });
