/** When something counts as mastered. */
export const MASTERY = {
	/** An item is mastered at this strength: the "Fast" level of the stats pages. */
	itemStrength: 5,
	/** A set is mastered when this share of its items is. */
	setShare: 0.9,
	/**
	 * Sets with more items than this are judged on the items practised, which
	 * must number at least this many: nobody drills all of 1000–9999.
	 */
	sampleSize: 60
} as const;

/** Every tunable number of the speed-based scheduler lives here. */
export const SRS = {
	maxStrength: 8,

	/** Thinking time (ms) below which an answer is "fast", and below which it is "ok". */
	fastBelowMs: 1500,
	okBelowMs: 3500,

	/** The Time module: reading a clock takes longer than reading a number. */
	time: { fastBelowMs: 2500, okBelowMs: 5000 },

	/**
	 * Time granted for producing the answer, so long words are not graded as slow thinking.
	 * Voice also covers the recogniser's delay.
	 */
	voiceBaseMs: 400,
	voicePerCharMs: 70,
	typedBaseMs: 300,
	typedPerCharMs: 220,

	/**
	 * A correct answer that took longer than this is not graded at all:
	 * the learner was most likely away, not thinking.
	 */
	idleLimitMs: 30_000,

	/** Weight of the newest answer in the moving average of thinking time. */
	avgWeight: 0.3,

	/** How many cards later an item returns, by grade. */
	gapWrong: 2,
	gapWrongJitter: 2,
	gapSlow: 5,
	gapSlowJitter: 3,
	gapOk: 10,
	gapOkPerStrength: 2,
	gapFast: 20,
	gapFastPerStrength: 6,

	/** At session start a known item waits strength × this many cards, so weak ones lead. */
	startGapPerStrength: 3
} as const;
