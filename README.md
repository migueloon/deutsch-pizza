# Deutsch Pizza 🍕

A personal toolkit for learning German, built as a set of small practice modules. Live at [deutsch.pizza](https://www.deutsch.pizza).

## Modules

### Numbers (Zahlen) — `/numbers`

A number is shown as digits; you answer with its German name.

- **Voice answers.** Say the number and it is checked hands-free, using the browser's speech recognition set to German. Works in Chrome, Edge and Safari; the browser sends the audio to its speech service. If microphone permission is missing or blocked, the page says so and offers a button to grant it.
- **Typed answers.** Always available as an alternative. Case, spacing, `ß`/`ss` and `ä ö ü`/`ae oe ue` are treated as equal, and common variants are accepted (`hundert`/`einhundert`, `hundertundeins`).
- **Answer sounds.** A short, quiet cue for each outcome (fast, ok, slow, wrong), generated in the browser. On by default, with a toggle.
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

## Data

Progress is stored in the browser's `localStorage` only; nothing is sent to a server. Records are flat rows (`card_state`, `attempt`, `settings`) behind the `ProgressStore` interface in `src/lib/storage/progress-store.ts`, so a server-backed store can be added later without changing the modules.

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
src/lib/german/     German language logic (number words, answer matching)
src/lib/srs/        speed-based repetition: grading, scheduling, record types
src/lib/storage/    progress storage
src/lib/speech/     speech recognition and microphone permission
src/lib/audio/      answer sounds
src/lib/modules/    one folder per learning module, plus registry.ts
src/routes/         pages
```

### Adding a module

1. Add its logic under `src/lib/modules/<name>/` and its pages under `src/routes/<name>/`.
2. Register it in `src/lib/modules/registry.ts` so it appears on the landing page.
3. Reuse `src/lib/srs/` and `ProgressStore` with a new `module` id for scheduling and progress.
4. Document it in the **Modules** section above.
