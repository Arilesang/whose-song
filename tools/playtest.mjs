// Plays a whole game over HTTP: one host (the TV) and N simulated phones. Exit code 1 if anything goes wrong.
//   node tools/playtest.mjs [url] [players] [rounds]      default: http://localhost:3000 5 3
// Add "auto" as a 4th argument to never press the TV button: the timers must finish the game (start the server with SPEED=10).
const [url = 'http://localhost:3000', count = '5', rounds = '3', auto] = process.argv.slice(2);
const LIMIT = 120_000, started = Date.now(), errors = [], trail = [], sleep = ms => new Promise(r => setTimeout(r, ms));
const SONGS = ['sweet caroline', 'take on me', 'mamma mia abba', 'wannabe spice girls', 'hotel california', 'september earth wind fire', 'last christmas wham', 'dancing queen abba', 'thriller michael jackson',
  'africa toto', 'believe cher', 'hello adele', 'billie jean', 'jolene dolly parton', 'yellow coldplay', 'respect aretha franklin', 'feliz navidad'];
const pick = a => a[Math.floor(Math.random() * a.length)];
const post = async (path, body) => { const r = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { ok: r.ok, ...await r.json() }; };
async function listen(query, onView) {
  const r = await fetch(`${url}/events?${new URLSearchParams(query)}`);
  if (!r.ok) throw new Error(`stream ${r.status}`);
  let buf = '';
  for await (const chunk of r.body.pipeThrough(new TextDecoderStream())) {
    buf += chunk;
    for (let i; (i = buf.indexOf('\n\n')) >= 0; buf = buf.slice(i + 2)) { const m = buf.slice(0, i); if (m.startsWith('data: ')) onView(JSON.parse(m.slice(6))); }
  }
}
const finish = why => {
  console.log(trail.join(' '));
  console.log(why, `${Math.round((Date.now() - started) / 1000)}s`, errors.length ? errors : 'no errors');
  process.exit(errors.length || why !== 'FINISHED' ? 1 : 0);
};
setTimeout(() => finish('TIMED OUT'), LIMIT);

const { code, key } = await post('/room', {});
console.log(`room ${code} on ${url}`);
let tv;
listen({ r: code, key }, v => { tv = v; }).catch(e => errors.push(`TV: ${e.message}`));

for (let i = 0; i < Number(count); i++) {
  const name = `Bot${i + 1}`, { token } = await post('/api', { r: code, act: 'join', name });
  const act = async m => { const o = await post('/api', { r: code, token, ...m }); if (!o.ok && !/^Too late|^Voting|cannot rob|already cursed/.test(o.error)) errors.push(`${name} ${m.act}: ${o.error}`); };
  let step = '';
  const play = async v => {
    const others = v.names?.filter(p => p.id !== v.me.id).map(p => p.id);
    if (v.phase === 'theme' && v.mine) await act({ act: 'theme', text: pick(v.cards) });
    if (v.phase === 'pick' && !v.sitOut) {
      const r = await fetch(`${url}/search?${new URLSearchParams({ r: code, token, q: SONGS[(i + v.round) % SONGS.length] })}`), found = await r.json();
      if (!r.ok || !found.length) return errors.push(`${name} search: ${found.error ?? 'nothing found'}`);
      await act({ act: 'pick', song: found[0] });
    }
    if (v.phase === 'listen') {
      if (!v.mine) for (const item of ['spy', 'double']) if (v.me[item]) await act({ act: item, idx: v.idx });
      await act({ act: 'answer', idx: v.idx, title: pick(['Africa', 'dunno', '']), artist: pick(['Wham', '']), who: pick(v.suspects), done: true });
    }
    if (v.phase === 'review' && v.rows.length && !v.resolved) await act({ act: 'vote', idx: v.idx, votes: Object.fromEntries(v.rows.map(r => [r.id, r.guess])) });
    if (v.phase === 'pickers' && v.rows.length && !v.resolved) await act({ act: 'themeVote', off: {} });
    if (v.phase === 'shop') {
      let money = v.me.points;
      for (const item of ['gold', 'spy', 'double', 'curse']) if (money >= v.shop[item].cost && (!v.last || item === 'gold')) { money -= v.shop[item].cost; await act({ act: 'buy', item, target: pick(others) }); }
      if (v.robbable.length) await act({ act: 'buy', item: 'heist', target: pick(v.robbable) });
      await act({ act: 'leave' });
    }
  };
  listen({ r: code, token }, v => {
    const now = [v.phase, v.round, v.idx].join();
    if (now === step) return;
    step = now; play(v).catch(e => errors.push(`${name}: ${e.message}`));
  }).catch(e => errors.push(`${name}: ${e.message}`));
}

// The host: presses the TV button whenever the game waits for it.
while (!tv) await sleep(50);
await post('/api', { r: code, key, act: 'rounds', n: Number(rounds) });
await sleep(300);
for (let since = Date.now(), last = ''; ; await sleep(80)) {
  const v = tv, now = [v.phase, v.round, v.idx, v.resolved].join();
  if (now !== last) { last = now; since = Date.now(); if (!trail.at(-1)?.startsWith(v.phase + v.round)) trail.push(v.phase + v.round); }
  if (v.phase === 'final') { console.log(`${v.players.length} players, gold records: ${v.players.map(p => p.gold).join(' ')}`); finish('FINISHED'); }
  const stuck = Date.now() - since > 20_000;
  if (stuck) errors.push(`stuck in ${v.phase}${v.round}, waiting for ${v.waiting.length}`);
  if (stuck || v.phase === 'lobby' || (!auto && (v.phase === 'results' || v.resolved || (v.phase === 'heist' && v.ready)))) { await post('/api', { r: code, key, act: 'next', phase: v.phase, idx: v.idx, resolved: v.resolved }); await sleep(200); }
}
