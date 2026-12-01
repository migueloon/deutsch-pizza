import type { Article } from './rules.ts';

/** One fixed colour per gender, the same everywhere, so the colour is remembered with the word. */
export const ARTICLE_COLORS: Record<Article, { solid: string; text: string }> = {
	der: { solid: 'bg-blue-600 text-white hover:bg-blue-700', text: 'text-blue-600 dark:text-blue-400' },
	die: { solid: 'bg-red-600 text-white hover:bg-red-700', text: 'text-red-600 dark:text-red-400' },
	das: { solid: 'bg-green-700 text-white hover:bg-green-800', text: 'text-green-700 dark:text-green-400' }
};
