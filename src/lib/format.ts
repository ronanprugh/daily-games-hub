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

/**
 * What the Copy button puts on the clipboard.
 *
 * If what was saved is the game's own share text, that exact text comes back,
 * emoji grid and all, ready to paste into the group chat. A typed score
 * ("4/6") has no share text, so it gets a one-line stand-in instead.
 */
export function copyText(
  game: Game,
  entry: { score: number | null; solved: boolean; raw: string | null },
): string {
  const raw = entry.raw?.trim();
  if (raw && SHARE_PARSERS[game.slug]?.(raw)) return raw;
  return `${game.name}: ${formatScore(game, entry.score, entry.solved)}`;
}

/** Search-box match: every word typed must appear in the game's name. */
export function matchesSearch(game: Game, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const name = game.name.toLowerCase();
  return words.every((w) => name.includes(w));
}
