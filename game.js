// Game rules. Plain JSON state in, plain JSON state out: no network, no timers.

// Tune the economy here.
export const POINTS = { title: 100, artist: 50, who: 100, sneaky: 100, offTheme: 100, doubleLoss: 100, dareRefused: 50 };
export const SHOP = {
  gold: { name: 'Gold Record', cost: 300, text: 'Most Gold Records wins. One per shop visit.' },
  spy: { name: 'Spy', cost: 75, text: 'Removes half the suspects on one song.' },
  double: { name: 'Double or Nothing', cost: 50, text: 'Doubles one song. Wrong title costs you 100.' },
  curse: { name: 'Curse', cost: 125, text: "Adds a rule to someone's next pick.", target: true },
  dare: { name: 'Dare', cost: 150, text: 'They do it, or pay you 50.', target: true },
  heist: { name: 'Heist', cost: 0, text: 'Once per game: a one-song duel. Name it first and steal a Gold Record.', target: true },
};
export const DARES = ['Sing the chorus of your last pick', 'Dance until the next song starts', 'Fetch snacks for everyone', 'Air guitar solo, 15 seconds',
  'Do your best impression of someone here', 'Hum a song until someone names it', 'Compliment every player', 'Talk only in song lyrics until the next round'];
export const CURSES = ['must be older than you', 'must have a one-word title', 'must be from a movie or a show', 'must be by a woman', 'must be by a band',
  'must have a colour in the title', 'must be from before 1990', 'must be a song you can dance to', 'must not be in English', "must have a person's name in the title"];
const THEMES = ['"Night" in the title', '"Love" in the title', 'A colour in the title', 'A number in the title', "A person's name in the title", 'A place in the title',
  'A body part in the title', 'An animal in the title', 'Weather in the title', 'A one-word title', 'A question in the title', 'Food or drink in the title',
  'Disco', 'The 80s', 'The 90s', 'The 2000s', 'Older than everyone here', 'Rock anthem', 'Country', 'Rap', 'One-hit wonder', 'From a movie', 'A TV theme or cartoon song',
  'A duet', 'A cover version', 'Not in English', 'Guilty pleasure', 'Your teenage anthem', 'Best road trip song', 'A song you secretly hate', 'Karaoke classic',
  'Cleaning the house', 'First dance at a wedding', 'Makes you cry', 'Gets everyone dancing', 'A song another player would pick', 'Your entrance music', 'Kitchen dance party'];
const FREE = 'Free pick: any song you love';
const COLORS = ['#ff5a36', '#ffb800', '#12a594', '#3b82f6', '#e54891', '#7c5cff', '#5fae2e', '#c2571a', '#0f9fc4', '#a13dbd', '#d6336c', '#64748b'];

export const newGame = (players = []) => ({
  phase: 'lobby', rounds: 5, round: 0, used: [], usedHits: [], shopEnds: null, heists: [], theme: null, cards: [], chooser: null, curses: {}, nextCurses: {},
  picks: {}, order: [], idx: 0, answers: {}, votes: {}, themeVotes: {}, resolved: false, gains: {}, done: [], bought: [], dares: [],
  players: players.map(p => ({ ...p, points: 0, gold: 0, spy: 0, double: 0, heist: 1, away: false })),
});

const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const bad = msg => { throw Object.assign(new Error(msg), { user: true }); };
const player = (S, id) => S.players.find(p => p.id === id);
const last = S => S.round === S.rounds;
export const ranked = S => [...S.players].sort((a, b) => b.gold - a.gold || b.points - a.points);

export function normalize(s) {
  return String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[([].*?[)\]]/g, ' ').replace(/ - .*$/, ' ')
    .replace(/\b(feat|ft|featuring)\b.*$/, ' ').replace(/&/g, ' and ').replace(/['’.]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^the /, '');
}
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}
// Pre-fills the family's vote, which decides. Heists have no vote, so they use strict (no partial titles).
export function looksRight(guess, truth, strict = false) {
  const g = normalize(guess), t = normalize(truth);
  if (!g || !t) return false;
  return g === t || (!strict && g.length >= 4 && (` ${t} `.includes(` ${g} `))) || distance(g, t) <= Math.floor(t.length / 5);
}

