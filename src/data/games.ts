/**
 * The games this hub tracks.
 *
 * Derived from what is ACTUALLY played in the "gaymer stim kittens" thread
 * (2026-11-12 onwards), not from a generic list of daily puzzles. Every URL
 * here was verified to return 200; the ones marked `seenInChat` were pasted by
 * a player rather than looked up, so they are the links people really use.
 *
 * `scoring` matters more than it looks. These games do not share a scale: a
 * Wordle is 1-6 where lower is better, a Krillion is 0-700 where higher is
 * better, and a Mini is a clock. Storing every result as a bare string would
 * make "my stats" impossible to compute, so each game declares how to read its
 * number.
 */

export type Scoring =
  /** Guesses used, out of `max`. Lower is better. X = failed. */
  | { kind: "guesses"; max: number }
  /**
   * Raw points, out of `max` when the game has a ceiling. Higher is better,
   * unless `lowerIsBetter` — GeoDraft's points are a sum of ranks.
   */
  | { kind: "points"; max?: number; unit?: string; lowerIsBetter?: boolean }
  /** Completion time. Lower is better. Stored as seconds. */
  | { kind: "time" }
  /** Moves over par, as travle's `+2`. Lower is better; 0 is perfect. */
  | { kind: "par" }
  /** Mistakes made, out of `max`. Lower is better. */
  | { kind: "mistakes"; max: number }
  /** No number worth keeping — just whether it got done. */
  | { kind: "done" };

export interface Game {
  slug: string;
  name: string;
  url: string;
  /** Loose grouping, used only to section the hub. */
  category: "word" | "geo" | "trivia" | "nyt" | "other";
  scoring: Scoring;
  /**
   * The best result anyone could post: 1 guess, 0 mistakes, 700 points.
   * Null when there is no ceiling worth stating (a crossword time, a Spelling
   * Bee total that changes daily).
   */
  bestPoints: number | null;
  /**
   * True when BOTH the share format and what its number means are confirmed.
   * False marks a game whose direction or meaning was inferred from a handful
   * of shares rather than known — the ones to check before trusting "best".
   */
  verified: boolean;
  /** True when a player pasted this exact link in the thread. */
  seenInChat: boolean;
  /** Posts seen in the thread 2026-11-12 → 2026-11-27, for ordering. */
  threadPosts: number;
  /**
   * True when the game has an iPhone app that opens this exact `url`, per the
   * site's apple-app-site-association file. Read from Apple's copy, 2026-12-22:
   * https://app-site-association.cdn-apple.com/a/v1/<host>
   */
  opensApp?: true;
  note?: string;
}

