// The rulebook, written from the numbers the game really uses.
import { POINTS as P, SHOP, GOLD_PER_PLAYER, MAX_SONGS, CURSES, THEMES } from './game.js';
const list = a => `<ul>${a.map(x => `<li>${x}</li>`).join('')}</ul>`;
const table = rows => `<table>${rows.map(([a, b]) => `<tr><td>${a}</td><td class="num">${b}</td></tr>`).join('')}</table>`;
export const RULES = `
<h3>How to win</h3>
<p>Collect the most <b><span class="gold"></span>Gold Records</b>. Points (⭐) are money: spend them in the shop. Leftover points only break ties.</p>
<h3>A round</h3>
<ol>
<li><b>Theme.</b> The player in last place secretly picks one of three themes. Round 1 is a free pick. The last round is Christmas songs, and every point counts double.</li>
<li><b>Pick.</b> Everyone secretly chooses a song that fits. With more than ${MAX_SONGS} players, you take turns: ${MAX_SONGS} people pick each round, and everybody guesses.</li>
<li><b>Listen.</b> For each song, type the title and artist, and guess who picked it. On your own song, bluff: your answer is shown but earns nothing.</li>
<li><b>Vote.</b> Were the answers right? Did the songs fit the theme? The majority decides. A tie counts as no.</li>
<li><b>Shop.</b> 60 seconds to spend your points.</li>
</ol>
<h3>Points</h3>
${table([['🎵 Right title', '+' + P.title], ['🎤 Right artist', '+' + P.artist], ['🔍 Guessed who picked it', '+' + P.who], ['👻 Incognito: people guess who picked your song, and nobody gets it right', `+${P.incognitoPerPlayer} × players`], ['🚫 Voted off theme (and no Incognito bonus)', '−' + P.offTheme]])}
<p>You never go below zero.</p>
<h3>The shop</h3>
${table(Object.entries(SHOP).map(([k, i]) => [`<b>${i.icon ?? '<span class="gold"></span>'} ${i.name}</b><small>${i.text}</small><small><i>${i.how}</i></small>`, k === 'gold' ? `${GOLD_PER_PLAYER} × players<small>(${GOLD_PER_PLAYER * MAX_SONGS} at most)</small>` : i.cost || 'Free']))}
<p>Example: with 6 players, a Gold Record costs ${GOLD_PER_PLAYER * 6} and Incognito earns ${P.incognitoPerPlayer * 6}. After the last round, the shop only sells Gold Records and Heists. Unused items are kept for later rounds.</p>
<details><summary>🎶 Possible themes</summary>${list(THEMES)}</details>
<details><summary>😈 Possible curses</summary>${list(CURSES.map(([c]) => 'Your song ' + c))}</details>`;
