// Game rules. Plain JSON state in, plain JSON state out: no network, no timers.

// Tune the economy here.
// Icons are older emoji on purpose: newer ones show as empty boxes on Windows 10 and older phones.
export const WHY = { title: '🎵 Titles', artist: '🎤 Artists', who: '🔍 Who picked it', incognito: '👻 Incognito', offTheme: '🚫 Off theme', busted: '🚨 Busted', same: '👯 Same song', double: '🎲 Double or Nothing' };
export const POINTS = { title: 100, artist: 50, who: 100, incognitoPerPlayer: 30, bustedPerPlayer: 50, same: 50, offTheme: 100, doubleLoss: 100 };
export const GOLD_PER_PLAYER = 150; // earnings grow with the number of songs, so the price does too (about one record every two rounds)
export const MAX_PLAYERS = 16, MAX_SONGS = 8, MAX_HEISTS = 3; // per game, per round, per shop: keeps big groups moving
export const SHOP = {
  gold: { name: 'Gold Record', text: 'Most Gold Records wins. One per shop visit, no limit in the last shop.', how: 'Counts as soon as you buy it.' },
  spy: { name: 'Spy', icon: '🕵️', cost: 25, text: 'Clears half the suspects for one song.', how: 'Tap it while a song plays, before you lock your answer.' },
  double: { name: 'Double or Nothing', icon: '🎲', cost: 150, text: 'Doubles your points for one song. A wrong title costs you {0}.', n: POINTS.doubleLoss, how: 'Tap it while a song plays, before you lock your answer.' },
  curse: { name: 'Curse', icon: '😈', cost: 25, text: "Adds an extra rule to someone's next pick. Your name is revealed at the end of the round.", how: 'Starts by itself in the next round.', target: true },
  heist: { name: 'Heist', icon: '🦹', cost: 0, text: 'Once per game: a one-song duel. Name it first and steal a Gold Record. {0} heists at most per shop.', n: MAX_HEISTS, how: 'Starts as soon as the shop closes.', target: true },
};
export const priceOf = (S, item) => item === 'gold' ? GOLD_PER_PLAYER * Math.min(MAX_SONGS, Math.max(3, S.players.length)) : SHOP[item].cost;
// [rule, themes it cannot be combined with]. Cursed players always get a rule that is possible with the theme.
export const CURSES = [
  ['must be older than you', /The (80s|90s|2000s|2010s)/], ['must be from before 1990', /The (90s|2000s|2010s)|teenage|Rap/], ['must be from the last 10 years', /The |Disco|older|teenage/],
  ['must have a one-word title', /in the title|one-word|Christmas/i], ['must have at least four words in the title', /one-word/i], ['must be from a movie or a show', /movie|TV|One-hit/],
  ['must be sung by a woman', /duet/i], ['must be by a band', /duet/i], ['must be a song you can dance to', /cry|Disco|dancing|dance/i], ['must not be in English', /in the title|English|Country|One-hit|Canadian/],
  ['must be by an artist nobody has picked yet tonight', /$^/], ['must be a song everyone here knows', /secretly|Guilty/],
];
export const THEMES = ['"Night" or "nuit" in the title', '"Love" or "amour" in the title', 'A colour in the title', 'A number in the title', "A person's name in the title", 'A place in the title',
  'A body part in the title', 'An animal in the title', 'Weather in the title', 'A one-word title', 'A question in the title', 'Food or drink in the title',
  'Disco', 'The 80s', 'The 90s', 'The 2000s', 'The 2010s', 'A song older than everyone here', 'Rock anthem', 'Country', 'Rap or hip-hop', 'One-hit wonder', 'By a Canadian artist',
  'From a movie', 'A TV theme or cartoon song', 'A duet', 'A cover version', 'Not in English', 'Guilty pleasure', 'Your teenage anthem', 'Best road trip song',
  'A song you secretly hate', 'Karaoke classic', 'Music for cleaning the house', 'First dance at a wedding', 'A song that makes you cry', 'Gets everyone dancing',
  'A song another player would pick', 'Your entrance music', 'Christmas songs'];
export const FREE = 'Free pick: any song you love';
const COLORS = ['#ff5a36', '#ffb800', '#12a594', '#3b82f6', '#e54891', '#7c5cff', '#5fae2e', '#c2571a', '#0f9fc4', '#a13dbd', '#d6336c', '#64748b', '#8b5e3c', '#9acd32', '#1e3a8a', '#ff9e9e'];