export function join(S, id, token, name) {
  name = String(name ?? '').trim().slice(0, 14);
  if (!name) bad('Enter your name');
  if (S.players.some(p => p.name.toLowerCase() === name.toLowerCase())) bad('That name is taken');
  if (S.players.length >= 12) bad('The game is full');
  const color = COLORS.find(c => !S.players.some(p => p.color === c));
  S.players.push({ id, token, name, color, points: 0, gold: 0, spy: 0, double: 0, heist: 1, away: false });
}

const owner = S => S.order[S.idx];
const answersFor = (S, o) => S.players.filter(p => p.id !== o && S.answers[o]?.[p.id]).map(p => ({ id: p.id, ...S.answers[o][p.id] }));
// Includes the picker's own bluff (never scored): leaving it out would give the picker away.
const votable = (S, o) => S.players.filter(p => S.answers[o]?.[p.id]).map(p => ({ id: p.id, ...S.answers[o][p.id] })).filter(a => a.title || a.artist);
const judged = (S, id) => S.theme.text !== FREE || !!S.curses[id];
const themeTargets = (S, voter) => S.order.filter(o => o !== voter && judged(S, o));

// Who the table is waiting for in the current phase.
export function waiting(S) {
  const here = S.players.filter(p => !p.away);
  const not = test => here.filter(p => !test(p)).map(p => p.id);
  switch (S.phase) {
    case 'theme': return here.filter(p => p.id === S.chooser).map(p => p.id);
    case 'pick': return not(p => S.picks[p.id]);
    case 'listen': return not(p => S.answers[owner(S)]?.[p.id]?.done);
    case 'review': return S.resolved ? [] : not(p => S.votes[owner(S)]?.[p.id]);
    case 'pickers': return S.resolved ? [] : not(p => S.themeVotes[p.id] || !themeTargets(S, p.id).length);
    case 'shop': return not(p => S.done.includes(p.id));
    case 'dare': return here.filter(p => S.dares.some(d => !d.result && d.from === p.id)).map(p => p.id);
    case 'heist': return S.resolved ? [] : here.filter(p => [S.heists[S.idx].from, S.heists[S.idx].to].includes(p.id)).map(p => p.id);
    default: return [];
  }
}

const majority = votes => votes.filter(Boolean).length * 2 > votes.length;
export function verdict(S, o, a) { // is answer `a` on o's song right?
  const cast = Object.values(S.votes[o] ?? {}).map(v => v[a.id]).filter(Boolean);
  const song = S.picks[o];
  const one = k => !!a[k] && (cast.length ? majority(cast.map(v => v[k])) : looksRight(a[k], song[k]));
  return { title: one('title'), artist: one('artist') };
}
export function offTheme(S, o) {
  const cast = Object.values(S.themeVotes).map(v => v[o]).filter(v => v !== undefined);
  return cast.length > 0 && majority(cast);
}

export function scoreRound(S) {
  const gains = Object.fromEntries(S.players.map(p => [p.id, []]));
  const x = S.theme.double ? 2 : 1;
  const add = (id, why, n) => gains[id]?.push({ why, n: n * x });
  for (const o of S.order) {
    const all = answersFor(S, o), guessers = all.filter(a => a.who);
    for (const a of all) {
      const v = verdict(S, o, a), m = a.double ? 2 : 1;
      if (v.title) add(a.id, 'Titles', POINTS.title * m);
      if (v.artist) add(a.id, 'Artists', POINTS.artist * m);
      if (a.who === o) add(a.id, 'Who picked it', POINTS.who * m);
      if (a.double && !v.title) add(a.id, 'Double or Nothing', -POINTS.doubleLoss);
    }
    const caught = guessers.filter(a => a.who === o).length;
    if (offTheme(S, o)) add(o, 'Off theme', -POINTS.offTheme);
    else if (caught > 0 && caught < guessers.length) add(o, 'Sneaky pick', POINTS.sneaky);
  }
  for (const p of S.players) {
    const byWhy = {};
    for (const g of gains[p.id]) byWhy[g.why] = (byWhy[g.why] ?? 0) + g.n;
    const total = Object.values(byWhy).reduce((a, b) => a + b, 0), before = p.points;
    p.points = Math.max(0, p.points + total);
    S.gains[p.id] = { total: p.points - before, parts: Object.entries(byWhy) };
  }
}

