/**
 * The words of the Wortschatz module that are not nouns: one entry per word,
 * 'German|English'. The nouns come from the Der Die Das module.
 *
 * Two words with exactly the same English are treated as synonyms: either is
 * accepted when that meaning is asked for. Edit freely.
 */
export const WORD_GROUPS: { id: string; label: string; description: string; words: string[] }[] = [
	{
		id: 'kleine',
		label: 'Kleine Wörter',
		description: 'ja, heute, links, warum …',
		words: [
			'ja|yes', 'nein|no', 'bitte|please', 'danke|thank you', 'hallo|hello', 'tschüss|bye',
			'Entschuldigung|excuse me, sorry', 'vielleicht|maybe', 'natürlich|of course', 'gern|gladly',
			'wer|who', 'was|what', 'wo|where', 'wohin|where to', 'woher|where from', 'wann|when',
			'wie|how', 'warum|why', 'wie viel|how much', 'wie viele|how many',
			'heute|today', 'morgen|tomorrow', 'gestern|yesterday', 'jetzt|now', 'später|later',
			'bald|soon', 'immer|always', 'nie|never', 'oft|often', 'manchmal|sometimes',
			'schon|already', 'noch|still', 'wieder|again',
			'hier|here', 'dort|there', 'links|left', 'rechts|right', 'geradeaus|straight ahead',
			'oben|above, upstairs', 'unten|below, downstairs', 'vorne|at the front', 'hinten|at the back',
			'draußen|outside', 'drinnen|inside',
			'und|and', 'oder|or', 'aber|but', 'weil|because', 'mit|with', 'ohne|without', 'für|for',
			'sehr|very', 'viel|much, a lot', 'wenig|little, not much', 'mehr|more', 'alles|everything',
			'nichts|nothing', 'etwas|something', 'auch|also', 'nur|only', 'genau|exactly',
			'in|in', 'auf|on', 'unter|under', 'neben|next to', 'zwischen|between',
			'vor|in front of, before', 'hinter|behind', 'nach|after, to (a place)', 'bis|until', 'seit|since'
		]
	},
	{
		id: 'verben',
		label: 'Verben',
		description: 'gehen, essen, kaufen …',
		words: [
			'sein|to be', 'haben|to have', 'werden|to become', 'können|can, to be able to',
			'müssen|must, to have to', 'wollen|to want', 'sollen|should, to be supposed to',
			'dürfen|may, to be allowed to', 'mögen|to like', 'möchten|would like',
			'gehen|to go', 'kommen|to come', 'fahren|to drive, to go (by vehicle)', 'fliegen|to fly',
			'laufen|to run, to walk', 'bleiben|to stay', 'wohnen|to live (in a place)', 'leben|to live, to be alive',
			'arbeiten|to work', 'lernen|to learn', 'studieren|to study (at university)', 'spielen|to play',
			'machen|to do, to make', 'essen|to eat', 'trinken|to drink', 'kochen|to cook',
			'kaufen|to buy', 'verkaufen|to sell', 'bezahlen|to pay', 'kosten|to cost', 'brauchen|to need',
			'nehmen|to take', 'geben|to give', 'bringen|to bring', 'holen|to fetch', 'bekommen|to get, to receive',
			'suchen|to look for', 'finden|to find', 'sehen|to see', 'hören|to hear', 'sprechen|to speak',
			'sagen|to say', 'fragen|to ask', 'antworten|to answer', 'verstehen|to understand',
			'wissen|to know (a fact)', 'kennen|to know (a person or place)', 'denken|to think',
			'glauben|to believe', 'lesen|to read', 'schreiben|to write', 'öffnen|to open',
			'schließen|to close', 'beginnen|to begin, to start', 'anfangen|to begin, to start', 'enden|to end',
			'warten|to wait', 'helfen|to help', 'schlafen|to sleep', 'aufstehen|to get up',
			'duschen|to shower', 'waschen|to wash', 'putzen|to clean', 'anrufen|to call (by phone)',
			'telefonieren|to talk on the phone', 'besuchen|to visit', 'treffen|to meet',
			'einladen|to invite', 'feiern|to celebrate', 'lieben|to love', 'heißen|to be called',
			'stehen|to stand', 'sitzen|to sit', 'liegen|to lie, to be lying', 'legen|to lay, to put down flat',
			'stellen|to put, to stand upright', 'tragen|to carry, to wear', 'anziehen|to put on (clothes)',
			'reisen|to travel', 'schwimmen|to swim', 'tanzen|to dance', 'singen|to sing',
			'lachen|to laugh', 'weinen|to cry', 'vergessen|to forget', 'erklären|to explain',
			'wiederholen|to repeat', 'bestellen|to order', 'reservieren|to reserve',
			'einkaufen|to go shopping', 'fernsehen|to watch TV', 'mitkommen|to come along',
			'abholen|to pick up', 'umsteigen|to change (trains)', 'ankommen|to arrive',
			'abfahren|to depart', 'zeigen|to show', 'schicken|to send', 'rauchen|to smoke',
			'regnen|to rain', 'schneien|to snow'
		]
	},
	{
		id: 'adjektive',
		label: 'Adjektive',
		description: 'gut, groß, teuer, müde …',
		words: [
			'gut|good', 'schlecht|bad', 'groß|big, tall', 'klein|small', 'alt|old', 'jung|young',
			'neu|new', 'lang|long', 'kurz|short', 'schnell|fast', 'langsam|slow', 'teuer|expensive',
			'billig|cheap', 'günstig|good value', 'schön|beautiful, nice', 'hässlich|ugly',
			'heiß|hot', 'warm|warm', 'kalt|cold', 'kühl|cool', 'leicht|light, easy',
			'schwer|heavy, difficult', 'einfach|simple, easy', 'schwierig|difficult',
			'richtig|right, correct', 'falsch|wrong', 'wichtig|important', 'interessant|interesting',
			'langweilig|boring', 'lustig|funny', 'müde|tired', 'krank|ill', 'gesund|healthy',
			'glücklich|happy', 'traurig|sad', 'freundlich|friendly', 'nett|nice, kind',
			'hungrig|hungry', 'durstig|thirsty', 'satt|full (not hungry)', 'fertig|finished, ready',
			'frei|free', 'besetzt|occupied', 'offen|open', 'geschlossen|closed', 'voll|full',
			'leer|empty', 'sauber|clean', 'schmutzig|dirty', 'laut|loud', 'leise|quiet, soft',
			'hell|bright, light', 'dunkel|dark', 'früh|early', 'spät|late', 'pünktlich|on time',
			'nah|near', 'weit|far', 'lecker|tasty', 'süß|sweet', 'sauer|sour', 'salzig|salty',
			'scharf|spicy, sharp', 'frisch|fresh', 'verheiratet|married', 'ledig|single (not married)',
			'zusammen|together', 'allein|alone', 'bequem|comfortable', 'ruhig|calm',
			'kaputt|broken', 'möglich|possible', 'toll|great', 'wunderbar|wonderful'
		]
	},
	{
		id: 'farben',
		label: 'Farben',
		description: 'rot, blau, grün …',
		words: [
			'rot|red', 'blau|blue', 'grün|green', 'gelb|yellow', 'schwarz|black', 'weiß|white',
			'grau|grey', 'braun|brown', 'orange|orange', 'rosa|pink', 'lila|purple', 'bunt|colourful'
		]
	},
	{
		id: 'laender',
		label: 'Länder und Sprachen',
		description: 'Deutschland, die Schweiz, Englisch …',
		words: [
			'Deutschland|Germany', 'Österreich|Austria', 'die Schweiz|Switzerland', 'Frankreich|France',
			'Italien|Italy', 'Spanien|Spain', 'England|England', 'Polen|Poland', 'die Türkei|Turkey',
			'Russland|Russia', 'die USA|the USA', 'China|China', 'Japan|Japan', 'Indien|India',
			'Brasilien|Brazil', 'Mexiko|Mexico', 'Griechenland|Greece', 'die Niederlande|the Netherlands',
			'Europa|Europe', 'Deutsch|German (language)', 'Englisch|English (language)',
			'Französisch|French (language)', 'Spanisch|Spanish (language)', 'Italienisch|Italian (language)',
			'Türkisch|Turkish (language)', 'Russisch|Russian (language)', 'Polnisch|Polish (language)',
			'Arabisch|Arabic (language)', 'Chinesisch|Chinese (language)', 'Portugiesisch|Portuguese (language)'
		]
	},
	{
		id: 'monate',
		label: 'Monate',
		description: 'der Januar, der Februar …',
		words: [
			'der Januar|January', 'der Februar|February', 'der März|March', 'der April|April',
			'der Mai|May', 'der Juni|June', 'der Juli|July', 'der August|August',
			'der September|September', 'der Oktober|October', 'der November|November', 'der Dezember|December'
		]
	}
];
