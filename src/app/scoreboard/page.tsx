import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { dayIn, TZ_COOKIE } from "../../lib/day";
import { currentUser } from "../../lib/auth";
import { sql } from "../../lib/db";
import { GAMES_BY_SLUG } from "../../data/games";
import { isPeriod, type BoardRow } from "../../lib/scoreboard";
import { Scoreboard, type BoardView } from "../../components/Scoreboard";

export const dynamic = "force-dynamic";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ScoreboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await currentUser();
  if (!user) redirect("/login");

  // Everyone's results: the board is the whole group's, not one player's.
  const rows = (await sql()`
    SELECT s.player_id::int AS player_id,
           u.username,
           s.game_id AS game_slug,
           to_char(s.date_played, 'YYYY-MM-DD') AS played_on,
           s.solved,
           s.points::float8 AS score
      FROM scores s
      JOIN users u ON u.id = s.player_id
  `) as BoardRow[];

  const today = dayIn((await cookies()).get(TZ_COOKIE)?.value);
  const params = await searchParams;
  const view = one(params["view"]);
  const date = one(params["date"]);
  const game = one(params["game"]);
  const period = one(params["period"]);

  const state = {
    view: (view === "game" || view === "leaders" ? view : "day") as BoardView,
    day: date && ISO_DAY.test(date) && date <= today ? date : today,
    game: game && GAMES_BY_SLUG.has(game) ? game : "",
    period: isPeriod(period) ? period : "week",
  };

  return (
    <main>
      <header className="mb-4 flex items-baseline justify-between gap-3">
        <h1 className="text-2xl font-semibold">Scoreboard</h1>
        <Link href="/" className="text-sm text-[var(--muted)] hover:underline">
          ← Today
        </Link>
      </header>
      <Scoreboard rows={rows} me={Number(user.id)} today={today} state={state} />
    </main>
  );
}