function startRound(S) {
  S.round++;
  Object.assign(S, { curses: S.nextCurses, nextCurses: {}, picks: {}, order: [], idx: 0, answers: {}, votes: {}, themeVotes: {}, resolved: false, gains: {}, done: [], bought: [], dares: [], heists: [], cards: [], chooser: null });
  if (S.round === 1) { S.theme = { text: FREE }; S.phase = 'pick'; return; }
  if (last(S)) { S.theme = { text: 'Christmas songs', double: true }; S.phase = 'pick'; return; }
  S.theme = null;
  S.cards = shuffle(THEMES.filter(t => !S.used.includes(t))).slice(0, 3);
  S.used.push(...S.cards);
  S.chooser = ranked(S).filter(p => !p.away).at(-1)?.id ?? S.players[0].id;
  S.phase = 'theme';
}

// After the shop: dares, then heists, then the next round.
function afterShop(S) {
  if (S.phase === 'shop' && S.dares.length) { S.phase = 'dare'; return; }
  if (S.phase !== 'heist' && S.heists.length) { S.phase = 'heist'; S.idx = 0; S.resolved = false; return; }
  if (last(S)) S.phase = 'final'; else startRound(S);
}

// Move on, whatever is missing. Called by the host button, or when nobody is left to wait for.
export function advance(S) {
  switch (S.phase) {
    case 'lobby':
      if (S.players.length < 2) bad('You need at least 2 players');
      return startRound(S);
    case 'theme': S.theme = { text: S.cards[0] }; S.phase = 'pick'; return;
    case 'pick':
      S.order = shuffle(Object.keys(S.picks));
      if (!S.order.length) bad('Nobody has picked a song yet');
      S.phase = 'listen'; return;
    case 'listen':
      if (S.idx + 1 < S.order.length) { S.idx++; return; }
      S.idx = 0; S.phase = 'review'; S.resolved = !votable(S, owner(S)).length; return;
    case 'review':
      if (!S.resolved) { S.resolved = true; return; }
      if (S.idx + 1 < S.order.length) { S.idx++; S.resolved = !votable(S, owner(S)).length; return; }
      S.phase = 'pickers'; S.resolved = !S.order.some(o => judged(S, o)); return;
    case 'pickers':
      if (!S.resolved) { S.resolved = true; return; }
      scoreRound(S); S.phase = 'results'; return;
    case 'results': S.phase = 'shop'; S.shopEnds = null; S.resolved = false; return;
    case 'shop': case 'dare': return afterShop(S);
    case 'heist':
      if (!S.resolved) { S.resolved = true; return; } // nobody knew it: the record stays put
      if (S.idx + 1 < S.heists.length) { S.idx++; S.resolved = false; return; }
      return afterShop(S);
    case 'final': Object.assign(S, newGame(S.players), { rounds: S.rounds }); return;
  }
}

export function host(S, m) {
  if (m.act === 'next') { if (m.phase === S.phase && m.idx === S.idx && m.resolved === S.resolved) advance(S); return; } // ignores a stale double click
  if (m.act === 'rounds' && S.phase === 'lobby') { S.rounds = Math.min(8, Math.max(2, Number(m.n) || 5)); return; }
  if (m.act === 'away') {
    if (S.phase === 'lobby') { S.players = S.players.filter(p => p.id !== m.id); return; }
    const p = player(S, m.id); if (p) p.away = true;
    return settle(S);
  }
  if (m.act === 'restart') return void Object.assign(S, newGame(S.players), { rounds: S.rounds });
  bad('Not possible right now');
}

const settle = S => { if (!['lobby', 'results', 'final'].includes(S.phase) && !S.resolved && S.players.some(p => !p.away) && !waiting(S).length) advance(S); };
const robbable = (S, id) => S.players.filter(p => p.id !== id && p.gold > 0 && !S.heists.some(h => h.to === p.id)).map(p => p.id);
const text = (v, n) => String(v ?? '').trim().slice(0, n);

