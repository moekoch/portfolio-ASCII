import { Plate } from './ascii';
import { Agate, type Slice } from './agate';

const SECTIONS = ['projects', 'research', 'experience', 'skills', 'about', 'contact'] as const;
type Section = (typeof SECTIONS)[number];
type Route = 'home' | Section;

/* visitors can pause motion and turn single-key shortcuts off; both are remembered */
const saved = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const remember = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private window: it just won't be remembered */
  }
};
let calm = saved('motion') ? saved('motion') === 'off' : matchMedia('(prefers-reduced-motion: reduce)').matches;
let shortcuts = saved('shortcuts') !== 'off';
/** same test as the one around everything in phone.css */
const phone = matchMedia('(max-width: 640px), (max-width: 1000px) and (max-height: 500px)');
const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;
const $$ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];

const root = document.documentElement;
const screens = new Map<Route, HTMLElement>($$('[data-screen]').map((el) => [el.dataset.screen as Route, el]));
const sbar = $('[data-sbar]');
const pbar = $('[data-pbar]');
const hud = $('[data-hud]');
const wipeBars = $$('[data-wipe] span');
const menu = $('[data-menu]');
const menuLinks = $$<HTMLAnchorElement>('a[data-route]', menu);
const menuCursor = $('.menu__cursor', menu);

const stoneHost = $('[data-stone]');
const stone = new Agate(stoneHost, $<HTMLCanvasElement>('canvas', stoneHost), calm);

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
    if (!p) plates.set(c, (p = new Plate(c, calm)));
    return p;
  });
const homePlate = () => platesIn(screens.get('home')!)[0];

/* ───────────── main menu ───────────── */

const caption = {
  name: $('[data-caption-name]'),
  note: $('[data-caption-note]'),
};

function placeCursor() {
  const a = menuLinks[selected];
  if (!a) return;
  const li = a.parentElement!;
  menuCursor.style.setProperty('--x', `${li.offsetLeft}px`);
  menuCursor.style.setProperty('--y', `${li.offsetTop}px`);
  menuCursor.style.setProperty('--h', `${li.offsetHeight}px`);
  menuCursor.style.setProperty('--w', `${a.offsetWidth}px`);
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
  stone.stir(a.dataset.route as Slice);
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
const projectEye = $('.cases__eye');

function selectProject(i: number, focus = false) {
  const n = tabs.length;
  project = ((i % n) + n) % n;
  tabs.forEach((t, k) => {
    const on = k === project;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    panels[k].hidden = !on;
  });
  // the eye shows the project's screenshot, or its specimen when there isn't one
  if ($(`.shot[data-shot="${project}"]`, projectEye)) projectEye.dataset.shot = String(project);
  else delete projectEye.dataset.shot;
  if (focus) tabs[project].focus({ preventScroll: true });
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => selectProject(i));
  t.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && selectProject(i));
});
selectProject(0);

/* ───────────── routing and transitions ───────────── */

const routeFromHash = (): Route => {
  const h = location.hash.slice(1) as Section;
  return SECTIONS.includes(h) ? h : 'home';
};

const title = (s: Section) => s[0].toUpperCase() + s.slice(1);

