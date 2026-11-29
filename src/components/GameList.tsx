"use client";

import { useState } from "react";
import type { Game } from "../data/games";
import type { GameStats } from "../lib/stats";
import { matchesSearch } from "../lib/format";
import { GameCard, type TodayEntry } from "./GameCard";

export interface GameListSection {
  key: string;
  label: string;
  games: { game: Game; today: TodayEntry | null; stats: GameStats }[];
}

/** The game rows, grouped by section, filtered as the search box is typed in. */
export function GameList({
  sections,
  day,
}: {
  sections: GameListSection[];
  day: string;
}) {
  const [query, setQuery] = useState("");
  const shown = sections
    .map((s) => ({ ...s, games: s.games.filter((g) => matchesSearch(g.game, query)) }))
    .filter((s) => s.games.length > 0);

  return (
    <>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setQuery("");
        }}
        placeholder="Search games"
        aria-label="Search games"
        className="mb-4 w-full rounded border border-[var(--line)] bg-white px-3 py-1.5 text-sm"
      />

      {shown.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">No games match “{query.trim()}”.</p>
      ) : null}

      {shown.map((section) => (
        <section key={section.key} className="mb-5">
          <h2 className="mb-1 text-xs font-semibold tracking-wide text-[var(--muted)] uppercase">
            {section.label}
          </h2>
          <ul>
            {section.games.map(({ game, today, stats }) => (
              <GameCard
                key={game.slug}
                game={game}
                day={day}
                today={today}
                stats={stats}
              />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
