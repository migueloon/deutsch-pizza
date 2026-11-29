/** The learning modules shown on the landing page. Add new modules here. */
export interface LearningModule {
	id: string;
	title: string;
	/** The module's name in German. */
	german: string;
	description: string;
	href: string;
	symbol: string;
}

export const MODULES: LearningModule[] = [
	{
		id: 'numbers',
		title: 'Numbers',
		german: 'Zahlen',
		description: 'See a number, say it in German. The ones you hesitate on come back sooner.',
		href: '/numbers',
		symbol: '123'
	}
];
