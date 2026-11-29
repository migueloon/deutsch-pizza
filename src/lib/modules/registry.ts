import numbersBanner from '#lib/assets/modules/numbers.svg';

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
	/** Two short facts for the card footer. */
	footer: [string, string];
}

export const MODULES: LearningModule[] = [
	{
		id: 'numbers',
		title: 'Numbers',
		german: 'Zahlen',
		description: 'See a number, say it in German. The ones you hesitate on come back sooner.',
		href: '/numbers',
		image: numbersBanner,
		footer: ['Voice or typing', '0 – 9999']
	}
];
