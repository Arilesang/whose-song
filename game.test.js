import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as G from './game.js';
import './public/fr.js';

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

test('search knows when a store lacks the song', () => {
  assert(G.covers('zoo de kaaris', { title: 'Zoo', artist: 'Kaaris' }));
  assert(!G.covers('zoo de kaaris', { title: 'Comme le père à Malcolm', artist: 'Kaaris' }));
  assert(G.covers('celine dion noel', { title: 'Noël blanc', artist: 'Céline Dion' }));
  assert(!G.covers('fly me to the moon sinatra', { title: 'Fly Me to the Moon', artist: 'The Macarons Project' }));
  assert(!G.covers('', { title: 'Zoo', artist: 'Kaaris' }));
  assert(G.covers('drill fr 4', { title: 'Drill FR 4 (feat. Freeze Corleone)', artist: 'Gazo' }));
  assert(!G.covers('drill fr 4', { title: 'Drill Fr4 Afro', artist: 'DJ Anilson' }));
  assert(!G.covers('drill fr 4', { title: 'Drill FR4² (Instrumental)', artist: '4102' }));
});

test('search forgives spelling mistakes', () => {
  assert.equal(G.closeness("dalida gigi l'amoso", "Gigi l'amoroso Dalida"), 3);
  assert(G.allClose('Johnny Hallyday', 'johny haliday allumer le feu'));
  assert(!G.allClose('Jacques Dutronc', 'jacques brel amsterdam'));
});

test('scoring: votes decide, Incognito, off-theme penalty, floor at zero', () => {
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
  assert.deepEqual(S.players.map(p => p.points), [0, 250, 200, 0]); // p3: 2-2 tie is not a majority
  T.themeVotes = { p1: { p0: true }, p2: { p0: true }, p3: { p0: false } };
  T.players[0].points = 500;
  G.scoreRound(T);
  assert.equal(T.players[0].points, 400); // penalty
  const I = structuredClone(T);
  I.players[0].points = 0; I.themeVotes = {}; I.answers.p0.p1.who = 'p2'; // now everyone who guesses is wrong
  G.scoreRound(I);
  assert.equal(I.players[0].points, 120); // 30 x 4 players
  I.players[0].points = 0;
  for (const a of Object.values(I.answers.p0)) a.who = null; // nobody even tried: no bonus
  G.scoreRound(I);
  assert.equal(I.players[0].points, 0);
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
  assert.equal(G.tvView(T).preview, T.picks[o].preview, 'the recap plays the song on screen');
  S.phase = 'theme'; S.chooser = o; S.cards = ['a', 'b', 'c'];
  assert.equal(G.phoneView(S, other).cards, undefined);
  assert.equal(G.tvView(S).cards, undefined);
});

