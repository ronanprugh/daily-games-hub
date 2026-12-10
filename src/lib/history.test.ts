import { describe, expect, it } from "vitest";
import { GAMES_BY_SLUG } from "../data/games";
import type { EntryRow } from "./stats";
import {
  addMonths,
  dayCounts,
  distribution,
  median,
  monthWeeks,
  rankLabel,
  rankOf,
  shadeLevel,
} from "./history";

const scoring = (slug: string) => {
  const g = GAMES_BY_SLUG.get(slug);
  if (!g) throw new Error(`no game ${slug}`);
  return g.scoring;
};

const row = (game_slug: string, played_on: string, score: number | null, solved = true) =>
  ({ game_slug, played_on, score, solved }) satisfies EntryRow;

describe("calendar", () => {
  it("counts games per day", () => {
    const counts = dayCounts([
      row("wordle", "2026-12-01", 3),
      row("krillion", "2026-12-01", 300),
      row("wordle", "2026-12-02", 4),
    ]);
    expect(counts.get("2026-12-01")).toBe(2);
    expect(counts.get("2026-12-02")).toBe(1);
  });

  it("shades darker for more games, against the busiest day", () => {
    expect(shadeLevel(0, 8)).toBe(0);
    expect(shadeLevel(1, 8)).toBe(1);
    expect(shadeLevel(4, 8)).toBe(2);
    expect(shadeLevel(6, 8)).toBe(3);
    expect(shadeLevel(8, 8)).toBe(4);
  });

  it("lays a month out in Sunday-first weeks", () => {
    // December 2026 starts on a Tuesday and has 31 days.
    const weeks = monthWeeks(2026, 12);
    expect(weeks[0]).toEqual([
      null,
      null,
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
    ]);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it("moves across a year boundary", () => {
    expect(addMonths({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
    expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
  });
});

describe("rankOf", () => {
  const wordles = [
    { score: 3, solved: true },
    { score: 4, solved: true },
    { score: 4, solved: true },
    { score: 6, solved: true },
    { score: null, solved: false },
  ];

  it("ranks fewer guesses higher, ties sharing a place", () => {
    expect(rankOf(scoring("wordle"), wordles, { score: 3, solved: true })).toEqual({
      place: 1,
      of: 5,
    });
    expect(rankOf(scoring("wordle"), wordles, { score: 4, solved: true })).toEqual({
      place: 2,
      of: 5,
    });
    expect(rankOf(scoring("wordle"), wordles, { score: 6, solved: true })).toEqual({
      place: 4,
      of: 5,
    });
  });

  it("puts a miss below every solve", () => {
    expect(rankOf(scoring("wordle"), wordles, { score: null, solved: false })).toEqual({
      place: 5,
      of: 5,
    });
  });

  it("ranks more points higher, and GeoDraft's fewer", () => {
    const k = [
      { score: 300, solved: true },
      { score: 500, solved: true },
    ];
    expect(rankOf(scoring("krillion"), k, { score: 500, solved: true })?.place).toBe(1);
    expect(
      rankOf(scoring("planetle-geodraft"), k, { score: 300, solved: true })?.place,
    ).toBe(1);
  });

  it("reads plainly", () => {
    expect(rankLabel({ place: 1, of: 1 })).toBe("only play");
    expect(rankLabel({ place: 1, of: 9 })).toBe("best of 9");
    expect(rankLabel({ place: 3, of: 9 })).toBe("#3 of 9");
  });
});

describe("median", () => {
  it("takes the middle, or the mean of the two middles", () => {
    expect(median([])).toBeNull();
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});

describe("distribution", () => {
  it("buckets guesses 1 to max, empty ones kept, then misses", () => {
    const rows = [
      row("wordle", "2026-12-01", 3),
      row("wordle", "2026-12-02", 3),
      row("wordle", "2026-12-03", 5),
      row("wordle", "2026-12-04", null, false),
    ];
    expect(distribution("wordle", rows)).toEqual([
      { label: "1", count: 0 },
      { label: "2", count: 0 },
      { label: "3", count: 2 },
      { label: "4", count: 0 },
      { label: "5", count: 1 },
      { label: "6", count: 0 },
      { label: "X", count: 1 },
    ]);
  });

  it("buckets Connections by mistakes, 0 to 3", () => {
    const labels = distribution("connections", [])?.map((b) => b.label);
    expect(labels).toEqual(["0", "1", "2", "3", "X"]);
  });

  it("runs over-par games from par to the worst seen", () => {
    const labels = distribution("travle", [row("travle", "2026-12-01", 2)])?.map(
      (b) => b.label,
    );
    expect(labels).toEqual(["par", "+1", "+2", "miss"]);
  });

  it("has none for clocks and points", () => {
    expect(distribution("nyt-mini", [])).toBeNull();
    expect(distribution("krillion", [])).toBeNull();
  });
});
