import http from 'node:http';
import fs from 'node:fs';
import dgram from 'node:dgram';
import { randomUUID, randomInt } from 'node:crypto';
import QRCode from 'qrcode';
import * as G from './game.js';
import { HITS } from './hits.js';
import { rules } from './rules.js';

const PORT = Number(process.env.PORT) || 3000;
const SHOP_SECONDS = 60, MAX_ROOMS = 200, ROOM_HOURS = 12;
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
const rooms = new Map(); // code -> { code, key, S, streams, used, hunting }
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels: no accidental words, nothing that looks like a digit
function openRoom(m) {
  const wanted = /^[A-Z]{4}$/.test(m.code) && typeof m.key === 'string' && m.key.length >= 30 ? rooms.get(m.code) ?? 'free' : null;
  if (wanted && wanted !== 'free' && wanted.key === m.key) return wanted;
  if (rooms.size >= MAX_ROOMS) fail('Too many games right now. Try again later.', 503);
  const back = wanted === 'free' && Array.isArray(m.state?.players);
  let code = m.code;
  if (!back) do code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(code));
  const room = { code, key: back ? m.key : randomUUID(), S: back ? { ...G.newGame(), ...m.state, shopEnds: null } : G.newGame(), streams: new Set(), used: Date.now(), hunting: false };
  rooms.set(code, room);
  return room;
}

const byToken = (room, t) => t && room.S.players.find(p => p.token === t);
function push(room) {
  const { S } = room;
  for (const c of room.streams) {
    const body = JSON.stringify(c.tv ? { ...G.tvView(S), code: room.code, joinUrl: c.joinUrl, shopLeft: S.shopEnds && S.shopEnds - Date.now() } : G.phoneView(S, byToken(room, c.token)?.id));
    if (body !== c.sent) { c.sent = body; c.res.write(`data: ${body}\n\n`); }
  }
  room.backup ??= setTimeout(() => { room.backup = null; for (const c of room.streams) if (c.tv) c.res.write(`event: backup\ndata: ${JSON.stringify(room.S)}\n\n`); }, 1000);
}
function changed(room) {
  const { S } = room;
  room.used = Date.now();
  if (S.phase === 'shop') S.shopEnds ??= Date.now() + SHOP_SECONDS * 1000;
  push(room); heistSong(room);
}
function drop(room) { rooms.delete(room.code); for (const c of room.streams) c.res.end(); }
setInterval(() => {
  for (const room of rooms.values()) try {
    if (Date.now() - room.used > ROOM_HOURS * 3600e3) drop(room);
    else if (room.S.phase === 'shop' && room.S.shopEnds && Date.now() > room.S.shopEnds) { G.advance(room.S); changed(room); }
  } catch (e) { console.error(e); drop(room); }
}, 500);
setInterval(() => { for (const r of rooms.values()) for (const c of r.streams) c.res.write(': ping\n\n'); }, 20000);

// Finds a clip for the heist that is about to start.
async function heistSong(room) {
  const { S } = room;
  const need = () => S.phase === 'heist' && !S.resolved && !S.heists[S.idx].song;
  if (room.hunting || !need()) return;
  room.hunting = true;
  for (let tries = 0; tries < 5 && need(); tries++) {
    const h = S.heists[S.idx];
    const left = HITS.filter(([t]) => !S.usedHits.includes(t)), pool = left.length ? left : HITS;
    const [title, artist] = pool[randomInt(pool.length)];
    S.usedHits.push(title);
    try {
      const s = (await search(`${title} ${artist}`)).find(s => G.looksRight(s.title, title, true) && G.looksRight(artist, s.artist));
      if (s && need() && S.heists[S.idx] === h) { h.song = s; changed(room); }
    } catch (e) { console.error('Heist song search failed:', e.message); await new Promise(r => setTimeout(r, 2000)); }
  }
  room.hunting = false;
}

const searches = new Map();
async function askApple(term, country) {
  const url = 'https://itunes.apple.com/search?' + new URLSearchParams({ term, media: 'music', entity: 'song', limit: '25', country });
  let r;
  for (let tries = 0; tries < 3; tries++) { // a big group searching at once can hit Apple's limit: wait and retry
    r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (r.ok) return (await r.json()).results;
    await new Promise(done => setTimeout(done, 2500));
  }
  console.error('iTunes search answered', r.status);
  fail('Too many searches at once. Wait a few seconds and try again.', 503);
}
async function search(q) {
  const key = q.trim().toLowerCase().slice(0, 80);
  if (!key) return [];
  if (searches.has(key)) return searches.get(key);
  const seen = new Set(), out = [];
  for (const country of COUNTRIES) {
    let found;
    try { found = await askApple(key, country); } catch (e) { if (out.length) break; throw e; }
    for (const t of found) {
      const id = `${G.normalize(t.trackName ?? '')}|${G.normalize(t.artistName ?? '')}`;
      if (!t.previewUrl || seen.has(id)) continue;
      seen.add(id);
      out.push({ title: t.trackName, artist: t.artistName, art: t.artworkUrl100?.replace('100x100', '600x600'), preview: t.previewUrl, year: t.releaseDate?.slice(0, 4) });
    }
    if (out.some(s => G.covers(key, s))) break;
  }
  out.sort((a, b) => G.covers(key, b) - G.covers(key, a)); // songs that match every word first
  if (searches.size > 2000) searches.clear();
  searches.set(key, out.slice(0, 12));
  return searches.get(key);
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
      const c = { res, tv, token: ask('token'), sent: null, joinUrl: tv && joinUrl(req, room.code) };
      room.streams.add(c); req.on('close', () => room.streams.delete(c));
      return push(room);
    }
    if (url.pathname === '/search') {
      if (!byToken(findRoom(ask('r')), ask('token'))) fail('Join the game first', 403);
      return json(await search(ask('q') ?? ''));
    }
    if (req.method === 'POST' && url.pathname === '/room') {
      const { code, key } = openRoom(await body(req, 300000));
      return json({ code, key });
    }
    if (req.method === 'POST' && url.pathname === '/api') {
      const m = await body(req), room = findRoom(m.r), { S } = room;
      if (m.act === 'join') {
        const name = String(m.name ?? '').trim().toLowerCase();
        const old = S.players.find(p => p.name.toLowerCase() === name);
        // Lost the page? Typing the same name gives the seat back, unless that phone is still connected.
        if (old && ![...room.streams].some(c => c.token === old.token)) { old.away = false; push(room); return json({ token: old.token }); }
        const token = randomUUID();
        G.join(S, randomUUID().slice(0, 8), token, m.name);
        changed(room); return json({ token });
      }
      if (m.key) { if (m.key !== room.key) fail('Not allowed', 403); G.host(S, m); changed(room); return json({ ok: true }); }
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