export function act(S, id, m) {
  const me = player(S, id) ?? bad('Join the game first');
  me.away = false;
  const need = phase => { if (S.phase !== phase) bad('Too late, the game moved on'); };
  switch (m.act) {
    case 'theme':
      need('theme');
      if (S.chooser !== id || !S.cards.includes(m.text)) bad('Not your turn to choose');
      S.theme = { text: m.text }; S.phase = 'pick'; return;
    case 'pick': {
      need('pick');
      const key = s => `${normalize(s.title)}|${normalize(s.artist)}`;
      if (Object.entries(S.picks).some(([o, s]) => o !== id && key(s) === key(m.song))) bad('Already taken! Pick another song');
      S.picks[id] = m.song; break;
    }
    case 'answer': {
      need('listen');
      if (m.idx !== S.idx) bad('Too late, the next song is playing');
      const a = ((S.answers[owner(S)] ??= {})[id] ??= {});
      a.title = text(m.title, 80); a.artist = text(m.artist, 80);
      a.who = m.who !== id && S.picks[m.who] ? m.who : null;
      if (m.done) a.done = true; else return;
      break;
    }
    case 'spy': case 'double': {
      need('listen');
      if (m.idx !== S.idx) bad('Too late, the next song is playing');
      if (owner(S) === id) bad("It's your own song, keep it for later");
      const a = ((S.answers[owner(S)] ??= {})[id] ??= { title: '', artist: '', who: null });
      if (a.done) bad('You already locked your answer');
      if (!me[m.act] || a[m.act]) bad('You have none to use');
      me[m.act]--;
      a[m.act] = true;
      if (m.act === 'spy') {
        const suspects = S.order.filter(o => o !== id);
        a.cleared = shuffle(suspects.filter(o => o !== owner(S))).slice(0, Math.max(1, Math.floor(suspects.length / 2)));
      }
      return;
    }
    case 'vote': {
      need('review');
      if (m.idx !== S.idx || S.resolved) bad('Voting is closed');
      const v = {};
      for (const a of votable(S, owner(S))) v[a.id] = { title: !!m.votes?.[a.id]?.title, artist: !!m.votes?.[a.id]?.artist };
      (S.votes[owner(S)] ??= {})[id] = v; break;
    }
    case 'themeVote': {
      need('pickers');
      if (S.resolved) bad('Voting is closed');
      S.themeVotes[id] = Object.fromEntries(themeTargets(S, id).map(o => [o, !!m.off?.[o]])); break;
    }
    case 'buy': {
      need('shop');
      const item = Object.hasOwn(SHOP, m.item) ? SHOP[m.item] : bad('Unknown item');
      if (S.done.includes(id)) bad('You already left the shop');
      if (last(S) && !['gold', 'dare', 'heist'].includes(m.item)) bad('No more rounds to use it in');
      if (me.points < item.cost) bad('Not enough points');
      if (item.target && (m.target === id || !player(S, m.target))) bad('Choose a player');
      if (m.item === 'gold') { if (S.bought.includes(id)) bad('One Gold Record per visit'); S.bought.push(id); me.gold++; }
      else if (m.item === 'curse') {
        if (S.nextCurses[m.target]) bad('They are already cursed');
        S.nextCurses[m.target] = CURSES[Math.floor(Math.random() * CURSES.length)];
      } else if (m.item === 'dare') {
        if (!DARES.includes(m.dare)) bad('Choose a dare');
        S.dares.push({ from: id, to: m.target, text: m.dare, result: null });
      } else if (m.item === 'heist') {
        if (!me.heist) bad('You already had your heist');
        if (!robbable(S, id).includes(m.target)) bad('You cannot rob them right now');
        me.heist = 0; S.heists.push({ from: id, to: m.target, song: null, guesses: [], winner: null });
      } else me[m.item]++;
      me.points -= item.cost; return;
    }
    case 'leave': need('shop'); if (!S.done.includes(id)) S.done.push(id); break;
    case 'dareResult': {
      need('dare');
      const d = S.dares[m.i];
      if (!d || d.from !== id || d.result) bad('Not your dare');
      d.result = m.did ? 'did it' : 'refused';
      if (!m.did) { const t = player(S, d.to), n = Math.min(POINTS.dareRefused, t?.points ?? 0); if (t) t.points -= n; me.points += n; }
      break;
    }
    case 'steal': {
      need('heist');
      const h = S.heists[S.idx], guess = text(m.guess, 60);
      if (m.idx !== S.idx || S.resolved) bad('Too late, this heist is over');
      if (![h.from, h.to].includes(id)) bad('This is not your heist');
      if (!h.song) bad('Wait for the song');
      if (!guess) return;
      h.guesses = [...h.guesses, { id, text: guess }].slice(-6);
      if (!looksRight(guess, h.song.title, true)) return;
      h.winner = id; S.resolved = true;
      if (id === h.from) { player(S, h.to).gold--; me.gold++; }
      return;
    }
    default: bad('Unknown action');
  }
  settle(S);
}

