"use client";

import { useRouter } from "next/navigation";

/**
 * The scoreboard's two inputs that aren't links: a day and a game. Each
 * changes one search param and leaves the others as they were, so the page
 * stays a plain server render with its state in the URL.
 */
function useParamPush(params: Record<string, string>) {
  const router = useRouter();
  return (key: string, value: string) => {
    const next = new URLSearchParams({ ...params, [key]: value });
    router.push(`/scoreboard?${next.toString()}`);
  };
}

export function DayPicker({
  params,
  day,
  today,
}: {
  params: Record<string, string>;
  day: string;
  today: string;
}) {
  const push = useParamPush(params);
  return (
    <input
      type="date"
      aria-label="Day"
      value={day}
      max={today}
      onChange={(event) => {
        if (event.target.value) push("date", event.target.value);
      }}
      className="min-h-11 rounded-full border border-[var(--line)] bg-[var(--card)] px-3 text-sm"
    />
  );
}

export function GamePicker({
  params,
  slug,
  games,
}: {
  params: Record<string, string>;
  slug: string;
  games: { slug: string; name: string }[];
}) {
  const push = useParamPush(params);
  return (
    <select
      aria-label="Game"
      value={slug}
      onChange={(event) => push("game", event.target.value)}
      className="min-h-11 rounded-full border border-[var(--line)] bg-[var(--card)] px-3 text-sm"
    >
      {games.map((g) => (
        <option key={g.slug} value={g.slug}>
          {g.name}
        </option>
      ))}
    </select>
  );
}