test('shop limits', () => {
  const S = table(2);
  Object.assign(S, { phase: 'shop', round: 2 });
  S.players[0].points = 1000; // 2 players still pay the 3-player price, 450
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

test('a cursed player always gets a rule that is possible with the theme', () => {
  for (const text of [...G.THEMES, 'Free pick: any song you love']) {
    const ok = G.CURSES.filter(([, clash]) => !clash.test(text));
    assert(ok.length >= 4, `only ${ok.length} curses fit "${text}"`);
  }
  const S = table(3);
  Object.assign(S, { phase: 'theme', round: 2, chooser: 'p0', cards: ['The 2000s'], curses: { p1: 'p0', p2: 'p0' } });
  G.act(S, 'p0', { act: 'theme', text: 'The 2000s' });
  assert(!/1990|older|last 10/.test(Object.values(S.curses).join()));
  assert.notEqual(S.curses.p1, S.curses.p2);
});

test('big groups take turns picking, and curses wait for that turn', () => {
  const S = table(16), counts = {};
  assert.throws(() => G.join(S, 'x', 'x', 'X'), /full/);
  assert.equal(G.priceOf(S, 'gold'), 1200);
  let cursed;
  for (let round = 1; round <= 4; round++) {
    G.advance(S); // lobby or shop: starts the round
    if (S.phase === 'theme') G.advance(S);
    assert.equal(S.phase, 'pick');
    assert.equal(S.pickers.length, 8);
    if (round === 2) assert(!S.pickers.includes(cursed) && !S.curses[cursed] && S.nextCurses[cursed]);
    if (round === 3) assert.equal(!!S.curses[cursed], S.pickers.includes(cursed));
    const out = S.players.find(p => !S.pickers.includes(p.id)).id;
    assert.throws(() => G.act(S, out, { act: 'pick', song: song(99) }), /another round/);
    for (const id of [...S.pickers]) { counts[id] = (counts[id] ?? 0) + 1; G.act(S, id, { act: 'pick', song: song(id + round) }); }
    assert.equal(S.phase, 'listen');
    assert.equal(S.order.length, 8);
    S.phase = 'shop';
    if (round === 1) { cursed = S.order[0]; S.nextCurses = { [cursed]: 'p0' }; } // just picked, so not a picker in round 2
  }
  assert.deepEqual(Object.values(counts), Array(16).fill(2));
});

test('busted when everyone knows, and a shared song is played once and costs both', () => {
  const S = table(4);
  Object.assign(S, { phase: 'pick', round: 1, theme: { text: G.FREE } });
  const shared = { title: 'Africa', artist: 'Toto', preview: 'x', art: '' };
  G.act(S, 'p0', { act: 'pick', song: shared });
  G.act(S, 'p1', { act: 'pick', song: { ...shared, title: 'Africa (Remastered)' } });
  G.act(S, 'p2', { act: 'pick', song: song(2) });
  G.act(S, 'p3', { act: 'pick', song: song(3) });
  assert.equal(S.order.length, 3);
  const o = S.order.find(x => ['p0', 'p1'].includes(x)), twin = o === 'p0' ? 'p1' : 'p0';
  S.idx = S.order.indexOf(o);
  assert(G.phoneView(S, 'p0').mine && G.phoneView(S, 'p1').mine);
  assert.equal(G.phoneView(S, 'p2').suspects.length, 3);
  S.players[2].spy = 1;
  G.act(S, 'p2', { act: 'spy', idx: S.idx });
  assert.deepEqual(G.phoneView(S, 'p2').cleared, ['p3']);
  S.players.forEach(p => p.points = 1000);
  S.answers = { [o]: { p2: { who: o }, p3: { who: twin } }, p2: { p0: { who: 'p2' }, p1: { who: 'p2' }, p3: { who: 'p2' } }, p3: { p0: { who: 'p3' } } };
  S.phase = 'pickers';
  assert.equal(G.tvView(S).reveal.length, 4);
  assert.deepEqual(G.tvView(S).reveal.find(r => r.id === 'p1').same, ['p0']);
  G.scoreRound(S);
  // p0: two right guesses - same song; p1: one - same; p2: one right, busted 50 x 4; p3: two right, one single guess is not a bust
  assert.deepEqual(S.players.map(p => p.points), [1150, 1050, 900, 1200]);
});

test('curses are visible at once, who set them only at the end of the round', () => {
  const S = table(3);
  Object.assign(S, { phase: 'shop', round: 1, theme: { text: G.FREE } });
  S.players[0].points = 100;
  G.act(S, 'p0', { act: 'buy', item: 'curse', target: 'p1' });
  G.advance(S);
  assert(!JSON.stringify([G.tvView(S), G.phoneView(S, 'p1')]).includes('curse'), 'nothing leaks while the theme is chosen');
  G.advance(S); // picks a card
  assert.deepEqual(Object.keys(G.tvView(S).curses), ['p1']);
  assert.match(G.phoneView(S, 'p1').curse, /^must/);
  const secret = () => assert.equal(G.tvView(S).cursedBy ?? G.phoneView(S, 'p1').cursedBy, undefined);
  secret(); pickAll(S); secret();
  while (S.phase !== 'pickers') G.advance(S);
  secret();
  G.advance(S);
  assert.deepEqual(G.tvView(S).cursedBy, { p1: 'p0' });
  G.advance(S);
  assert.equal(S.phase, 'results');
  assert.deepEqual(G.phoneView(S, 'p1').cursedBy, { p1: 'p0' });
});

test('the last theme also comes from the cards and counts double', () => {
  const S = table(3);
  Object.assign(S, { phase: 'shop', round: S.rounds - 1 });
  G.advance(S);
  assert.equal(S.phase, 'theme');
  assert.equal(S.cards.length, 3);
  G.act(S, S.chooser, { act: 'theme', text: S.cards[1] });
  assert.deepEqual(S.theme, { text: S.cards[1], double: true });
});

test('both pages load: their scripts share one scope, so names must not clash', () => {
  const read = f => fs.readFileSync(new URL(`./public/${f}`, import.meta.url), 'utf8');
  for (const page of ['tv.html', 'phone.html']) {
    const inline = [...read(page).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
    assert.doesNotThrow(() => new vm.Script([read('fr.js'), read('common.js'), inline].join('\n')), page);
  }
});

test('every text in the game has a French version', () => {
  const read = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
  const used = new Set([...G.THEMES, G.FREE, ...G.CURSES.map(c => c[0]), ...Object.values(G.WHY), ...Object.values(G.SHOP).flatMap(i => [i.name, i.text, i.how])]);
  const grab = (src, re) => { for (const m of src.matchAll(re)) used.add(m[1] ?? m[2]); };
  for (const f of ['./public/tv.html', './public/phone.html', './public/common.js', './rules.js']) grab(read(f), /\bt\((?:'([^']*)'|"([^"]*)")/g);
  for (const f of ['./game.js', './server.js']) grab(read(f), /\b(?:bad|fail)\((?:'([^']*)'|"([^"]*)")/g);
  grab(read('./public/tv.html').match(/const NEXT = .*/)[0], /: '([^']*)'/g);
  used.add('Not found'); used.add('Something went wrong. Try again.');
  assert(used.size > 200);
  const slots = s => [...new Set(s.match(/\{\d\}/g))].sort().join();
  assert.deepEqual([...used].filter(s => !FR[s]), []);
  assert.deepEqual([...used].filter(s => slots(s) !== slots(FR[s])), []);
  assert.deepEqual(Object.keys(FR).filter(s => !used.has(s)), [], 'unused translations');
});

test('chaos: late arrivals, people leaving, shared songs and wrong taps never break a game', () => {
  const rnd = a => a[Math.floor(Math.random() * a.length)], maybe = p => Math.random() < p;
  for (let g = 0; g < 60; g++) {
    const S = table(2 + g % 12);
    S.rounds = 2 + g % 4;
    for (let step = 0; S.phase !== 'final'; step++) {
      assert(step < 6000, `stuck in ${S.phase}`);
      if (maybe(.004) && S.players.length < 16) G.join(S, `late${step}`, `tok${step}`, `L${step}`);
      if (maybe(.01)) G.host(S, { act: 'away', id: S.phase === 'lobby' ? null : rnd(S.players).id });
      if (S.phase === 'heist' && maybe(.7)) S.heists[S.idx].song ??= song('hit');
      const gold = S.players.reduce((a, p) => a + p.gold, 0), id = maybe(.8) ? G.waiting(S)[0] ?? rnd(S.players).id : rnd(S.players).id, any = () => rnd(S.players).id;
      const tv = G.tvView(S);
      for (const p of S.players) {
        const v = G.phoneView(S, p.id);
        assert(!JSON.stringify(v).includes(`"${p.token}"`));
        if (S.phase === 'listen' || S.phase === 'theme' || S.phase === 'pick') assert.equal(v.cursedBy ?? tv.cursedBy ?? v.reveal, undefined);
      }
      if (tv.rows && S.phase === 'review') assert(tv.rows.every(r => S.players.some(p => p.id === r.id)));
      const action = rnd([{ act: 'theme', text: S.cards[0] }, { act: 'pick', song: song(rnd([1, 2, 3, id])) }, { act: 'answer', idx: S.idx, title: rnd(['', 'Song 1', 'x']), who: any(), done: maybe(.7) }, { act: rnd(['spy', 'double']), idx: S.idx },
        { act: 'vote', idx: S.idx, votes: { [any()]: { title: true } } }, { act: 'themeVote', off: { [any()]: true } }, { act: 'buy', item: rnd(Object.keys(G.SHOP)), target: any() }, { act: 'leave' }, { act: 'steal', idx: S.idx, guess: rnd(['nope', 'song hit']) }]);
      try { if (maybe(.12)) G.host(S, { act: 'next', phase: S.phase, idx: S.idx, resolved: S.resolved }); else G.act(S, id, action); } catch (e) { if (!e.user) throw e; }
      assert(S.players.every(p => p.points >= 0 && p.gold >= 0 && p.spy >= 0 && p.double >= 0));
      if (action.act === 'steal') assert.equal(S.players.reduce((a, p) => a + p.gold, 0), S.phase === 'lobby' ? 0 : gold, 'a heist moves a record, never makes one');
    }
    assert.equal(G.tvView(S).ranking.length, S.players.length);
  }
});

test('every step but the lobby and the final has a timer', () => {
  const S = table(4);
  assert.equal(G.seconds(S), null);
  S.players[1].gold = 1; S.rounds = 2;
  const seen = new Set();
  G.advance(S);
  while (S.phase !== 'final') { // nobody touches anything after picking: time alone finishes the game
    seen.add(S.phase);
    assert(G.seconds(S) >= 8 && G.seconds(S) <= 150, S.phase);
    if (S.phase === 'pick') { pickAll(S); continue; }
    if (S.phase === 'shop' && S.players[0].heist) G.act(S, 'p0', { act: 'buy', item: 'heist', target: 'p1' });
    G.advance(S);
  }
  assert.equal(seen.size, 8);
  assert.equal(G.seconds(S), null);
});

test('a whole random game reaches the final', () => {
  for (let g = 0; g < 45; g++) {
    const S = table(2 + g % 15);
    const seen = new Set();
    for (let step = 0; S.phase !== 'final'; step++) {
      assert(step < 9000, `stuck in ${S.phase}`);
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
      }[S.phase];
      if (S.phase === 'shop') for (const item of Object.keys(G.SHOP)) { try { G.act(S, id, { act: 'buy', item, target: rnd(others)}); } catch (e) { if (!e.user) throw e; } }
      if (S.phase === 'listen') for (const a of ['spy', 'double']) { try { G.act(S, id, { act: a, idx: S.idx }); } catch (e) { if (!e.user) throw e; } }
      G.act(S, id, m);
      assert(S.players.every(p => p.points >= 0 && p.gold >= 0));
    }
    assert.equal(S.resolved, false);
    assert(seen.has('results') && seen.has('shop'));
  }
});
