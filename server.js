import http from 'node:http';
import fs from 'node:fs';
import dgram from 'node:dgram';
import { randomUUID, randomInt } from 'node:crypto';
import QRCode from 'qrcode';
import * as G from './game.js';
import { HITS, HEIST_STARS } from './hits.js';
import { rules } from './rules.js';

const PORT = Number(process.env.PORT) || 3000;
const SPEED = Number(process.env.SPEED) || 1; // SPEED=10 makes every timer ten times shorter, for testing
const GRACE = 800; // ms after zero: answers typed at the last second still arrive
const MAX_ROOMS = 200, ROOM_HOURS = 12;
const COUNTRY = process.env.COUNTRY || new Intl.Locale(Intl.DateTimeFormat().resolvedOptions().locale).region || 'US';

const COUNTRIES = [...new Set([COUNTRY, 'FR'])]; // each country's store misses songs: the next one is asked only if the first lacks the song

// Running at home: phones need this computer's Wi-Fi address instead of "localhost" (no packet is sent).
const lan = await new Promise(done => {
  const s = dgram.createSocket('udp4');
  s.on('error', () => done('localhost'));
  s.connect(53, '8.8.8.8', () => { done(s.address().address); s.close(); });
});
function joinUrl(req, code) {
  const host = req.headers.host ?? '';
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(host);
  return `${local ? `http://${lan}:${PORT}` : `${req.headers['x-forwarded-proto']?.split(',')[0] ?? 'http'}://${host}`}/?r=${code}`;
}

// ponytail: rooms live in memory on one server; the TV holds a backup and restores its room after a restart.
const rooms = new Map(); // code -> { code, key, S, streams, used, hunting, step, total, ends, left } (left: ms remaining while paused)
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels: no accidental words, nothing that looks like a digit
function openRoom(m) {
  const wanted = /^[A-Z]{4}$/.test(m.code) && typeof m.key === 'string' && m.key.length >= 30 ? rooms.get(m.code) ?? 'free' : null;
  if (wanted && wanted !== 'free' && wanted.key === m.key) return wanted;
  if (rooms.size >= MAX_ROOMS) fail('Too many games right now. Try again later.', 503);
  const back = wanted === 'free' && Array.isArray(m.state?.players);
  let code = m.code;
  if (!back) do code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(code));
  const room = { code, key: back ? m.key : randomUUID(), S: back ? { ...G.newGame(), ...m.state } : G.newGame(), streams: new Set(), used: Date.now(), hunting: false };
  rooms.set(code, room);
  if (back) changed(room); // restarts the timer or the heist song search
  return room;
}

const byToken = (room, t) => t && room.S.players.find(p => p.token === t);
function push(room) {
  const { S } = room, paused = room.left != null;
  const time = room.ends && { left: room.left ?? room.ends - Date.now(), total: room.total, paused };
  for (const c of room.streams) {
    const view = c.tv ? { ...G.tvView(S), code: room.code, joinUrl: c.joinUrl } : G.phoneView(S, byToken(room, c.token)?.id), body = JSON.stringify([view, room.ends, paused]);
    if (body !== c.sent) { c.sent = body; c.res.write(`data: ${JSON.stringify({ ...view, time })}\n\n`); }
  }
  room.backup ??= setTimeout(() => { room.backup = null; for (const c of room.streams) if (c.tv) c.res.write(`event: backup\ndata: ${JSON.stringify(room.S)}\n\n`); }, 1000);
}
const stepOf = S => [S.phase, S.round, S.idx, S.resolved, S.phase === 'heist' && !!S.heists[S.idx].song].join();
function changed(room) {
  const { S } = room;
  room.used = Date.now();
  const step = stepOf(S);
  if (step !== room.step) { // a new step: restart the timer, and stay paused if the game was
    room.step = step;
    room.total = G.seconds(S) * 1000 / SPEED;
    room.ends = room.total ? Date.now() + room.total : null;
    room.left = room.ends && room.left != null ? room.total : null;
  }
  push(room); heistSong(room);
}
function pause(room) {
  if (!room.ends) return;
  if (room.left == null) room.left = Math.max(0, room.ends - Date.now());
  else { room.ends = Date.now() + room.left; room.left = null; }
}
function timeUp(room) {
  try { G.advance(room.S); } catch (e) { if (!e.user) throw e; room.step = null; } // nobody picked a song: same step, new timer
  changed(room);
}
function drop(room) { rooms.delete(room.code); for (const c of room.streams) c.res.end(); }
setInterval(() => {
  for (const room of rooms.values()) try {
    if (Date.now() - room.used > ROOM_HOURS * 3600e3) drop(room);
    else if (room.ends && room.left == null && Date.now() > room.ends + GRACE && [...room.streams].some(c => c.tv)) timeUp(room); // without a TV the game waits
  } catch (e) { console.error(e); drop(room); }
}, 250);
setInterval(() => { for (const r of rooms.values()) for (const c of r.streams) c.res.write(': ping\n\n'); }, 20000);

