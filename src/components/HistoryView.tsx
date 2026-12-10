"use client";

import { useMemo, useState } from "react";
import { GAMES, GAMES_BY_SLUG, type Game } from "../data/games";
import { formatDay } from "../lib/day";
import { formatScore } from "../lib/format";
import {
  addMonths,
  dayCounts,
  distribution,
  median,
  monthWeeks,
  rankLabel,
  rankOf,
  shadeLevel,
} from "../lib/history";
import { statsForGame, type EntryRow } from "../lib/stats";

/**
 * One blue, light to dark: more games played, darker day. Steps 250–700 of
 * the sequential ramp, so even the lightest played day clears 2:1 against
 * the page; an empty day is the page's own grey.
 */
const SHADES = ["#f3f4f6", "#84b9f3", "#338ced", "#1b64be", "#0e3d7e"] as const;
/** Day numbers stay readable on every step: dark ink on light, white on dark. */
const INK = ["#6b7280", "#111111", "#111111", "#ffffff", "#ffffff"] as const;
/** The distribution bars' one hue (sequential 500). */
const BAR = "#2370cd";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

function monthOf(day: string): { year: number; month: number } {
  return { year: Number(day.slice(0, 4)), month: Number(day.slice(5, 7)) };
}

function monthTitle(ym: { year: number; month: number }): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(ym.year, ym.month - 1, 1)));
}

/** An average or median, rounded to suit the game, in the game's own terms. */
function formatAverage(game: Game, value: number | null): string {
  if (value === null) return "—";
  const k = game.scoring.kind;
  const rounded =
    k === "guesses" || k === "mistakes" || k === "par"
      ? Math.round(value * 10) / 10
      : Math.round(value);
  return formatScore(game, rounded, true);
}

