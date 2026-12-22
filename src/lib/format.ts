/**
 * Display and copy text for a saved result. Pure, so the client can use it and
 * tests can pin it.
 */

import type { Game } from "../data/games";
import { SHARE_PARSERS } from "./share";

export function formatScore(game: Game, score: number | null, solved: boolean): string {
  if (!solved) return "didn't get it";
  if (score === null) return "done";
  switch (game.scoring.kind) {
    case "guesses":
      return `${score}/${game.scoring.max}`;
    case "mistakes":
      return `${score} mistake${score === 1 ? "" : "s"}`;
    case "time": {
      const m = Math.floor(score / 60);
      const s = Math.round(score % 60);
      return `${m}:${String(s).padStart(2, "0")}`;
    }
    case "par":
      return score > 0 ? `+${score}` : "perfect";
    case "points": {
      const { max, unit } = game.scoring;
      const n = score.toLocaleString("en-US");
      const out = max ? `${n}/${max.toLocaleString("en-US")}` : n;
      return unit ? `${out} ${unit}` : out;
    }
    case "done":
      return "done";
  }
}

/** ⬜ is a tile whose real colour a typed score cannot tell. */
const UNKNOWN = "⬜";

/**
 * Row-per-guess games: what a missed guess and the winning guess look like.
 * A miss's real colours are unknown, so it is all ⬜; the winning row is the
 * one row whose look the score does fix.
 */
const GUESS_ROWS: Record<string, { miss: string; hit: string }> = {
  wordle: { miss: UNKNOWN.repeat(5), hit: "🟩".repeat(5) },
  "la-palabra-del-dia": { miss: UNKNOWN.repeat(5), hit: "🟩".repeat(5) },
  worldle: { miss: UNKNOWN.repeat(5), hit: `${"🟩".repeat(5)}🎉` },
  // Word500 rows are counts: right spot, wrong spot, absent. A win is 5-0-0.
  word500: { miss: UNKNOWN.repeat(3), hit: "5️⃣0️⃣0️⃣" },
};

/** Guess-count games drawn as one tile per guess on a single line. */
const GUESS_LINE = new Set(["flagle", "globle", "contexto"]);

/** A single line longer than this stops being a grid anyone wants pasted. */
const MAX_LINE = 20;

const CONNECTIONS_GROUPS = ["🟨🟨🟨🟨", "🟩🟩🟩🟩", "🟦🟦🟦🟦", "🟪🟪🟪🟪"];

/**
 * The best grid a typed score can stand behind, or null when the number does
 * not decide one. Only the shape is known: how many guesses, mistakes or
 * rows. Which letters were yellow, which group fell first, is not, so those
 * tiles are ⬜ rather than invented colours.
 */
export function buildGrid(
  game: Game,
  score: number | null,
  solved: boolean,
): string | null {
  const s = game.scoring;

  if (s.kind === "mistakes" && game.slug === "connections") {
    const used = solved ? score : s.max;
    if (used === null || !Number.isInteger(used) || used < 0 || used > s.max) return null;
    const misses = Array<string>(used).fill(UNKNOWN.repeat(4));
    return (solved ? [...misses, ...CONNECTIONS_GROUPS] : misses).join("\n");
  }

  if (s.kind !== "guesses") return null;
  const capped = s.max < 999;
  // A miss used every guess; a game with no cap has no count to draw.
  const used = solved ? score : capped ? s.max : null;
  if (used === null || !Number.isInteger(used) || used < 1) return null;
  if (capped && used > s.max) return null;

  if (game.slug === "flagpie") {
    // Flagpie's own share rows, which say no more than the count does.
    const rows = Array.from({ length: used }, (_, i) => {
      const won = solved && i === used - 1;
      return `Guess ${i + 1}: ${won ? "✅" : "❌"}`;
    });
    return rows.join("\n");
  }

  const rows = GUESS_ROWS[game.slug];
  if (rows) {
    const misses = Array<string>(solved ? used - 1 : used).fill(rows.miss);
    return (solved ? [...misses, rows.hit] : misses).join("\n");
  }

  if (GUESS_LINE.has(game.slug) && used <= MAX_LINE) {
    return UNKNOWN.repeat(solved ? used - 1 : used) + (solved ? "🟩" : "");
  }
  return null;
}

/**
 * What the Copy button puts on the clipboard.
 *
 * If what was saved is the game's own share text, that exact text comes back,
 * emoji grid and all, ready to paste into the group chat. A typed score
 * ("4/6") has no share text, so it gets a one-line stand-in, with the best
 * grid that score can build under it.
 */
export function copyText(
  game: Game,
  entry: { score: number | null; solved: boolean; raw: string | null },
): string {
  const raw = entry.raw?.trim();
  if (raw && SHARE_PARSERS[game.slug]?.(raw)) return raw;
  const line = `${game.name}: ${formatScore(game, entry.score, entry.solved)}`;
  const grid = buildGrid(game, entry.score, entry.solved);
  return grid ? `${line}\n\n${grid}` : line;
}

/** An average or median, rounded to suit the game, in the game's own terms. */
export function formatAverage(game: Game, value: number | null, decimals = 1): string {
  if (value === null) return "—";
  return formatScore(game, roundAverage(game, value, decimals), true);
}

/**
 * An average rounded as it is shown: to `decimals` places for games scored
 * in small whole numbers (guesses, mistakes, par), to a whole number else.
 */
export function roundAverage(game: Game, value: number, decimals = 1): number {
  const k = game.scoring.kind;
  const f = 10 ** decimals;
  return k === "guesses" || k === "mistakes" || k === "par"
    ? Math.round(value * f) / f
    : Math.round(value);
}

/**
 * Every game played today in one block, one line each, for pasting into the
 * group chat: a header, then "Game: score" in the order given, then the day's
 * overall accuracy (0-100, as the scoreboard's By day table has it). Null when
 * nothing played can rank, and the line is left out.
 */
export function daySummary(
  entries: { game: Game; score: number | null; solved: boolean }[],
  accuracy: number | null,
): string {
  return [
    "DAILY GAME SUMMARY",
    ...entries.map((e) => `${e.game.name}: ${formatScore(e.game, e.score, e.solved)}`),
    ...(accuracy === null ? [] : [`Overall accuracy: ${Math.round(accuracy)}%`]),
  ].join("\n");
}

/**
 * An example of the short typed form, for when there is no share to paste:
 * what goes after the game's name in the entry box.
 */
export function typedHint(game: Game): string {
  const s = game.scoring;
  switch (s.kind) {
    case "guesses":
      return s.max < 999 ? `4/${s.max}` : "12";
    case "mistakes":
      return "1";
    case "time":
      return "0:24";
    case "par":
      return "+2";
    case "points":
      return s.max ? String(Math.round((s.max * 0.7) / 10) * 10) : "360";
    case "done":
      return "";
  }
}

/** Search-box match: every word typed must appear in the game's name. */
export function matchesSearch(game: Game, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const name = game.name.toLowerCase();
  return words.every((w) => name.includes(w));
}
