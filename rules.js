// The rulebook, written from the numbers the game really uses.
import { POINTS as P, SHOP, GOLD_PER_PLAYER, MAX_SONGS, CURSES, THEMES } from './game.js';
import './public/fr.js';
const list = a => `<ul>${a.map(x => `<li>${x}</li>`).join('')}</ul>`;
const table = rows => `<table>${rows.map(([a, b]) => `<tr><td>${a}</td><td class="num">${b}</td></tr>`).join('')}</table>`;
export function rules(lang) {
  const t = (s, ...args) => tr(lang, s, ...args);
  return `<h3>${t('How to win')}</h3>
<p>${t('Collect the most {0}. Points (⭐) are money: spend them in the shop. Leftover points only break ties.', `<b><span class="gold"></span>${t('Gold Records')}</b>`)}</p>
<h3>${t('A round')}</h3>
<ol>
<li>${t('<b>Theme.</b> The player in last place secretly picks one of three themes. Round 1 is a free pick. In the last round, every point counts double.')}</li>
<li>${t('<b>Pick.</b> Everyone secretly chooses a song that fits. With more than {0} players, you take turns: {0} people pick each round, and everybody guesses.', MAX_SONGS)}</li>
<li>${t('<b>Listen.</b> For each song, type the title and artist, and guess who picked it. On your own song, bluff: your answer is shown but earns nothing.')}</li>
<li>${t('<b>Vote.</b> Were the answers right? Did the songs fit the theme? The majority decides. A tie counts as no.')}</li>
<li>${t('<b>Shop.</b> 60 seconds to spend your points.')}</li>
</ol>
<h3>${t('Points')}</h3>
${table([[t('🎵 Right title'), '+' + P.title], [t('🎤 Right artist'), '+' + P.artist], [t('🔍 Guessed who picked it'), '+' + P.who],
    [t('👻 Incognito: people guess who picked your song, and nobody gets it right'), '+' + t('{0} × players', P.incognitoPerPlayer)],
    [t('🚨 Busted: everyone who guesses knows it was you (two guesses at least)'), '−' + t('{0} × players', P.bustedPerPlayer)],
    [t('👯 Same song: someone else picked it too. You each lose points'), '−' + P.same], [t('🚫 Voted off theme (and no Incognito bonus)'), '−' + P.offTheme]])}
<p>${t('You never go below zero.')}</p>
<h3>${t('The shop')}</h3>
${table(Object.entries(SHOP).map(([k, i]) => [`<b>${i.icon ?? '<span class="gold"></span>'} ${t(i.name)}</b><small>${t(i.text, i.n)}</small><small><i>${t(i.how)}</i></small>`,
    k === 'gold' ? `${t('{0} × players', GOLD_PER_PLAYER)}<small>${t('({0} at most)', GOLD_PER_PLAYER * MAX_SONGS)}</small>` : i.cost || t('Free')]))}
<p>${t('Example: with 6 players, a Gold Record costs {0} and Incognito earns {1}. After the last round, the shop only sells Gold Records and Heists. Unused items are kept for later rounds.', GOLD_PER_PLAYER * 6, P.incognitoPerPlayer * 6)}</p>
<details><summary>🎶 ${t('Possible themes')}</summary>${list(THEMES.map(x => t(x)))}</details>
<details><summary>😈 ${t('Possible curses')}</summary>${list(CURSES.map(([c]) => t('Your song {0}.', t(c))))}</details>`;
}
