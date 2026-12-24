// Builds library.json: songs of artists the family is likely to pick, so search finds them without asking Apple.
//   node tools/build-library.mjs        takes several minutes (Apple allows roughly 20 requests a minute); safe to stop and rerun
import fs from 'node:fs';
import { normalize } from '../game.js';
const ARTISTS = `Kaaris;Booba;Ninho;Jul;PNL;Damso
Jean Ferrat;Renaud;Michel Polnareff;Mylène Farmer;Céline Dion;Stromae
Édith Piaf;Jacques Brel;Charles Aznavour;Georges Brassens;Joe Dassin;Claude François;Johnny Hallyday;Dalida;Michel Sardou;Serge Gainsbourg;Charles Trenet;Françoise Hardy;Jacques Dutronc;France Gall;Michel Berger;Daniel Balavoine
Francis Cabrel;Renaud;Jean Ferrat;Léo Ferré;Gilbert Bécaud;Yves Montand;Michel Polnareff;Julien Clerc;Nana Mouskouri;Mireille Mathieu;Michel Delpech;Christophe;Hervé Vilard;Eddy Mitchell;Sylvie Vartan;Sheila;Enrico Macias;Salvatore Adamo;Nino Ferrer;Barbara
Véronique Sanson;Patricia Kaas;Téléphone;Indochine;Alain Souchon;Laurent Voulzy;Vanessa Paradis;Mylène Farmer;Céline Dion;Michel Fugain;Gérard Lenorman;Patrick Bruel;Florent Pagny;Jean-Jacques Goldman;Il était une fois
Gazo;Freeze Corleone;Kaaris;Booba;Ninho;Jul;SCH;PNL;Damso;Niska;Tiakola;SDM;Aya Nakamura;GIMS;IAM;Orelsan;Nekfeu;Soprano;13 Organisé;Werenoi;Naps;Kendji Girac;Angèle;Stromae;Bigflo & Oli
Les Cowboys Fringants;Ginette Reno;Robert Charlebois;Beau Dommage;Gilles Vigneault`.split(/[;\n]/).filter((name, i, all) => all.indexOf(name) === i);
const FILE = new URL('../library.json', import.meta.url), sleep = ms => new Promise(r => setTimeout(r, ms));
const lib = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE)) : {};
async function apple(path, params) {
  for (;;) {
    await sleep(2500);
    const r = await fetch(`https://itunes.apple.com/${path}?${new URLSearchParams({ country: 'FR', ...params })}`).catch(() => null);
    if (r?.ok) return (await r.json()).results;
    console.log('Apple is busy, waiting 30 seconds'); await sleep(30_000);
  }
}
const keep = (name, tracks) => {
  const seen = new Set(), songs = [];
  for (const t of tracks) {
    const id = normalize(t.trackName ?? '');
    if (!id || !t.previewUrl || seen.has(id) || /karaok|instrumental|commentary/i.test(t.trackName)) continue;
    seen.add(id);
    songs.push([t.trackName, t.artistName, t.artworkUrl100?.replace('100x100', '600x600') ?? '', t.previewUrl, t.releaseDate?.slice(0, 4) ?? '']);
  }
  if (songs.length) lib[name] = songs;
  console.log(`${name}: ${songs.length}`);
};
// One request per artist for the id, then one request for the songs of six artists at once.
const todo = ARTISTS.filter(name => !lib[name]), GROUP = 6;
for (let i = 0; i < todo.length; i += GROUP) {
  const ids = new Map();
  for (const name of todo.slice(i, i + GROUP)) {
    const found = await apple('search', { term: name, media: 'music', entity: 'musicArtist', limit: 5 });
    const artist = found.find(a => normalize(a.artistName) === normalize(name));
    if (artist) ids.set(artist.artistId, name); else console.log(`${name}: not found (${found.map(a => a.artistName).join(', ')})`);
  }
  if (!ids.size) continue;
  const songs = new Map();
  let current;
  for (const t of await apple('lookup', { id: [...ids.keys()].join(','), entity: 'song', limit: 200 })) {
    if (t.wrapperType === 'artist') { current = ids.get(t.artistId); continue; }
    if (current) songs.set(current, [...(songs.get(current) ?? []), t]);
  }
  for (const [name, tracks] of songs) keep(name, tracks);
  fs.writeFileSync(FILE, `{\n${Object.entries(lib).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
}
console.log('DONE', Object.keys(lib).length, 'artists,', Object.values(lib).flat().length, 'songs');
