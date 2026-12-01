import { loadIndex, type WriteupMeta } from '../content';
import { applyI18n, getLang, onLangChange } from '../i18n';
import { writeupCard } from './writeups';

const stack: [string, string[]][] = [
  ['stack.frontend', ['Angular', 'TypeScript', 'RxJS', 'HTML/CSS', 'three.js']],
  ['stack.backend', ['Node.js', 'Express', 'Python', 'C#', 'Avalonia', 'Socket.IO', 'REST APIs']],
  ['stack.db', ['PostgreSQL', 'MongoDB', 'SQLite', 'SQLAlchemy', 'Linux', 'Docker']],
  ['stack.other', ['C / C++', 'ROS', 'Git', 'Agile / Scrum', 'Java']],
];

const projects = [
  {
    n: 'p1',
    meta: '01 / LOG2990 · 2024',
    highlights: ['h1', 'h2', 'h3', 'h4', 'h5'],
    tags: ['Angular', 'TypeScript', 'Node.js', 'Socket.IO', 'MongoDB'],
  },
  {
    n: 'p2',
    meta: '02 / INF3995 · 2025',
    highlights: ['h1', 'h2', 'h3', 'h4'],
    tags: ['Angular', 'TypeScript', 'Python', 'WebSockets', 'ROS2', 'Docker'],
  },
];

const tags = (list: string[]) => list.map((s) => `<span class="tag">${s}</span>`).join('');

export function renderHome(app: HTMLElement) {
  app.innerHTML = /* html */ `
  <section class="hero" id="top">
    <div class="hero-inner">
      <p class="eyebrow reveal"><span class="dot"></span><span data-i18n="hero.label"></span></p>
      <h1 class="hero-title reveal">
        <span data-i18n="hero.line1"></span><br />
        <span data-i18n="hero.line2pre"></span><em data-i18n="hero.line2em"></em>
      </h1>
      <p class="hero-desc reveal" data-i18n="hero.desc"></p>
      <div class="hero-cta reveal">
        <a href="#/projects" class="btn btn-primary" data-i18n="hero.cta1"></a>
        <a href="#/writeups" class="btn btn-ghost" data-i18n="hero.cta3"></a>
        <a href="#/contact" class="btn btn-link" data-i18n="hero.cta2"></a>
      </div>
      <div class="terminal reveal" aria-hidden="true"><span class="term-prompt">$</span> <span class="term-text"></span><span class="term-caret"></span></div>
    </div>
    <a href="#/about" class="scroll-hint"><span data-i18n="hero.scroll"></span><span class="scroll-line"></span></a>
  </section>

  <section class="section" id="about">
    <div class="section-head reveal"><span class="section-num">01</span><span class="section-label" data-i18n="about.label"></span></div>
    <div class="about-grid">
      <div class="reveal">
        <h2 class="section-title" data-i18n="about.title"></h2>
        <p data-i18n="about.p1"></p>
        <p data-i18n="about.p2"></p>
        <p class="accent-line" data-i18n="about.p3"></p>
        <a href="mailto:alexrambu@outlook.com" class="btn btn-primary">alexrambu@outlook.com</a>
      </div>
      <div class="stack">
        ${stack
          .map(
            ([k, items]) => `
          <div class="stack-group glass reveal">
            <h3 class="mono-label" data-i18n="${k}"></h3>
            <div class="tags">${tags(items)}</div>
          </div>`,
          )
          .join('')}
      </div>
    </div>
  </section>

  <section class="section" id="experience">
    <div class="section-head reveal"><span class="section-num">02</span><span class="section-label" data-i18n="experience.label"></span></div>
    <div class="timeline">
      <article class="timeline-item glass reveal">
        <p class="mono-label" data-i18n="experience.period"></p>
        <div>
          <h3 data-i18n="experience.title"></h3>
          <p class="muted" data-i18n="experience.company"></p>
          <p data-i18n="experience.desc"></p>
        </div>
      </article>
      <article class="timeline-item glass reveal">
        <p class="mono-label" data-i18n="experience.otherPeriod"></p>
        <div>
          <h3 data-i18n="experience.otherTitle"></h3>
          <p class="muted" data-i18n="experience.otherCompany"></p>
          <p data-i18n="experience.otherDesc"></p>
        </div>
      </article>
    </div>
  </section>

  <section class="section" id="projects">
    <div class="section-head reveal"><span class="section-num">03</span><span class="section-label" data-i18n="projects.label"></span></div>
    <div class="projects">
      ${projects
        .map(
          (p) => `
        <article class="project glass reveal tilt">
          <p class="mono-label">${p.meta}</p>
          <h3 class="project-title" data-i18n="${p.n}.title"></h3>
          <p class="project-role" data-i18n="${p.n}.role"></p>
          <p data-i18n="${p.n}.desc"></p>
          <ul class="highlights">${p.highlights.map((h) => `<li data-i18n="${p.n}.${h}"></li>`).join('')}</ul>
          <div class="tags">${tags(p.tags)}</div>
        </article>`,
        )
        .join('')}
    </div>
  </section>

  <section class="section" id="writeups-teaser">
    <div class="section-head reveal"><span class="section-num">04</span><span class="section-label" data-i18n="writeups.latest"></span></div>
    <div class="writeup-grid" id="latest-writeups"><p class="muted" data-i18n="writeups.loading"></p></div>
    <a href="#/writeups" class="btn btn-ghost reveal see-all"><span data-i18n="writeups.seeAll"></span> →</a>
  </section>

  <section class="section contact" id="contact">
    <div class="section-head reveal"><span class="section-num">05</span><span class="section-label" data-i18n="contact.label"></span></div>
    <div class="contact-grid">
      <div class="reveal">
        <h2 class="contact-title"><span data-i18n="contact.title"></span><br /><em data-i18n="contact.titleem"></em></h2>
        <p data-i18n="contact.p1"></p>
        <p data-i18n="contact.p2"></p>
      </div>
      <div class="contact-links reveal">
        <a href="mailto:alexrambu@outlook.com" class="contact-link glass"><span class="ci">✉</span><span>alexrambu@outlook.com</span><span class="arrow">↗</span></a>
        <a href="https://www.linkedin.com/in/ioan-alexandru-rambu-753190269/" target="_blank" rel="noopener" class="contact-link glass"><span class="ci">in</span><span>linkedin.com/in/ioan-alexandru-rambu</span><span class="arrow">↗</span></a>
        <a href="https://github.com/AlexandruPoly" target="_blank" rel="noopener" class="contact-link glass"><span class="ci">⌥</span><span>github.com/AlexandruPoly</span><span class="arrow">↗</span></a>
        <a href="/cv_alexandru_rambu.pdf" download class="contact-link glass"><span class="ci">↓</span><span data-i18n="contact.cv"></span><span class="arrow">↗</span></a>
      </div>
    </div>
  </section>`;

  applyI18n(app);
  startTyping(app.querySelector('.term-text')!);
  setupTilt(app);

  const latest = app.querySelector<HTMLElement>('#latest-writeups')!;
  const fill = (list: WriteupMeta[]) => {
    latest.innerHTML = list.length
      ? list.slice(0, 3).map(writeupCard).join('')
      : `<p class="muted" data-i18n="writeups.empty"></p>`;
    applyI18n(latest);
  };
  loadIndex().then(fill);
  const off = onLangChange(() => startTyping(app.querySelector('.term-text')!));
  return () => off();
}

