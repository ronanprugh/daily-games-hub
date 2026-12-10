import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { dayIn, TZ_COOKIE } from "../../lib/day";
import { currentUser } from "../../lib/auth";
import { sql } from "../../lib/db";
import type { EntryRow } from "../../lib/stats";
import { HistoryView } from "../../components/HistoryView";

export const dynamic = "force-dynamic";

export default async function History() {
  const user = await currentUser();
  if (!user) redirect("/login");

  const rows = (await sql()`
    SELECT game_id AS game_slug,
           to_char(date_played, 'YYYY-MM-DD') AS played_on,
           solved,
           points::float8 AS score
      FROM scores
     WHERE player_id = ${user.id}
     ORDER BY date_played DESC
  `) as EntryRow[];

  const today = dayIn((await cookies()).get(TZ_COOKIE)?.value);

  return (
    <main>
      <header className="mb-4 flex items-baseline justify-between gap-3">
        <h1 className="text-2xl font-semibold">History</h1>
        <Link href="/" className="text-sm text-[var(--muted)] hover:underline">
          ← Today
        </Link>
      </header>
      <HistoryView rows={rows} today={today} />
    </main>
  );
}
