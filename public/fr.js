// English text -> French text. Loaded by the browser and by the server (rulebook), hence globalThis instead of export.
// {0}, {1}… are filled in by tr(). game.test.js fails if any text in the game is missing here.
globalThis.FR = {
  // Shared
  'Whose Song Is It?': 'À qui la chanson?', 'Rulebook': 'Règles du jeu', 'Close': 'Fermer', 'Loading…': 'Chargement…',
  'Yes': 'Oui', 'No': 'Non', 'yes': 'oui', 'no': 'non',

  // TV
  'QR code to join': 'Code QR pour se joindre à la partie',
  'Scan the code with your phone, or go to {0} and enter {1}': 'Scannez le code avec votre téléphone, ou allez sur {0} et entrez {1}',
  'Remove {0}': 'Retirer {0}', 'Waiting for the first player…': 'En attente du premier joueur…',
  'Rounds:': 'Manches :', 'Fewer rounds': 'Moins de manches', 'More rounds': 'Plus de manches', 'about {0} minutes': 'environ {0} minutes',
  '{0} is choosing the theme': '{0} choisit le thème', 'Last place gets the power. Three secret cards, one choice.': 'La dernière place a le pouvoir. Trois cartes secrètes, un seul choix.',
  'Final round, everything counts double': 'Dernière manche, tout compte en double', 'Pick a song on your phone': 'Choisissez une chanson sur votre téléphone',
  'Picking this round:': 'Choisissent cette manche :', 'Everyone else: get ready to guess.': 'Les autres : préparez-vous à deviner.',
  '{0} is cursed!': '{0} a une malédiction!', 'Your song {0}.': 'Ta chanson {0}.',
  'What is it? Whose is it?': "C'est quoi? C'est à qui?", 'Title': 'Titre', 'Artist': 'Artiste', 'Who picked it': "Qui l'a choisie", 'Play the clip': "Jouer l'extrait",
  'Nobody even tried to name it!': "Personne n'a même essayé!", 'Vote on your phones: did they get it right?': 'Votez sur vos téléphones : ont-ils la bonne réponse?',
  'Who picked what': 'Qui a choisi quoi', 'Caught by {0}': 'Deviné par {0}', 'Incognito! Nobody knew': "Incognito! Personne n'a trouvé", 'Nobody guessed': "Personne n'a deviné",
  'Off theme!': 'Hors thème!', 'Busted! Everyone knew': 'Démasqué! Tout le monde savait', 'Same song as {0}': 'Même chanson que {0}', 'Vote on your phones: was anyone off theme?': "Votez sur vos téléphones : quelqu'un est-il hors thème?",
  '{0} cursed {1}': '{0} a jeté une malédiction à {1}', 'After round {0}': 'Après la manche {0}',
  'The shop is open': 'La boutique est ouverte', 'Most Gold Records wins. What are you buying?': "Le plus de disques d'or gagne. Qu'achetez-vous?", '{0} seconds': '{0} secondes',
  '{0} steals the record!': '{0} vole le disque!', '{0} keeps the record!': '{0} garde son disque!', 'Nobody knew it!': 'Personne ne le savait!', 'Heist!': 'Cambriolage!',
  '{0} is robbing {1}': '{0} cambriole {1}', 'It was {0}, {1}': "C'était {0}, {1}", 'The record stays where it is.': 'Le disque reste où il est.',
  'First to type the title gets the Gold Record.': "Le premier à écrire le titre remporte le disque d'or.", 'Finding a song…': "Recherche d'une chanson…",
  'A tie!': 'Égalité!', 'The winner is': 'Victoire de',
  'Next': 'Suivant', 'Close the vote': 'Fermer le vote', 'Start the game': 'Commencer la partie', 'Choose for them': 'Choisir à sa place', 'Start listening': "Commencer l'écoute",
  'Open the shop': 'Ouvrir la boutique', 'Close the shop': 'Fermer la boutique', 'Nobody knows it': 'Personne ne le sait', 'New game, same players': 'Nouvelle partie, mêmes joueurs',
  'Round {0} of {1}': 'Manche {0} de {1}', 'Waiting for {0} players': 'En attente de {0} joueurs', 'Waiting for': 'En attente de', 'Stop waiting for {0}': 'Ne plus attendre {0}',
  'Previews provided courtesy of iTunes': "Extraits fournis gracieusement par iTunes", 'Start over': 'Recommencer',
  'Start over? All points and Gold Records go back to zero.': "Recommencer? Tous les points et les disques d'or reviennent à zéro.",
  'Stop waiting for {0}? They are back in as soon as they tap something.': "Ne plus attendre {0}? Un simple toucher sur son téléphone suffit pour revenir dans la partie.",
  'Getting the records out…': 'On sort les disques…',

  // Phone
  'No connection to the game. Check the Wi-Fi.': 'Pas de connexion à la partie. Vérifie ta connexion Internet.', 'Look at the TV': 'Regarde la télé',
  "Your items ({0}) can't be used on your own song.": 'Tes objets ({0}) ne peuvent pas servir sur ta propre chanson.',
  'Spy used.': 'Espion utilisé.', 'The crossed-out players did not pick this song.': "Les joueurs barrés n'ont pas choisi cette chanson.",
  'Use Spy': "Utiliser l'Espion", 'Clears half the suspects. You have {0}.': 'Élimine la moitié des suspects. Tu en as {0}.',
  'Double or Nothing is on.': 'Quitte ou double est activé.', 'Get that title right!': 'Trouve le bon titre!',
  'Use Double or Nothing': 'Utiliser Quitte ou double', 'Doubles this song. A wrong title costs you. You have {0}.': 'Double cette chanson. Un mauvais titre te coûte des points. Tu en as {0}.',
  'Your items': 'Tes objets', '{0} look right. Check them': '{0} semblent bonnes. Les vérifier',
  'Looking for game {0}… Check the code on the TV.': 'Recherche de la partie {0}… Vérifie le code à la télé.', 'Code on the TV': 'Code affiché à la télé', 'Join a game': 'Rejoindre une partie',
  'Or start one:': 'Ou crée une partie :', 'use this screen as the TV': 'utiliser cet écran comme télé', 'Your name': 'Ton nom', 'Join the game': 'Rejoindre la partie',
  "You're in, {0}!": 'Tu es dans la partie, {0}!', 'The game starts from the TV.': 'La partie commence à partir de la télé.',
  'Choose the theme': 'Choisis le thème', 'Only you can see these.': 'Toi seul peux voir ces cartes.', '{0} is choosing': '{0} choisit', 'Three secret cards. Hope for a good one.': 'Trois cartes secrètes. Croise les doigts.',
  'Eight people pick each round, and this one is not your turn. You still guess every song!': "Huit personnes choisissent à chaque manche, et ce n'est pas ton tour. Tu devines quand même toutes les chansons!",
  'You are cursed!': 'Tu as une malédiction!', 'Cursed this round:': 'Malédictions de la manche :', 'In your pocket: {0}. Use them while a song plays.': "Dans ta poche : {0}. À utiliser pendant qu'une chanson joue.",
  'Locked in. Keep it secret!': "C'est noté. Garde le secret!", 'Change my song': 'Changer ma chanson', 'Song and artist': 'Chanson et artiste', 'Search': 'Chercher', 'Searching…': 'Recherche…',
  'Nothing found. Try the title and the artist.': 'Rien trouvé. Essaie avec le titre et l’artiste.',
  'Answer locked': 'Réponse envoyée', 'Song {0} of {1}': 'Chanson {0} de {1}', 'This one is yours! Act natural and type something.': "C'est la tienne! Reste naturel et écris quelque chose.",
  'Song title': 'Titre de la chanson', 'Artist (bonus)': 'Artiste (bonus)', 'Who picked it?': "Qui l'a choisie?", 'Lock my answer': 'Envoyer ma réponse',
  'Vote sent': 'Vote envoyé', 'The results are in': 'Les résultats sont là', 'Did they get it?': 'Ont-ils trouvé?', 'Send my votes': 'Envoyer mes votes',
  'Who picked what?': 'Qui a choisi quoi?', 'Off theme?': 'Hors thème?', 'A majority costs them points.': 'Une majorité leur coûte des points.', 'Off theme': 'Hors thème', 'It fits': 'Ça va',
  '{0} cursed you!': "{0} t'a jeté une malédiction!",
  'Thanks, come again': 'Merci, à la prochaine', 'The shop': 'La boutique', 'you have {0}': 'tu en as {0}', 'Bought': 'Acheté', 'Used': 'Utilisé', 'Full': 'Complet', 'Free': 'Gratuit',
  'Player': 'Joueur', 'Who?': 'Qui?', 'Buy for {0}': 'Acheter pour {0}', 'Rob them': 'Cambrioler', "I'm done shopping": "J'ai fini mes achats",
  'You got it!': 'Tu as trouvé!', '{0} got it': '{0} a trouvé', 'Nobody knew it': 'Personne ne le savait', 'No helping!': 'Interdit d’aider!',
  'Steal it!': 'Vole-le!', 'Defend your record!': 'Défends ton disque!', 'Type the title before {0} does. Guess as often as you like.': 'Écris le titre avant {0}. Essaie aussi souvent que tu veux.',
  'Guess': 'Deviner', 'Get ready, the song is coming…': 'Prépare-toi, la chanson arrive…', 'Champion!': 'Victoire!', 'You finished #{0}': 'Tu finis en position {0}', 'Thanks for playing.': "Merci d'avoir joué.",
  'Search is busy. Wait a few seconds and try again.': 'La recherche est occupée. Attends quelques secondes et réessaie.',

  // Points and items
  '🎵 Titles': '🎵 Titres', '🎤 Artists': '🎤 Artistes', '🔍 Who picked it': "🔍 Qui l'a choisie", '👻 Incognito': '👻 Incognito', '🚫 Off theme': '🚫 Hors thème', '🚨 Busted': '🚨 Démasqué', '👯 Same song': '👯 Même chanson', '🎲 Double or Nothing': '🎲 Quitte ou double',
  'Gold Record': "Disque d'or", 'Most Gold Records wins. One per shop visit, no limit in the last shop.': "Le plus de disques d'or gagne. Un par visite, sans limite à la dernière boutique.", 'Counts as soon as you buy it.': "Compte dès l'achat.",
  'Spy': 'Espion', 'Clears half the suspects for one song.': 'Élimine la moitié des suspects pour une chanson.', 'Tap it while a song plays, before you lock your answer.': "Touche-le pendant qu'une chanson joue, avant d'envoyer ta réponse.",
  'Double or Nothing': 'Quitte ou double', 'Doubles your points for one song. A wrong title costs you {0}.': 'Double tes points pour une chanson. Un mauvais titre te coûte {0}.',
  'Curse': 'Malédiction', "Adds an extra rule to someone's next pick. Your name is revealed at the end of the round.": "Ajoute une règle au prochain choix de quelqu'un. Ton nom est révélé à la fin de la manche.", 'Starts by itself in the next round.': "S'active toute seule à la prochaine manche.",
  'Heist': 'Cambriolage', 'Once per game: a one-song duel. Name it first and steal a Gold Record. {0} heists at most per shop.': "Une fois par partie : un duel sur une chanson. Trouve-la en premier et vole un disque d'or. Maximum {0} cambriolages par boutique.", 'Starts as soon as the shop closes.': 'Commence dès que la boutique ferme.',

  // Curses: "Your song …"
  'must be older than you': 'doit être plus vieille que toi', 'must be from before 1990': "doit dater d'avant 1990", 'must be from the last 10 years': 'doit dater des 10 dernières années',
  'must have a one-word title': 'doit avoir un titre d’un seul mot', 'must have at least four words in the title': 'doit avoir au moins quatre mots dans le titre', 'must be from a movie or a show': "doit venir d'un film ou d'une série",
  'must be sung by a woman': 'doit être chantée par une femme', 'must be by a band': "doit être d'un groupe", 'must be a song you can dance to': 'doit être dansante', 'must not be in English': 'ne doit pas être en anglais',
  'must be by an artist nobody has picked yet tonight': "doit être d'un artiste que personne n'a encore choisi ce soir", 'must be a song everyone here knows': 'doit être connue de tout le monde ici',

  // Themes
  'Free pick: any song you love': 'Choix libre : une chanson que tu aimes',
  '"Night" or "nuit" in the title': '« Nuit » ou « night » dans le titre', '"Love" or "amour" in the title': '« Amour » ou « love » dans le titre', 'A colour in the title': 'Une couleur dans le titre', 'A number in the title': 'Un nombre dans le titre',
  "A person's name in the title": 'Un prénom dans le titre', 'A place in the title': 'Un lieu dans le titre', 'A body part in the title': 'Une partie du corps dans le titre', 'An animal in the title': 'Un animal dans le titre',
  'Weather in the title': 'La météo dans le titre', 'A one-word title': 'Un titre d’un seul mot', 'A question in the title': 'Une question dans le titre', 'Food or drink in the title': 'À manger ou à boire dans le titre',
  'Disco': 'Disco', 'The 80s': 'Les années 80', 'The 90s': 'Les années 90', 'The 2000s': 'Les années 2000', 'The 2010s': 'Les années 2010', 'A song older than everyone here': 'Une chanson plus vieille que tout le monde ici',
  'Rock anthem': 'Hymne rock', 'Country': 'Country', 'Rap or hip-hop': 'Rap ou hip-hop', 'One-hit wonder': "Artiste d'un seul succès", 'By a Canadian artist': 'Artiste canadien',
  'From a movie': "Tirée d'un film", 'A TV theme or cartoon song': 'Thème télé ou dessin animé', 'A duet': 'Un duo', 'A cover version': 'Une reprise', 'Not in English': 'Pas en anglais', 'Guilty pleasure': 'Plaisir coupable',
  'Your teenage anthem': 'La chanson de ton adolescence', 'Best road trip song': 'La meilleure chanson de road trip', 'A song you secretly hate': 'Une chanson que tu détestes en secret', 'Karaoke classic': 'Classique du karaoké',
  'Music for cleaning the house': 'Musique pour faire le ménage', 'First dance at a wedding': 'Première danse à un mariage', 'A song that makes you cry': 'Une chanson qui te fait pleurer', 'Gets everyone dancing': 'Fait danser tout le monde',
  'A song another player would pick': "Une chanson qu'un autre joueur choisirait", 'Your entrance music': "Ta musique d'entrée", 'Christmas songs': 'Chansons de Noël',

  // Messages from the server
  'Enter your name': 'Entre ton nom', 'That name is taken': 'Ce nom est déjà pris', 'The game is full': 'La partie est complète', 'You need at least 2 players': 'Il faut au moins 2 joueurs',
  'Nobody has picked a song yet': "Personne n'a encore choisi de chanson", 'Not possible right now': 'Impossible pour le moment', 'Join the game first': "Rejoins d'abord la partie", 'Too late, the game moved on': 'Trop tard, la partie a continué',
  'Not your turn to choose': "Ce n'est pas à toi de choisir", 'You pick in another round': 'Tu choisis à une autre manche',
  'Too late, the next song is playing': 'Trop tard, la prochaine chanson joue', "It's your own song, keep it for later": "C'est ta propre chanson, garde-le pour plus tard", 'You already locked your answer': 'Ta réponse est déjà envoyée',
  'You have none to use': "Tu n'en as pas", 'Voting is closed': 'Le vote est fermé', 'Unknown item': 'Objet inconnu', 'You already left the shop': 'Tu as déjà quitté la boutique', 'No more rounds to use it in': "Il ne reste plus de manche pour l'utiliser",
  'Not enough points': 'Pas assez de points', 'Choose a player': 'Choisis un joueur', 'One Gold Record per visit': "Un disque d'or par visite", 'They are already cursed': 'Cette personne a déjà une malédiction',
  'You already had your heist': 'Tu as déjà fait ton cambriolage', 'You cannot rob them right now': 'Impossible de cambrioler cette personne pour le moment', 'Too late, this heist is over': 'Trop tard, ce cambriolage est terminé',
  'This is not your heist': "Ce n'est pas ton cambriolage", 'Wait for the song': 'Attends la chanson', 'Unknown action': 'Action inconnue',
  'Too many games right now. Try again later.': 'Trop de parties en ce moment. Réessaie plus tard.', 'Too many searches at once. Wait a few seconds and try again.': 'Trop de recherches en même temps. Attends quelques secondes et réessaie.',
  'Search for that song again': 'Cherche cette chanson à nouveau', 'Too big': 'Trop volumineux', 'Bad request': 'Requête invalide', 'That game was not found. Check the code on the TV.': 'Partie introuvable. Vérifie le code à la télé.',
  'Not allowed': 'Non autorisé', 'Not found': 'Introuvable', 'Something went wrong. Try again.': 'Un problème est survenu. Réessaie.',

  // Rulebook
  'How to win': 'Comment gagner', 'Collect the most {0}. Points (⭐) are money: spend them in the shop. Leftover points only break ties.': "Accumule le plus de {0}. Les points (⭐) sont de l'argent : dépense-les à la boutique. Les points restants servent seulement à départager les égalités.",
  'Gold Records': "disques d'or", 'A round': 'Une manche',
  '<b>Theme.</b> The player in last place secretly picks one of three themes. Round 1 is a free pick. In the last round, every point counts double.': '<b>Thème.</b> La personne en dernière place choisit en secret un thème parmi trois. La première manche est un choix libre. À la dernière manche, tous les points comptent en double.',
  '<b>Pick.</b> Everyone secretly chooses a song that fits. With more than {0} players, you take turns: {0} people pick each round, and everybody guesses.': '<b>Choix.</b> Tout le monde choisit en secret une chanson qui respecte le thème. À plus de {0} joueurs, vous choisissez à tour de rôle : {0} personnes par manche, et tout le monde devine.',
  '<b>Listen.</b> For each song, type the title and artist, and guess who picked it. On your own song, bluff: your answer is shown but earns nothing.': "<b>Écoute.</b> Pour chaque chanson, écris le titre et l'artiste, et devine qui l'a choisie. Sur ta propre chanson, bluffe : ta réponse est affichée, mais ne rapporte rien.",
  '<b>Vote.</b> Were the answers right? Did the songs fit the theme? The majority decides. A tie counts as no.': '<b>Vote.</b> Les réponses sont-elles bonnes? Les chansons respectent-elles le thème? La majorité décide. Une égalité compte comme un non.',
  '<b>Shop.</b> 60 seconds to spend your points.': '<b>Boutique.</b> 60 secondes pour dépenser tes points.',
  
  'Players': 'Joueurs', 'Fewer players': 'Moins de joueurs', 'More players': 'Plus de joueurs', 'Last round': 'Dernière manche', 'Tap a tile to see how it works.': 'Touche une tuile pour voir comment ça marche.', 'You win': 'Tu gagnes', 'You lose': 'Tu perds',
  'Incognito': 'Incognito', 'Same song': 'Même chanson', 'Failed double': 'Double raté', 'Busted': 'Démasqué',
  'Type the title of the song. Small typos are fine: the group votes.': 'Écris le titre de la chanson. Les petites fautes passent : le groupe vote.', 'Name the artist. It counts even if you miss the title.': "Nomme l'artiste. Ça compte même si tu rates le titre.",
  'Find out whose song it is.': "Découvre à qui est la chanson.", 'People guess who picked your song, and nobody finds you. No bonus if you are voted off theme.': "On cherche qui a choisi ta chanson, et personne ne te trouve. Pas de bonus si elle est jugée hors thème.",
  'Someone else picked your song too. You each lose points.': "Quelqu'un d'autre a choisi ta chanson. Vous perdez chacun des points.", 'The majority says your song breaks the theme, or your curse.': 'La majorité juge que ta chanson ne respecte pas le thème, ou ta malédiction.',
  'You played Double or Nothing and got the title wrong.': 'Tu as joué Quitte ou double et raté le titre.', 'Everyone who guesses knows it was you. It takes at least two guesses.': "Tous ceux qui devinent savent que c'est toi. Il faut au moins deux réponses.",
  '{0} × players': '{0} × joueurs', '({0} at most)': '(maximum {0})', 'never below 0': 'jamais sous 0',
  'After the last round, the shop only sells Gold Records and Heists. Unused items are kept for later rounds.': "Après la dernière manche, la boutique vend seulement des disques d'or et des cambriolages. Les objets non utilisés sont gardés pour les manches suivantes.",
  'Possible themes': 'Thèmes possibles', 'Possible curses': 'Malédictions possibles',
};
globalThis.tr = (lang, s, ...args) => {
  if (lang === 'fr' && !(s in FR)) console.warn('Missing French:', s);
  return ((lang === 'fr' && FR[s]) || String(s ?? '')).replace(/\{(\d)\}/g, (_, i) => args[i] ?? '');
};
