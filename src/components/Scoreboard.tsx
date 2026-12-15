import Link from "next/link";
import { GAMES, GAMES_BY_SLUG, type Game } from "../data/games";
import { addDays, formatDay } from "../lib/day";
import { formatAverage, formatScore } from "../lib/format";
import {
  dayStandings,
  gameBoard,
  gameDay,
  gameSummaries,
  BOARD_DECIMALS,
  MIN_PLAYS,
  missValue,
  periodStandings,
  PERIODS,
  rate,
  type BoardRow,
  type Period,
  type Standing,
} from "../lib/scoreboard";
import { DayPicker, GamePicker } from "./BoardControls";

export type BoardView = "day" | "game" | "leaders";

export interface BoardState {
  view: BoardView;
  /** The day shown on the Day tab. */
  day: string;
  /** The game shown on the Game tab. */
  game: string;
  period: Period;
}

const TABS: [BoardView, string][] = [
  ["day", "By day"],
  ["game", "By game"],
  ["leaders", "Leaders"],
];

function href(state: BoardState, change: Partial<BoardState>): string {
  const s = { ...state, ...change };
  const q = new URLSearchParams({
    view: s.view,
    date: s.day,
    game: s.game,
    period: s.period,
  });
  return `/scoreboard?${q.toString()}`;
}

function paramsOf(state: BoardState): Record<string, string> {
  return { view: state.view, date: state.day, game: state.game, period: state.period };
}

const chip = (on: boolean) =>
  `inline-flex min-h-11 items-center rounded border px-3 text-sm ${
    on ? "border-[var(--fg)] bg-[var(--fg)] text-white" : "border-[var(--line)]"
  }`;

/** Medal for the top three, else the number. Ties share. */
function Place({ place }: { place: number | null }) {
  if (place === null) return <span className="text-[var(--muted)]">–</span>;
  const medal = ["🥇", "🥈", "🥉"][place - 1];
  return <span aria-label={`place ${place}`}>{medal ?? place}</span>;
}

function Who({ name, me }: { name: string; me: boolean }) {
  return me ? (
    <span className="font-semibold">
      {name} <span className="text-xs font-normal text-[var(--muted)]">(you)</span>
    </span>
  ) : (
    <span>{name}</span>
  );
}

const th = "py-1 pr-3 text-left text-xs font-medium text-[var(--muted)]";
const td = "py-2 pr-3 align-top";

