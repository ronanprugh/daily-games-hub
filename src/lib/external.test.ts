import { describe, expect, it } from "vitest";
import { GAMES } from "../data/games";
import { safariUrl } from "./external";

const iphone = (os: string) =>
  `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15`;
const url = "https://globle-game.com";

describe("safariUrl", () => {
  it("hands links to Safari from the saved app", () => {
    const nav = { standalone: true, userAgent: iphone("18_6") };
    expect(safariUrl({ url }, nav)).toBe("x-safari-https://globle-game.com");
  });

  it("leaves links alone in a browser tab, on any device", () => {
    expect(
      safariUrl({ url }, { standalone: false, userAgent: iphone("18_6") }),
    ).toBeNull();
    expect(
      safariUrl({ url }, { userAgent: "Mozilla/5.0 (Linux; Android 16)" }),
    ).toBeNull();
  });

  it("leaves links alone before iOS 17, which lacks the scheme", () => {
    const nav = { standalone: true, userAgent: iphone("16_7") };
    expect(safariUrl({ url }, nav)).toBeNull();
  });

  it("covers every game without an app: the scheme only exists for https", () => {
    const nav = { standalone: true, userAgent: iphone("18_6") };
    expect(GAMES.filter((g) => !g.opensApp && safariUrl(g, nav) === null)).toEqual([]);
  });

  it("keeps the plain link for games with an app, so iOS can open it", () => {
    const nav = { standalone: true, userAgent: iphone("18_6") };
    const plain = GAMES.filter((g) => safariUrl(g, nav) === null).map((g) => g.slug);
    expect(plain.sort()).toEqual([
      "connections",
      "contexto",
      "maptap",
      "nyt-midi",
      "nyt-mini",
      "spelling-bee",
      "timeguessr",
      "wordle",
      "worldle",
    ]);
  });
});