export const GAMES: Game[] = [
  // ---- word -------------------------------------------------------------
  {
    slug: "wordle",
    name: "Wordle",
    url: "https://www.nytimes.com/games/wordle",
    category: "nyt",
    scoring: { kind: "guesses", max: 6 },
    bestPoints: 1,
    verified: true,
    seenInChat: false,
    threadPosts: 46,
    opensApp: true,
  },
  {
    slug: "word500",
    name: "Word500",
    url: "https://www.word500.com",
    category: "word",
    scoring: { kind: "guesses", max: 8 },
    bestPoints: 1,
    verified: true,
    seenInChat: true,
    threadPosts: 22,
    note: "Each row is three counts summing to 5: right spot, wrong spot, absent. A win ends on 5-0-0 and scores its row count out of 8; a loss reads 'score = LOSS'.",
  },
  {
    slug: "poople",
    name: "Poople",
    url: "https://poople.io",
    category: "word",
    scoring: { kind: "par" },
    bestPoints: 0,
    verified: true,
    seenInChat: true,
    threadPosts: 31,
    note: "Shares 'moves/par'; par (minimum moves) varies by puzzle and the move count is never below it. Stored as moves over par so days compare: 5/5 is 0, 8/6 is +2.",
  },
  {
    slug: "sedecordle",
    name: "Sedecordle",
    url: "https://sedecordle.com",
    category: "word",
    scoring: { kind: "guesses", max: 21 },
    bestPoints: 16,
    verified: true,
    seenInChat: false,
    threadPosts: 3,
  },
  {
    slug: "la-palabra-del-dia",
    name: "La palabra del día",
    url: "https://lapalabradeldia.com",
    category: "word",
    scoring: { kind: "guesses", max: 6 },
    bestPoints: 1,
    verified: true,
    seenInChat: true,
    threadPosts: 2,
    note: "Spanish-language Wordle.",
  },
  {
    slug: "contexto",
    name: "Contexto",
    url: "https://contexto.me",
    category: "word",
    scoring: { kind: "guesses", max: 999 },
    bestPoints: 1,
    verified: true,
    seenInChat: true,
    threadPosts: 0,
    opensApp: true,
    note: "Shares 'I played contexto.me 11/28/2026 and got it in 78 guesses.' — a date, not a puzzle number. The board buckets guesses by closeness (🟩/🟨/🟥 with counts) and sums to the total. Give-up format unknown.",
  },

  // ---- geo --------------------------------------------------------------
  {
    slug: "globle",
    name: "Globle",
    url: "https://globle-game.com",
    category: "geo",
    scoring: { kind: "guesses", max: 999 },
    bestPoints: 1,
    verified: true,
    seenInChat: true,
    threadPosts: 42,
  },
  {
    slug: "flagle",
    name: "Flagle",
    url: "https://www.flagle.io",
    category: "geo",
    scoring: { kind: "guesses", max: 6 },
    bestPoints: 1,
    verified: true,
    seenInChat: true,
    threadPosts: 27,
  },
  {
    slug: "travle",
    name: "Travle",
    url: "https://travle.earth",
    category: "geo",
    scoring: { kind: "par" },
    bestPoints: 0,
    verified: true,
    seenInChat: true,
    threadPosts: 21,
    note: "One tile per guess. '+N' is N guesses over the optimal route; a perfect day prints '+0' with or without '(Perfect)'. '(N away)' is read as a failure from its wording. A '(2 hints)' suffix is stored as printed: whether hints already add to +N is unknown.",
  },
  {
    slug: "flagpie",
    name: "Flagpie",
    url: "https://flagpie.net",
    category: "geo",
    scoring: { kind: "guesses", max: 5 },
    bestPoints: 1,
    verified: true,
    seenInChat: false,
    threadPosts: 0,
    note: "Name the country from a pie chart of its flag's colours, in five guesses; each miss unlocks a hint. Shares 'Solved in 3/5 guesses', or 'Didn't get it this time' for a loss. Format read from the game's own share code, 2026-12-03.",
  },
  {
    slug: "worldle",
    name: "Worldle",
    url: "https://worldle.teuteuf.fr",
    category: "geo",
    scoring: { kind: "guesses", max: 6 },
    bestPoints: 1,
    verified: true,
    seenInChat: true,
    threadPosts: 14,
    opensApp: true,
  },
  {
    slug: "timeguessr",
    name: "TimeGuessr",
    url: "https://timeguessr.com",
    category: "geo",
    scoring: { kind: "points", max: 50000 },
    bestPoints: 50000,
    verified: true,
    seenInChat: true,
    threadPosts: 5,
    opensApp: true,
  },
  {
    slug: "farflung",
    name: "Farflung",
    url: "https://farflung.game",
    category: "geo",
    scoring: { kind: "points", max: 500, unit: "km" },
    bestPoints: 500,
    verified: true,
    seenInChat: true,
    threadPosts: 4,
    note: "Five rounds scored by answer rarity: Farflung 100, Elusive 85, Rare 70, Uncommon 55, Common 40, Miss 0. The km is flavour.",
  },
  {
    slug: "maptap",
    name: "MapTap",
    url: "https://maptap.gg",
    category: "geo",
    scoring: { kind: "points", max: 1000 },
    bestPoints: 1000,
    verified: true,
    seenInChat: false,
    threadPosts: 0,
    opensApp: true,
    note: "Five taps on a map, each scored 0-100 for closeness. Later rounds count double and triple (weights 1, 1, 2, 3, 3), so the final score is out of 1000. Shares 'www.maptap.gg October 7' (or '<https://maptap.gg>', or a bare 'MapTap' with the link hidden), the five round scores, then 'Final score: 940'. Weights confirmed in the game's own code, 2026-12-03.",
  },
  {
    slug: "factmap",
    name: "FactMap",
    url: "https://www.factmap.world",
    category: "geo",
    scoring: { kind: "points", max: 5000 },
    bestPoints: 5000,
    verified: true,
    seenInChat: false,
    threadPosts: 0,
    note: "Five facts a day, each a pin on the map scored up to 1,000 for closeness; a hint caps that round at 750. Shares 'FactMap · Dec 3, 2026 🌍', one '🟡 712' row per fact (unweighted: the rows sum to the total), then '3,975 / 5,000 · Navigator' (the rank title). The site itself prints '3 450 / 5 000'.",
  },
  {
    slug: "trackle-chicago",
    name: "Trackle — Chicago",
    url: "https://www.trackle-game.org/chicago",
    category: "geo",
    scoring: { kind: "points", max: 500 },
    bestPoints: 500,
    verified: true,
    seenInChat: false,
    threadPosts: 0,
    note: "Find five stations on an unlabelled 'L' map, one timed tap each, scored 0-100 for closeness (100 only for the exact station, 0 if the clock runs out). Shares 'Trackle 058 · Chicago 'L' 🌭', then '387/500' (or '🏆 500/500 · Perfect'), then a square per station. Other cities are separate daily puzzles with the same share shape, so only Chicago's is read. Format read from the game's own share code, 2026-12-22.",
  },
  {
    slug: "which-way",
    name: "WhichWay",
    url: "https://whichway.is",
    category: "geo",
    scoring: { kind: "points", max: 1000 },
    bestPoints: 1000,
    verified: true,
    seenInChat: false,
    threadPosts: 0,
    note: "Point a compass at ten countries in turn, each scored 0-100 for aim (5 points lost per degree). Shares '🧭 #WhichWay Dec 05 : 850', a circle per country, then a link, in the player's own language. The shared score leaves out the streak bonus the site shows beside it. Its date runs one or two days behind in American time zones, so it is not read. Format read from the game's own share code, 2026-12-22.",
  },
  {
    slug: "dailygeo-countries",
    name: "DailyGeo — Countries",
    url: "https://dailygeo.live/en/mode/countries",
    category: "geo",
    scoring: { kind: "guesses", max: 999 },
    bestPoints: 1,
    verified: true,
    seenInChat: true,
    threadPosts: 0,
    note: "Guess the mystery country from clues on each guess. Guesses are unlimited, by the game's own rules. Shares 'DailyGeo Countries - 𝟓 tries ⭐ - Top 74% 📊' in bold Unicode digits, a row per guess, and a link carrying the puzzle's date and the tries, or 'r' in their place once the answer was revealed, which is a miss. Finishing Capitals too swaps this for one combined share, whose 🗺️ row is Countries. Capitals is a separate puzzle and is not read. Confirmed from a real share and the game's own code, 2026-12-22.",
  },
  {
    slug: "plain",
    name: "Plain",
    url: "https://playplain.app",
    category: "geo",
    scoring: { kind: "points", unit: "m" },
    bestPoints: null,
    verified: true,
    seenInChat: true,
    threadPosts: 13,
    note: "Higher is better: the score tracks the count of 🎯 tiles across nine shares. Tiles bucket a continuous score (identical boards scored 5,105 and 4,159), so points cannot be rebuilt from the board. What the metres measure, and any maximum, are unknown.",
  },
  {
    slug: "planetle-geogrid",
    name: "Planetle — GeoGrid",
    url: "https://planetle.earth/daily/geogrid",
    category: "geo",
    scoring: { kind: "time" },
    bestPoints: null,
    verified: true,
    seenInChat: true,
    threadPosts: 9,
  },
  {
    slug: "planetle-geozip",
    name: "Planetle — GeoZip",
    url: "https://planetle.earth/daily/geozip",
    category: "geo",
    scoring: { kind: "time" },
    bestPoints: null,
    verified: true,
    seenInChat: true,
    threadPosts: 7,
  },
  {
    slug: "planetle-geodraft",
    name: "Planetle — GeoDraft",
    url: "https://planetle.earth/daily/geodraft",
    category: "geo",
    scoring: { kind: "points", lowerIsBetter: true },
    bestPoints: null,
    verified: true,
    seenInChat: true,
    threadPosts: 2,
    note: "Lower is better: each of 8 categories scores the drafted country's rank in it, and a bonus (negative) comes off the total. Confirmed on 2026-12-01's results page: draft 127, bonus -16, score 111, against a perfect strategy of 96.",
  },

  // ---- nyt --------------------------------------------------------------
  {
    slug: "connections",
    name: "Connections",
    url: "https://www.nytimes.com/games/connections",
    category: "nyt",
    scoring: { kind: "mistakes", max: 4 },
    bestPoints: 0,
    verified: true,
    seenInChat: false,
    threadPosts: 15,
    opensApp: true,
  },
  {
    slug: "nyt-mini",
    name: "NYT Mini Crossword",
    url: "https://www.nytimes.com/crosswords/game/mini",
    category: "nyt",
    scoring: { kind: "time" },
    bestPoints: null,
    verified: true,
    seenInChat: true,
    threadPosts: 5,
    opensApp: true,
  },
  {
    slug: "nyt-midi",
    name: "NYT Midi Crossword",
    url: "https://www.nytimes.com/crosswords/game/midi",
    category: "nyt",
    scoring: { kind: "time" },
    bestPoints: null,
    verified: true,
    seenInChat: true,
    threadPosts: 5,
    opensApp: true,
  },
  {
    slug: "spelling-bee",
    name: "NYT Spelling Bee",
    url: "https://www.nytimes.com/puzzles/spelling-bee",
    category: "nyt",
    scoring: { kind: "points" },
    bestPoints: null,
    verified: true,
    seenInChat: true,
    threadPosts: 2,
    opensApp: true,
    note: "Shared as rank badges (Genius) rather than grids.",
  },

  // ---- trivia / other ---------------------------------------------------
  {
    slug: "krillion",
    name: "Krillion",
    url: "https://krillion.io",
    category: "trivia",
    scoring: { kind: "points", max: 700 },
    bestPoints: 700,
    verified: true,
    seenInChat: false,
    threadPosts: 55,
    note: "7 prompts; tiers run Plankton 10 to One in a Krillion 100.",
  },
  {
    slug: "tightrope",
    name: "Tightrope",
    url: "https://www.britannica.com/quiz/tightrope",
    category: "trivia",
    scoring: { kind: "points" },
    bestPoints: null,
    verified: true,
    seenInChat: true,
    threadPosts: 0,
    note: "Nine questions (T-I-G-H-T-R-O-P-E), ✅ right / 💔 wrong, 🎉 for making it across; shares 'My Score: 1820', higher is better. The maximum, and what a fall looks like, are unknown.",
  },
  {
    slug: "paint-swirl",
    name: "PaintSwirl",
    url: "https://paintswirl.com",
    category: "other",
    scoring: { kind: "points", max: 300 },
    bestPoints: 300,
    verified: true,
    seenInChat: true,
    threadPosts: 0,
    note: "Mix paint to match three target colors, one try each, scored 0-100 for how close the mix looks. Shares 'PaintSwirl #32 — 248/300 · Top 47%', then an emoji and score per color. Puzzle #1 was 2026-11-27, so the number gives the day. Practice mode has no share. Confirmed from a real share and the game's own code, 2026-12-29.",
  },
];

