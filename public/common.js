// Shared by the TV and phone pages: language of this device, and the rulebook window.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let lang = localStorage.lang ?? (navigator.language?.startsWith('fr') ? 'fr' : 'en');
const t = (s, ...args) => tr(lang, s, ...args);
function applyLang() {
  document.documentElement.lang = lang;
  document.title = t('Whose Song Is It?');
  document.getElementById('rules-title').textContent = t('Rulebook');
  document.getElementById('rules-close').textContent = t('Close');
  document.getElementById('rules-body').innerHTML = '';
}
function toggleLang() { lang = localStorage.lang = lang === 'fr' ? 'en' : 'fr'; applyLang(); render(); }
async function openRules() {
  const d = document.getElementById('rules'), b = document.getElementById('rules-body');
  if (!b.innerHTML) { b.textContent = t('Loading…'); try { const r = await fetch('/rules?lang=' + lang); if (!r.ok) throw 0; b.innerHTML = await r.text(); } catch { b.innerHTML = ''; return; } }
  if (!d.open) { d.showModal(); d.scrollTop = 0; }
}
document.getElementById('rules').addEventListener('click', e => { if (e.target.id === 'rules') e.target.close(); });
applyLang();
