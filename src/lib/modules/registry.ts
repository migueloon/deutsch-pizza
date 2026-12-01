import articlesBanner from '#lib/assets/modules/articles.svg';
import datesBanner from '#lib/assets/modules/dates.svg';
import numbersBanner from '#lib/assets/modules/numbers.svg';
import pricesBanner from '#lib/assets/modules/prices.svg';
import subwayBanner from '#lib/assets/modules/subway.svg';
import timeBanner from '#lib/assets/modules/time.svg';
import vocabularyBanner from '#lib/assets/modules/vocabulary.svg';

/**
 * How a module is answered, shown as a coloured label on its card:
 * voice-or-typing – the microphone is optional
 * tap-or-voice    – answered with buttons; works well on a phone
 * voice-required  – cannot be used without a microphone
 */
export type InputMode = 'voice-or-typing' | 'tap-or-voice' | 'voice-required';

export const INPUT_MODES: Record<InputMode, { label: string; classes: string }> = {
	'voice-or-typing': { label: 'Voice or typing', classes: 'preset-tonal-primary' },
	'tap-or-voice': { label: 'Tap or voice', classes: 'preset-tonal-primary' },
	'voice-required': { label: 'Microphone required', classes: 'preset-filled-secondary-500' }
};

/** The skill a module mainly trains; the landing page is laid out by it. */
export type ModuleGroup = 'speaking' | 'listening' | 'words' | 'situations';

export const MODULE_GROUPS: { id: ModuleGroup; title: string; german: string }[] = [
	{ id: 'speaking', title: 'Say it', german: 'Sprechen' },
	{ id: 'listening', title: 'Listen', german: 'Hören' },
	{ id: 'words', title: 'Words and grammar', german: 'Wörter und Grammatik' },
	{ id: 'situations', title: 'Situations', german: 'Situationen' }
];

/** The learning modules shown on the landing page. Add new modules here. */
export interface LearningModule {
	id: string;
	title: string;
	/** The module's name in German. */
	german: string;
	description: string;
	href: string;
	/** Banner at the top of the card, 21:9. */
	image: string;
	input: InputMode;
	group: ModuleGroup;
}

export const MODULES: LearningModule[] = [
	{
		id: 'numbers',
		title: 'Numbers',
		german: 'Zahlen',
		description: 'See a number, say it in German. The ones you hesitate on come back sooner.',
		href: '/numbers',
		image: numbersBanner,
		input: 'voice-or-typing',
		group: 'speaking'
	},
	{
		id: 'time',
		title: 'Time',
		german: 'Uhrzeit',
		description: 'Read a clock and say the time in German, any way Germans say it.',
		href: '/time',
		image: timeBanner,
		input: 'voice-or-typing',
		group: 'speaking'
	},
	{
		id: 'dates',
		title: 'Dates',
		german: 'Datum',
		description: 'See a date, say it in German: der dritte Oktober, am dritten Oktober.',
		href: '/dates',
		image: datesBanner,
		input: 'voice-or-typing',
		group: 'speaking'
	},
	{
		id: 'prices',
		title: 'Prices and measures',
		german: 'Preise und Mengen',
		description: 'Read a price tag or a weight aloud: drei Euro fünfzig, ein halbes Kilo.',
		href: '/prices',
		image: pricesBanner,
		input: 'voice-or-typing',
		group: 'speaking'
	},
	{
		id: 'vocabulary',
		title: 'Vocabulary',
		german: 'Wortschatz',
		description: 'About 700 everyday words, both ways: understand the German, and say it yourself.',
		href: '/vocabulary',
		image: vocabularyBanner,
		input: 'tap-or-voice',
		group: 'words'
	},
	{
		id: 'articles',
		title: 'Der Die Das',
		german: 'Artikel',
		description: 'See a noun, pick its article. Endings that give the gender away are pointed out.',
		href: '/articles',
		image: articlesBanner,
		input: 'tap-or-voice',
		group: 'words'
	},
	{
		id: 'subway',
		title: 'Subway',
		german: 'Bestellen',
		description: 'Order a sandwich in German, from "Welches Brot?" to "Mit Karte, bitte."',
		href: '/subway',
		image: subwayBanner,
		input: 'voice-or-typing',
		group: 'situations'
	}
];