// ---- What each screen may see. Secrets (who picked what, theme cards) never leave the server early.
const pub = p => ({ id: p.id, name: p.name, color: p.color, points: p.points, gold: p.gold, away: p.away });
const base = S => ({ phase: S.phase, round: S.round, rounds: S.rounds, theme: S.phase === 'theme' ? null : S.theme, idx: S.idx, total: S.order.length, resolved: S.resolved });
const song = s => ({ title: s.title, artist: s.artist, art: s.art });

function heistView(S) {
  const h = S.heists[S.idx];
  return { from: h.from, to: h.to, ready: !!h.song, guesses: h.guesses, winner: h.winner, ...(S.resolved && h.song && { song: song(h.song) }) };
}

export function tvView(S) {
  const v = { ...base(S), players: S.players.map(pub), waiting: waiting(S), points: POINTS };
  if (S.phase === 'theme') v.chooser = S.chooser;
  if (S.phase === 'pick') v.curses = S.curses;
  if (S.phase === 'listen') v.preview = S.picks[owner(S)].preview;
  if (S.phase === 'review') {
    v.song = song(S.picks[owner(S)]);
    v.rows = votable(S, owner(S)).map(a => ({ id: a.id, title: a.title, artist: a.artist, ...(S.resolved && { ok: verdict(S, owner(S), a) }) }));
  }
  if (S.phase === 'pickers') v.reveal = S.order.map(o => ({ id: o, ...song(S.picks[o]), curse: S.curses[o], caught: answersFor(S, o).filter(a => a.who === o).map(a => a.id), ...(S.resolved && { off: offTheme(S, o) }) }));
  if (['results', 'final'].includes(S.phase)) { v.ranking = ranked(S).map(p => p.id); v.gains = S.gains; }
  if (S.phase === 'dare') v.dares = S.dares;
  if (S.phase === 'shop') v.shopEnds = S.shopEnds;
  if (S.phase === 'heist') Object.assign(v, heistView(S), { preview: S.heists[S.idx].song?.preview });
  return v;
}

export function phoneView(S, id) {
  const me = player(S, id);
  if (!me) return { phase: 'join' };
  const v = { ...base(S), me: { ...pub(me), spy: me.spy, double: me.double, heist: me.heist }, names: S.players.map(({ id, name, color }) => ({ id, name, color })) };
  delete v.me.away;
  const o = owner(S);
  if (S.phase === 'theme') { v.mine = S.chooser === id; v.chooser = S.chooser; if (v.mine) v.cards = S.cards; }
  if (S.phase === 'pick') { v.curse = S.curses[id]; v.picked = S.picks[id] && song(S.picks[id]); }
  if (S.phase === 'listen') {
    const a = S.answers[o]?.[id] ?? {};
    v.mine = o === id; v.suspects = S.order.filter(x => x !== id); v.cleared = a.cleared ?? []; v.doubled = !!a.double; v.done = !!a.done;
    v.saved = { title: a.title ?? '', artist: a.artist ?? '', who: a.who ?? null };
  }
  if (S.phase === 'review') {
    v.song = song(S.picks[o]); v.voted = !!S.votes[o]?.[id];
    v.rows = votable(S, o).map(a => ({ id: a.id, title: a.title, artist: a.artist, guess: { title: looksRight(a.title, S.picks[o].title), artist: looksRight(a.artist, S.picks[o].artist) } }));
  }
  if (S.phase === 'pickers') { v.voted = !!S.themeVotes[id]; v.rows = themeTargets(S, id).map(x => ({ id: x, ...song(S.picks[x]), curse: S.curses[x] })); }
  if (S.phase === 'results') v.gain = S.gains[id];
  if (S.phase === 'shop') { v.left = S.done.includes(id); v.last = last(S); v.goldBought = S.bought.includes(id); v.shop = SHOP; v.dareList = DARES; v.robbable = me.heist ? robbable(S, id) : []; }
  if (S.phase === 'heist') Object.assign(v, heistView(S));
  if (S.phase === 'dare') v.dares = S.dares.map((d, i) => ({ ...d, i }));
  if (S.phase === 'final') v.place = ranked(S).findIndex(p => p.id === id) + 1;
  return v;
}
