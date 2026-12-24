// Balance check: thousands of games with the real scoring and prices. Player 0 tries a strategy against gold-only players.
//   node tools/simulate.mjs [players] [games]      win: 100 = fair share, 150 = wins 1.5 times too often
// It is a rough family model (see SKILL and KNOW): trust the direction, not the decimals.
import * as G from '../game.js';
const n = Number(process.argv[2] ?? 6), games = Number(process.argv[3] ?? 2000), R = Math.random;
const SKILL = () => .25 + R() * .4, KNOW = .12; // chance to know a title; chance to simply know whose song it is
const shuffle = a => a.map(x => [R(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const ids = Array.from({ length: n }, (_, i) => `p${i}`);

function game(strategy) {
  const S = G.newGame(ids.map(id => ({ id, name: id }))), P = S.players, count = {}, seen = { Incognito: 0, Busted: 0, picks: 0 };
  P.forEach(p => { p.skill = SKILL(); });
  const best = [...P].sort((a, b) => b.skill - a.skill)[0].id;
  for (let round = 1; round <= 5; round++) {
    const last = round === 5, order = shuffle(ids).sort((a, b) => (count[a] ?? 0) - (count[b] ?? 0)).slice(0, G.MAX_SONGS);
    order.forEach(id => { count[id] = (count[id] ?? 0) + 1; });
    Object.assign(S, { order, twins: {}, theme: { text: 'x', double: last }, picks: Object.fromEntries(order.map(o => [o, { title: 'Song', artist: 'Band' }])), answers: {}, votes: {}, themeVotes: {}, gains: {} });
    for (const o of order) {
      S.answers[o] = {};
      if (R() < (P.find(p => p.id === o).cursed ? .25 : .07)) for (const id of ids) if (id !== o) (S.themeVotes[id] ??= {})[o] = true;
      for (const p of P) {
        if (p.id === o) continue;
        const know = R() < (strategy === 'disguise' && o === 'p0' ? 0 : KNOW), title = R() < p.skill, artist = R() < (title ? .7 : .15);
        let suspects = order.filter(x => x !== p.id);
        if (p.spy && !know) { p.spy--; const out = shuffle(suspects.filter(x => x !== o)).slice(0, Math.max(1, Math.floor(suspects.length / 2))); suspects = suspects.filter(x => !out.includes(x)); }
        const double = p.double > 0 && (title && artist ? R() < .9 : !title && R() < .03);
        if (double) p.double--;
        S.answers[o][p.id] = { title: title ? 'Song' : 'zzzzzz', artist: artist ? 'Band' : '', who: know ? o : suspects[Math.floor(R() * suspects.length)], double };
      }
    }
    G.scoreRound(S);
    seen.picks += order.length;
    for (const p of P) { p.cursed = false; for (const [why] of S.gains[p.id].parts) for (const k of ['Incognito', 'Busted']) if (why.includes(k)) seen[k]++; }
    const gold = G.priceOf(S, 'gold'), me = P[0];
    for (const p of P) for (let k = 0; p.points >= gold && (k < 1 || last); k++) { p.points -= gold; p.gold++; }
    const cost = G.SHOP[strategy]?.cost;
    if (!last && cost && me.points >= cost) {
      me.points -= cost;
      if (strategy === 'curse') G.ranked(S).find(p => p !== me).cursed = true; else me[strategy]++;
    }
  }
  const rank = G.ranked(S), top = rank.filter(p => p.gold === rank[0].gold && p.points === rank[0].points);
  return { win: top.includes(P[0]) ? 1 / top.length : 0, best: top.some(p => p.id === best) ? 1 / top.length : 0, gold: P.reduce((a, p) => a + p.gold, 0) / n, tie: rank[1].gold === rank[0].gold ? 1 : 0, incognito: seen.Incognito / seen.picks, busted: seen.Busted / seen.picks };
}
console.log(`${n} players, ${games} games each, win ±${Math.round(200 * n * Math.sqrt((1 / n) * (1 - 1 / n) / games))}`);
for (const strategy of ['gold only', 'spy', 'double', 'curse', 'disguise']) {
  const sum = {};
  for (let i = 0; i < games; i++) for (const [k, x] of Object.entries(game(strategy))) sum[k] = (sum[k] ?? 0) + x / games;
  console.log(`${strategy.padEnd(10)} win ${Math.round(sum.win * n * 100).toString().padStart(4)} | gold/player ${sum.gold.toFixed(2)} | tie on gold ${Math.round(sum.tie * 100)}% | best player wins ${Math.round(sum.best * 100)}% | incognito ${(sum.incognito * 100).toFixed(1)}% | busted ${(sum.busted * 100).toFixed(1)}%`);
}
