// Shared by the TV and phone pages: language of this device, and the rulebook window.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let lang = localStorage.lang ?? (navigator.language?.startsWith('fr') ? 'fr' : 'en');
const t = (s, ...args) => tr(lang, s, ...args);
function applyLang() {
  document.documentElement.lang = lang;
  document.title = t('Whose Song Is It?');
  document.getElementById('rules-title').textContent = t('Rulebook');
  document.getElementById('rules-close').ariaLabel = t('Close');
  document.getElementById('rules-body').innerHTML = '';
}
function toggleLang() { lang = localStorage.lang = lang === 'fr' ? 'en' : 'fr'; applyLang(); render(); }
// The timer of the current step: a bar across the top of the screen, and the seconds in #time.
let time = null, ends = 0;
function setTime(x) { time = x; ends = x ? Date.now() + x.left : 0; }
const timeLeft = () => !time ? Infinity : time.paused ? time.left : Math.max(0, ends - Date.now());
function drawClock() {
  const left = timeLeft(), secs = Math.ceil(left / 1000), el = document.getElementById('time');
  document.getElementById('bar').style.transform = `scaleX(${time ? Math.min(1, left / time.total) : 0})`;
  document.body.classList.toggle('soon', !!time && !time.paused && secs <= 5);
  if (!el) return;
  const text = !time ? '' : time.paused ? '⏸' : secs < 60 ? String(secs) : `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  if (el.textContent !== text) el.textContent = text;
}
setInterval(drawClock, 200);
// A new step fades in instead of jumping (scale, not a slide: moving the page down flashes a scrollbar).
function fadeIn(el) { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'ease-out' }); }
// The points board in the rulebook: group size and last-round switch update every number.
const points = { n: 0, x2: false };
function drawBoard() {
  const body = document.getElementById('rules-body');
  document.getElementById('board-n').textContent = points.n;
  document.getElementById('board-x2').setAttribute('aria-pressed', points.x2);
  body.classList.toggle('x2', points.x2);
  for (const b of body.querySelectorAll('[data-step]')) b.disabled = points.n + Number(b.dataset.step) < 2 || points.n + Number(b.dataset.step) > 16;
  for (const el of body.querySelectorAll('.value')) {
    const text = el.dataset.sign + (el.dataset.each ? el.dataset.each * points.n : Number(el.dataset.flat)) * (points.x2 ? 2 : 1);
    if (el.textContent === text) continue;
    el.textContent = text;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); // restarts the animation
  }
  const gold = document.getElementById('board-gold');
  gold.textContent = '⭐ ' + gold.dataset.each * Math.min(gold.dataset.max, Math.max(3, points.n));
}
document.getElementById('rules-body').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.step) { points.n += Number(b.dataset.step); return drawBoard(); }
  if (b.id === 'board-x2') { points.x2 = !points.x2; return drawBoard(); }
  if (b.classList.contains('tile')) {
    for (const x of e.currentTarget.querySelectorAll('.tile')) x.setAttribute('aria-pressed', x === b);
    document.getElementById('board-why').innerHTML = `${b.querySelector('.icon').textContent} ${b.querySelector('.why').innerHTML}`;
  }
});
async function openRules() {
  const d = document.getElementById('rules'), b = document.getElementById('rules-body');
  if (!b.innerHTML) { b.textContent = t('Loading…'); try { const r = await fetch('/rules?lang=' + lang); if (!r.ok) throw 0; b.innerHTML = await r.text(); } catch { b.innerHTML = ''; return; } }
  const here = (v?.players ?? v?.names)?.length ?? 0; // starts at the size of this game
  points.n = here >= 2 ? here : points.n || 6;
  drawBoard();
  if (!d.open) { d.showModal(); d.scrollTop = 0; }
}
document.getElementById('rules').addEventListener('click', e => { if (e.target.id === 'rules') e.target.close(); });
applyLang();
