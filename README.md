# Deutsch Pizza 🍕

A personal toolkit for learning German, built as a set of small practice modules. Live at [deutsch.pizza](https://www.deutsch.pizza).

## Modules

### Numbers (Zahlen) — `/numbers`

A number is shown as digits; you answer with its German name.

- **Voice answers.** Say the number and it is checked hands-free, using the browser's speech recognition set to German. Works in Chrome, Edge and Safari; the browser sends the audio to its speech service. If microphone permission is missing or blocked, the page says so and offers a button to grant it.
- **Typed answers.** Always available as an alternative. Case, spacing, `ß`/`ss` and `ä ö ü`/`ae oe ue` are treated as equal, and common variants are accepted (`hundert`/`einhundert`, `hundertundeins`).
- **Answer sounds.** A short, quiet cue for each outcome (fast, ok, slow, wrong), generated in the browser. On by default, with a toggle.
- **Hear it.** A button reads the number aloud in German (Chrome's Google voice, otherwise the device's voice). Pressed before answering, it also shows the answer and counts as a miss. The microphone waits while the voice speaks.
- **Microphone log.** Open the page with `?miclog` in the address (`/numbers?miclog`) to see what the speech recogniser is doing, for when it stops hearing. Each answer gets a fresh recognition session, and a session that goes quiet for 20 seconds is replaced.
- **Time to read the answer.** After a miss, the answer stays on screen until you press Continue (or Enter or Space). When you practise by voice it continues by itself after 4 seconds, shown by a bar running out; tap the card to keep it. Under the card, a *Before:* line keeps the answer to the previous number while you work on the next. All modules built on the practice screen do this.
- **Pause.** A Pause button (or Esc) hides the number and stops the microphone; nothing is timed or recorded, and you resume with a new number. Practice also pauses by itself when you switch tab or window, and a correct answer that took more than 30 seconds is not counted.
- **Number sets.** `0–10` and `11–20` are on by default, so a beginner can switch off `11–20` and start with eleven numbers. Toggles enable `21–99`, `100–999` and `1000–9999`.
- **Focused drills.** A collapsible group of sets that target one pattern and overlap the ranges: *Only tens* (10–100), *Easily confused* (13/30 … 19/90), *Only hundreds* (100–900) and *Years* (1900–2030). With *Years* on, the answer also shows the year reading (`neunzehnhundertvierundachtzig`); both readings are accepted.
- **Speed-based repetition.** There is no "how hard was it?" button. Difficulty is measured from how long you take to answer, minus an allowance for saying or typing a word of that length:

  | Thinking time | Grade | Effect |
  | --- | --- | --- |
  | under 1.5 s | fast | strength up, returns much later |
  | under 3.5 s | ok | returns after about 10+ cards |
  | longer | slow | strength down, returns after about 5 cards |
  | wrong or answer shown | wrong | strength drops sharply, returns after 2–3 cards |

  Only the first answer to a number is graded. Progress is saved, so the next session starts with your weakest numbers, and new numbers are introduced one at a time only when nothing else is due.
- **Stats** (`/numbers/stats`). Totals, the numbers that most need practice, a 0–99 grid coloured by strength, and a breakdown per number set.

The thresholds are in `src/lib/srs/config.ts`.

### Time (Uhrzeit) — `/time`

A clock is shown and you say or type the time in German (*Wie spät ist es?*).

- **Clocks.** Analog and digital, each with a toggle. The digital clock shows 24-hour time. The analog clock cannot show morning or evening by itself, so the sky behind it does: peach at dawn, pale blue in the morning, strong blue at midday, gold in the afternoon, violet-red at dusk and navy with stars and a moon at night.
- **Every usual way of saying it is accepted:**

  | Form | 16:45 | 4:25 |
  | --- | --- | --- |
  | Everyday | Viertel vor fünf | fünfundzwanzig nach vier |
  | Official 24-hour | sechzehn Uhr fünfundvierzig | vier Uhr fünfundzwanzig |
  | Around the half hour | – | fünf vor halb fünf |
  | Regional quarters | drei viertel fünf | – |

  "Es ist …" is optional. A day part (*morgens, vormittags, mittags, nachmittags, abends, nachts*) is optional too, but if you say one it must fit the time. Everyday forms fit both halves of the day; "sechzehn Uhr" only fits 16:00.
- **Typed answers must be in words.** Digits are accepted from speech recognition, which writes them itself, but not from the keyboard.
- **Time sets.** *Full hours* and *Half hours* are on by default; *Quarters*, *Five-minute steps* and *Any minute* can be switched on.
- **Repetition, pause, sounds and stats** work as in Numbers, with more generous speed thresholds (fast under 2.5 s, ok under 5 s), since reading a clock takes longer than reading a number.

The German time logic is in `src/lib/german/time.ts`.

### Dates (Datum) — `/dates`

A date is shown in digits (`3.10.`) and you say or type it in German.

- **Both usual forms are accepted and shown:** *der dritte Oktober* (the answer to *Der Wievielte ist heute?*) and *am dritten Oktober* (the answer to *Wann?*), also with the month as a number (*der dritte Zehnte*) and in the accusative (*den dritten Oktober*).
- **Sets.** *Ordinals 1.–31.* is on by default (*der erste … der einunddreißigste*); then *Day and month*, *With the weekday* (*Mittwoch, der dritte Oktober*) and *With the year*, read the way years are said (*neunzehnhundertneunzig*).
- **Everything shown must be said.** A date shown with its year or weekday needs them in the answer.
- **Typed answers must be in words.** Digits are accepted from speech recognition, which writes them itself (*3. Oktober*).

The German date logic is in `src/lib/german/dates.ts`.

### Prices and measures (Preise und Mengen) — `/prices`

A price tag or an amount is shown (`3,50 €`, `500 g`, `1,5 l`) and you say or type it.

- **Prices** as said at the till: *drei Euro fünfzig*. Also accepted: *drei Euro und fünfzig Cent*, *drei fünfzig*. Sets: *Whole euros* and *Cents* (on by default), *Euros and cents*, *Larger amounts*.
- **Measures.** *Weights* (g, kg), *Volumes* (ml, l) and *Lengths* (cm, m, km), with the halves as they are said: *ein halbes Kilo*, *anderthalb Liter* (or *eineinhalb*), *zweieinhalb Kilo*. *… Komma fünf* is accepted too.
- **Typed answers must be in words**, as in Dates.

The logic is in `src/lib/german/prices.ts`.

### Vocabulary (Wortschatz) — `/vocabulary`

About 700 everyday words, practised in two directions.

- **Understand.** The German word is shown; tap its meaning out of four (keys 1–4). The other three come from the same group of words.
- **Say it.** The meaning is shown; say or type the German. For a noun the article may be left out, but a wrong article is wrong. Where two words mean the same (*beginnen* / *anfangen*, *das Geschäft* / *der Laden*), either is accepted.
- **A word is asked for in German only after you have met its meaning.** Each direction has a switch; with *Understand* off, every word is asked for directly.
- **Words.** *Kleine Wörter* and *Verben* are on by default; *Adjektive*, *Farben*, *Länder und Sprachen* and *Monate* can be switched on. *Nouns by topic* holds the eight topics of Der Die Das, with the same nouns: a miss on a noun in one module brings it back in the other.
- **Stats** show both directions separately.

The words are in `src/lib/modules/vocabulary/words.ts`, one per entry (`'gehen|to go'`); the nouns come from `src/lib/modules/articles/nouns.ts`.

### Der Die Das (Artikel) — `/articles`

A noun is shown with its English meaning; you answer with its article.

- **Three buttons.** *der*, *die*, *das*, large enough for a thumb, so the module works on a phone. On a keyboard they are keys 1, 2 and 3. Each article keeps one colour everywhere (der blue, die red, das green).
- **Voice is optional and off by default.** Say the article with the noun (*der Tisch*). Speech recognition may quietly correct a wrong article into the right one, so the buttons are the honest test.
- **Rules are pointed out.** The answer names the reason where there is one: endings without exceptions (*-ung*, *-heit*, *-keit*, *-schaft*, *-ion*, *-tät*, *-chen*, *-ment* …), tendencies (*most nouns in -e are die*), and groups (*days, months and seasons are der*). After a miss the answer stays until you continue, and the *Before:* line under the card keeps the last noun's rule in view.
- **Topics.** About 430 A1/A2 nouns in eight topics: *Essen und Trinken* and *Familie und Leute* (on by default), *Wohnung*, *Stadt und Verkehr*, *Zeit*, *Körper und Kleidung*, *Arbeit und Schule*, *Freizeit und Natur*.
- **Focused drills.** *Rule endings* (only nouns whose ending decides the gender), *Exceptions and traps* (*das Mädchen*, *der Käse*, *die Butter*) and *Same word, two genders* (*der See* / *die See*).
- **Hear it, repetition, pause, sounds** work as in Numbers.
- **Stats** (`/articles/stats`). As in Numbers, plus accuracy per article, to show whether one gender is the weak one.

The nouns are in `src/lib/modules/articles/nouns.ts`, one line each (`'der Tisch|table'`), and the ending rules in `rules.ts`. The genders were written from memory: correct anything that looks wrong there.

### Subway (Bestellen) — `/subway`

A role-play of ordering a sandwich at a German Subway. An employee asks the questions you really get asked, from *Was darf es sein?* to *Bar oder mit Karte?*, and you answer in German by voice or keyboard. A practice simulator, not affiliated with Subway.

- **The conversation:** sandwich, size, bread, cheese, toasting, vegetables, sauce, salt and pepper, meal (drink and cookie or crisps), eat in or take away, anything else, payment, goodbye. The employee's wording varies from round to round.
- **How answers are understood:** by recognising the options of the current question, not by AI, so it runs entirely in the browser. Vegetables and sauces take lists, *alles*, *alles außer Zwiebeln*, *ohne Oliven* or *nichts*. One sentence can answer several questions: *Ein Footlong Chicken Teriyaki auf Vollkorn* skips the size and bread questions.
- **Order ticket:** you are shown, in English, what to order; the receipt at the end compares each step with what you actually ordered. Switch it off for a free order, where nothing is checked.
- **Curveballs** (optional): the bread is sold out, extras are offered, *Sammeln Sie Punkte?*, *Brauchen Sie den Beleg?*, the card payment fails.
- **Always available:** *Wie bitte?* repeats the question, *Was gibt es?* lists the options, and a Hint button shows an example answer.
- **Employee voice:** the lines are spoken aloud by a neural voice that runs in the browser (Piper models). Kerstin (female) is the default; Ramona and two versions of Thorsten (male) can be picked. The voice starts downloading when the page opens (63–114 MB, once, from Hugging Face) and then sounds the same on every device. Until it is ready, or if it fails, the device's own German voice speaks (Anna on Apple devices). The engine is `src/lib/speech/piper.ts`.
- **The sandwich is drawn** as you order, showing what the employee understood.
- **Stats** (`/subway/stats`): orders, perfect orders, and accuracy per step.

The menu (names, accepted spoken forms, prices) is in `src/lib/modules/subway/menu.ts` and the conversation in `src/lib/modules/subway/script.ts`. Menus differ between stores, so edit them to match yours.

## Across modules

### Time and mastery — `/stats`

- **Time practised** is recorded per sitting and per item. It counts only while you practise: pauses are left out, and a stretch without an answer counts for at most 30 seconds. Practice done before this existed is estimated once from the answer log and marked as an estimate; those figures run low.
- **Mastered.** An item is mastered at strength 5 of 8, the "Fast" level of the stats pages. A set is mastered when 90% of its items are; sets of more than 60 items are judged on the items practised, with at least 60 practised. The first time a set is mastered is kept, with the active time and number of answers it took. For Subway the milestone is the first perfect order.
- **Where to see it.** Each module's stats page shows time practised, and time spent and mastery per set. `/stats` (the Stats button in the top bar) shows all modules together, everything mastered so far, and the weak spots across modules.

The rule is `MASTERY` in `src/lib/srs/config.ts`.

### Shared knowledge

Every item is tagged with the concepts it is about (`number:17`, `noun:Tisch`, `time:quarter`). The tags are computed from the item ids, not stored. They are used three ways:

- **Seeding.** A module introduces first the new items whose concepts you already know from other modules.
- **Nudging.** A miss lowers the strength of the same concept's cards in other modules by one, at most once a day per card, and only for items about a single concept. Correct answers never carry over: saying a number and hearing it are different skills.
- **Weak spots** on `/stats`.

The logic is in `src/lib/knowledge/knowledge.ts`; each module's tags are listed in `src/lib/modules/subjects.ts`.

### Content review — `/review`

The German in the app is written by hand. `/review` (linked from `/stats`) lists every entry of every module with filters and search. Mark an entry OK, or flag it and write what it should be; a play button reads it aloud. Keys: arrows to move, Space to hear, `O` OK, `F` flag, `U` undo. Marks stay in the browser, and an entry that is edited later counts as unreviewed again. *Download* gives `content-review.json` with the flagged entries, to be applied to the source files by hand, since the app has no server to write them.

A module makes its content reviewable by adding it to `reviewables()` in `src/lib/content/review.ts`.

## Data

Progress is stored in the browser's `localStorage` only; nothing is sent to a server. Records are flat rows (`card_state`, `attempt`, `settings`, `practice_session`, `milestone`) behind the `ProgressStore` interface in `src/lib/storage/progress-store.ts`, so a server-backed store can be added later without changing the modules.

## Development

Requires Node 22.17 or newer (`.nvmrc` pins 24) and pnpm.

```sh
pnpm install
pnpm dev        # http://localhost:5173
pnpm test       # unit tests (Vitest)
pnpm check      # type-check
pnpm build      # production build
```

Stack: SvelteKit 3, Svelte 5, Tailwind CSS 4 and [Skeleton](https://www.skeleton.dev/) 5, with a custom theme in `src/themes/deutsch-pizza.css` (Skeleton's Reign preset with a German-flag palette).

### Layout

```
src/lib/german/      German language logic (numbers, times, dates, prices, alphabet)
src/lib/practice/    the practice engine shared by all modules, time and mastery, stats figures
src/lib/knowledge/   what one module learns from another
src/lib/content/     the list of hand-written content for the review page
src/lib/srs/         speed-based repetition: grading, scheduling, record types
src/lib/storage/     progress storage
src/lib/speech/      speech recognition and microphone permission
src/lib/audio/       answer sounds
src/lib/modules/     one folder per learning module, plus registry.ts
src/lib/components/  shared practice and stats screens, module-specific pieces
src/routes/          pages
```

### Adding a module

1. Describe the material as a `Subject` (`src/lib/practice/practice.svelte.ts`): its sets, how an answer is judged, and how long the expected answer is. Put it in `src/lib/modules/<name>/` with a small class extending `Practice`.
2. Add `src/routes/<name>/+page.svelte` using `PracticeView` (supply the question and the written-out answer) and `stats/+page.svelte` using `StatsView`.
3. Register it in `src/lib/modules/registry.ts` so it appears on the landing page, with a banner, its input mode and its group.
4. Add it to `src/lib/modules/subjects.ts` (its sets and concept tags) and its content to `src/lib/content/review.ts`.
5. Document it in the **Modules** section above.
