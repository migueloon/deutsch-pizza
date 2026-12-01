import articlesBanner from '#lib/assets/modules/articles.svg';
import numbersBanner from '#lib/assets/modules/numbers.svg';
import subwayBanner from '#lib/assets/modules/subway.svg';
import timeBanner from '#lib/assets/modules/time.svg';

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
}

export const MODULES: LearningModule[] = [
	{
		id: 'numbers',
		title: 'Numbers',
		german: 'Zahlen',
		description: 'See a number, say it in German. The ones you hesitate on come back sooner.',
		href: '/numbers',
		image: numbersBanner,
		input: 'voice-or-typing'
	},
	{
		id: 'time',
		title: 'Time',
		german: 'Uhrzeit',
		description: 'Read a clock and say the time in German, any way Germans say it.',
		href: '/time',
		image: timeBanner,
		input: 'voice-or-typing'
	},
	{
		id: 'articles',
		title: 'Der Die Das',
		german: 'Artikel',
		description: 'See a noun, pick its article. Endings that give the gender away are pointed out.',
		href: '/articles',
		image: articlesBanner,
		input: 'tap-or-voice'
	},
	{
		id: 'subway',
		title: 'Subway',
		german: 'Bestellen',
		description: 'Order a sandwich in German, from "Welches Brot?" to "Mit Karte, bitte."',
		href: '/subway',
		image: subwayBanner,
		input: 'voice-or-typing'
	}
];
