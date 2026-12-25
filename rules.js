// The rulebook, written from the numbers the game really uses.
import { POINTS as P, SHOP, GOLD_PER_PLAYER, MAX_SONGS, CURSES, THEMES } from './game.js';
import './public/fr.js';
const list = a => `<ul>${a.map(x => `<li>${x}</li>`).join('')}</ul>`;
const table = rows => `<table>${rows.map(([a, b]) => `<tr><td>${a}</td><td class="num">${b}</td></tr>`).join('')}</table>`;
export function rules(lang) {
  const t = (s, ...args) => tr(lang, s, ...args);
  // common.js fills in the numbers for the chosen group size and round (data-each: points per player).
  const tile = (kind, icon, name, points, text, each) => `<button type="button" class="tile ${kind}" aria-pressed="false"><span class="icon">${icon}</span><span class="name">${name}</span><b class="value" data-sign="${kind === 'win' ? '+' : '−'}" ${each ? 'data-each' : 'data-flat'}="${points}"></b><span class="why">${text}${each ? ` <i>${t('{0} × players', points)}</i>` : ''}</span></button>`;
  return `<div class="board">
<div class="controls"><button type="button" data-step="-1" aria-label="${t('Fewer players')}">−</button><span title="${t('Players')}">👥 <b id="board-n" aria-live="polite"></b></span><button type="button" data-step="1" aria-label="${t('More players')}">+</button><button type="button" id="board-x2" aria-pressed="false">${t('Last round')} ×2</button></div>
<h4 class="ok">${t('You win')}</h4>
<div class="tiles">
${tile('win', '🎵', t('Title'), P.title, t('Type the title of the song. Small typos are fine: the group votes.'))}
${tile('win', '🎤', t('Artist'), P.artist, t('Name the artist. It counts even if you miss the title.'))}
${tile('win', '🔍', t('Who picked it'), P.who, t('Find out whose song it is.'))}
${tile('win', '👻', t('Incognito'), P.incognitoPerPlayer, t('People guess who picked your song, and nobody finds you. No bonus if you are voted off theme.'), true)}
</div>
<h4 class="no">${t('You lose')} <small>${t('never below 0')}</small></h4>
<div class="tiles">
${tile('lose', '👯', t('Same song'), P.same, t('Someone else picked your song too. You each lose points.'))}
${tile('lose', '🚫', t('Off theme'), P.offTheme, t('The majority says your song breaks the theme, or your curse.'))}
${tile('lose', '🎲', t('Failed double'), P.doubleLoss, t('You played Double or Nothing and got the title wrong.'))}
${tile('lose', '🚨', t('Busted'), P.bustedPerPlayer, t('Everyone who guesses knows it was you. It takes at least two guesses.'), true)}
</div>
<p id="board-why" aria-live="polite">👆 ${t('Tap a tile to see how it works.')}</p>
</div>
<h3>${t('How to win')}</h3>
<p>${t('Collect the most {0}. Points (⭐) are money: spend them in the shop. Leftover points only break ties.', `<b><span class="gold"></span>${t('Gold Records')}</b>`)}</p>
<h3>${t('A round')}</h3>
<ol>
<li>${t('<b>Theme.</b> The player in last place secretly picks one of three themes. Round 1 is a free pick. In the last round, every point counts double.')}</li>
<li>${t('<b>Pick.</b> Everyone secretly chooses a song that fits. With more than {0} players, you take turns: {0} people pick each round, and everybody guesses.', MAX_SONGS)}</li>
<li>${t('<b>Listen.</b> For each song, type the title and artist, and guess who picked it. On your own song, bluff: your answer is shown but earns nothing.')}</li>
<li>${t('<b>Vote.</b> Were the answers right? Did the songs fit the theme? The majority decides. A tie counts as no.')}</li>
<li>${t('<b>Shop.</b> 60 seconds to spend your points.')}</li>
</ol>
<p>⏱ ${t('Every step has a timer. The game moves on by itself, sooner if everyone is done. The TV can pause it.')}</p>
<h3>${t('The shop')}</h3>
${table(Object.entries(SHOP).map(([k, i]) => [`<b>${i.icon ?? '<span class="gold"></span>'} ${t(i.name)}</b><small>${t(i.text, i.n)}</small><small><i>${t(i.how)}</i></small>`,
    k === 'gold' ? `<span id="board-gold" data-each="${GOLD_PER_PLAYER}" data-max="${MAX_SONGS}"></span><small>${t('{0} × players', GOLD_PER_PLAYER)}</small><small>${t('({0} at most)', GOLD_PER_PLAYER * MAX_SONGS)}</small>` : i.cost || t('Free')]))}
<p>${t('After the last round, the shop only sells Gold Records and Heists. Unused items are kept for later rounds.')}</p>
<details><summary>🎶 ${t('Possible themes')}</summary>${list(THEMES.map(x => t(x)))}</details>
<details><summary>😈 ${t('Possible curses')}</summary>${list(CURSES.map(([c]) => t('Your song {0}.', t(c))))}</details>`;
}
