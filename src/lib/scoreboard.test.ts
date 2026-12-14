import { describe, expect, it } from "vitest";
import { GAMES_BY_SLUG } from "../data/games";
import {
  averageOf,
  dayStandings,
  gameBoard,
  gameDay,
  gameSummaries,
  missValue,
  periodStandings,
  periodStart,
  rate,
  standings,
  type BoardRow,
} from "./scoreboard";

const today = "2026-12-14";
const PLAYERS: Record<string, number> = { ana: 1, ben: 2, cal: 3 };

function row(
  who: string,
  slug: string,
  played_on: string,
  score: number | null,
  solved = true,
): BoardRow {
  return {
    player_id: PLAYERS[who] as number,
    username: who,
    game_slug: slug,
    played_on,
    solved,
    score,
  };
}

const game = (slug: string) => {
  const g = GAMES_BY_SLUG.get(slug);
  if (!g) throw new Error(`no game ${slug}`);
  return g;
};

describe("periods", () => {
  it("ends today and counts today in", () => {
    expect(periodStart("week", today)).toBe("2026-12-08");
    expect(periodStart("month", today)).toBe("2026-11-15");
    expect(periodStart("all", today)).toBeNull();
  });
});

describe("rate", () => {
  it("rates by the game's own direction, 0 to 100", () => {
    const rated = rate([
      row("ana", "wordle", today, 3),
      row("ben", "wordle", today, 5),
      row("cal", "wordle", today, null, false),
      // Krillion is higher-is-better.
      row("ana", "krillion", today, 200),
      row("ben", "krillion", today, 600),
    ]);
    expect(rated.map((r) => r.rating)).toEqual([100, 50, 0, 0, 100]);
  });

  it("gives ties the same rating", () => {
    const rated = rate([
      row("ana", "wordle", today, 4),
      row("ben", "wordle", today, 4),
      row("cal", "wordle", today, 6),
    ]);
    expect(rated.map((r) => r.rating)).toEqual([75, 75, 0]);
  });

  it("rates a game's only result 50", () => {
    expect(rate([row("ana", "wordle", today, 2)])[0]?.rating).toBe(50);
  });

  it("leaves a solve with no number unrated", () => {
    expect(rate([row("ana", "wordle", today, null)])[0]?.rating).toBeNull();
  });
});

describe("dayStandings", () => {
  it("ranks the day by average rating, across games", () => {
    const rated = rate([
      row("ana", "wordle", today, 3),
      row("ben", "wordle", today, 5),
      row("ben", "krillion", today, 600),
      row("cal", "krillion", today, 200),
    ]);
    const day = dayStandings(rated, today);
    expect(day.map((s) => [s.username, s.place, s.count])).toEqual([
      ["ana", 1, 1],
      ["ben", 2, 2],
      ["cal", 3, 1],
    ]);
  });
});

describe("periodStandings", () => {
  it("places only players with three rated results in the window", () => {
    const rows = [
      row("ana", "wordle", "2026-12-14", 3),
      row("ana", "wordle", "2026-12-13", 3),
      row("ana", "wordle", "2026-12-12", 3),
      row("ben", "wordle", "2026-12-14", 2),
      row("ben", "wordle", "2026-12-13", 2),
      // Outside the week.
      row("ben", "wordle", "2026-12-01", 2),
    ];
    const week = periodStandings(rate(rows), "week", today);
    expect(week.map((s) => [s.username, s.place])).toEqual([
      ["ana", 1],
      ["ben", null],
    ]);
    const all = periodStandings(rate(rows), "all", today);
    expect(all.map((s) => [s.username, s.place])).toEqual([
      ["ben", 1],
      ["ana", 2],
    ]);
  });

  it("shares a place on a tie", () => {
    const s = standings(
      rate([row("ana", "wordle", today, 3), row("ben", "wordle", today, 3)]),
    );
    expect(s.map((x) => x.place)).toEqual([1, 1]);
  });
});

describe("gameDay", () => {
  it("ranks one game's day, misses last", () => {
    const day = gameDay(
      [
        row("ana", "nyt-mini", today, 95),
        row("ben", "nyt-mini", today, 40),
        row("cal", "nyt-mini", today, null, false),
        row("cal", "nyt-mini", "2026-12-13", 10),
      ],
      "nyt-mini",
      today,
    );
    expect(day.map((d) => [d.username, d.place])).toEqual([
      ["ben", 1],
      ["ana", 2],
      ["cal", 3],
    ]);
  });
});

describe("averages", () => {
  it("counts a failed Wordle as 7 and a lost Connections as 4", () => {
    expect(missValue(game("wordle").scoring)).toBe(7);
    expect(missValue(game("connections").scoring)).toBe(4);
    expect(missValue(game("globle").scoring)).toBeNull();
    expect(missValue(game("nyt-mini").scoring)).toBeNull();
    expect(
      averageOf(game("wordle"), [
        { solved: true, score: 3 },
        { solved: false, score: null },
      ]),
    ).toBe(5);
  });

  it("leaves misses out where there is no fair number for one", () => {
    expect(
      averageOf(game("globle"), [
        { solved: true, score: 4 },
        { solved: false, score: null },
      ]),
    ).toBe(4);
  });
});

describe("gameBoard", () => {
  const rows = [
    ...[3, 4, 5].map((s, i) => row("ana", "wordle", `2026-12-1${i + 2}`, s)),
    ...[2, 2].map((s, i) => row("ben", "wordle", `2026-12-1${i + 2}`, s)),
    row("ben", "wordle", "2026-12-14", null, false),
    row("cal", "wordle", today, 1),
  ];

  it("ranks by average, misses counted, with fewer than three plays unplaced", () => {
    // Ben's X counts as 7: (2 + 2 + 7) / 3 still beats Ana's 4.
    const board = gameBoard(rows, "wordle", "week", today);
    expect(board.map((l) => [l.username, l.place, l.average, l.best])).toEqual([
      ["ben", 1, 11 / 3, 2],
      ["ana", 2, 4, 3],
      ["cal", null, 1, 1],
    ]);
  });

  it("ranks higher-is-better games the other way", () => {
    const k = [
      ...[100, 200, 300].map((s, i) => row("ana", "krillion", `2026-12-1${i + 2}`, s)),
      ...[500, 600, 700].map((s, i) => row("ben", "krillion", `2026-12-1${i + 2}`, s)),
    ];
    expect(gameBoard(k, "krillion", "week", today).map((l) => l.username)).toEqual([
      "ben",
      "ana",
    ]);
  });
});

describe("gameSummaries", () => {
  it("gives each game's leaders and the group's average, busiest game first", () => {
    const rows = [
      ...[3, 3, 3].map((s, i) => row("ana", "wordle", `2026-12-1${i + 2}`, s)),
      ...[5, 5, 5].map((s, i) => row("ben", "wordle", `2026-12-1${i + 2}`, s)),
      row("ana", "krillion", today, 300),
    ];
    const sums = gameSummaries(rows, "week", today);
    expect(sums.map((s) => s.slug)).toEqual(["wordle", "krillion"]);
    expect(sums[0]?.groupAverage).toBe(4);
    expect(sums[0]?.top.map((l) => l.username)).toEqual(["ana", "ben"]);
    expect(sums[1]?.top).toEqual([]);
  });
});
