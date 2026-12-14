/**
 * The scoreboard's numbers: everyone's results, ranked by day, by game, and
 * over a period.
 *
 * Games do not share a scale, so nothing here compares two games' numbers.
 * Within one game, results rank by that game's own direction. Across games,
 * each result is first turned into a RATING: where it falls among every
 * result anyone here has posted for that game, from 0 (the worst) to 100 (the
 * best). A 3/6 Wordle and a 4,100/5,000 FactMap can then share a table.
 *
 * Pure, like stats.ts: no database, no `next/*`.
 */

import { GAMES_BY_SLUG, lowerIsBetter, type Game, type Scoring } from "../data/games";
import { addDays } from "./day";
import { roundAverage } from "./format";
import { rankOf } from "./history";

export interface BoardRow {
  player_id: number;
  username: string;
  game_slug: string;
  /** ISO date, `YYYY-MM-DD`. */
  played_on: string;
  solved: boolean;
  score: number | null;
}

export interface RatedRow extends BoardRow {
  /** 0–100 against every result for the game; null when it can't rank. */
  rating: number | null;
}

export type Period = "week" | "month" | "3m" | "6m" | "year" | "all";

/** Rolling windows that end today, so "week" is today and the 6 days before. */
export const PERIODS: { key: Period; label: string; days: number | null }[] = [
  { key: "week", label: "Week", days: 7 },
  { key: "month", label: "Month", days: 30 },
  { key: "3m", label: "3 months", days: 91 },
  { key: "6m", label: "6 months", days: 182 },
  { key: "year", label: "Year", days: 365 },
  { key: "all", label: "All time", days: null },
];

export function isPeriod(value: string | undefined): value is Period {
  return PERIODS.some((p) => p.key === value);
}

/** First day in the window, or null for all time. */
export function periodStart(period: Period, today: string): string | null {
  const days = PERIODS.find((p) => p.key === period)?.days ?? null;
  return days === null ? null : addDays(today, -(days - 1));
}

function within<T extends { played_on: string }>(
  rows: T[],
  start: string | null,
  today: string,
): T[] {
  return rows.filter(
    (r) => (start === null || r.played_on >= start) && r.played_on <= today,
  );
}

/**
 * A result's quality on one line, higher is better, or null when it can't
 * rank: a "done" game, or a solve with no number. Every miss ranks below
 * every solve, level with the other misses.
 */
function quality(scoring: Scoring, r: { solved: boolean; score: number | null }) {
  if (scoring.kind === "done") return null;
  if (!r.solved) return -Infinity;
  if (r.score === null) return null;
  return lowerIsBetter(scoring) ? -r.score : r.score;
}

/**
 * Each result's percentile among all of its game's results, everyone's and
 * every day's. Ties share the midpoint of the places they cover, so two equal
 * results always rate the same. A game with a single result rates it 50.
 */
export function rate(rows: BoardRow[]): RatedRow[] {
  const out = new Map<BoardRow, number | null>();
  const bySlug = new Map<string, BoardRow[]>();
  for (const r of rows) bySlug.set(r.game_slug, [...(bySlug.get(r.game_slug) ?? []), r]);

  for (const [slug, list] of bySlug) {
    const game = GAMES_BY_SLUG.get(slug);
    const scored: { row: BoardRow; q: number }[] = [];
    for (const row of list) {
      const q = game ? quality(game.scoring, row) : null;
      if (q === null) out.set(row, null);
      else scored.push({ row, q });
    }
    scored.sort((a, b) => a.q - b.q);
    const n = scored.length;
    let i = 0;
    while (i < n) {
      let j = i;
      while (j < n && (scored[j] as { q: number }).q === (scored[i] as { q: number }).q)
        j++;
      const rating = n === 1 ? 50 : (100 * (i + (j - i - 1) / 2)) / (n - 1);
      for (let k = i; k < j; k++) out.set((scored[k] as { row: BoardRow }).row, rating);
      i = j;
    }
  }
  return rows.map((r) => ({ ...r, rating: out.get(r) ?? null }));
}

