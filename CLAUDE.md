# Whose Song Is It? / À qui la chanson?

Family party game. One browser is the TV, phones are the controllers. Players secretly pick songs that fit a theme, everyone types the title and artist and guesses who picked it, then the group votes. Points buy items; most Gold Records wins.

- **Live:** https://whose-song-prow.onrender.com (`/tv` = TV screen, `/` = phones)
- **Repo:** https://github.com/Arilesang/whose-song (public: no personal data in code, commits use the GitHub noreply address)
- **Host:** Render free plan, service `whose-song`, set up by `render.yaml`

## Commands

| | |
|---|---|
| Run locally | `npm start`, then http://localhost:3000/tv |
| Tests (seconds) | `npm test` |
| Full game over HTTP | `node tools/playtest.mjs [url] [players] [rounds]` (works against the live URL too) |
| Timers only, no clicks | `SPEED=10 npm start` (bash), then `node tools/playtest.mjs http://localhost:3000 5 3 auto` |
| Song search check | `node tools/searchtest.mjs [url] "drill fr 4" "zoo de kaaris"` |
| Balance check | `node tools/simulate.mjs [players] [games]` |
| Is the live site up to date? | `curl -s <live>/fr.js` and compare with `public/fr.js` |

**Deploying is manual.** Pushing to `main` does not update the site. The user must click Render → whose-song → Manual Deploy → Deploy latest commit. A deploy restarts the server; open TVs restore their game.

## Files

| File | Role |
|---|---|
| `game.js` | All rules. Plain JSON state `S` in and out, no network or timers. Prices, points, themes, curses and limits are constants at the top |
| `server.js` | HTTP, rooms, live updates (SSE), song search, step timers, heist song search |
| `rules.js` | Rulebook HTML for `/rules?lang=`, built from the constants in `game.js` |
| `hits.js` | Heist songs |
| `library.json` | Songs of likely artists, searched first and without asking Apple. Built by `tools/build-library.mjs` (rerun it to add the artists still missing) |
| `public/tv.html`, `public/phone.html` | One file per screen. `SCREENS[phase]()` returns HTML; `render()` redraws everything on each update |
| `public/common.js` | Shared: `esc`, `t()`, language toggle, rulebook window and points board |
| `public/fr.js` | English → French dictionary and `tr()`; used by browser and server |
| `game.test.js` | Rules, secrecy, French coverage, random full games with 2–16 players |

`common.js`, `fr.js` and each page share one global scope, so a repeated `const` or function name blanks the page (tested). `playtest.mjs` never opens a page: after changing `public/`, load both `/tv` and `/` in a browser.

The only dependency is `qrcode`. No build step, no framework: keep it that way.

## How it works

**Phases:** `lobby → theme → pick → listen → review → pickers → results → shop → heist → (theme… | final)`. `heist` only if one was bought. Round 1 skips `theme` (free pick). Last round counts double.
- `advance(S)` moves to the next phase. `waiting(S)` lists who is holding things up. `settle(S)` advances when nobody is.
- `S.resolved` = the vote is closed and results are showing. The TV button then says Next. Reset it to `false` when entering a phase that has no vote.
- **Timers:** `seconds(S)` in `game.js` says how long each step lasts; `changed()` in `server.js` restarts the clock at each new step and `timeUp()` calls `advance`. The clock lives on the room, not in `S`. The TV can pause it, and nothing moves while no TV page is open. Screens get `time: { left, total, paused }` and draw it with `drawClock()`.
- `S.idx` = current song in `listen`/`review`, current duel in `heist`.

**Data flow:** phone or TV → `POST /api` → `act()` (player) or `host()` (TV) changes `S` → `push()` sends each screen its own view by SSE.
- `tvView(S)` and `phoneView(S, id)` decide what each screen may know. **Never put a secret in a view early**: who picked a song, theme cards, who set a curse. Tests cover this.
- Errors meant for people use `bad('…')` / `fail('…')`; the phone shows them translated.