// Finds a clip for the heist that is about to start.
async function heistSong(room) {
  const { S } = room;
  const need = () => S.phase === 'heist' && !S.resolved && !S.heists[S.idx].song;
  if (room.hunting || !need()) return;
  room.hunting = true;
  const use = (h, s) => { if (s && need() && S.heists[S.idx] === h) { h.song = s; changed(room); } };
  const classic = () => { const left = classics.filter(s => !S.usedHits.includes(s.title)); return left.length ? left[randomInt(left.length)] : null; };
  for (let tries = 0; tries < 3 && need(); tries++) {
    const h = S.heists[S.idx];
    if (tries === 2 || randomInt(2)) { const s = classic(); if (s) { S.usedHits.push(s.title); use(h, s); continue; } }
    const left = HITS.filter(([t]) => !S.usedHits.includes(t)), pool = left.length ? left : HITS;
    const [title, artist] = pool[randomInt(pool.length)];
    S.usedHits.push(title);
    try {
      const s = (await search(`${title} ${artist}`, room)).find(s => G.looksRight(s.title, title, true) && G.looksRight(artist, s.artist));
      use(h, s);
    } catch (e) { console.error('Heist song search failed:', e.message); }
  }
  room.hunting = false;
}

// Songs of likely artists, built by tools/build-library.mjs: found even when Apple refuses requests.
const LIB = new URL('./library.json', import.meta.url), library = fs.existsSync(LIB) ? JSON.parse(fs.readFileSync(LIB, 'utf8')) : {};
const known = Object.entries(library).flatMap(([star, songs]) => songs.map(([title, artist, art, preview, year]) => {
  const text = `${G.normalize(title)} ${G.normalize(artist)} ${G.normalize(star)}`;
  return { star, title, artist, art, preview, year, text: ` ${text} `, words: [...new Set(text.split(' '))] };
}));
// Famous enough for a heist: the most popular songs of these artists.
const classics = HEIST_STARS.flatMap(star => known.filter(s => s.star === star).slice(0, 4)).map(({ title, artist, art, preview }) => ({ title, artist, art, preview }));
function fromLibrary(q) {
  const words = G.keywords(q);
  if (!words.length) return { songs: [], sure: false };
  const exact = known.filter(s => words.every(w => s.text.includes(/^\d+$/.test(w) ? ` ${w} ` : ` ${w}`)));
  if (exact.length) return { songs: exact, sure: true };
  const close = words.length < 2 ? [] : known.filter(s => words.every(w => s.words.some(x => G.near(w, x)))); // spelling mistakes
  if (close.length) return { songs: close, sure: true };
  const stars = Object.keys(library).filter(star => G.allClose(star, q)); // the artist at least
  return { songs: known.filter(s => stars.includes(s.star)), sure: false };
}

