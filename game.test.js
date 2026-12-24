import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './game.js';

const song = n => ({ title: `Song ${n}`, artist: `Artist ${n}`, preview: 'x', art: '' });
function table(n = 4) {
  const S = G.newGame();
  for (let i = 0; i < n; i++) G.join(S, `p${i}`, `t${i}`, `P${i}`);
  return S;
}
const pickAll = S => S.players.forEach((p, i) => G.act(S, p.id, { act: 'pick', song: song(i) }));

test('answer matching forgives accents, typos and remaster tags', () => {
  assert(G.looksRight('beyonce', 'Beyoncé'));
  assert(G.looksRight('beatles', 'The Beatles'));
  assert(G.looksRight('bohemian rapsody', 'Bohemian Rhapsody - Remastered 2011'));
  assert(G.looksRight('night fever', 'Night Fever (From "Saturday Night Fever")'));
  assert(G.looksRight('ymca', 'Y.M.C.A.', true));
  assert(!G.looksRight('', 'Hello'));
  assert(!G.looksRight('yellow', 'Hello'));
});

test('scoring: votes decide, sneaky bonus, off-theme penalty, floor at zero', () => {
  const S = table(4);
  Object.assign(S, { round: 2, theme: { text: 'Disco' }, order: ['p0'], picks: { p0: song(0) } });
  S.answers.p0 = {
    p1: { title: 'nonsense', artist: 'Artist 0', who: 'p0' },
    p2: { title: 'Song 0', artist: '', who: 'p1', double: true },
    p3: { title: 'wrong', artist: '', who: 'p1', double: true },
  };
  const yes = { title: true, artist: true }, no = { title: false, artist: false };
  S.votes.p0 = { p0: { p1: yes, p2: yes, p3: no }, p1: { p1: yes, p2: no, p3: no }, p2: { p1: no, p2: yes, p3: yes }, p3: { p1: yes, p2: yes, p3: yes } };
  const T = structuredClone(S);
  G.scoreRound(S);
  assert.deepEqual(S.players.map(p => p.points), [100, 250, 200, 0]); // p3: 2-2 tie is not a majority
  T.themeVotes = { p1: { p0: true }, p2: { p0: true }, p3: { p0: false } };
  T.players[0].points = 500;
  G.scoreRound(T);
  assert.equal(T.players[0].points, 400); // penalty, and no sneaky bonus
});

test('secrets stay secret until the reveal', () => {
  const S = table(3);
  G.advance(S); pickAll(S);
  assert.equal(S.phase, 'listen');
  const o = S.order[0], other = S.players.find(p => p.id !== o).id;
  assert(!JSON.stringify(G.tvView(S)).includes('Song '));
  assert.equal(G.phoneView(S, other).mine, false);
  assert(!JSON.stringify(G.phoneView(S, other)).includes('Song '));
  assert(!JSON.stringify([G.tvView(S), G.phoneView(S, other)]).includes('"t0"'));
  const T = structuredClone(S);
  T.answers[o] = Object.fromEntries(T.players.map(p => [p.id, { title: 'x', artist: '', who: null, done: true }]));
  T.idx = 0; T.phase = 'review';
  assert(G.tvView(T).rows.some(r => r.id === o), "the picker's bluff is listed like everyone else's");
  S.phase = 'theme'; S.chooser = o; S.cards = ['a', 'b', 'c'];
  assert.equal(G.phoneView(S, other).cards, undefined);
  assert.equal(G.tvView(S).cards, undefined);
});

test('shop limits', () => {
  const S = table(2);
  Object.assign(S, { phase: 'shop', round: 2 });
  S.players[0].points = 1000;
  const buy = m => G.act(S, 'p0', { act: 'buy', ...m });
  buy({ item: 'gold' });
  assert.throws(() => buy({ item: 'gold' }), /One Gold/);
  assert.throws(() => buy({ item: 'constructor' }), /Unknown/);
  assert.throws(() => buy({ item: 'curse', target: 'p0' }), /Choose a player/);
  buy({ item: 'curse', target: 'p1' }); buy({ item: 'spy' });
  assert.equal(S.players[0].points, 500);
  S.round = S.rounds;
  assert.throws(() => buy({ item: 'spy' }), /No more rounds/);
  assert.throws(() => G.act(S, 'p1', { act: 'buy', item: 'gold' }), /Not enough/);
});

