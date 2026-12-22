import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { dayIn, formatDay, TZ_COOKIE } from "../lib/day";
import { currentUser } from "../lib/auth";
import { sql } from "../lib/db";
import { GAMES } from "../data/games";
import { favoriteSlugs, overallStats, statsForGame, type EntryRow } from "../lib/stats";
import { GameList, type GameListSection } from "../components/GameList";
import { CopySummary } from "../components/CopySummary";
import { PageHeader } from "../components/PageHeader";
import { daySummary } from "../lib/format";
import { dayStandings, rate, type BoardRow } from "../lib/scoreboard";

export const dynamic = "force-dynamic";

const SECTIONS: { key: string; label: string }[] = [
  { key: "nyt", label: "New York Times" },
  { key: "word", label: "Word" },
  { key: "geo", label: "Geography" },
  { key: "trivia", label: "Trivia" },
  { key: "other", label: "Other" },
];

export default async function Hub() {
  const user = await currentUser();
  if (!user) redirect("/login");

  const today = dayIn((await cookies()).get(TZ_COOKIE)?.value);
  const rows = (await sql()`
    SELECT game_id AS game_slug,
           to_char(date_played, 'YYYY-MM-DD') AS played_on,
           solved,
           points::float8 AS score,
           raw
      FROM scores
     WHERE player_id = ${user.id}
     ORDER BY date_played DESC
  `) as (EntryRow & { raw: string | null })[];

  const todayByGame = new Map(
    rows.filter((r) => r.played_on === today).map((r) => [r.game_slug, r]),
  );
  const overall = overallStats(rows, today);
  const playedToday = todayByGame.size;

  const sections: GameListSection[] = SECTIONS.map((section) => ({
    ...section,
    games: GAMES.filter((g) => g.category === section.key)
      .sort((a, b) => b.threadPosts - a.threadPosts)
      .map((game) => {
        const entry = todayByGame.get(game.slug);
        return {
          game,
          today: entry
            ? { score: entry.score, solved: entry.solved, raw: entry.raw }
            : null,
          stats: statsForGame(game.slug, rows, today),
        };
      }),
  })).filter((section) => section.games.length > 0);

  // Accuracy ranks a result among everyone's for that game, every day's, so it
  // needs the group's rows, but only for the games played today.
  const group =
    playedToday === 0
      ? []
      : ((await sql()`
          SELECT s.player_id::int AS player_id,
                 u.username,
                 s.game_id AS game_slug,
                 to_char(s.date_played, 'YYYY-MM-DD') AS played_on,
                 s.solved,
                 s.points::float8 AS score
            FROM scores s
            JOIN users u ON u.id = s.player_id
           WHERE s.game_id = ANY(${[...todayByGame.keys()]})
        `) as BoardRow[]);
  const accuracy =
    dayStandings(rate(group), today).find((s) => s.player_id === Number(user.id))
      ?.rating ?? null;

  // Today's games in the order the list shows them, ready to paste.
  const summary = daySummary(
    sections.flatMap((section) =>
      section.games.flatMap(({ game, today: entry }) =>
        entry ? [{ game, score: entry.score, solved: entry.solved }] : [],
      ),
    ),
    accuracy,
  );

  return (
    <main>
      <PageHeader username={user.username} title="Daily Games" open>
        <p className="text-sm text-[var(--muted)]">
          {formatDay(today)} · {playedToday} of {GAMES.length} done today
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-1">
          <p className="text-sm text-[var(--muted)]">
            Streak {overall.currentStreak} · Longest {overall.longestStreak} · Days{" "}
            {overall.daysActive} · Plays {overall.totalPlays}
          </p>
          {playedToday > 0 ? <CopySummary text={summary} /> : null}
        </div>
      </PageHeader>

      <GameList sections={sections} day={today} favorites={favoriteSlugs(rows, today)} />
    </main>
  );
}