function StandingsTable({
  rows,
  me,
  caption,
  countLabel,
}: {
  rows: Standing[];
  me: number;
  caption: string;
  countLabel: string;
}) {
  return (
    <table className="w-full text-sm tabular-nums">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="border-b border-[var(--line)]">
          <th className={`${th} w-10`}>#</th>
          <th className={th}>Player</th>
          <th className={`${th} text-right`}>Accuracy</th>
          <th className={`${th} text-right`}>{countLabel}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((s) => (
          <tr key={s.player_id} className="border-b border-[var(--line)]">
            <td className={td}>
              <Place place={s.place} />
            </td>
            <td className={td}>
              <Who name={s.username} me={s.player_id === me} />
            </td>
            <td className={`${td} text-right`}>{Math.round(s.rating)}%</td>
            <td className={`${td} pr-0 text-right text-[var(--muted)]`}>{s.count}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const ACCURACY_NOTE =
  "Accuracy: where each result falls among everyone's results for that game — 100% is the best anyone here has posted, 0% the worst — averaged across the games played, so different games can share one table.";

export function Scoreboard({
  rows,
  me,
  today,
  state,
}: {
  rows: BoardRow[];
  me: number;
  today: string;
  state: BoardState;
}) {
  return (
    <>
      <nav aria-label="Scoreboard view" className="mb-4 flex flex-wrap gap-2">
        {TABS.map(([key, label]) => (
          <Link
            key={key}
            href={href(state, { view: key })}
            aria-current={state.view === key ? "page" : undefined}
            className={chip(state.view === key)}
          >
            {label}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">
          No scores yet. Once anyone saves one, the rankings show up here.
        </p>
      ) : state.view === "day" ? (
        <DayBoard rows={rows} me={me} today={today} state={state} />
      ) : state.view === "game" ? (
        <GameBoardView rows={rows} me={me} today={today} state={state} />
      ) : (
        <LeadersBoard rows={rows} me={me} today={today} state={state} />
      )}
    </>
  );
}

function PeriodChips({ state }: { state: BoardState }) {
  return (
    <nav aria-label="Period" className="mb-4 flex flex-wrap gap-2">
      {PERIODS.map((p) => (
        <Link
          key={p.key}
          href={href(state, { period: p.key })}
          aria-current={state.period === p.key ? "page" : undefined}
          className={chip(state.period === p.key)}
        >
          {p.label}
        </Link>
      ))}
    </nav>
  );
}

function DayBoard({
  rows,
  me,
  today,
  state,
}: {
  rows: BoardRow[];
  me: number;
  today: string;
  state: BoardState;
}) {
  const day = state.day;
  const overall = dayStandings(rate(rows), day);
  const games = GAMES.filter((g) =>
    rows.some((r) => r.game_slug === g.slug && r.played_on === day),
  );
  const mine = overall.find((s) => s.player_id === me);

  return (
    <section aria-label="Day standings">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Link
          href={href(state, { day: addDays(day, -1) })}
          aria-label="Previous day"
          className={chip(false)}
        >
          ←
        </Link>
        <DayPicker params={paramsOf(state)} day={day} today={today} />
        {day < today ? (
          <Link
            href={href(state, { day: addDays(day, 1) })}
            aria-label="Next day"
            className={chip(false)}
          >
            →
          </Link>
        ) : null}
        <h2 className="ml-1 text-base font-semibold">
          {day === today ? "Today" : formatDay(day)}
        </h2>
      </div>

      {overall.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">Nobody saved a score this day.</p>
      ) : (
        <>
          <p className="mb-2 text-sm">
            {mine
              ? `You're ${mine.place === 1 ? "first" : `#${mine.place}`} of ${overall.length}.`
              : `You didn't play this day. ${overall.length} did.`}
          </p>
          <StandingsTable
            rows={overall}
            me={me}
            caption="Overall, this day"
            countLabel="Games"
          />
          <p className="mt-2 mb-6 text-xs text-[var(--muted)]">{ACCURACY_NOTE}</p>

          <h3 className="mb-2 text-xs font-semibold tracking-wide text-[var(--muted)] uppercase">
            Each game
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {games.map((game) => (
              <GameDayCard
                key={game.slug}
                game={game}
                rows={rows}
                me={me}
                state={state}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function GameDayCard({
  game,
  rows,
  me,
  state,
}: {
  game: Game;
  rows: BoardRow[];
  me: number;
  state: BoardState;
}) {
  const results = gameDay(rows, game.slug, state.day);
  return (
    <div className="rounded border border-[var(--line)] p-3">
      <Link
        href={href(state, { view: "game", game: game.slug })}
        className="mb-1 block text-sm font-medium hover:underline"
      >
        {game.name}
      </Link>
      <ol className="text-sm tabular-nums">
        {results.map((r) => (
          <li key={r.player_id} className="flex items-baseline gap-2 py-0.5">
            <span className="w-6 shrink-0">
              <Place place={r.place} />
            </span>
            <span className="flex-1">
              <Who name={r.username} me={r.player_id === me} />
            </span>
            <span>{formatScore(game, r.score, r.solved)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function missNote(game: Game): string {
  const miss = missValue(game.scoring);
  if (miss === null) return "Misses are left out of the average; they show in Solved.";
  return game.scoring.kind === "guesses"
    ? `An X counts as ${miss} in the average.`
    : `A loss counts as ${formatScore(game, miss, true)} in the average.`;
}

function GameBoardView({
  rows,
  me,
  today,
  state,
}: {
  rows: BoardRow[];
  me: number;
  today: string;
  state: BoardState;
}) {
  const played = GAMES.filter((g) => rows.some((r) => r.game_slug === g.slug));
  const game = GAMES_BY_SLUG.get(state.game) ?? played[0];
  if (!game) return null;
  const choices = played.some((g) => g.slug === game.slug) ? played : [game, ...played];
  const lines = gameBoard(rows, game.slug, state.period, today);

  return (
    <section aria-label="Game standings">
      <div className="mb-3">
        <GamePicker
          params={paramsOf({ ...state, game: game.slug })}
          slug={game.slug}
          games={choices.map((g) => ({ slug: g.slug, name: g.name }))}
        />
      </div>
      <PeriodChips state={{ ...state, game: game.slug }} />

      {lines.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">
          Nobody played {game.name} in this period.
        </p>
      ) : (
        <>
          <table className="w-full text-sm tabular-nums">
            <caption className="sr-only">{game.name} standings</caption>
            <thead>
              <tr className="border-b border-[var(--line)]">
                <th className={`${th} w-10`}>#</th>
                <th className={th}>Player</th>
                <th className={`${th} text-right`}>Average</th>
                <th className={`${th} text-right`}>Best</th>
                <th className={`${th} text-right`}>Solved</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.player_id} className="border-b border-[var(--line)]">
                  <td className={td}>
                    <Place place={l.place} />
                  </td>
                  <td className={td}>
                    <Who name={l.username} me={l.player_id === me} />
                  </td>
                  <td className={`${td} text-right`}>
                    {formatAverage(game, l.average, BOARD_DECIMALS)}
                  </td>
                  <td className={`${td} text-right`}>
                    {l.best === null ? "—" : formatScore(game, l.best, true)}
                  </td>
                  <td className={`${td} pr-0 text-right text-[var(--muted)]`}>
                    {l.solves}/{l.plays}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-[var(--muted)]">
            {`Ranked by average. ${missNote(game)} With fewer than ${MIN_PLAYS} plays in the period you're listed, but not placed.`}
          </p>
        </>
      )}
    </section>
  );
}

function LeadersBoard({
  rows,
  me,
  today,
  state,
}: {
  rows: BoardRow[];
  me: number;
  today: string;
  state: BoardState;
}) {
  const overall = periodStandings(rate(rows), state.period, today);
  const games = gameSummaries(rows, state.period, today);

  return (
    <section aria-label="Leaders">
      <PeriodChips state={state} />

      {overall.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">Nobody played in this period.</p>
      ) : (
        <>
          <h2 className="mb-1 text-xs font-semibold tracking-wide text-[var(--muted)] uppercase">
            Best average, all games
          </h2>
          <StandingsTable
            rows={overall}
            me={me}
            caption="Overall standings for the period"
            countLabel="Total games played"
          />
          <p className="mt-2 mb-6 text-xs text-[var(--muted)]">
            {ACCURACY_NOTE} Placed from 3 games played.
          </p>

          <h2 className="mb-1 text-xs font-semibold tracking-wide text-[var(--muted)] uppercase">
            Best average, each game
          </h2>
          <ul aria-label="Each game's leaders" className="grid gap-4 sm:grid-cols-2">
            {games.map((g) => {
              const game = GAMES_BY_SLUG.get(g.slug);
              if (!game) return null;
              return (
                <li key={g.slug} className="rounded border border-[var(--line)] p-3">
                  <div className="mb-1 flex items-baseline justify-between gap-2">
                    <Link
                      href={href(state, { view: "game", game: g.slug })}
                      className="text-sm font-medium hover:underline"
                    >
                      {game.name}
                    </Link>
                    <span className="text-xs whitespace-nowrap text-[var(--muted)] tabular-nums">
                      everyone {formatAverage(game, g.groupAverage, BOARD_DECIMALS)}
                    </span>
                  </div>
                  {g.top.length === 0 ? (
                    <p className="text-sm text-[var(--muted)]">
                      {`Nobody has ${MIN_PLAYS} plays yet.`}
                    </p>
                  ) : (
                    <ol className="text-sm tabular-nums">
                      {g.top.map((l) => (
                        <li
                          key={l.player_id}
                          className="flex items-baseline gap-2 py-0.5"
                        >
                          <span className="w-6 shrink-0">
                            <Place place={l.place} />
                          </span>
                          <span className="min-w-0 flex-1 truncate">
                            <Who name={l.username} me={l.player_id === me} />
                          </span>
                          <span className="whitespace-nowrap">
                            {formatAverage(game, l.average, BOARD_DECIMALS)}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-[var(--muted)]">
            Each game&apos;s top three by average, beside everyone&apos;s average
            together.
          </p>
        </>
      )}
    </section>
  );
}
