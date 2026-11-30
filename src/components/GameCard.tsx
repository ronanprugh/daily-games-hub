"use client";

import { useActionState, useState } from "react";
import { saveEntry, clearEntry, type ActionResult } from "../app/actions";
import type { Game } from "../data/games";
import type { GameStats } from "../lib/stats";
import { copyText, formatScore } from "../lib/format";
import { addDays, formatDay } from "../lib/day";

export interface TodayEntry {
  score: number | null;
  solved: boolean;
  raw: string | null;
}

/** The short typed form, for when there is no share text to paste. */
function typedHint(game: Game): string {
  switch (game.scoring.kind) {
    case "guesses":
      return `4/${game.scoring.max}`;
    case "mistakes":
      return "mistakes";
    case "time":
      return "0:24";
    case "par":
      return "+2";
    case "points":
      return "points";
    case "done":
      return "blank = done";
  }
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
 * One game, one line: done mark, name, today's score, a paste box, actions.
 * The paste box is a single line until focused, then opens up so a multi-line
 * share fits; it stays open while it holds text.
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
  const [draft, setDraft] = useState("");
  const [focused, setFocused] = useState(false);
  const [copied, setCopied] = useState(false);
  // An earlier day to log against, or null for today.
  const [pastDay, setPastDay] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // The draft is cleared only on a successful save: a paste that fails to
  // parse stays in the box so it can be fixed rather than re-copied.
  const [saveState, save, saving] = useActionState<ActionResult, FormData>(
    async (prev, form) => {
      const result = await saveEntry(prev, form);
      if (!result.error) {
        setDraft("");
        const savedFor = String(form.get("day"));
        setNotice(savedFor === day ? null : `Saved for ${formatDay(savedFor, true)}.`);
        setPastDay(null);
      }
      return result;
    },
    {},
  );
  const [clearState, clear] = useActionState<ActionResult, FormData>(clearEntry, {});
  const error = saveState.error ?? clearState.error;
  const expanded = focused || draft.trim() !== "";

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
    <li className="border-b border-[var(--line)] py-1.5">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1 sm:flex-nowrap">
        <span
          aria-label={today === null ? "not played" : today.solved ? "solved" : "missed"}
          className="w-4 shrink-0 pt-1 text-center text-sm"
        >
          {today === null ? "○" : today.solved ? "✓" : "✗"}
        </span>

        <div className="min-w-0 flex-1 sm:w-48 sm:flex-none">
          <a
            href={game.url}
            target="_blank"
            rel="noreferrer noopener"
            className="text-sm font-medium hover:underline"
          >
            {game.name}
          </a>
          <div className="truncate text-xs text-[var(--muted)]">
            {statsLine(game, stats)}
          </div>
        </div>

        <span className="w-24 shrink-0 pt-1 text-right text-sm tabular-nums">
          {today !== null ? formatScore(game, today.score, today.solved) : ""}
        </span>

        <div className="flex shrink-0 justify-end gap-2 pt-1 text-xs text-[var(--muted)] sm:order-last sm:w-36">
          <button
            type="button"
            onClick={() => {
              setNotice(null);
              setPastDay(pastDay === null ? addDays(day, -1) : null);
            }}
            aria-pressed={pastDay !== null}
            className="hover:underline"
          >
            {pastDay === null ? "Earlier day" : "Today"}
          </button>
          {today !== null ? (
            <>
              <button type="button" onClick={copy} className="hover:underline">
                {copied ? "Copied" : "Copy"}
              </button>
              <form action={clear}>
                <input type="hidden" name="slug" value={game.slug} />
                <input type="hidden" name="day" value={day} />
                <button type="submit" className="hover:underline">
                  Clear
                </button>
              </form>
            </>
          ) : null}
        </div>
        <form
          action={save}
          className="flex basis-full items-start gap-2 pl-7 sm:basis-auto sm:flex-1 sm:pl-0"
        >
          <input type="hidden" name="slug" value={game.slug} />
          {pastDay === null ? (
            <input type="hidden" name="day" value={day} />
          ) : (
            <input
              type="date"
              name="day"
              value={pastDay}
              max={day}
              min={addDays(day, -365)}
              required
              onChange={(event) => setPastDay(event.target.value)}
              aria-label={`Day to log ${game.name} for`}
              className="rounded border border-[var(--line)] bg-white px-1 py-0.5 text-xs"
            />
          )}
          {/* A textarea, not an input: shares are multi-line, and an input
              silently flattens the line breaks the parsers read. */}
          <textarea
            name="score"
            rows={expanded ? 5 : 1}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={
              pastDay === null
                ? `paste share or ${typedHint(game)}`
                : `score for ${pastDay ? formatDay(pastDay, true) : "that day"}`
            }
            aria-label={`Score for ${game.name}`}
            onKeyDown={(event) => {
              // Cmd/Ctrl+Enter saves; plain Enter is a newline, as pastes need.
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            className="min-w-0 flex-1 resize-none rounded border border-[var(--line)] bg-white px-2 py-1 font-mono text-xs leading-5"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded border border-[var(--line)] px-2 py-1 text-xs disabled:opacity-50"
          >
            {saving ? "…" : "Save"}
          </button>
        </form>
      </div>

      {error ? <p className="mt-1 pl-7 text-xs text-red-600">{error}</p> : null}
      {notice && !error ? (
        <p className="mt-1 pl-7 text-xs text-[var(--muted)]">{notice}</p>
      ) : null}
    </li>
  );
}