/** Places for already-sorted values, best first. Equal values share one. */
function places<T>(sorted: T[], same: (a: T, b: T) => boolean): number[] {
  const out: number[] = [];
  sorted.forEach((item, i) => {
    const prev = sorted[i - 1];
    out.push(
      i > 0 && prev !== undefined && same(prev, item) ? (out[i - 1] as number) : i + 1,
    );
  });
  return out;
}

export interface Standing {
  player_id: number;
  username: string;
  /** 1 is best. Ties share a place. Null when short of the minimum. */
  place: number | null;
  /** Average rating, 0–100. */
  rating: number;
  /** Results that rated. */
  count: number;
}

/**
 * Players ranked by their average rating over the given results. Anyone with
 * fewer than `min` rated results is listed after, unplaced, so one lucky
 * game can't top a month.
 */
export function standings(rated: RatedRow[], min = 1): Standing[] {
  const by = new Map<number, { username: string; sum: number; count: number }>();
  for (const r of rated) {
    if (r.rating === null) continue;
    const s = by.get(r.player_id) ?? { username: r.username, sum: 0, count: 0 };
    s.sum += r.rating;
    s.count += 1;
    by.set(r.player_id, s);
  }
  const all = [...by].map(([player_id, s]) => ({
    player_id,
    username: s.username,
    rating: s.sum / s.count,
    count: s.count,
  }));
  const byRating = (a: { rating: number }, b: { rating: number }) => b.rating - a.rating;
  const ranked = all.filter((s) => s.count >= min).sort(byRating);
  const rest = all.filter((s) => s.count < min).sort(byRating);
  // Ranked as shown: two players both showing 51 share a place.
  const p = places(ranked, (a, b) => Math.round(a.rating) === Math.round(b.rating));
  return [
    ...ranked.map((s, i) => ({ ...s, place: p[i] as number })),
    ...rest.map((s) => ({ ...s, place: null })),
  ];
}

/** The day's overall table: everyone who played, by average rating that day. */
export function dayStandings(rated: RatedRow[], day: string): Standing[] {
  return standings(rated.filter((r) => r.played_on === day));
}

/** The overall table for a period. Three rated results to be placed. */
export function periodStandings(
  rated: RatedRow[],
  period: Period,
  today: string,
): Standing[] {
  return standings(within(rated, periodStart(period, today), today), 3);
}

export interface DayResult {
  player_id: number;
  username: string;
  solved: boolean;
  score: number | null;
  /** 1 is best among that day's results. Null when the game can't rank. */
  place: number | null;
}

/** One game on one day: who played it, best first. */
export function gameDay(rows: BoardRow[], slug: string, day: string): DayResult[] {
  const game = GAMES_BY_SLUG.get(slug);
  if (!game) return [];
  const mine = rows.filter((r) => r.game_slug === slug && r.played_on === day);
  return mine
    .map((r) => ({
      player_id: r.player_id,
      username: r.username,
      solved: r.solved,
      score: r.score,
      place: rankOf(game.scoring, mine, r)?.place ?? null,
    }))
    .sort(
      (a, b) =>
        (a.place ?? Infinity) - (b.place ?? Infinity) ||
        a.username.localeCompare(b.username),
    );
}

/**
 * What a miss counts as in an average. A failed Wordle is scored 7, the
 * usual convention, and a lost Connections uses every mistake. Elsewhere
 * there's no fair number for a miss (a failed Globle isn't "1,000 guesses"),
 * so misses stay out of the average and show in the solve rate instead.
 */
export function missValue(scoring: Scoring): number | null {
  if (scoring.kind === "guesses" && scoring.max < 100) return scoring.max + 1;
  if (scoring.kind === "mistakes") return scoring.max;
  return null;
}

