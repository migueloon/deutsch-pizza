import { dayPartOf, type DayPart } from '#lib/german/time.ts';

export interface DayPartInfo {
	id: DayPart;
	english: string;
	/** Sky colours for the analog clock, top to bottom. */
	sky: [string, string];
	/** First and last hour it is usually said for, e.g. [22, 3] for the night. */
	hours: [number, number];
}

const DETAILS: { id: DayPart; english: string; sky: [string, string] }[] = [
	{ id: 'morgens', english: 'morning', sky: ['#ffd9a8', '#ff9a62'] },
	{ id: 'vormittags', english: 'mid-morning', sky: ['#a9d8ff', '#e6f4ff'] },
	{ id: 'mittags', english: 'midday', sky: ['#1e88e5', '#7cc4ff'] },
	{ id: 'nachmittags', english: 'afternoon', sky: ['#ffe9a3', '#ffc23d'] },
	{ id: 'abends', english: 'evening', sky: ['#4a2f7a', '#f05a36'] },
	{ id: 'nachts', english: 'night', sky: ['#070d26', '#1a2757'] }
];

/** The hours a day part covers, read from `dayPartOf` so the two cannot disagree. */
function hoursOf(part: DayPart): [number, number] {
	const is = (hour: number) => dayPartOf((hour + 24) % 24) === part;
	const all = Array.from({ length: 24 }, (_, hour) => hour).filter(is);
	const first = all.find((hour) => !is(hour - 1))!;
	const last = all.find((hour) => !is(hour + 1))!;
	return [first, last];
}

/** The six day parts in the order of the day. */
export const DAY_PARTS: DayPartInfo[] = DETAILS.map((part) => ({
	...part,
	hours: hoursOf(part.id)
}));

export const SKIES = Object.fromEntries(DAY_PARTS.map((part) => [part.id, part.sky])) as Record<
	DayPart,
	[string, string]
>;
