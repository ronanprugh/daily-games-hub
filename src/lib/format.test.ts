import { describe, expect, it } from "vitest";
import { GAMES_BY_SLUG } from "../data/games";
import { copyText, formatScore, matchesSearch } from "./format";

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

  it("writes a one-line stand-in for a typed score", () => {
    expect(copyText(game("wordle"), { score: 4, solved: true, raw: "4/6" })).toBe(
      "Wordle: 4/6",
    );
    expect(copyText(game("nyt-mini"), { score: 24, solved: true, raw: null })).toBe(
      "NYT Mini Crossword: 0:24",
    );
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