test('heist: once per game, first right title takes the record', () => {
  const S = table(3);
  Object.assign(S, { phase: 'shop', round: 2 });
  assert.throws(() => G.act(S, 'p0', { act: 'buy', item: 'heist', target: 'p1' }), /cannot rob/);
  S.players[1].gold = 1;
  G.act(S, 'p0', { act: 'buy', item: 'heist', target: 'p1' });
  assert.throws(() => G.act(S, 'p2', { act: 'buy', item: 'heist', target: 'p1' }), /cannot rob/);
  G.advance(S);
  assert.equal(S.phase, 'heist');
  const steal = (id, guess) => G.act(S, id, { act: 'steal', idx: 0, guess });
  assert.throws(() => steal('p0', 'x'), /Wait/);
  S.heists[0].song = { title: 'Crazy in Love', artist: 'Beyoncé', preview: 'x' };
  assert(!JSON.stringify([G.phoneView(S, 'p0'), G.tvView(S)]).includes('Crazy'));
  assert.throws(() => steal('p2', 'crazy in love'), /not your heist/);
  steal('p1', 'love'); // part of a title is not enough
  assert.equal(S.resolved, false);
  steal('p0', 'crazy in luv');
  assert.deepEqual(S.players.map(p => p.gold), [1, 0, 0]);
  assert.throws(() => steal('p1', 'crazy in love'), /Too late/);
  G.advance(S);
  assert.equal(S.phase, 'theme');
  assert.equal(S.players[0].heist, 0);
});

test('a whole random game reaches the final', () => {
  for (let g = 0; g < 200; g++) {
    const S = table(2 + g % 5);
    const seen = new Set();
    for (let step = 0; S.phase !== 'final'; step++) {
      assert(step < 5000, `stuck in ${S.phase}`);
      seen.add(S.phase);
      G.tvView(S); S.players.forEach(p => G.phoneView(S, p.id));
      if (S.phase === 'heist') S.heists[S.idx].song ??= song('hit');
      const id = G.waiting(S)[0];
      if (!id || Math.random() < 0.05) { try { G.advance(S); } catch (e) { if (!e.user) throw e; } continue; }
      const others = S.players.filter(p => p.id !== id).map(p => p.id), rnd = a => a[Math.floor(Math.random() * a.length)];
      const m = {
        theme: { act: 'theme', text: S.cards[0] },
        pick: { act: 'pick', song: song(id + S.round) },
        listen: { act: 'answer', idx: S.idx, title: rnd(['', 'Song', 'x']), artist: '', who: rnd(others), done: true },
        review: { act: 'vote', idx: S.idx, votes: Object.fromEntries(S.players.map(p => [p.id, { title: Math.random() < 0.6 }])) },
        pickers: { act: 'themeVote', off: Object.fromEntries(others.map(o => [o, Math.random() < 0.4])) },
        shop: { act: 'leave' },
        heist: { act: 'steal', idx: S.idx, guess: rnd(['nope', 'song hit']) },
        dare: { act: 'dareResult', i: S.dares.findIndex(d => !d.result && d.from === id), did: Math.random() < 0.5 },
      }[S.phase];
      if (S.phase === 'shop') for (const item of Object.keys(G.SHOP)) { try { G.act(S, id, { act: 'buy', item, target: rnd(others), dare: G.DARES[0] }); } catch (e) { if (!e.user) throw e; } }
      if (S.phase === 'listen') for (const a of ['spy', 'double']) { try { G.act(S, id, { act: a, idx: S.idx }); } catch (e) { if (!e.user) throw e; } }
      G.act(S, id, m);
      assert(S.players.every(p => p.points >= 0 && p.gold >= 0));
    }
    assert(seen.has('results') && seen.has('shop'));
  }
});