let typingTimer = 0;
function startTyping(el: HTMLElement) {
  const lines =
    getLang() === 'fr'
      ? ['whoami → étudiant en génie informatique', 'cat interests.txt → web, temps réel, sécurité', './ctf --solve → flag{keep_learning}']
      : ['whoami → computer engineering student', 'cat interests.txt → web, real-time, security', './ctf --solve → flag{keep_learning}'];
  clearTimeout(typingTimer);
  let line = 0;
  let i = 0;
  let deleting = false;
  const tick = () => {
    if (!el.isConnected) return;
    const full = lines[line];
    el.textContent = full.slice(0, i);
    if (!deleting && i < full.length) i++;
    else if (!deleting) {
      deleting = true;
      typingTimer = window.setTimeout(tick, 1800);
      return;
    } else if (i > 0) i -= 2;
    else {
      deleting = false;
      i = 0;
      line = (line + 1) % lines.length;
    }
    typingTimer = window.setTimeout(tick, deleting ? 18 : 45);
  };
  tick();
}

function setupTilt(root: HTMLElement) {
  if (matchMedia('(hover: none)').matches) return;
  root.querySelectorAll<HTMLElement>('.tilt').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `perspective(900px) rotateX(${-y * 4}deg) rotateY(${x * 5}deg)`;
      card.style.setProperty('--mx', `${(x + 0.5) * 100}%`);
      card.style.setProperty('--my', `${(y + 0.5) * 100}%`);
    });
    card.addEventListener('pointerleave', () => (card.style.transform = ''));
  });
}
