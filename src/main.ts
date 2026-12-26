import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/fraunces/wght.css';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './styles.css';
import { Plate } from './ascii';

const SECTIONS = ['projects', 'research', 'experience', 'skills', 'about', 'contact'] as const;
type Section = (typeof SECTIONS)[number];
type Route = 'home' | Section;

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;
const $$ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];

const root = document.documentElement;
const screens = new Map<Route, HTMLElement>($$('[data-screen]').map((el) => [el.dataset.screen as Route, el]));
const sbar = $('[data-sbar]');
const hud = $('[data-hud]');
const wipeBars = $$('[data-wipe] span');
const menu = $('[data-menu]');
const menuLinks = $$<HTMLAnchorElement>('a[data-route]', menu);
const menuCursor = $('.menu__cursor', menu);

let current: Route = 'home';
let pending: Route | null = null;
let busy = false;
let selected = -1;
let project = 0;

/* ───────────── ASCII plates ───────────── */

const plates = new Map<HTMLCanvasElement, Plate>();
const platesIn = (screen: HTMLElement) =>
  $$<HTMLCanvasElement>('canvas[data-specimen]', screen).map((c) => {
    let p = plates.get(c);
    if (!p) plates.set(c, (p = new Plate(c, reduce)));
    return p;
  });
const homePlate = () => platesIn(screens.get('home')!)[0];

/* ───────────── main menu ───────────── */

const caption = {
  fig: $('[data-caption-fig]'),
  name: $('[data-caption-name]'),
  note: $('[data-caption-note]'),
};

function placeCursor() {
  const a = menuLinks[selected];
  if (!a) return;
  const li = a.parentElement!;
  menuCursor.style.setProperty('--y', `${li.offsetTop}px`);
  menuCursor.style.setProperty('--h', `${li.offsetHeight}px`);
}

function select(i: number, focus = false) {
  const n = menuLinks.length;
  i = ((i % n) + n) % n;
  if (focus) menuLinks[i].focus({ preventScroll: true });
  if (i === selected) return;
  selected = i;
  menuLinks.forEach((a, k) => a.classList.toggle('is-selected', k === i));
  menu.classList.add('has-selection');
  placeCursor();
  const a = menuLinks[i];
  homePlate().set(a.dataset.specimen!);
  caption.fig.textContent = a.dataset.fig!;
  caption.name.textContent = a.dataset.latin!;
  caption.note.textContent = a.dataset.note!;
}

menuLinks.forEach((a, i) => {
  a.addEventListener('pointerenter', () => select(i));
  a.addEventListener('focus', () => select(i));
});
addEventListener('resize', placeCursor);

/* ───────────── projects ───────────── */

const tabs = $$<HTMLButtonElement>('[data-project]');
const panels = $$('[data-panel]');

function selectProject(i: number, focus = false) {
  const n = tabs.length;
  project = ((i % n) + n) % n;
  tabs.forEach((t, k) => {
    const on = k === project;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    panels[k].hidden = !on;
  });
  if (focus) tabs[project].focus({ preventScroll: true });
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => selectProject(i));
  t.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && selectProject(i));
});
selectProject(0);

// sample screenshot over the specimen plate while a project is hovered or focused
const shotPlate = $<HTMLElement>('.cases__plate');
const shotCaption = $<HTMLElement>('[data-shot-caption]');
const shotDefault = shotCaption?.textContent ?? '';
const shotFig = $<HTMLElement>('[data-shot-fig]');
const shotFigDefault = shotFig?.textContent ?? '';
function showShot(i: number | null) {
  if (!shotPlate || !shotCaption) return;
  const img = i === null ? null : shotPlate.querySelector<HTMLElement>(`.shot[data-shot="${i}"]`);
  if (img) shotPlate.dataset.shot = String(i);
  else delete shotPlate.dataset.shot;
  shotCaption.textContent = img?.dataset.label ?? shotDefault;
  if (shotFig) shotFig.textContent = img?.dataset.fig ?? shotFigDefault;
}
tabs.forEach((t, i) => {
  t.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && showShot(i));
  t.addEventListener('pointerleave', () => showShot(null));
  t.addEventListener('focus', () => showShot(i));
  t.addEventListener('blur', () => showShot(null));
});

/* ───────────── routing and transitions ───────────── */

const routeFromHash = (): Route => {
  const h = location.hash.slice(1) as Section;
  return SECTIONS.includes(h) ? h : 'home';
};

const HINTS: Record<string, string> = {
  home: '<kbd>↑</kbd><kbd>↓</kbd> Select <kbd>Enter</kbd> Open <kbd>1</kbd>–<kbd>6</kbd> Jump',
  projects: '<kbd>↑</kbd><kbd>↓</kbd> Project <kbd>←</kbd><kbd>→</kbd> Section <kbd>Esc</kbd> Menu',
  section: '<kbd>←</kbd><kbd>→</kbd> Section <kbd>Esc</kbd> Menu',
};

