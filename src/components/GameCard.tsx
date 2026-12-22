"use client";

import { useActionState, useState } from "react";
import { clearEntry, type ActionResult } from "../app/actions";
import type { Game } from "../data/games";
import type { GameStats } from "../lib/stats";
import { safariUrl } from "../lib/external";
import { copyText, formatScore } from "../lib/format";

export interface TodayEntry {
  score: number | null;
  solved: boolean;
  raw: string | null;
}

function statsLine(game: Game, stats: GameStats): string {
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
 * since Copy and Clear can't sit inside a link; they're raised above it. The
 * row is `isolate`d so that raise stays inside it, and can't lift the buttons
 * over the sticky entry box.
 */
export function GameCard({
  game,
  day,
  today,
  stats,
}: {
  game: Game;
  day: string;
  today: TodayEntry | null;
  stats: GameStats;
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
    <li className="group relative isolate border-b border-[var(--line)] px-3 first:rounded-t-2xl last:rounded-b-2xl last:border-b-0 hover:bg-[#f3f9fd]">
      <div className="flex items-center gap-x-2">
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
          onClick={(event) => {
            const safari = safariUrl(game.url, navigator);
            if (!safari) return;
            event.preventDefault();
            window.location.href = safari;
          }}
          aria-label={`Play ${game.name}`}
          className="flex min-h-11 min-w-0 flex-1 flex-col justify-center py-1 after:absolute after:inset-0 after:content-['']"
        >
          <span className="block text-sm font-medium group-hover:underline">
            {game.name} <span className="text-xs text-[var(--muted)]">↗</span>
          </span>
          {stats.plays > 0 ? (
            <span className="block truncate text-xs text-[var(--muted)]">
              {statsLine(game, stats)}
            </span>
          ) : null}
        </a>

        <span className="shrink-0 text-right text-sm tabular-nums sm:min-w-24">
          {today !== null ? formatScore(game, today.score, today.solved) : ""}
        </span>

        <div className="relative z-10 -mr-1 flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--accent)]">
          {today !== null ? (
            <>
              <button
                type="button"
                onClick={copy}
                className="group/btn min-h-11 min-w-11"
                aria-label={`Copy ${game.name} result`}
              >
                <span className="rounded-full bg-[var(--bg)] px-2 py-1.5 group-hover/btn:underline">
                  {copied ? "Copied" : "Copy"}
                </span>
              </button>
              <form action={clear}>
                <input type="hidden" name="slug" value={game.slug} />
                <input type="hidden" name="day" value={day} />
                <button
                  type="submit"
                  className="group/btn min-h-11 min-w-11"
                  aria-label={`Clear ${game.name} result`}
                >
                  <span className="rounded-full bg-[var(--bg)] px-2 py-1.5 group-hover/btn:underline">
                    Clear
                  </span>
                </button>
              </form>
            </>
          ) : null}
        </div>
      </div>

      {clearState.error ? (
        <p className="pb-1 pl-7 text-xs text-[var(--error)]">{clearState.error}</p>
      ) : null}
    </li>
  );
}
