import { describe, expect, it } from "vitest";
import { readEntry, shareDay, typedGame } from "./entry";

const today = "2026-12-10";

const read = (text: string) => {
  const r = readEntry(text, today);
  if ("error" in r) throw new Error(r.error);
  return r;
};

describe("the day a share carries", () => {
  // One line per date shape seen in a real share.
  const cases: [slug: string, text: string, day: string][] = [
    ["wordle", "Wordle 1,987 4/6*\n\n🟩🟩🟩🟩🟩", "2026-11-27"],
    [
      "contexto",
      "I played contexto.me 11/28/2026 and got it in 78 guesses.",
      "2026-11-28",
    ],
    ["globle", "🌎 Nov 18, 2026 🌍\n⬜🟩 = 9\n#globle", "2026-11-18"],
    ["flagle", "#Flagle #1733 (20.11.2026) 2/6\n🟩🟩🟩", "2026-11-20"],
    ["worldle", "#Worldle #1764 (20.11.2026) 3/6 (100%)", "2026-11-20"],
    [
      "word500",
      "Word500, Standard, 13-NOV-2026\nNo hints used, score = 7/8",
      "2026-11-13",
    ],
    ["planetle-geogrid", "Planetle · GeoGrid · 2026-11-26\n⏱️ 6:41", "2026-11-26"],
    [
      "nyt-mini",
      "https://www.nytimes.com/shared/v2/mini-xwd.html?d=2026-12-01&t=37",
      "2026-12-01",
    ],
    [
      "tightrope",
      "Tightrope | Britannica\n\nNov. 28, 2026 \n✅\n\nMy Score: 1820",
      "2026-11-28",
    ],
    ["flagpie", "Flagpie (3 Dec 2026)\nSolved in 3/5 guesses ✅", "2026-12-03"],
    [
      "factmap",
      "FactMap · Dec 3, 2026 🌍\n🟡 712\n3,975 / 5,000 · Navigator",
      "2026-12-03",
    ],
    [
      "dailygeo-countries",
      "DailyGeo Countries - 𝟓 tries ⭐ - Top 74% 📊\n🟩🟩🟩\nhttps://dailygeo.live/en/mode/countries?s=countries-20261208-5",
      "2026-12-08",
    ],
    [
      "paint-swirl",
      "PaintSwirl #12 — 248/300 · Top 47%\n🔥 95   🟨 56   🔥 97",
      "2026-12-08",
    ],
    ["maptap", "www.maptap.gg October 7\n100🎯\nFinal score: 940", "2026-10-07"],
  ];

  it.each(cases)("%s", (slug, text, day) => {
    expect(shareDay(slug, text, today)).toBe(day);
    const r = read(text);
    expect(r.slug).toBe(slug);
    expect(r.day).toBe(day);
    expect(r.dayFrom).toBe("share");
  });

  it("puts a yearless MapTap date in the latest year it has happened", () => {
    expect(shareDay("maptap", "www.maptap.gg December 12\nFinal score: 1", today)).toBe(
      "2025-12-12",
    );
  });

  it("falls back to today for a share with no date", () => {
    const r = read("Krillion #121 🦐\n360\n\n🐟🦑🦑🐟🦑🦑🦑");
    expect(r).toMatchObject({ slug: "krillion", day: today, dayFrom: "today" });
    expect(r.result).toEqual({ score: 360, solved: true });
  });
});

