import { describe, expect, it } from "vitest";
import { GAMES_BY_SLUG } from "../data/games";
import { buildGrid, copyText, daySummary, formatScore, matchesSearch } from "./format";

const game = (slug: string) => {
  const g = GAMES_BY_SLUG.get(slug);
  if (!g) throw new Error(`no game ${slug}`);
  return g;
};

describe("copyText", () => {
  it("hands back the exact share text that was pasted", () => {
    const raw = "Wordle 1,234 3/6\n\n⬛🟨⬛⬛⬛\n🟩🟩🟩🟩🟩";
    expect(copyText(game("wordle"), { score: 3, solved: true, raw })).toBe(raw);
  });

  it("builds a grid under a typed score when the score fixes its shape", () => {
    expect(copyText(game("wordle"), { score: 4, solved: true, raw: "4/6" })).toBe(
      "Wordle: 4/6\n\n⬜⬜⬜⬜⬜\n⬜⬜⬜⬜⬜\n⬜⬜⬜⬜⬜\n🟩🟩🟩🟩🟩",
    );
  });

  it("writes only the line when no grid follows from the score", () => {
    expect(copyText(game("nyt-mini"), { score: 24, solved: true, raw: null })).toBe(
      "NYT Mini Crossword: 0:24",
    );
    expect(copyText(game("krillion"), { score: 360, solved: true, raw: "360" })).toBe(
      "Krillion: 360/700",
    );
  });
});

describe("buildGrid", () => {
  it("fills a miss with every guess and no winning row", () => {
    expect(buildGrid(game("wordle"), null, false)).toBe(
      Array(6).fill("⬜⬜⬜⬜⬜").join("\n"),
    );
  });

  it("uses each game's own winning row", () => {
    expect(buildGrid(game("worldle"), 1, true)).toBe("🟩🟩🟩🟩🟩🎉");
    expect(buildGrid(game("word500"), 2, true)).toBe("⬜⬜⬜\n5️⃣0️⃣0️⃣");
  });

  it("writes Flagpie's own guess rows", () => {
    expect(buildGrid(game("flagpie"), 3, true)).toBe(
      "Guess 1: ❌\nGuess 2: ❌\nGuess 3: ✅",
    );
    expect(buildGrid(game("flagpie"), null, false)?.split("\n")).toHaveLength(5);
  });

  it("draws Connections' mistakes, then the four groups on a solve", () => {
    expect(buildGrid(game("connections"), 1, true)).toBe(
      "⬜⬜⬜⬜\n🟨🟨🟨🟨\n🟩🟩🟩🟩\n🟦🟦🟦🟦\n🟪🟪🟪🟪",
    );
    expect(buildGrid(game("connections"), null, false)).toBe(
      Array(4).fill("⬜⬜⬜⬜").join("\n"),
    );
  });

  it("puts uncapped guess counts on one line, up to a sensible length", () => {
    expect(buildGrid(game("globle"), 4, true)).toBe("⬜⬜⬜🟩");
    expect(buildGrid(game("contexto"), 78, true)).toBeNull();
    expect(buildGrid(game("globle"), null, false)).toBeNull();
  });

  it("draws nothing for a score it cannot shape", () => {
    expect(buildGrid(game("wordle"), 0, true)).toBeNull();
    expect(buildGrid(game("wordle"), 9, true)).toBeNull();
    expect(buildGrid(game("sedecordle"), 18, true)).toBeNull();
    expect(buildGrid(game("travle"), 2, true)).toBeNull();
    expect(buildGrid(game("maptap"), 868, true)).toBeNull();
  });
});

describe("formatScore", () => {
  it("formats points with their max and unit", () => {
    expect(formatScore(game("farflung"), 180, true)).toBe("180/500 km");
  });

  it("says a miss plainly", () => {
    expect(formatScore(game("wordle"), null, false)).toBe("didn't get it");
  });
});

describe("matchesSearch", () => {
  it("matches any part of the name, ignoring case", () => {
    expect(matchesSearch(game("spelling-bee"), "BEE")).toBe(true);
    expect(matchesSearch(game("spelling-bee"), "spell bee")).toBe(true);
    expect(matchesSearch(game("spelling-bee"), "wordle")).toBe(false);
  });

  it("matches everything on an empty query", () => {
    expect(matchesSearch(game("wordle"), "  ")).toBe(true);
  });
});

describe("daySummary", () => {
  it("lists each game played, one line each, then the day's accuracy", () => {
    expect(
      daySummary(
        [
          { game: game("wordle"), score: 4, solved: true },
          { game: game("connections"), score: 1, solved: true },
          { game: game("nyt-mini"), score: 84, solved: true },
          { game: game("flagle"), score: null, solved: false },
        ],
        71.6,
      ),
    ).toBe(
      "DAILY GAME SUMMARY\nWordle: 4/6\nConnections: 1 mistake\nNYT Mini Crossword: 1:24\nFlagle: didn't get it\nOverall accuracy: 72%",
    );
  });

  it("shows 0%, but leaves the line out when nothing could rank", () => {
    const entries = [{ game: game("wordle"), score: 4, solved: true }];
    expect(daySummary(entries, 0)).toContain("\nOverall accuracy: 0%");
    expect(daySummary(entries, null)).toBe("DAILY GAME SUMMARY\nWordle: 4/6");
  });
});