const searches = new Map(), catalogues = new Map();
// Apple allows a limited number of requests a minute from one connection. When it refuses this server, the TV
// page asks instead, from the family's own connection. The wider search stops while requests are running high.
const WIDE_LIMIT = 40, REST = 45_000;
let asked = [], refusedUntil = 0;
const errands = new Map(); // id -> resolve, for requests handed to a TV
const helper = room => (room && Date.now() > (room.tvRestsUntil ?? 0) ? [...room.streams].find(c => c.helps) : null);
function spare(room) {
  asked = asked.filter(t => Date.now() - t < 60_000);
  if ((Date.now() < refusedUntil && !helper(room)) || asked.length >= WIDE_LIMIT * (helper(room) ? 2 : 1)) throw new Error('saving requests for other players');
}
async function askTv(room, url) {
  const tv = helper(room);
  if (!tv) return null;
  const id = randomUUID();
  const results = await new Promise(done => {
    errands.set(id, done); setTimeout(() => done(null), 7000);
    tv.res.write(`event: ask\ndata: ${JSON.stringify({ id, url })}\n\n`);
  });
  errands.delete(id);
  if (!results) room.tvRestsUntil = Date.now() + REST;
  return results;
}
async function askApple(path, params, room) {
  const url = `https://itunes.apple.com/${path}?${new URLSearchParams(params)}`;
  for (let tries = 0; tries < 2; tries++) {
    asked.push(Date.now());
    if (Date.now() >= refusedUntil) {
      const r = await fetch(url, { signal: AbortSignal.timeout(8000) }).catch(() => null);
      if (r?.ok) return (await r.json()).results;
      console.error('iTunes answered', r?.status);
      refusedUntil = Date.now() + REST;
    }
    const results = await askTv(room, url);
    if (results) return results;
    if (!tries) { await new Promise(done => setTimeout(done, 2500)); refusedUntil = 0; }
  }
  fail('Too many searches at once. Wait a few seconds and try again.', 503);
}
// Apple's search hides many songs (French rap above all) that its artist listings do have.
async function catalogue(id, country, room) {
  const key = `${id}/${country}`;
  if (!catalogues.has(key)) {
    spare(room);
    if (catalogues.size > 300) catalogues.clear();
    catalogues.set(key, (await askApple('lookup', { id, entity: 'song', limit: 200, country }, room)).filter(t => t.trackName));
  }
  return catalogues.get(key);
}
async function search(q, room) {
  const key = q.trim().toLowerCase().slice(0, 80);
  if (!key) return [];
  if (searches.has(key)) return searches.get(key);
  const seen = new Map(), out = [], artists = new Map(); // artists: name -> id, best guesses first
  const add = (tracks, all = true) => {
    for (const t of tracks) {
      const s = { title: t.trackName ?? '', artist: t.artistName ?? '', art: t.artworkUrl100?.replace('100x100', '600x600'), preview: t.previewUrl, year: t.releaseDate?.slice(0, 4) };
      const id = `${G.normalize(s.title)}|${G.normalize(s.artist)}`;
      if (t.artistId && !artists.has(G.normalize(s.artist))) artists.set(G.normalize(s.artist), t.artistId);
      if (!s.preview || !(all || G.covers(key, s))) continue;
      const twin = seen.get(id); // same song twice: keep the plainest title, so "Song" wins over "Song (Remix)"
      if (twin) { if (s.title.length < twin.title.length) Object.assign(twin, s); continue; }
      seen.set(id, s); out.push(s);
    }
  };
  const text = ` ${G.normalize(key)} `, inText = name => name && text.includes(` ${name} `);
  const named = () => [...artists].filter(([name]) => inText(name));
  // Artists mentioned in the search, also from "A & B" credits. If there are any, the song must be theirs.
  const mentioned = () => [...new Set(out.flatMap(s => s.artist.split(/,|&|\bx\b|\bfeat\b\.?/i).map(G.normalize)))].filter(inText);
  const right = s => G.covers(key, s) && (!mentioned().length || mentioned().some(name => ` ${G.normalize(s.artist)} `.includes(` ${name} `)));
  const found = () => out.some(right);
  const songs = country => askApple('search', { term: key, media: 'music', entity: 'song', limit: 50, country }, room);
  const lib = fromLibrary(key);
  add(lib.songs.map(s => ({ trackName: s.title, artistName: s.artist, artworkUrl100: s.art, previewUrl: s.preview, releaseDate: s.year })));
  let complete = true;
  try { add(await songs(COUNTRIES[0])); } catch (e) { if (!out.length) throw e; complete = false; }
  if (!lib.sure) try { // everything below only improves the list
    for (const country of COUNTRIES.slice(1)) if (!found()) { spare(room); add(await songs(country)); }
    const last = COUNTRIES.at(-1), top = out.slice(0, 10), name = text.trim();
    const justArtist = top.filter(s => G.normalize(s.artist).includes(name)).length > top.filter(s => G.normalize(s.title) === name).length && artists.get(name); // "Ninho", but not "Happy"
    const dig = async ids => { for (const id of ids) { if (found()) return; add(await catalogue(id, last, room), false); } };
    if (justArtist) { // only a name was typed: their most popular songs first
      const early = out.splice(0);
      seen.clear();
      add(await catalogue(justArtist, last, room));
      out.push(...early.filter(s => !seen.has(`${G.normalize(s.title)}|${G.normalize(s.artist)}`)));
    }
    let who = named()[0]?.[1];
    await dig(named().map(([, id]) => id).slice(0, 2));
    if (!who) await dig([...artists.values()].slice(0, 3));
    if (!found()) { // whose song? try both ends of the search as an artist name
      const words = key.split(/\s+/), ends = [...mentioned().map(m => [m]), words.slice(0, 2), words.slice(-2), words.slice(0, 1), words.slice(-1)].map(w => w.join(' '));
      for (const term of [...new Set(ends)].slice(0, 4)) {
        spare(room);
        const a = (await askApple('search', { term, media: 'music', entity: 'musicArtist', limit: 3, country: last }, room)).find(a => G.allClose(a.artistName, key));
        if (a) { who ??= a.artistId; await dig([a.artistId]); }
        if (found()) break;
      }
    }
    if (!found() && who) add(await catalogue(who, last, room)); // misspelled title: show the artist's songs, closest first
  } catch (e) { complete = false; console.error('Wider search failed:', e.message); }
  const score = new Map(out.map(s => [s, right(s) * 1000 + G.covers(key, s) * 100 + (G.normalize(s.title) === text.trim()) * 50 + G.closeness(key, `${s.title} ${s.artist}`)]));
  out.sort((a, b) => score.get(b) - score.get(a)); // best matches first
  if (!complete && !out.length) fail('Too many searches at once. Wait a few seconds and try again.', 503);
  if (searches.size > 2000) searches.clear();
  if (complete) searches.set(key, out.slice(0, 30));
  return out.slice(0, 30);
}
// Songs come back from the phone, so only accept Apple's own files.
function cleanSong(s) {
  const from = (u, re) => { try { const x = new URL(u); return x.protocol === 'https:' && re.test(x.hostname) ? x.href : null; } catch { return null; } };
  const song = { title: String(s?.title ?? '').slice(0, 200), artist: String(s?.artist ?? '').slice(0, 200), preview: from(s?.preview, /(^|\.)itunes\.apple\.com$/), art: from(s?.art, /(^|\.)mzstatic\.com$/) ?? '' };
  return song.title && song.preview ? song : fail('Search for that song again');
}

