// Shows what players get for a list of searches:  node tools/searchtest.mjs [url] "search one" "search two"…
const [url = 'http://localhost:3000', ...list] = process.argv.slice(2);
const post = (path, b) => fetch(url + path, { method: 'POST', body: JSON.stringify(b) }).then(r => r.json());
const { code } = await post('/room', {}), { token } = await post('/api', { r: code, act: 'join', name: 'Search' });
for (const q of list) {
  const start = Date.now(), r = await fetch(`${url}/search?${new URLSearchParams({ r: code, token, q })}`).then(r => r.json());
  console.log(q.padEnd(30), `${((Date.now() - start) / 1000).toFixed(1)}s`, String(r.length ?? r.error).padStart(3), '|', (r.slice?.(0, 3) ?? []).map(s => `${s.title} / ${s.artist}`).join('  |  '));
}
