/**
 * The one entry box: which game, which day and what score, all read from
 * the text alone.
 *
 * A pasted share names its own game, and most carry their own date ("Flagpie
 * (3 Dec 2026)", "d=2026-12-01", "#Worldle #1764 (20.11.2026)"). A typed
 * score has neither, so it starts with the game's name — "Wordle 4/6" — and
 * may end with a day: "yesterday", "Dec 3" or "2026-12-03". Anything without
 * a day is today.
 *
 * Pure: no database, no `next/*`, so the box can preview what it is about to
 * save while the server saves exactly the same reading.
 */

import { GAMES, GAMES_BY_SLUG, type Game } from "../data/games";
import { addDays } from "./day";
import { typedHint } from "./format";
import { detectGame, parseEntry, type ParsedResult } from "./share";

export interface Reading {
  slug: string;
  day: string;
  result: ParsedResult;
  /** Where the day came from, so the box can say why it picked it. */
  dayFrom: "share" | "typed" | "today";
}

const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

/** Month number from "Dec", "dec.", "December" or "SEPT", else null. */
function month(word: string): number | null {
  const w = word.toLowerCase().replace(/\.$/, "");
  const key = w === "sept" ? "sept" : w.slice(0, 3);
  const n = MONTHS[key];
  if (n === undefined) return null;
  // "Decimal" is not December: the word must be the month's own name.
  const full = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" })
    .format(new Date(Date.UTC(2000, n - 1, 1)))
    .toLowerCase();
  return full.startsWith(w) || w === "sept" ? n : null;
}

/** `YYYY-MM-DD` when y/m/d is a real calendar date, else null. */
function ymd(y: number, m: number, d: number): string | null {
  const day = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && addDays(day, 0) === day ? day : null;
}

/** A month and day with no year: the latest such date that is not after today. */
function latest(m: number, d: number, today: string): string | null {
  const year = Number(today.slice(0, 4));
  const thisYear = ymd(year, m, d);
  if (thisYear && thisYear <= today) return thisYear;
  return ymd(year - 1, m, d);
}

/** Wordle #0 was 2021-06-19; every number since is one day. */
const WORDLE_EPOCH = "2021-06-19";

/**
 * The day a share was played, read from the share itself, or null when it
 * carries none (Krillion, Poople, Travle and others print only a puzzle
 * number). Only shapes seen in real shares are read.
 */
export function shareDay(slug: string, text: string, today: string): string | null {
  if (slug === "wordle") {
    const n = /\bWordle\s+([\d,]+)\s/i.exec(text)?.[1];
    return n ? addDays(WORDLE_EPOCH, Number(n.replace(/,/g, ""))) : null;
  }

  // 2026-12-01, alone (Planetle) or in a link (?d=2026-12-01).
  let m = /\b(20\d\d)-(\d\d)-(\d\d)\b/.exec(text);
  if (m) return ymd(Number(m[1]), Number(m[2]), Number(m[3]));

  // 20.11.2026 (Flagle, Worldle): day first.
  m = /\b(\d{1,2})\.(\d{1,2})\.(20\d\d)\b/.exec(text);
  if (m) return ymd(Number(m[3]), Number(m[2]), Number(m[1]));

  // 11/28/2026 (Contexto): month first.
  m = /\b(\d{1,2})\/(\d{1,2})\/(20\d\d)\b/.exec(text);
  if (m) return ymd(Number(m[3]), Number(m[1]), Number(m[2]));

  // 13-NOV-2026 (Word500).
  m = /\b(\d{1,2})-([A-Za-z]{3,4})-(20\d\d)\b/.exec(text);
  if (m) {
    const mo = month(m[2] ?? "");
    if (mo) return ymd(Number(m[3]), mo, Number(m[1]));
  }

  // Nov 18, 2026 / Nov. 28, 2026 / Dec 3, 2026 (Globle, Tightrope, FactMap).
  m = /\b([A-Za-z]{3,9}\.?)\s+(\d{1,2}),?\s+(20\d\d)\b/.exec(text);
  if (m) {
    const mo = month(m[1] ?? "");
    if (mo) return ymd(Number(m[3]), mo, Number(m[2]));
  }

  // 3 Dec 2026 (Flagpie).
  m = /\b(\d{1,2})\s+([A-Za-z]{3,9}\.?)\s+(20\d\d)\b/.exec(text);
  if (m) {
    const mo = month(m[2] ?? "");
    if (mo) return ymd(Number(m[3]), mo, Number(m[1]));
  }

  // "www.maptap.gg October 7": no year, so the latest October 7 so far.
  // Read for MapTap only — elsewhere "May 5" is as likely to be prose.
  if (slug === "maptap") {
    m = /maptap(?:\.gg>?)?[ \t]+([A-Za-z]{3,9})[ \t]+(\d{1,2})\b/i.exec(text);
    const mo = month(m?.[1] ?? "");
    if (m && mo) return latest(mo, Number(m[2]), today);
  }
  return null;
}