/** point the phone bar's arrows at the sections on either side */
function aimSteps(here: Section) {
  $$<HTMLAnchorElement>('[data-step-section]', pbar).forEach((a) => {
    const n = SECTIONS.length;
    const next = SECTIONS[(SECTIONS.indexOf(here) + Number(a.dataset.stepSection) + n) % n];
    a.dataset.route = next;
    a.href = `#${next}`;
    $('span', a).textContent = title(next);
  });
}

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
  stone.moveTo(el.querySelector<HTMLElement>('[data-eye]'), to, to === 'home');
  sbar.hidden = to === 'home';
  $$<HTMLAnchorElement>('ol a', sbar).forEach((a) =>
    a.dataset.route === to ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'),
  );
  sbar.querySelector('[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  pbar.hidden = to === 'home';
  if (to !== 'home') aimSteps(to);
  hud.hidden = to !== 'home';
  document.title =
    to === 'home' ? 'Morgan Koch — computer science, computational biology' : `${title(to)} — Morgan Koch`;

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

  if (calm) {
    swap(to, from);
    return;
  }

  busy = true;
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

/* ───────────── About: triangle down to the art ───────────── */

$('[data-cue]').addEventListener('click', () => {
  const more = $('[data-more]');
  more.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
  $('[tabindex="-1"]', more).focus({ preventScroll: true });
});

// the panels slam in the first time they come into view
const trio = $('[data-more]');
new IntersectionObserver(([e], io) => {
  if (!e.isIntersecting) return;
  trio.classList.add('is-seen');
  io.disconnect();
}, { threshold: 0.12 }).observe(trio);

/* ───────────── drawings ───────────── */

const viewer = $<HTMLDialogElement>('[data-viewer]');
const viewerImg = $<HTMLImageElement>('[data-viewer-img]');
const drawings = $$<HTMLAnchorElement>('[data-art]');
let drawing = 0;

function showDrawing(i: number) {
  drawing = (i + drawings.length) % drawings.length;
  const a = drawings[drawing];
  viewerImg.removeAttribute('src'); // never show the last drawing under the next one's description
  viewerImg.width = Number(a.dataset.w);
  viewerImg.height = Number(a.dataset.h);
  viewerImg.alt = $<HTMLImageElement>('img', a).alt;
  viewerImg.src = a.href;
  $('[data-viewer-count]').textContent = `${drawing + 1} of ${drawings.length}`;
}

drawings.forEach((a, i) =>
  a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    showDrawing(i);
    viewer.showModal();
  }),
);
$$('[data-viewer-step]').forEach((b) => b.addEventListener('click', () => showDrawing(drawing + Number(b.dataset.viewerStep))));
$('[data-viewer-close]').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', (e) => e.target === viewer && viewer.close());
addEventListener('popstate', () => viewer.close());

/* ───────────── phones: details behind a tap ───────────── */

const drawer = $<HTMLDialogElement>('[data-drawer]');
const drawerBody = $('[data-drawer-body]');

/** show a copy of one piece of the page; phone.css trims only the original */
function openDrawer(source: HTMLElement) {
  const copy = source.cloneNode(true) as HTMLElement;
  // the copy is only for reading, so nothing in it may clash with the page
  for (const n of [copy, ...$$('*', copy)]) {
    for (const k of ['id', 'role', 'tabindex', 'aria-labelledby', 'data-in', 'data-panel']) n.removeAttribute(k);
  }
  drawerBody.replaceChildren(copy);
  drawer.setAttribute('aria-label', $('h2, h3', source).textContent!);
  // its own history entry, so the phone's Back button closes it
  history.pushState({ drawer: true }, '');
  drawer.showModal();
  drawerBody.scrollTop = 0;
  drawerBody.focus({ preventScroll: true });
}
drawer.addEventListener('close', () => history.state?.drawer && history.back());
drawer.addEventListener('click', (e) => e.target === drawer && drawer.close());
$('[data-drawer-close]').addEventListener('click', () => drawer.close());
addEventListener('popstate', () => drawer.close());
phone.addEventListener('change', () => !phone.matches && drawer.close());

$$('[data-more-of]').forEach((b) => b.addEventListener('click', () => openDrawer(b.closest<HTMLElement>(b.dataset.moreOf!)!)));
$$('.case__shot').forEach((img) => img.addEventListener('click', () => phone.matches && openDrawer(img.closest<HTMLElement>('.case')!)));

/** a see-through button over a whole row, hidden off phones */
function opener(row: HTMLElement, label: string, onTap: (b: HTMLButtonElement) => void) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'opener';
  b.setAttribute('aria-label', `${label}: ${$('h3', row).textContent}`);
  b.addEventListener('click', () => onTap(b));
  row.append(b);
  return b;
}

const slots = $$('.slot');
const slotButtons = slots.map((row) =>
  opener(row, 'Where I used it', (b) => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    slotButtons.forEach((other, i) => {
      const on = open && other === b;
      other.setAttribute('aria-expanded', String(on));
      slots[i].classList.toggle('is-open', on);
    });
  }),
);
slotButtons.forEach((b) => b.setAttribute('aria-expanded', 'false'));

/* ───────────── keyboard ───────────── */

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (viewer.open) {
    // Esc closes it natively
    if (e.key === 'ArrowRight') showDrawing(drawing + 1);
    else if (e.key === 'ArrowLeft') showDrawing(drawing - 1);
    return;
  }
  if (drawer.open) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const onControl = (e.target as Element).closest?.('a, button') != null;

  // everything has an arrow, Enter or Esc equivalent, so letters and digits can be switched off
  if (!shortcuts && k.length === 1) return;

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