describe("a typed score", () => {
  it("starts with the game's name and is today", () => {
    expect(read("Wordle 4/6")).toEqual({
      slug: "wordle",
      day: today,
      result: { score: 4, solved: true },
      dayFrom: "today",
    });
  });

  it("takes a day at either end", () => {
    expect(read("wordle 4/6 yesterday").day).toBe("2026-12-09");
    expect(read("Wordle 4/6 Dec 3").day).toBe("2026-12-03");
    expect(read("Wordle 4/6 2026-12-01").day).toBe("2026-12-01");
    expect(read("Wordle yesterday 4/6").day).toBe("2026-12-09");
  });

  it("does not read a Wordle score as a date", () => {
    expect(read("Wordle 4/6")).toMatchObject({ day: today, result: { score: 4 } });
  });

  it("knows short and accent-free names", () => {
    expect(read("mini 0:24").slug).toBe("nyt-mini");
    expect(read("NYT Mini Crossword 0:24").slug).toBe("nyt-mini");
    expect(read("bee 130").slug).toBe("spelling-bee");
    expect(read("la palabra del dia 3/6").slug).toBe("la-palabra-del-dia");
    expect(read("geogrid 6:41").slug).toBe("planetle-geogrid");
  });

  it("keeps similar names apart", () => {
    expect(read("Worldle 3/6").slug).toBe("worldle");
    expect(read("Flagpie 3/5").slug).toBe("flagpie");
    expect(read("Flagle 3/6").slug).toBe("flagle");
  });

  it("keeps a typed day even where the game's share parser also matches", () => {
    // GeoGrid's share parser reads "geogrid 6:41" too, and would drop the day.
    expect(read("geogrid 6:41 yesterday")).toMatchObject({
      slug: "planetle-geogrid",
      day: "2026-12-09",
      result: { score: 401 },
    });
  });

  it("reads the hub's own copied text back", () => {
    expect(read("Wordle: 4/6\n\n⬜⬜⬜⬜⬜\n🟩🟩🟩🟩🟩")).toMatchObject({
      slug: "wordle",
      result: { score: 4, solved: true },
    });
  });

  it("records a miss", () => {
    expect(read("Wordle X").result).toEqual({ score: null, solved: false });
  });
});

describe("what the box says when it can't save", () => {
  const error = (text: string) => {
    const r = readEntry(text, today);
    return "error" in r ? r.error : null;
  };

  it("asks for something when empty", () => {
    expect(error("   ")).toMatch(/Paste a game's share/);
  });

  it("asks for a game's name when it can't tell", () => {
    expect(error("4/6")).toMatch(/Couldn't tell which game/);
  });

  it("asks for a score after a bare name, with an example", () => {
    expect(error("Wordle")).toBe("Add a score for Wordle. Type it like “Wordle 4/6”.");
  });

  it("says which score it couldn't read", () => {
    expect(error("Wordle great")).toMatch(/Couldn't read “great” as a Wordle score/);
  });
});

describe("typedGame", () => {
  it("prefers the longest name", () => {
    expect(typedGame("nyt mini crossword 0:24")).toEqual({
      slug: "nyt-mini",
      rest: "0:24",
    });
  });

  it("needs a whole word, not a prefix of one", () => {
    expect(typedGame("Wordles 4/6")).toBeNull();
  });
});

describe("Trackle", () => {
  it("takes a typed Chicago score", () => {
    expect(read("Trackle Chicago 387")).toMatchObject({
      slug: "trackle-chicago",
      result: { score: 387, solved: true },
    });
  });

  it("refuses another city's share rather than saving its puzzle number", () => {
    const text = "Trackle 058 · NYC Subway 🗽\n387/500\n🟩🟨🟩🟧🟩";
    expect(readEntry(text, today)).toHaveProperty("error");
  });
});

describe("WhichWay", () => {
  it("takes a typed score, with the name as one word or two", () => {
    for (const text of ["WhichWay 850", "which way 850"]) {
      expect(read(text)).toMatchObject({ slug: "which-way", result: { score: 850 } });
    }
  });

  it("logs a share as today, because its date runs behind in the Americas", () => {
    const text =
      "🧭 #WhichWay Dec 08 : 850\n🟢🟢🟢🟢🟢🟡🟡🟡🟡🟡\nPlay at https://whichway.is";
    expect(read(text)).toMatchObject({
      slug: "which-way",
      day: today,
      dayFrom: "today",
      result: { score: 850 },
    });
  });
});
