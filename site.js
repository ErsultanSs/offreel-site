// Offreel site.
const SITE = { appStoreURL: 'https://apps.apple.com/app/id6833414771' };
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

$$('[data-appstore]').forEach(a => { a.href = SITE.appStoreURL; a.rel = 'noopener'; });
$$('[data-year]').forEach(e => e.textContent = new Date().getFullYear());
requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('ready')));

// Nav turns to frosted glass once the page moves.
const nav = $('#nav');
const onNav = () => nav.classList.toggle('solid', scrollY > 24);
addEventListener('scroll', onNav, { passive: true }); onNav();

// Reveal on scroll.
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .16, rootMargin: '0px 0px -8% 0px' });
$$('.reveal').forEach(el => io.observe(el));

// Statement: pinned; characters write themselves in with scroll, the key phrase gets underlined.
const kin = $('[data-kinetic]'), stmt = $('[data-statement]');
if (kin) {
  const wrap = node => {
    [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(t => {
          if (!t) return;
          if (/^\s+$/.test(t)) { frag.append(t); return; }
          const w = document.createElement('span'); w.style.whiteSpace = 'nowrap';
          [...t].forEach(ch => { const c = document.createElement('span'); c.className = 'c'; c.textContent = ch; w.append(c); });
          frag.append(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') wrap(n);
    });
  };
  wrap(kin);
  const m = $('[data-mark]', kin);
  if (m) m.insertAdjacentHTML('beforeend', '<svg class="mark" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true"><path d="M3 8.5 C 45 4, 95 3.5, 150 6 S 190 9, 197 5"/></svg>');
}
const chars = kin ? $$('.c', kin) : [];
const markPath = kin && $('.mark path', kin), markChars = kin ? $$('[data-mark] .c', kin) : [];
const stBar = stmt && $('.st-bar i', stmt);
if (markPath) { const L = markPath.getTotalLength(); markPath.style.strokeDasharray = L; markPath.style.strokeDashoffset = L; markPath.dataset.len = L; }

// Story: the step follows the scroll position inside the tall section.
const story = $('[data-story]');
const steps = story ? $$('.step', story) : [], phones = story ? $$('.ph', story) : [], dots = story ? $$('.dots i', story) : [];
const sw = story && $('.switch', story);
const ICON = {
  reels: '<svg viewBox="0 0 24 24" fill=none stroke="#C2602A" stroke-width=1.9 stroke-linejoin=round><rect x=3 y=3 width=18 height=18 rx=5 /><path d="M10 8.6v6.8l5.6-3.4z" fill="#C2602A"/></svg>',
  shorts: '<svg viewBox="0 0 24 24" fill=none stroke="#C2602A" stroke-width=1.9 stroke-linejoin=round><rect x=6 y=2.5 width=12 height=19 rx=3 /><path d="M10.5 9.5v5l4-2.5z" fill="#C2602A"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill=none stroke="#C2602A" stroke-width=1.9 stroke-linejoin=round><path d="M12 3l7 3v5.5c0 4.5-3 7.6-7 9.5-4-1.9-7-5-7-9.5V6z"/><path d="M9 12l2.2 2.2L15.5 10"/></svg>',
  focus: '<svg viewBox="0 0 24 24" fill=none stroke="#C2602A" stroke-width=1.9><circle cx=12 cy=12 r=8 /><circle cx=12 cy=12 r=3 fill="#C2602A"/></svg>',
};
const SWITCHES = [['reels', 'Hide Reels'], ['shorts', 'Hide Shorts'], ['shield', 'Lite mode for native apps'], ['focus', 'Focus · 25 min'], null];
let current = -1, flipTimer;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// Discrete bits (dots, the switch card) follow the nearest step.
function setStep(i) {
  if (i === current) return; current = i;
  dots.forEach((d, k) => d.classList.toggle('on', k === i));
  steps.forEach((s, k) => s.style.pointerEvents = k === i ? 'auto' : 'none');
  if (!sw) return;
  clearTimeout(flipTimer);
  sw.classList.remove('show', 'flip');
  const spec = SWITCHES[i];
  if (spec) {
    $('.ic', sw).innerHTML = ICON[spec[0]]; $('.lab', sw).textContent = spec[1];
    flipTimer = setTimeout(() => { sw.classList.add('show'); flipTimer = setTimeout(() => sw.classList.add('flip'), reduce ? 0 : 420); }, reduce ? 0 : 120);
  }
}
// Continuous part: v is a float step index; each step holds, then crossfades into the next with the scroll.
function scrub(v) {
  steps.forEach((s, k) => {
    const d = v - k, a = Math.abs(d);
    s.style.opacity = clamp(1 - a * 1.8);
    s.style.transform = `translateY(${-d * 46}px)`;
    s.style.filter = reduce ? 'none' : `blur(${Math.min(8, a * 10)}px)`;
  });
  phones.forEach((p, k) => {
    const d = v - k, a = Math.abs(d);
    p.style.opacity = clamp(1 - a * 2.1);
    p.style.transform = reduce ? 'none' : `translateY(${-d * 70}px) rotate(${d * 3}deg) scale(${1 - Math.min(a, 1) * 0.06})`;
  });
  if (sw) sw.style.setProperty('--near', clamp(1 - Math.abs(v - Math.round(v)) * 3.2));
}

// One rAF loop for every scroll-driven effect.
let ticking = false;
function frame() {
  ticking = false;
  const vh = innerHeight;
  if (stmt && chars.length) {
    const r = stmt.getBoundingClientRect();
    const p = clamp(-r.top / (r.height - vh));
    const k = smooth(0.06, 0.82, p) * chars.length;
    chars.forEach((c, i) => c.classList.toggle('lit', i < k));
    if (stBar) stBar.style.transform = `scaleX(${p})`;
    if (markPath && markChars.length) {
      const first = chars.indexOf(markChars[0]), last = chars.indexOf(markChars[markChars.length - 1]);
      const mp = clamp((k - last) / 10);
      markPath.style.strokeDashoffset = (+markPath.dataset.len) * (1 - mp);
    }
  }
  if (story) {
    const r = story.getBoundingClientRect();
    const p = clamp(-r.top / (r.height - vh));
    const t = clamp(p * steps.length - 0.5, 0, steps.length - 1);
    const base = Math.floor(t), f = t - base;
    const v = Math.min(steps.length - 1, base + smooth(0.28, 0.72, f));
    scrub(v); setStep(Math.round(v));
  }
}
const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); frame();

// Film: plays only while on screen; sound on request.
const film = $('#filmvid'), snd = $('#sound');
if (film) {
  new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { film.preload = 'auto'; film.play().catch(() => {}); } else film.pause(); }), { threshold: .4 }).observe(film);
  snd.addEventListener('click', () => { film.muted = !film.muted; snd.textContent = film.muted ? 'Sound off' : 'Sound on'; snd.setAttribute('aria-label', film.muted ? 'Turn sound on' : 'Turn sound off'); if (!film.muted) film.play(); });
}