/* ───────────── settings ───────────── */

const motionButton = $<HTMLButtonElement>('[data-motion]');
const shortcutButton = $<HTMLButtonElement>('[data-shortcuts]');

function showSettings() {
  root.classList.toggle('calm', calm);
  root.classList.toggle('no-shortcuts', !shortcuts);
  $('span', motionButton).textContent = calm ? 'Play motion' : 'Pause motion';
  $('span', shortcutButton).textContent = shortcuts ? 'Turn off key shortcuts' : 'Turn on key shortcuts';
}
showSettings();

motionButton.addEventListener('click', () => {
  calm = !calm;
  remember('motion', calm ? 'off' : 'on');
  showSettings();
  stone.setStill(calm);
  plates.forEach((p) => p.setStill(calm));
  platesIn(screens.get(current)!).forEach((p) => p.start());
});
shortcutButton.addEventListener('click', () => {
  shortcuts = !shortcuts;
  remember('shortcuts', shortcuts ? 'on' : 'off');
  showSettings();
});

/* ───────────── small touches ───────────── */

/** types the intro out; phones get it a sentence at a time, and a tap brings the next */
function typewriter(el: HTMLElement) {
  const full = el.textContent!.replace(/\s+/g, ' ').trim();
  const box = el.closest<HTMLElement>('[data-dialogue]')!;
  const live = document.createElement('span');
  live.className = 'tw__live';
  live.setAttribute('aria-hidden', 'true');
  let pages: string[] = [];
  let page = 0;
  let wait = 0;
  let timer = 0;

  const stop = () => {
    clearTimeout(wait);
    clearInterval(timer);
  };
  const finish = () => {
    stop();
    live.textContent = pages[page];
    box.classList.add('is-done');
  };
  const type = (delay: number) => {
    stop();
    box.dataset.page = `${page + 1}/${pages.length}`;
    if (calm) return finish();
    box.classList.remove('is-done');
    live.textContent = '';
    let n = 0;
    wait = window.setTimeout(() => {
      timer = window.setInterval(() => {
        n += 2;
        live.textContent = pages[page].slice(0, n);
        if (n >= pages[page].length) finish();
      }, 26);
    }, delay);
  };
  // every sentence stays in the page unseen: it holds the box's size and is what screen readers read
  const lay = () => {
    pages = phone.matches ? full.match(/[^.]+\./g)!.map((s) => s.trim()) : [full];
    page = 0;
    const ghosts = pages.map((text) => {
      const ghost = document.createElement('span');
      ghost.className = 'tw__ghost';
      ghost.textContent = `${text} `;
      return ghost;
    });
    el.replaceChildren(...ghosts, live);
  };

  box.addEventListener('click', () => {
    if (!box.classList.contains('is-done')) return finish();
    if (pages.length < 2) return;
    page = (page + 1) % pages.length;
    type(0);
  });
  phone.addEventListener('change', () => {
    lay();
    type(0);
    finish();
  });
  lay();
  type(650);
}

function dateChip() {
  const now = new Date();
  $('[data-month]').textContent = `${now.getMonth() + 1}`;
  $('[data-day]').textContent = `${now.getDate()}`;
  $('[data-weekday]').textContent = now.toLocaleDateString('en-US', { weekday: 'long' });
}

/** stagger index for entrance animations */
screens.forEach((el) => $$('[data-in]', el).forEach((n, i) => n.style.setProperty('--i', String(i))));

const portrait = document.querySelector<HTMLImageElement>('[data-portrait]');
if (portrait) {
  const missing = () => portrait.closest('.about__eye')?.classList.add('no-photo');
  // lazy images report complete with no size before they load, so only trust the error event
  portrait.addEventListener('error', missing);
}

/* ───────────── boot ───────────── */

function boot() {
  dateChip();
  typewriter($('[data-typewriter]'));

  const first = routeFromHash();
  current = first;
  swap(first, first);
  if (first === 'home') homePlate().bloom();
  root.classList.add('is-ready');

  // show the page first, then redraw the specimens once their font arrives
  document.fonts.load('500 13px "IBM Plex Mono"').then(() => plates.forEach((p) => p.refresh()));
}

boot();
