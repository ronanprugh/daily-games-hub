"use client";

import { useActionState, useState } from "react";
import { clearEntry, type ActionResult } from "../app/actions";
import type { Game } from "../data/games";
import type { GameStats } from "../lib/stats";
import { copyText, formatScore } from "../lib/format";

export interface TodayEntry {
  score: number | null;
  solved: boolean;
  raw: string | null;
}

function statsLine(game: Game, stats: GameStats): string {
  if (stats.plays === 0) return "";
  const parts: string[] = [];
  if (stats.currentStreak > 0) parts.push(`🔥${stats.currentStreak}`);
  if (stats.best !== null) parts.push(`best ${formatScore(game, stats.best, true)}`);
  parts.push(`${stats.plays} play${stats.plays === 1 ? "" : "s"}`);
  return parts.join(" · ");
}

/**
 * One game, one line: done mark, name, today's score, actions.
 *
 * The whole row is a link to the game, opening in a new tab. A stretched
 * link (its ::after covers the row) rather than an <a> wrapping the row,
 * since Copy and Clear can't sit inside a link; they're raised above it.
 * Opening a game also puts its name in the entry box, ready for the score.
 */
export function GameCard({
  game,
  day,
  today,
  stats,
  onPick,
}: {
  game: Game;
  day: string;
  today: TodayEntry | null;
  stats: GameStats;
  /** Fills this game's name into the entry box. */
  onPick: (game: Game) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [clearState, clear] = useActionState<ActionResult, FormData>(clearEntry, {});

  async function copy() {
    if (!today) return;
    try {
      await navigator.clipboard.writeText(copyText(game, today));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // The clipboard can be refused (permissions, insecure context).
    }
  }

  return (
    <li className="group relative border-b border-[var(--line)] hover:bg-gray-50">
      <div className="flex items-center gap-x-3">
        <span
          aria-label={today === null ? "not played" : today.solved ? "solved" : "missed"}
          className="w-4 shrink-0 text-center text-sm"
        >
          {today === null ? "○" : today.solved ? "✓" : "✗"}
        </span>

        <a
          href={game.url}
          target="_blank"
          rel="noreferrer noopener"
          onClick={() => onPick(game)}
          aria-label={`Play ${game.name}`}
          className="min-h-11 min-w-0 flex-1 py-1 after:absolute after:inset-0 after:content-['']"
        >
          <span className="block text-sm font-medium group-hover:underline">
            {game.name} <span className="text-xs text-[var(--muted)]">↗</span>
          </span>
          <span className="block truncate text-xs text-[var(--muted)]">
            {statsLine(game, stats)}
          </span>
        </a>

        <span className="shrink-0 text-right text-sm tabular-nums sm:w-24">
          {today !== null ? formatScore(game, today.score, today.solved) : ""}
        </span>

        <div className="relative z-10 flex shrink-0 items-center gap-3 text-xs text-[var(--muted)]">
          {today !== null ? (
            <>
              <button
                type="button"
                onClick={copy}
                className="min-h-11 hover:underline"
                aria-label={`Copy ${game.name} result`}
              >
                {copied ? "Copied" : "Copy"}
              </button>
              <form action={clear}>
                <input type="hidden" name="slug" value={game.slug} />
                <input type="hidden" name="day" value={day} />
                <button
                  type="submit"
                  className="min-h-11 hover:underline"
                  aria-label={`Clear ${game.name} result`}
                >
                  Clear
                </button>
              </form>
            </>
          ) : null}
        </div>
      </div>

      {clearState.error ? (
        <p className="pb-1 pl-7 text-xs text-red-600">{clearState.error}</p>
      ) : null}
    </li>
  );
}