export const GAMES_BY_SLUG = new Map(GAMES.map((g) => [g.slug, g]));

/** Lower is better for every scoring kind except points, unless points say so. */
export function lowerIsBetter(scoring: Scoring): boolean {
  if (scoring.kind === "points") return scoring.lowerIsBetter === true;
  return scoring.kind !== "done";
}

/** The `games` table row for a catalogue entry, minus `has_share_parser`. */
export interface GameRow {
  id: string;
  name: string;
  url: string;
  category: string;
  scoring_unit: string;
  lower_is_better: boolean;
  best_points: number | null;
  worst_points: number | null;
  can_fail: boolean;
  display_unit: string | null;
  verified: boolean;
  sort_order: number;
}

/**
 * Derives the database columns from the catalogue, so `games` can never
 * disagree with the code that parses and ranks scores.
 */
export function gameRow(game: Game, sortOrder: number): GameRow {
  const s = game.scoring;
  const unit = {
    guesses: "guesses",
    points: "points",
    time: "seconds",
    mistakes: "mistakes",
    par: "strokes",
    done: "done",
  }[s.kind];

  let worst: number | null = null;
  if ((s.kind === "guesses" || s.kind === "mistakes") && s.max < 999) worst = s.max;
  // Zero is the floor of a higher-is-better total; a lower-is-better one has
  // no stated worst.
  if (s.kind === "points" && !s.lowerIsBetter) worst = 0;

  return {
    id: game.slug,
    name: game.name,
    url: game.url,
    category: game.category,
    scoring_unit: unit,
    lower_is_better: lowerIsBetter(s),
    best_points: game.bestPoints,
    worst_points: worst,
    can_fail: s.kind === "guesses" || s.kind === "mistakes" || s.kind === "par",
    display_unit: s.kind === "points" ? (s.unit ?? null) : null,
    verified: game.verified,
    sort_order: sortOrder,
  };
}