/** Average of the results, with misses counted per `missValue`. */
export function averageOf(
  game: Game,
  results: { solved: boolean; score: number | null }[],
): number | null {
  const miss = missValue(game.scoring);
  const values = results.flatMap((r) =>
    r.solved ? (r.score === null ? [] : [r.score]) : miss === null ? [] : [miss],
  );
  return values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;
}

export interface GameLine {
  player_id: number;
  username: string;
  plays: number;
  solves: number;
  average: number | null;
  /** Best solved result, by the game's direction. */
  best: number | null;
  /** 1 is best. Null when short of the minimum plays, or nothing averages. */
  place: number | null;
}

/** Decimal places a board shows small-number averages to; ties are at this. */
export const BOARD_DECIMALS = 2;

/** Plays a player needs in a period to be placed on a game's table. */
export const MIN_PLAYS = 3;

/** One game's table for a period: everyone ranked by their average. */
export function gameBoard(
  rows: BoardRow[],
  slug: string,
  period: Period,
  today: string,
): GameLine[] {
  const game = GAMES_BY_SLUG.get(slug);
  if (!game) return [];
  const lower = lowerIsBetter(game.scoring);
  const mine = within(
    rows.filter((r) => r.game_slug === slug),
    periodStart(period, today),
    today,
  );

  const by = new Map<number, BoardRow[]>();
  for (const r of mine) by.set(r.player_id, [...(by.get(r.player_id) ?? []), r]);

  const lines = [...by].map(([player_id, list]) => {
    const solvedScores = list
      .filter((r) => r.solved && r.score !== null)
      .map((r) => r.score as number);
    return {
      player_id,
      username: (list[0] as BoardRow).username,
      plays: list.length,
      solves: list.filter((r) => r.solved).length,
      average: averageOf(game, list),
      best:
        solvedScores.length === 0
          ? null
          : lower
            ? Math.min(...solvedScores)
            : Math.max(...solvedScores),
    };
  });

  const better = (a: GameLine | Omit<GameLine, "place">, b: typeof a) => {
    if (a.average === null || b.average === null) return 0;
    return lower ? a.average - b.average : b.average - a.average;
  };
  const placed = lines
    .filter((l) => l.plays >= MIN_PLAYS && l.average !== null)
    .sort((a, b) => better(a, b) || b.plays - a.plays);
  const rest = lines
    .filter((l) => !(l.plays >= MIN_PLAYS && l.average !== null))
    .sort((a, b) => b.plays - a.plays || a.username.localeCompare(b.username));
  const p = places(
    placed,
    (a, b) =>
      roundAverage(game, a.average ?? 0, BOARD_DECIMALS) ===
      roundAverage(game, b.average ?? 0, BOARD_DECIMALS),
  );
  return [
    ...placed.map((l, i) => ({ ...l, place: p[i] as number })),
    ...rest.map((l) => ({ ...l, place: null })),
  ];
}

export interface GameSummary {
  slug: string;
  plays: number;
  /** Everyone's results together, misses per `missValue`. */
  groupAverage: number | null;
  /** The best-placed few, from `gameBoard`. */
  top: GameLine[];
}

/** Per game for a period: the leaders' averages next to the group's. */
export function gameSummaries(
  rows: BoardRow[],
  period: Period,
  today: string,
  topN = 3,
): GameSummary[] {
  const inside = within(rows, periodStart(period, today), today);
  const slugs = [...new Set(inside.map((r) => r.game_slug))];
  return slugs
    .flatMap((slug) => {
      const game = GAMES_BY_SLUG.get(slug);
      if (!game) return [];
      const mine = inside.filter((r) => r.game_slug === slug);
      return [
        {
          slug,
          plays: mine.length,
          groupAverage: averageOf(game, mine),
          top: gameBoard(rows, slug, period, today)
            .filter((l) => l.place !== null)
            .slice(0, topN),
        },
      ];
    })
    .sort((a, b) => b.plays - a.plays || a.slug.localeCompare(b.slug));
}
