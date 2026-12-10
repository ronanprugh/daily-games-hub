/**
 * The history page's numbers: calendar shading, ranks, distributions.
 *
 * Pure, like stats.ts: no database, no `next/*`.
 */

import { GAMES_BY_SLUG, lowerIsBetter, type Scoring } from "../data/games";
import { addDays } from "./day";
import type { EntryRow } from "./stats";

/** Games played on each day. */
export function dayCounts(rows: EntryRow[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of rows) out.set(r.played_on, (out.get(r.played_on) ?? 0) + 1);
  return out;
}

/**
 * Shade for a day: 0 for nothing played, else 1–4 by how many games against
 * the busiest day so far — darker means more. Steps rather than a smooth
 * scale, so one busy day doesn't wash every other day out to the lightest.
 */
export function shadeLevel(count: number, busiest: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0 || busiest <= 0) return 0;
  const level = Math.ceil((count / busiest) * 4);
  return Math.min(4, Math.max(1, level)) as 1 | 2 | 3 | 4;
}

/**
 * The weeks of a month, Sunday first, as ISO days, with null for the blank
 * cells before the 1st and after the last day.
 */
export function monthWeeks(year: number, month: number): (string | null)[][] {
  const first = `${year}-${String(month).padStart(2, "0")}-01`;
  const lead = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: days }, (_, i) => addDays(first, i)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** `{year, month}` moved by `n` months. */
export function addMonths(
  ym: { year: number; month: number },
  n: number,
): { year: number; month: number } {
  const index = ym.year * 12 + (ym.month - 1) + n;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export interface Rank {
  /** 1 is best. Ties share a place. */
  place: number;
  /** Every play of the game, misses included. */
  of: number;
}

/**
 * Where one result sits among all of a game's results.
 *
 * Solved plays rank by the game's own direction; a miss ranks below every
 * solve, level with the other misses. Null when the game keeps no number
 * worth ranking (a "done" game, or a solve with no score).
 */
export function rankOf(
  scoring: Scoring,
  all: { score: number | null; solved: boolean }[],
  entry: { score: number | null; solved: boolean },
): Rank | null {
  if (scoring.kind === "done") return null;
  const solved = all.filter((r) => r.solved && r.score !== null);
  if (!entry.solved) return { place: solved.length + 1, of: all.length };
  if (entry.score === null) return null;
  const score = entry.score;
  const lower = lowerIsBetter(scoring);
  const better = solved.filter((r) =>
    lower ? (r.score as number) < score : (r.score as number) > score,
  ).length;
  return { place: better + 1, of: all.length };
}

/** "best", "#3 of 17", or "only play" — how a rank reads. */
export function rankLabel(rank: Rank): string {
  if (rank.of <= 1) return "only play";
  if (rank.place === 1) return `best of ${rank.of}`;
  return `#${rank.place} of ${rank.of}`;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[mid] as number)
    : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
}

export interface Bucket {
  label: string;
  count: number;
}

/**
 * How a game's results spread, for games scored in small whole numbers:
 * guesses out of a cap, mistakes, moves over par. One bucket per value from
 * best to worst seen, empty ones kept so the shape is honest, then misses.
 * Null for clocks and points, where every result is its own value.
 */
export function distribution(slug: string, rows: EntryRow[]): Bucket[] | null {
  const game = GAMES_BY_SLUG.get(slug);
  if (!game) return null;
  const s = game.scoring;
  const small =
    (s.kind === "guesses" && s.max < 999) || s.kind === "mistakes" || s.kind === "par";
  if (!small) return null;

  const mine = rows.filter((r) => r.game_slug === slug);
  const scores = mine
    .filter((r) => r.solved && r.score !== null)
    .map((r) => r.score as number);
  const misses = mine.filter((r) => !r.solved).length;

  let lo: number;
  let hi: number;
  if (s.kind === "guesses") {
    lo = 1;
    hi = s.max;
  } else if (s.kind === "mistakes") {
    lo = 0;
    hi = s.max - 1;
  } else {
    lo = 0;
    hi = Math.max(0, ...scores);
  }

  const out: Bucket[] = [];
  for (let v = lo; v <= hi; v++) {
    const label = s.kind === "par" ? (v === 0 ? "par" : `+${v}`) : String(v);
    out.push({ label, count: scores.filter((x) => x === v).length });
  }
  out.push({ label: s.kind === "par" ? "miss" : "X", count: misses });
  return out;
}