export function HistoryView({ rows, today }: { rows: EntryRow[]; today: string }) {
  const [view, setView] = useState<"calendar" | "game">("calendar");
  const [month, setMonth] = useState(() => monthOf(today));
  const [selected, setSelected] = useState<string | null>(null);

  // Most-played first, so the default game is the one with the most history.
  const played = useMemo(() => {
    const plays = new Map<string, number>();
    for (const r of rows) plays.set(r.game_slug, (plays.get(r.game_slug) ?? 0) + 1);
    return GAMES.filter((g) => plays.has(g.slug)).sort(
      (a, b) => (plays.get(b.slug) ?? 0) - (plays.get(a.slug) ?? 0),
    );
  }, [rows]);
  const [slug, setSlug] = useState<string | null>(played[0]?.slug ?? null);

  function openDay(day: string) {
    setSelected(day);
    setMonth(monthOf(day));
    setView("calendar");
  }

  function openGame(gameSlug: string) {
    setSlug(gameSlug);
    setView("game");
  }

  return (
    <>
      <div role="tablist" aria-label="History view" className="mb-4 flex gap-2">
        {(
          [
            ["calendar", "Calendar"],
            ["game", "By game"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={view === key}
            onClick={() => setView(key)}
            className={`min-h-11 rounded border px-4 text-sm ${
              view === key
                ? "border-[var(--fg)] bg-[var(--fg)] text-white"
                : "border-[var(--line)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">
          No scores yet. Save one on the main page and it shows up here.
        </p>
      ) : view === "calendar" ? (
        <CalendarView
          rows={rows}
          today={today}
          month={month}
          setMonth={setMonth}
          selected={selected}
          setSelected={setSelected}
          onGame={openGame}
        />
      ) : (
        <GameView
          rows={rows}
          today={today}
          played={played}
          slug={slug}
          setSlug={setSlug}
          onDay={openDay}
        />
      )}
    </>
  );
}

function CalendarView({
  rows,
  today,
  month,
  setMonth,
  selected,
  setSelected,
  onGame,
}: {
  rows: EntryRow[];
  today: string;
  month: { year: number; month: number };
  setMonth: (m: { year: number; month: number }) => void;
  selected: string | null;
  setSelected: (day: string | null) => void;
  onGame: (slug: string) => void;
}) {
  const counts = useMemo(() => dayCounts(rows), [rows]);
  const busiest = Math.max(0, ...counts.values());
  const earliest = useMemo(
    () => rows.reduce((min, r) => (r.played_on < min ? r.played_on : min), today),
    [rows, today],
  );
  const first = monthOf(earliest);
  const last = monthOf(today);
  const key = (m: { year: number; month: number }) => m.year * 12 + m.month;
  const canBack = key(month) > key(first);
  const canForward = key(month) < key(last);

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_18rem]">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMonth(addMonths(month, -1))}
            disabled={!canBack}
            aria-label="Previous month"
            className="min-h-11 min-w-11 rounded text-lg disabled:opacity-30"
          >
            ‹
          </button>
          <h2 className="text-sm font-semibold">{monthTitle(month)}</h2>
          <button
            type="button"
            onClick={() => setMonth(addMonths(month, 1))}
            disabled={!canForward}
            aria-label="Next month"
            className="min-h-11 min-w-11 rounded text-lg disabled:opacity-30"
          >
            ›
          </button>
        </div>

        <div className="grid grid-cols-7 gap-0.5 text-center" role="grid">
          {WEEKDAYS.map((d, i) => (
            <div key={i} className="pb-1 text-xs text-[var(--muted)]" aria-hidden>
              {d}
            </div>
          ))}
          {monthWeeks(month.year, month.month)
            .flat()
            .map((day, i) => {
              if (day === null) return <div key={`blank-${i}`} />;
              const count = counts.get(day) ?? 0;
              const level = shadeLevel(count, busiest);
              const future = day > today;
              const label = `${formatDay(day)}: ${count} game${count === 1 ? "" : "s"}`;
              return (
                <button
                  key={day}
                  type="button"
                  disabled={future}
                  onClick={() => setSelected(selected === day ? null : day)}
                  aria-label={label}
                  aria-pressed={selected === day}
                  title={label}
                  style={{ background: SHADES[level], color: INK[level] }}
                  className={`aspect-square min-h-11 rounded text-xs tabular-nums disabled:opacity-40 ${
                    selected === day
                      ? "ring-2 ring-[var(--fg)] ring-offset-1"
                      : day === today
                        ? "ring-1 ring-[var(--muted)]"
                        : ""
                  }`}
                >
                  {Number(day.slice(8))}
                </button>
              );
            })}
        </div>

        <div className="mt-2 flex items-center justify-end gap-1 text-xs text-[var(--muted)]">
          <span className="mr-1">Fewer</span>
          {SHADES.map((c) => (
            <span
              key={c}
              aria-hidden
              className="inline-block h-3 w-3 rounded-sm"
              style={{ background: c }}
            />
          ))}
          <span className="ml-1">More games</span>
        </div>
      </div>

      <aside
        aria-label="Day details"
        className="md:border-l md:border-[var(--line)] md:pl-6"
      >
        {selected ? (
          <DayPanel
            rows={rows}
            day={selected}
            onClose={() => setSelected(null)}
            onGame={onGame}
          />
        ) : (
          <p className="text-sm text-[var(--muted)]">
            Tap a day to see its scores, and how each ranks against your others.
          </p>
        )}
      </aside>
    </div>
  );
}

function DayPanel({
  rows,
  day,
  onClose,
  onGame,
}: {
  rows: EntryRow[];
  day: string;
  onClose: () => void;
  onGame: (slug: string) => void;
}) {
  const entries = rows
    .filter((r) => r.played_on === day)
    .map((r) => ({ row: r, game: GAMES_BY_SLUG.get(r.game_slug) }))
    .filter((e): e is { row: EntryRow; game: Game } => e.game !== undefined)
    .sort((a, b) => GAMES.indexOf(a.game) - GAMES.indexOf(b.game));

  return (
    <div>
      <div className="mb-2 flex items-start justify-between gap-2">
        <h3 className="pt-3 text-sm font-semibold">{formatDay(day)}</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close day details"
          className="min-h-11 min-w-11 text-[var(--muted)]"
        >
          ✕
        </button>
      </div>
      {entries.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">Nothing played.</p>
      ) : (
        <ul>
          {entries.map(({ row, game }) => {
            const all = rows.filter((r) => r.game_slug === game.slug);
            const rank = rankOf(game.scoring, all, row);
            return (
              <li
                key={game.slug}
                className="flex items-center justify-between gap-2 border-b border-[var(--line)]"
              >
                <button
                  type="button"
                  onClick={() => onGame(game.slug)}
                  className="min-h-11 min-w-0 flex-1 text-left text-sm hover:underline"
                >
                  {game.name}
                </button>
                <span className="text-right text-sm tabular-nums">
                  {formatScore(game, row.score, row.solved)}
                  {rank ? (
                    <span className="block text-xs text-[var(--muted)]">
                      {rankLabel(rank)}
                    </span>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function GameView({
  rows,
  today,
  played,
  slug,
  setSlug,
  onDay,
}: {
  rows: EntryRow[];
  today: string;
  played: Game[];
  slug: string | null;
  setSlug: (slug: string) => void;
  onDay: (day: string) => void;
}) {
  const game = slug ? GAMES_BY_SLUG.get(slug) : undefined;
  if (!game) return <p className="text-sm text-[var(--muted)]">No games played yet.</p>;

  const mine = rows
    .filter((r) => r.game_slug === game.slug)
    .sort((a, b) => b.played_on.localeCompare(a.played_on));
  const stats = statsForGame(game.slug, rows, today);
  const solvedScores = mine
    .filter((r) => r.solved && r.score !== null)
    .map((r) => r.score as number);
  const buckets = distribution(game.slug, rows);
  const most = Math.max(1, ...(buckets ?? []).map((b) => b.count));

  const tiles: [string, string][] = [
    ["Plays", String(stats.plays)],
    ["Solved", stats.solveRate === null ? "—" : `${Math.round(stats.solveRate * 100)}%`],
    ["Best", stats.best === null ? "—" : formatScore(game, stats.best, true)],
    ["Median", formatAverage(game, median(solvedScores))],
    ["Average", formatAverage(game, stats.average)],
    ["Streak", `${stats.currentStreak} · best ${stats.longestStreak}`],
  ];

  return (
    <div>
      <label className="mb-4 block text-sm">
        <span className="sr-only">Game</span>
        <select
          value={game.slug}
          onChange={(event) => setSlug(event.target.value)}
          className="min-h-11 w-full rounded border border-[var(--line)] bg-white px-3 text-sm"
        >
          {played.map((g) => (
            <option key={g.slug} value={g.slug}>
              {g.name}
            </option>
          ))}
        </select>
      </label>

      <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded border border-[var(--line)] px-3 py-2">
            <dt className="text-xs text-[var(--muted)]">{label}</dt>
            <dd className="text-lg font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {buckets ? (
        <section className="mb-6">
          <h3 className="mb-2 text-sm font-semibold">
            {game.name} results by{" "}
            {game.scoring.kind === "mistakes"
              ? "mistakes"
              : game.scoring.kind === "par"
                ? "moves over par"
                : "guesses"}
          </h3>
          <ul className="space-y-0.5">
            {buckets.map((b) => (
              <li
                key={b.label}
                className="flex items-center gap-2 text-xs"
                title={`${b.label}: ${b.count} play${b.count === 1 ? "" : "s"}`}
              >
                <span className="w-8 shrink-0 text-right tabular-nums text-[var(--muted)]">
                  {b.label}
                </span>
                <span className="flex min-w-0 flex-1 items-center gap-1.5">
                  {b.count > 0 ? (
                    <span
                      className="h-4 rounded-r"
                      style={{ width: `${(b.count / most) * 100}%`, background: BAR }}
                    />
                  ) : null}
                  <span className="tabular-nums">{b.count}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <h3 className="mb-1 text-sm font-semibold">Every result</h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-[var(--muted)]">
              <th className="py-1 font-normal">Day</th>
              <th className="py-1 text-right font-normal">Score</th>
              <th className="py-1 text-right font-normal">Rank</th>
            </tr>
          </thead>
          <tbody>
            {mine.map((r) => {
              const rank = rankOf(game.scoring, mine, r);
              return (
                <tr key={r.played_on} className="border-t border-[var(--line)]">
                  <td>
                    <button
                      type="button"
                      onClick={() => onDay(r.played_on)}
                      className="min-h-11 hover:underline"
                    >
                      {formatDay(r.played_on, true)}
                      {r.played_on.slice(0, 4) !== today.slice(0, 4)
                        ? `, ${r.played_on.slice(0, 4)}`
                        : ""}
                    </button>
                  </td>
                  <td className="text-right tabular-nums">
                    {formatScore(game, r.score, r.solved)}
                  </td>
                  <td className="text-right text-[var(--muted)] tabular-nums">
                    {rank ? rankLabel(rank) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