function swap(to: Route, from: Route) {
  screens.forEach((el, r) => {
    const on = r === to;
    el.classList.toggle('is-active', on);
    el.inert = !on;
  });
  platesIn(screens.get(from)!).forEach((p) => p.stop());
  const el = screens.get(to)!;
  el.scrollTop = 0;
  platesIn(el).forEach((p) => {
    if (to !== 'home') p.bloom();
    p.start();
  });

  root.dataset.route = to;
  sbar.hidden = to === 'home';
  sbar.dataset.theme = to;
  $$<HTMLAnchorElement>('ol a', sbar).forEach((a) =>
    a.dataset.route === to ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'),
  );
  sbar.querySelector('[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  hud.innerHTML = HINTS[to] ?? HINTS.section;
  document.title =
    to === 'home' ? 'Morgan Koch — computer science, computational biology' : `${to[0].toUpperCase()}${to.slice(1)} — Morgan Koch`;

  if (to === 'home') {
    const back = SECTIONS.indexOf(from as Section);
    if (back >= 0) select(back, true);
  } else {
    $('[tabindex="-1"]', el).focus({ preventScroll: true });
  }
}

async function show(to: Route) {
  if (busy) {
    pending = to;
    return;
  }
  if (to === current) return;
  const from = current;
  current = to;

  if (reduce) {
    swap(to, from);
    return;
  }

  busy = true;
  const cs = getComputedStyle(screens.get(to)!);
  wipeBars[2].style.background = cs.getPropertyValue('--bg').trim() || cs.backgroundColor;
  const back = to === 'home';
  const a = back ? '120%' : '-120%';
  const b = back ? '-120%' : '120%';
  const anims = wipeBars.map((bar, i) =>
    bar.animate(
      [
        { transform: `translateX(${a}) skewX(-14deg)` },
        { transform: 'translateX(0) skewX(-14deg)', offset: 0.4 },
        { transform: 'translateX(0) skewX(-14deg)', offset: 0.6 },
        { transform: `translateX(${b}) skewX(-14deg)` },
      ],
      { duration: 560, delay: i * 50, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'both' },
    ),
  );
  await new Promise((r) => setTimeout(r, 330));
  swap(to, from);
  await Promise.all(anims.map((x) => x.finished));
  anims.forEach((x) => x.cancel());
  busy = false;

  if (pending !== null) {
    const next = pending;
    pending = null;
    show(next);
  }
}

function navigate(to: Route) {
  if (to === current && !busy) return;
  history.pushState(null, '', to === 'home' ? location.pathname + location.search : `#${to}`);
  show(to);
}

addEventListener('popstate', () => show(routeFromHash()));

document.addEventListener('click', (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-route]');
  if (!a) return;
  e.preventDefault();
  navigate(a.dataset.route as Route);
});

// the skip link jumps past the chrome to whatever the current screen's content is
$('[data-skip]').addEventListener('click', (e) => {
  e.preventDefault();
  if (current === 'home') select(Math.max(selected, 0), true);
  else $('[tabindex="-1"]', screens.get(current)!).focus();
});

/* ───────────── keyboard ───────────── */

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const onControl = (e.target as Element).closest?.('a, button') != null;

  if (k >= '1' && k <= '6') {
    navigate(SECTIONS[Number(k) - 1]);
    return;
  }

  if (current === 'home') {
    if (k === 'ArrowDown' || k === 's' || k === 'j') select(selected + 1, true);
    else if (k === 'ArrowUp' || k === 'w' || k === 'k') select(selected < 0 ? -1 : selected - 1, true);
    else if ((k === 'Enter' && !onControl) || k === 'ArrowRight') selected >= 0 && navigate(SECTIONS[selected]);
    else return;
    e.preventDefault();
    return;
  }

  const i = SECTIONS.indexOf(current);
  const n = SECTIONS.length;
  if (k === 'Escape' || k === 'Backspace') navigate('home');
  else if (k === 'ArrowRight' || k === 'e') navigate(SECTIONS[(i + 1) % n]);
  else if (k === 'ArrowLeft' || k === 'q') navigate(SECTIONS[(i + n - 1) % n]);
  else if (current === 'projects' && (k === 'ArrowDown' || k === 's' || k === 'j')) selectProject(project + 1, true);
  else if (current === 'projects' && (k === 'ArrowUp' || k === 'w' || k === 'k')) selectProject(project - 1, true);
  else return;
  e.preventDefault();
});

/* ───────────── small touches ───────────── */

function typewriter(el: HTMLElement) {
  const full = el.textContent!.replace(/\s+/g, ' ').trim();
  if (reduce) return;
  const ghost = document.createElement('span');
  ghost.className = 'tw__ghost';
  ghost.textContent = full;
  const live = document.createElement('span');
  live.className = 'tw__live';
  live.setAttribute('aria-hidden', 'true');
  el.replaceChildren(ghost, live);
  el.setAttribute('aria-label', full);

  const box = el.closest<HTMLElement>('[data-dialogue]')!;
  let n = 0;
  let timer = 0;
  const finish = () => {
    clearInterval(timer);
    live.textContent = full;
    box.classList.add('is-done');
  };
  const begin = () => {
    timer = window.setInterval(() => {
      n += 2;
      live.textContent = full.slice(0, n);
      if (n >= full.length) finish();
    }, 26);
  };
  setTimeout(begin, 650);
  box.addEventListener('click', finish, { once: true });
}

function dateChip() {
  const now = new Date();
  $('[data-date]').textContent = `${now.getMonth() + 1}/${now.getDate()}`;
  $('[data-weekday]').textContent = now.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
}

/** stagger index for entrance animations */
screens.forEach((el) => $$('[data-in]', el).forEach((n, i) => n.style.setProperty('--i', String(i))));

const portrait = document.querySelector<HTMLImageElement>('[data-portrait]');
if (portrait) {
  const missing = () => portrait.closest('.polaroid')?.classList.add('no-photo');
  // lazy images report complete with no size before they load, so only trust the error event
  portrait.addEventListener('error', missing);
}

/* ───────────── boot ───────────── */

async function boot() {
  dateChip();
  hud.hidden = false;
  typewriter($('[data-typewriter]'));

  // the canvas font must be ready before the first plate is measured
  await Promise.race([
    document.fonts.load('500 13px "IBM Plex Mono"'),
    new Promise((r) => setTimeout(r, 1200)),
  ]);

  const first = routeFromHash();
  current = first;
  swap(first, first);
  if (first === 'home') homePlate().bloom();
  root.classList.add('is-ready');
}

boot();