export const newGame = (players = []) => ({
  phase: 'lobby', rounds: 5, round: 0, used: [], usedHits: [], heists: [], pickers: null, pickCount: {}, theme: null, cards: [], chooser: null, curses: {}, nextCurses: {}, cursedBy: {}, // curses: player -> rule; nextCurses, cursedBy: player -> who did it
  picks: {}, order: [], twins: {}, idx: 0, // order: one player per song played; twins: that player -> others who picked the same song
  answers: {}, votes: {}, themeVotes: {}, resolved: false, gains: {}, done: [], bought: [],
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
// Does this song contain every word of the search? Small words don't count ("Zoo de Kaaris").
export const keywords = q => normalize(q).split(' ').filter(w => (w.length > 1 || /\d/.test(w)) && !['de', 'du', 'des', 'la', 'le', 'les', 'the', 'by', 'par', 'of', 'et', 'and', 'feat', 'ft'].includes(w));
export function covers(query, song) {
  const words = keywords(query), text = ` ${normalize(song.title)} ${normalize(song.artist)} `;
  return words.length > 0 && words.every(w => text.includes(/^\d+$/.test(w) ? ` ${w} ` : ` ${w}`));
}
// How many words of the search appear in the text, spelling mistakes allowed ("haliday" is close to "hallyday").
export const near = (a, b) => {
  const slack = Math.floor(Math.max(a.length, b.length) / 3);
  return a === b || (Math.min(a.length, b.length) >= 4 && Math.abs(a.length - b.length) <= slack && distance(a, b) <= slack);
};
export function closeness(query, text) {
  const there = normalize(text).split(' ');
  return keywords(query).filter(w => there.some(x => near(w, x))).length;
}
export const allClose = (name, query) => keywords(name).length > 0 && closeness(name, query) === keywords(name).length;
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
  if (S.players.some(p => p.name.toLowerCase() === name.toLowerCase())) bad('That name is already playing. If it is you, close your other page and wait a few seconds');
  if (S.players.length >= MAX_PLAYERS) bad('The game is full');
  const color = COLORS.find(c => !S.players.some(p => p.color === c));
  S.players.push({ id, token, name, color, points: 0, gold: 0, spy: 0, double: 0, heist: 1, away: false });
}

const isPicker = (S, id) => !S.pickers || S.pickers.includes(id); // null: small group, everyone picks
const owner = S => S.order[S.idx];
const owners = (S, o) => [o, ...(S.twins?.[o] ?? [])]; // everyone who picked o's song
const allPickers = S => S.order.flatMap(o => owners(S, o));
const answersFor = (S, o) => S.players.filter(p => !owners(S, o).includes(p.id) && S.answers[o]?.[p.id]).map(p => ({ id: p.id, ...S.answers[o][p.id] }));
// Includes the picker's own bluff (never scored): leaving it out would give the picker away.
const votable = (S, o) => S.players.filter(p => S.answers[o]?.[p.id]).map(p => ({ id: p.id, ...S.answers[o][p.id] })).filter(a => a.title || a.artist);
const judged = (S, id) => S.theme.text !== FREE || !!S.curses[id];
const themeTargets = (S, voter) => allPickers(S).filter(o => o !== voter && judged(S, o));

// Who the table is waiting for in the current phase.
export function waiting(S) {
  const here = S.players.filter(p => !p.away);
  const not = test => here.filter(p => !test(p)).map(p => p.id);
  switch (S.phase) {
    case 'theme': return here.filter(p => p.id === S.chooser).map(p => p.id);
    case 'pick': return not(p => S.picks[p.id] || !isPicker(S, p.id));
    case 'listen': return not(p => S.answers[owner(S)]?.[p.id]?.done);
    case 'review': return S.resolved ? [] : not(p => S.votes[owner(S)]?.[p.id]);
    case 'pickers': return S.resolved ? [] : not(p => S.themeVotes[p.id] || !themeTargets(S, p.id).length);
    case 'shop': return not(p => S.done.includes(p.id));
    case 'heist': return S.resolved ? [] : here.filter(p => [S.heists[S.idx].from, S.heists[S.idx].to].includes(p.id)).map(p => p.id);
    default: return [];
  }
}

// How long the current step may last, in seconds, before the server calls advance(). null: no limit.
export function seconds(S) {
  const rows = S.phase === 'review' ? votable(S, owner(S)).length : 0;
  switch (S.phase) {
    case 'theme': return 30;
    case 'pick': return 150;
    case 'listen': return 45;
    case 'review': return S.resolved ? 8 + Math.ceil(rows / 2) : 15 + 3 * rows;
    case 'pickers': return S.resolved ? 8 + 2 * allPickers(S).length : 20 + 3 * allPickers(S).length;
    case 'results': return 10 + Math.ceil(S.players.length / 2);
    case 'shop': return 60;
    case 'heist': return S.resolved ? 8 : S.heists[S.idx].song ? 40 : 25; // 25: still looking for a song
    default: return null;
  }
}

const songKey = s => `${normalize(s.title)}|${normalize(s.artist)}`;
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

const guesses = (S, o) => answersFor(S, o).filter(a => a.who).map(a => a.who);
// People guessed who picked o's song, and all of them were wrong.
const incognito = (S, o) => guesses(S, o).length > 0 && !guesses(S, o).some(who => owners(S, o).includes(who));
// Every guess (two at least) named this player.
const busted = (S, o, id) => guesses(S, o).length > 1 && guesses(S, o).every(who => who === id);

export function scoreRound(S) {
  const gains = Object.fromEntries(S.players.map(p => [p.id, []]));
  const x = S.theme.double ? 2 : 1;
  const add = (id, why, n) => gains[id]?.push({ why, n: n * x });
  for (const o of S.order) {
    const all = answersFor(S, o);
    for (const a of all) {
      const v = verdict(S, o, a), m = a.double ? 2 : 1;
      if (v.title) add(a.id, WHY.title, POINTS.title * m);
      if (v.artist) add(a.id, WHY.artist, POINTS.artist * m);
      if (owners(S, o).includes(a.who)) add(a.id, WHY.who, POINTS.who * m);
      if (a.double && !v.title) add(a.id, WHY.double, -POINTS.doubleLoss);
    }
    for (const id of owners(S, o)) {
      if (offTheme(S, id)) add(id, WHY.offTheme, -POINTS.offTheme);
      else if (incognito(S, o)) add(id, WHY.incognito, POINTS.incognitoPerPlayer * S.players.length);
      if (busted(S, o, id)) add(id, WHY.busted, -POINTS.bustedPerPlayer * S.players.length);
      if (owners(S, o).length > 1) add(id, WHY.same, -POINTS.same);
    }
  }
  for (const p of S.players) {
    const byWhy = {};
    for (const g of gains[p.id]) byWhy[g.why] = (byWhy[g.why] ?? 0) + g.n;
    const total = Object.values(byWhy).reduce((a, b) => a + b, 0), before = p.points;
    p.points = Math.max(0, p.points + total);
    S.gains[p.id] = { total: p.points - before, parts: Object.entries(byWhy) };
  }
}

// Curses are drawn once the theme is known, so the two never contradict each other.
function startPick(S, theme) {
  S.theme = last(S) ? { ...theme, double: true } : theme; S.phase = 'pick';
  S.cursedBy = { ...S.curses };
  for (const id of Object.keys(S.curses)) {
    const fits = shuffle(CURSES.filter(([rule, clash]) => !clash.test(theme.text) && !Object.values(S.curses).includes(rule)));
    S.curses[id] = fits.length ? fits[0][0] : CURSES[0][0];
  }
}

function startRound(S) {
  S.round++;
  Object.assign(S, { curses: S.nextCurses, nextCurses: {}, picks: {}, order: [], twins: {}, idx: 0, answers: {}, votes: {}, themeVotes: {}, resolved: false, gains: {}, done: [], bought: [], heists: [], cards: [], chooser: null, cursedBy: {} });
  // Big groups take turns picking: whoever has picked least so far goes first.
  const here = shuffle(S.players.filter(p => !p.away)).sort((a, b) => (S.pickCount[a.id] ?? 0) - (S.pickCount[b.id] ?? 0));
  S.pickers = S.players.length > MAX_SONGS && here.length ? here.slice(0, MAX_SONGS).map(p => p.id) : null;
  for (const id of Object.keys(S.curses)) if (!isPicker(S, id)) { S.nextCurses[id] = S.curses[id]; delete S.curses[id]; } // waits for their turn
  if (S.round === 1) return startPick(S, { text: FREE });
  S.theme = null;
  S.cards = shuffle(THEMES.filter(t => !S.used.includes(t))).slice(0, 3);
  S.used.push(...S.cards);
  S.chooser = ranked(S).filter(p => !p.away).at(-1)?.id ?? S.players[0].id;
  S.phase = 'theme';
}

// After the shop: heists, then the next round.
function afterShop(S) {
  if (S.phase !== 'heist' && S.heists.length) { S.phase = 'heist'; S.idx = 0; S.resolved = false; return; }
  if (last(S)) { S.phase = 'final'; S.resolved = false; } else startRound(S);
}

// Move on, whatever is missing. Called by the host button, or when nobody is left to wait for.
export function advance(S) {
  switch (S.phase) {
    case 'lobby':
      if (S.players.length < 2) bad('You need at least 2 players');
      return startRound(S);
    case 'theme': return startPick(S, { text: S.cards[0] });
    case 'pick':
      S.order = []; S.twins = {};
      for (const id of shuffle(Object.keys(S.picks))) { // the same song is played once
        const same = S.order.find(o => songKey(S.picks[o]) === songKey(S.picks[id]));
        if (same) (S.twins[same] ??= []).push(id); else S.order.push(id);
      }
      if (!S.order.length) bad('Nobody has picked a song yet');
      for (const o of allPickers(S)) S.pickCount[o] = (S.pickCount[o] ?? 0) + 1;
      S.phase = 'listen'; return;
    case 'listen':
      if (S.idx + 1 < S.order.length) { S.idx++; return; }
      S.idx = 0; S.phase = 'review'; S.resolved = !votable(S, owner(S)).length; return;
    case 'review':
      if (!S.resolved) { S.resolved = true; return; }
      if (S.idx + 1 < S.order.length) { S.idx++; S.resolved = !votable(S, owner(S)).length; return; }
      S.phase = 'pickers'; S.resolved = !allPickers(S).some(o => judged(S, o)); return;
    case 'pickers':
      if (!S.resolved) { S.resolved = true; return; }
      scoreRound(S); S.phase = 'results'; S.resolved = false; return;
    case 'results': S.phase = 'shop'; S.resolved = false; return;
    case 'shop': return afterShop(S);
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
const robbable = (S, id) => S.heists.length >= MAX_HEISTS ? [] : S.players.filter(p => p.id !== id && p.gold > 0 && !S.heists.some(h => h.to === p.id)).map(p => p.id);
const text = (v, n) => String(v ?? '').trim().slice(0, n);

export function act(S, id, m) {
  const me = player(S, id) ?? bad('Join the game first');
  me.away = false;
  const need = phase => { if (S.phase !== phase) bad('Too late, the game moved on'); };
  switch (m.act) {
    case 'theme':
      need('theme');
      if (S.chooser !== id || !S.cards.includes(m.text)) bad('Not your turn to choose');
      return startPick(S, { text: m.text });
    case 'pick': {
      need('pick');
      if (!isPicker(S, id)) bad('You pick in another round');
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
      if (owners(S, owner(S)).includes(id)) bad("It's your own song, keep it for later");
      const a = ((S.answers[owner(S)] ??= {})[id] ??= { title: '', artist: '', who: null });
      if (a.done) bad('You already locked your answer');
      if (!me[m.act] || a[m.act]) bad('You have none to use');
      if (m.act === 'spy' && allPickers(S).filter(o => o !== id).length < 2) bad('Only one suspect, keep your Spy');
      me[m.act]--;
      a[m.act] = true;
      if (m.act === 'spy') {
        const suspects = allPickers(S).filter(o => o !== id);
        a.cleared = shuffle(suspects.filter(o => !owners(S, owner(S)).includes(o))).slice(0, Math.max(1, Math.floor(suspects.length / 2)));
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
      if (last(S) && !['gold', 'heist'].includes(m.item)) bad('No more rounds to use it in');
      const cost = priceOf(S, m.item);
      if (me.points < cost) bad('Not enough points');
      if (item.target && (m.target === id || !player(S, m.target))) bad('Choose a player');
      if (m.item === 'gold') { if (S.bought.includes(id) && !last(S)) bad('One Gold Record per visit'); S.bought.push(id); me.gold++; }
      else if (m.item === 'curse') {
        if (S.nextCurses[m.target]) bad('They are already cursed');
        S.nextCurses[m.target] = id;
      } else if (m.item === 'heist') {
        if (!me.heist) bad('You already had your heist');
        if (!robbable(S, id).includes(m.target)) bad('You cannot rob them right now');
        me.heist = 0; S.heists.push({ from: id, to: m.target, song: null, guesses: [], winner: null });
      } else me[m.item]++;
      me.points -= cost; return;
    }
    case 'leave': need('shop'); if (!S.done.includes(id)) S.done.push(id); break;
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
const ROUND = ['pick', 'listen', 'review', 'pickers', 'results'];
const base = S => ({ ...(ROUND.includes(S.phase) && { curses: S.curses }), ...((S.phase === 'results' || (S.phase === 'pickers' && S.resolved)) && { cursedBy: S.cursedBy }), phase: S.phase, round: S.round, rounds: S.rounds, theme: S.phase === 'theme' ? null : S.theme, idx: S.idx, total: S.order.length, resolved: S.resolved });
const song = s => ({ title: s.title, artist: s.artist, art: s.art });

function heistView(S) {
  const h = S.heists[S.idx];
  return { from: h.from, to: h.to, ready: !!h.song, guesses: h.guesses, winner: h.winner, ...(S.resolved && h.song && { song: song(h.song) }) };
}

export function tvView(S) {
  const v = { ...base(S), players: S.players.map(pub), waiting: waiting(S), points: POINTS };
  if (S.phase === 'theme') v.chooser = S.chooser;
  if (S.phase === 'pick') v.pickers = S.pickers;
  if (['listen', 'review'].includes(S.phase)) v.preview = S.picks[owner(S)].preview;
  if (S.phase === 'review') {
    v.song = song(S.picks[owner(S)]);
    v.rows = votable(S, owner(S)).map(a => ({ id: a.id, title: a.title, artist: a.artist, ...(S.resolved && { ok: verdict(S, owner(S), a) }) }));
  }
  if (S.phase === 'pickers') v.reveal = S.order.flatMap(o => owners(S, o).map(id => ({ id, ...song(S.picks[id]), curse: S.curses[id], caught: answersFor(S, o).filter(a => a.who === id).map(a => a.id), incognito: incognito(S, o), busted: busted(S, o, id), same: owners(S, o).filter(x => x !== id), ...(S.resolved && { off: offTheme(S, id) }) })));
  if (['results', 'final'].includes(S.phase)) { v.ranking = ranked(S).map(p => p.id); v.gains = S.gains; }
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
  if (S.phase === 'pick') { v.sitOut = !isPicker(S, id); v.curse = S.curses[id]; v.picked = S.picks[id] && song(S.picks[id]); }
  if (S.phase === 'listen') {
    const a = S.answers[o]?.[id] ?? {};
    v.mine = owners(S, o).includes(id); v.suspects = allPickers(S).filter(x => x !== id); v.cleared = a.cleared ?? []; v.doubled = !!a.double; v.done = !!a.done;
    v.saved = { title: a.title ?? '', artist: a.artist ?? '', who: a.who ?? null };
  }
  if (S.phase === 'review') {
    v.song = song(S.picks[o]); v.voted = !!S.votes[o]?.[id];
    v.rows = votable(S, o).map(a => ({ id: a.id, title: a.title, artist: a.artist, guess: { title: looksRight(a.title, S.picks[o].title), artist: looksRight(a.artist, S.picks[o].artist) } }));
  }
  if (S.phase === 'pickers') { v.voted = !!S.themeVotes[id]; v.rows = themeTargets(S, id).map(x => ({ id: x, ...song(S.picks[x]), curse: S.curses[x] })); }
  if (S.phase === 'results') v.gain = S.gains[id];
  if (S.phase === 'shop') { v.left = S.done.includes(id); v.last = last(S); v.goldBought = S.bought.includes(id) && !last(S); v.heistsFull = S.heists.length >= MAX_HEISTS; v.shop = Object.fromEntries(Object.entries(SHOP).map(([k, i]) => [k, { ...i, cost: priceOf(S, k) }])); v.robbable = me.heist ? robbable(S, id) : []; }
  if (S.phase === 'heist') { Object.assign(v, heistView(S)); v.guesses = v.guesses.filter(g => g.id === id); }
  if (S.phase === 'final') v.place = ranked(S).findIndex(p => p.id === id) + 1;
  return v;
}