// FAQ.
$$('.qa button').forEach(b => b.addEventListener('click', () => {
  const qa = b.parentElement, open = !qa.classList.contains('open');
  qa.classList.toggle('open', open); b.setAttribute('aria-expanded', String(open));
}));

// Plan: the same if–then rules as the app's Plan tab; the card rewrites itself as you choose.
const bed = $('#bed'), focus = $('#focus'), limit = $('#limit'), hrs = $('#hours');
if (bed && hrs) {
  const rows = { bed: $('#r-bed'), focus: $('#r-focus'), limit: $('#r-limit') }, back = $('#back'), oh = $('#o-hours');
  let shown = Math.round(+hrs.value / 2 * 365), anim;
  const set = (el, text) => { if (el.textContent === text) return; el.classList.add('swap'); setTimeout(() => { el.textContent = text; el.classList.remove('swap'); }, reduce ? 0 : 160); };
  function update() {
    set(rows.bed, `Feeds sleep at ${bed.value}`);
    set(rows.focus, `${focus.value}-minute Focus, one tap`);
    set(rows.limit, `${limit.value} min a day per app`);
    const h = +hrs.value; oh.textContent = (h % 1 ? h.toFixed(1) : h) + ' h';
    hrs.style.setProperty('--p', ((h - hrs.min) / (hrs.max - hrs.min) * 100) + '%');
    const to = Math.round(h / 2 * 365), from = shown, t0 = performance.now(), dur = reduce ? 0 : 450;
    cancelAnimationFrame(anim);
    const step = t => { const k = dur ? clamp((t - t0) / dur) : 1, e = 1 - Math.pow(1 - k, 3); shown = Math.round(from + (to - from) * e); back.textContent = shown.toLocaleString('en-US'); if (k < 1) anim = requestAnimationFrame(step); };
    anim = requestAnimationFrame(step);
  }
  [bed, focus, limit].forEach(el => el.addEventListener('change', update));
  hrs.addEventListener('input', update);
  update();
}