**Rooms** live in memory on one server, with a 4-letter code. The TV holds a secret `key` and a backup of `S` in `localStorage.tv`, and rebuilds the room if the server restarts. Phones keep `localStorage.token`; typing the same name reclaims a disconnected seat.

**Shared songs:** `S.order` has one player per song played; `S.twins[thatPlayer]` lists others who picked the same song. Use `owners(S, o)` and `allPickers(S)`, not `S.order`, whenever you mean people. Answers and votes are stored under the player in `S.order`.

**Big groups:** above `MAX_SONGS` (8) players, `S.pickers` rotates who picks. `null` means everyone picks.

**Songs:** Apple's iTunes Search API, 30-second previews. Apple's search hides many songs, French rap above all, so `search()` in `server.js` widens step by step until it finds the right one: Canadian store, French store, the artist's full catalogue (`lookup`), then artist search. Limit is about 20 searches a minute per IP, so the server caches, retries, and stops widening searches when `WIDE_LIMIT` requests were made in the last minute (Apple refused at roughly 100 in two minutes during testing). iPhones cannot call it directly (Apple redirects to `musics://`), so search goes through the server first.

## Adding or changing things

- **Any visible text:** write English in the code as `t('…')` (or `bad`/`fail`), and add the same string to `public/fr.js`. The test fails on missing, unused or mismatched entries. Quebec French; "tu" on phones, "vous" on the TV.
- **Theme or curse:** add to `THEMES`/`CURSES`. A curse is `[rule, regex of themes it clashes with]`, matched against the English text.
- **Points or price:** change the constant, run `simulate.mjs` for 4, 6 and 10 players, then the tests. The rulebook updates itself.
- **New phase:** `advance`, `waiting`, `seconds`, `upNext` in `tv.html`, both views, `SCREENS` in both pages, `NEXT` in `tv.html`, a colour in `style.css`.
- **TV layout:** must fit without scrolling at 1280×720 with 16 players (`.crowd` styles start at 7).
- **Emoji:** avoid ones newer than 2018; they show as boxes on Windows 10.
- Restart the server after changing any `.js` in the root. Files in `public/` are read on each request.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| A change is missing on the live site | Not deployed, see above. Then refresh open pages |
| Site takes about a minute to load | Free plan was asleep. An open TV page pings every 4 minutes to keep it awake |
| "That game was not found" | Wrong code, or the server restarted and no TV page is open to restore the room |
| Apple refuses the server (Render hits the limit fast) | The server hands the request to the open TV page (`ask` event in `tv.html`, `askTv` in `server.js`), which searches from its own connection |
| "Too many searches" | Apple's limit. Wait a few seconds |
| No sound | The browser needs one click first: press Play the clip. Check the PC's audio output |
| Game moves too fast | Press Pause on the TV, or change `seconds()` in `game.js` |
| Game stuck | Check that it is not paused. Click the player's name next to "Waiting for", or the main button, on the TV |
| TV shows an old game | Start over, or clear `localStorage.tv` |
| Phones can't reach a local server | Windows firewall or a Public Wi-Fi profile. Use the live site instead |

## Decisions already made

- **No Spotify:** its developer policy bans games and trivia. Apple's terms also limit previews to promotion, not entertainment, so keep the game private and unadvertised.
- **No Deezer either:** great French catalogue, but its terms forbid games based on sound recordings.
- **Online, not a local server:** guests must never install anything or touch network settings.
- Dares were removed on request. Incognito (nobody finds you) replaced an easier "sneaky pick" bonus.
- **Known soft spots:** Double or Nothing (150) and hard-to-link picks still win somewhat too often in simulations; Busted almost never happens with 6 or more players.

## Ideas not built

- Double or Nothing as a blind bet, placed before the song plays.
- Busted when *most* people guess you, instead of everyone.
- Choosing which part of a song plays.