const fail = (msg, code = 400) => { throw Object.assign(new Error(msg), { user: true, code }); };
async function body(req, max = 20000) {
  let s = '';
  for await (const c of req) { s += c; if (s.length > max) fail('Too big'); }
  try { return JSON.parse(s) ?? {}; } catch { fail('Bad request'); }
}
const findRoom = code => rooms.get(String(code ?? '').toUpperCase()) ?? fail('That game was not found. Check the code on the TV.', 404);
const FILES = { '/': ['phone.html', 'text/html'], '/tv': ['tv.html', 'text/html'], '/style.css': ['style.css', 'text/css'], '/fr.js': ['fr.js', 'text/javascript'], '/common.js': ['common.js', 'text/javascript'] };

const server = http.createServer(async (req, res) => {
  const json = (o, code = 200) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  try {
    const url = new URL(req.url, 'http://x'), ask = k => url.searchParams.get(k);
    if (FILES[url.pathname] && ['GET', 'HEAD'].includes(req.method)) {
      const [f, type] = FILES[url.pathname];
      res.writeHead(200, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
      return res.end(fs.readFileSync(new URL(`./public/${f}`, import.meta.url)));
    }
    if (url.pathname === '/rules') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); return res.end(rules(ask('lang'))); }
    if (url.pathname === '/ping') return json({ ok: true });
    if (url.pathname === '/qr.svg') {
      res.writeHead(200, { 'content-type': 'image/svg+xml', 'cache-control': 'no-store' });
      return res.end(await QRCode.toString(joinUrl(req, findRoom(ask('r')).code), { type: 'svg', margin: 1 }));
    }
    if (url.pathname === '/events') {
      const room = findRoom(ask('r')), tv = url.searchParams.has('key');
      if (tv && ask('key') !== room.key) fail('Not allowed', 403);
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
      const c = { res, tv, helps: tv && url.searchParams.has('helps'), token: ask('token'), sent: null, joinUrl: tv && joinUrl(req, room.code) };
      room.streams.add(c); req.on('close', () => room.streams.delete(c));
      return push(room);
    }
    if (url.pathname === '/search') {
      const room = findRoom(ask('r'));
      if (!byToken(room, ask('token'))) fail('Join the game first', 403);
      return json(await search(ask('q') ?? '', room));
    }
    if (req.method === 'POST' && url.pathname === '/room') {
      const { code, key } = openRoom(await body(req, 300000));
      return json({ code, key });
    }
    if (req.method === 'POST' && url.pathname === '/api') {
      const m = await body(req, 600000), room = findRoom(m.r), { S } = room;
      if (m.act === 'join') {
        const name = String(m.name ?? '').trim().toLowerCase();
        const old = S.players.find(p => p.name.toLowerCase() === name);
        // Lost the page? Typing the same name gives the seat back, unless that phone is still connected.
        if (old && ![...room.streams].some(c => c.token === old.token)) { old.away = false; push(room); return json({ token: old.token }); }
        const token = randomUUID();
        G.join(S, randomUUID().slice(0, 8), token, m.name);
        changed(room); return json({ token });
      }
      if (m.key) { if (m.key !== room.key) fail('Not allowed', 403); if (m.act === 'apple') { errands.get(m.id)?.(Array.isArray(m.results) ? m.results : null); return json({ ok: true }); } 
        const before = stepOf(S);
        if (m.act === 'pause') pause(room); else G.host(S, m);
        if (m.act === 'next' && stepOf(S) !== before) room.left = null; // pressing on ends the pause
        changed(room); return json({ ok: true });
      }
      const me = byToken(room, m.token) ?? fail('Join the game first', 403);
      if (m.act === 'pick') m.song = cleanSong(m.song);
      G.act(S, me.id, m);
      changed(room); return json({ ok: true });
    }
    json({ error: 'Not found' }, 404);
  } catch (e) {
    if (!e.user) console.error(e);
    if (!res.headersSent) json({ error: e.user ? e.message : 'Something went wrong. Try again.' }, e.code >= 400 ? e.code : e.user ? 400 : 500);
  }
});
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `\n  The game is already running (port ${PORT} is busy). Open http://localhost:${PORT}/tv\n` : e); process.exit(1); });
server.listen(PORT, () => console.log(`\n  TV screen: http://localhost:${PORT}/tv\n`));
