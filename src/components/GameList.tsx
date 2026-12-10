"use client";

import { useRef, useState } from "react";
import type { Game } from "../data/games";
import type { GameStats } from "../lib/stats";
import { matchesSearch } from "../lib/format";
import { withGame } from "../lib/entry";
import { EntryBox } from "./EntryBox";
import { GameCard, type TodayEntry } from "./GameCard";

export interface GameListSection {
  key: string;
  label: string;
  games: { game: Game; today: TodayEntry | null; stats: GameStats }[];
}

function searched(sections: GameListSection[], query: string): GameListSection[] {
  return sections
    .map((s) => ({ ...s, games: s.games.filter((g) => matchesSearch(g.game, query)) }))
    .filter((s) => s.games.length > 0);
}

/**
 * Favourites first, and moved rather than copied, so no game is listed
 * twice. A search puts every game back in its own section.
 */
function withFavorites(
  sections: GameListSection[],
  favorites: string[],
): GameListSection[] {
  if (favorites.length === 0) return sections;
  const all = sections.flatMap((s) => s.games);
  const picked = favorites.flatMap((slug) => all.filter((g) => g.game.slug === slug));
  const taken = new Set(picked.map((g) => g.game.slug));
  const rest = sections
    .map((s) => ({ ...s, games: s.games.filter((g) => !taken.has(g.game.slug)) }))
    .filter((s) => s.games.length > 0);
  return [{ key: "favorites", label: "Favorites", games: picked }, ...rest].filter(
    (s) => s.games.length > 0,
  );
}

/**
 * The entry box, then the game rows, grouped by section and filtered as the
 * search box is typed in. Tapping a row puts that game's name in the box.
 */
export function GameList({
  sections,
  day,
  favorites = [],
}: {
  sections: GameListSection[];
  day: string;
  /** Slugs, most played first. Shown on top until a search is typed. */
  favorites?: string[];
}) {
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const shown =
    query.trim() === "" ? withFavorites(sections, favorites) : searched(sections, query);

  function pick(game: Game) {
    const next = withGame(draft, game);
    setDraft(next);
    // Focus after the new text lands, with the caret at the end, ready for
    // the score.
    requestAnimationFrame(() => {
      const box = boxRef.current;
      if (!box) return;
      box.focus();
      box.setSelectionRange(next.length, next.length);
    });
  }

  return (
    <>
      <EntryBox today={day} draft={draft} setDraft={setDraft} boxRef={boxRef} />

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
                onPick={pick}
              />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