/** Lower case, accents off, dashes and colons as spaces: how names compare. */
function fold(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[—–:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Every way a game can be named at the start of a typed score: its name, its
 * slug, and the name without a "NYT" or "Planetle —" prefix or a "Crossword"
 * suffix, so "mini 0:24" and "geogrid 6:41" work.
 */
function namesFor(game: Game): string[] {
  const name = fold(game.name);
  const out = new Set([name, fold(game.slug.replace(/-/g, " "))]);
  const bare = name
    .replace(/^nyt /, "")
    .replace(/^planetle /, "")
    .replace(/ crossword$/, "");
  out.add(bare);
  if (game.slug === "spelling-bee") out.add("bee");
  return [...out].filter(Boolean);
}

/** Longest names first, so "nyt mini crossword" wins over "nyt mini". */
const NAMES: { name: string; slug: string }[] = GAMES.flatMap((game) =>
  namesFor(game).map((name) => ({ name, slug: game.slug })),
).sort((a, b) => b.name.length - a.name.length);

/**
 * The game a typed line starts with, and what follows it. Null when it starts
 * with no game's name.
 */
export function typedGame(line: string): { slug: string; rest: string } | null {
  const folded = fold(line);
  for (const { name, slug } of NAMES) {
    if (folded === name || folded.startsWith(`${name} `)) {
      // Cut the name off the original, leaving the rest as typed: "0:24"
      // must keep its colon. The shortest prefix that folds to the name is it.
      const text = line.trim();
      for (let i = 1; i <= text.length; i++) {
        if (fold(text.slice(0, i)) === name) {
          return {
            slug,
            rest: text
              .slice(i)
              .replace(/^[\s:—–-]+/, "")
              .trim(),
          };
        }
      }
      return { slug, rest: "" };
    }
  }
  return null;
}

/**
 * A typed day at either end of the score: "today", "yesterday", "Dec 3",
 * "December 3" or "2026-12-03". Numeric "12/3" is not read: "4/6" is a
 * Wordle score, not April 6.
 */
function typedDay(rest: string, today: string): { day: string | null; score: string } {
  const forms: { re: RegExp; read: (m: RegExpExecArray) => string | null }[] = [
    { re: /\btoday\b/i, read: () => today },
    { re: /\byesterday\b/i, read: () => addDays(today, -1) },
    {
      re: /\b(20\d\d)-(\d\d)-(\d\d)\b/,
      read: (m) => ymd(Number(m[1]), Number(m[2]), Number(m[3])),
    },
    {
      re: /\b([A-Za-z]{3,9}\.?)\s+(\d{1,2})(?:,?\s+(20\d\d))?\b/,
      read: (m) => {
        const mo = month(m[1] ?? "");
        if (!mo) return null;
        return m[3]
          ? ymd(Number(m[3]), mo, Number(m[2]))
          : latest(mo, Number(m[2]), today);
      },
    },
  ];
  for (const { re, read } of forms) {
    const m = re.exec(rest);
    if (!m) continue;
    const before = rest.slice(0, m.index).trim();
    const after = rest.slice(m.index + m[0].length).trim();
    // Only at an end: a day in the middle of the score is not a day.
    if (before !== "" && after !== "") continue;
    const day = read(m);
    if (day) return { day, score: (before || after).trim() };
  }
  return { day: null, score: rest.trim() };
}

export const EMPTY_ENTRY =
  "Paste a game's share, or type its name and score, like “Wordle 4/6”.";

/** A typed line read as game, day and score. */
function readTyped(
  named: { slug: string; rest: string },
  today: string,
): Reading | { error: string } {
  const { day, score } = typedDay(named.rest, today);
  const outcome = parseEntry(named.slug, score);
  if ("error" in outcome) {
    const game = GAMES_BY_SLUG.get(named.slug);
    const name = game?.name ?? named.slug;
    const hint = game ? ` Type it like “${name} ${typedHint(game)}”.` : "";
    return {
      error: `${score === "" ? `Add a score for ${name}.` : `Couldn't read “${score}” as a ${name} score.`}${hint}`,
    };
  }
  return {
    slug: named.slug,
    day: day ?? today,
    result: outcome.result,
    dayFrom: day ? "typed" : "today",
  };
}

/**
 * Reads the box. A single line starting with a game's name is a typed score;
 * otherwise a share is recognised by its own format; failing both, the first
 * line must still start with a game's name. Errors say what to fix.
 */
export function readEntry(text: string, today: string): Reading | { error: string } {
  const raw = text.replace(/\r\n?/g, "\n").trim();
  if (raw === "") return { error: EMPTY_ENTRY };

  const firstLine = raw.split("\n")[0] ?? "";
  const named = typedGame(firstLine);
  // Typed first: "geogrid 6:41 yesterday" also fits GeoGrid's share parser,
  // which would lose the "yesterday". A share that merely starts with its
  // name ("Wordle 1,987 4/6") fails as typed and falls through.
  if (named && !raw.includes("\n")) {
    const typed = readTyped(named, today);
    if (!("error" in typed)) return typed;
  }

  const shared = detectGame(raw);
  if (shared) {
    const outcome = parseEntry(shared, raw);
    if ("error" in outcome) return outcome;
    const day = shareDay(shared, raw, today);
    return {
      slug: shared,
      day: day ?? today,
      result: outcome.result,
      dayFrom: day ? "share" : "today",
    };
  }

  if (!named) {
    return {
      error:
        "Couldn't tell which game that is. Paste the game's own share, or start with its name — tap a game below.",
    };
  }
  return readTyped(named, today);
}

/**
 * The box's text after a game is tapped in the list: that game's name in
 * front of whatever typed score is there, replacing any name already there.
 * A pasted share names its own game, so tapping one starts afresh.
 */
export function withGame(draft: string, game: Game): string {
  const text = draft.trim();
  if (text === "" || (text.includes("\n") && detectGame(text))) return `${game.name} `;
  if (!text.includes("\n")) {
    const named = typedGame(text);
    if (named) return named.rest ? `${game.name} ${named.rest}` : `${game.name} `;
    if (detectGame(text)) return `${game.name} `;
  }
  return `${game.name} ${text}`;
}
