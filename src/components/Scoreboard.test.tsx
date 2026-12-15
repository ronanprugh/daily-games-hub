import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type { BoardRow } from "../lib/scoreboard";
import { Scoreboard, type BoardState } from "./Scoreboard";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const today = "2026-12-14";
const ids: Record<string, number> = { ana: 1, ben: 2 };
const row = (
  who: string,
  slug: string,
  played_on: string,
  score: number | null,
  solved = true,
): BoardRow => ({
  player_id: ids[who] as number,
  username: who,
  game_slug: slug,
  played_on,
  solved,
  score,
});

const rows: BoardRow[] = [
  row("ana", "wordle", "2026-12-12", 3),
  row("ana", "wordle", "2026-12-13", 3),
  row("ana", "wordle", today, 3),
  row("ben", "wordle", "2026-12-12", 5),
  row("ben", "wordle", "2026-12-13", 5),
  row("ben", "wordle", today, null, false),
  row("ben", "krillion", today, 500),
];

const state = (change: Partial<BoardState> = {}): BoardState => ({
  view: "day",
  day: today,
  game: "",
  period: "week",
  ...change,
});

describe("Scoreboard", () => {
  it("ranks the day overall and per game, marking you", () => {
    render(<Scoreboard rows={rows} me={1} today={today} state={state()} />);
    expect(screen.getByText("You're first of 2.")).toBeTruthy();
    const overall = screen.getByRole("table", { name: "Overall, this day" });
    const lines = within(overall).getAllByRole("row").slice(1);
    expect(lines[0]?.textContent).toContain("ana");
    expect(lines[0]?.textContent).toContain("(you)");
    expect(screen.getByRole("link", { name: "Wordle" })).toBeTruthy();
    expect(screen.getByText("didn't get it")).toBeTruthy();
  });

  it("says so on a day nobody played", () => {
    render(
      <Scoreboard
        rows={rows}
        me={1}
        today={today}
        state={state({ day: "2026-12-01" })}
      />,
    );
    expect(screen.getByText("Nobody saved a score this day.")).toBeTruthy();
  });

  it("ranks a game by average over the period, misses counted", () => {
    render(
      <Scoreboard
        rows={rows}
        me={2}
        today={today}
        state={state({ view: "game", game: "wordle" })}
      />,
    );
    const table = screen.getByRole("table", { name: "Wordle standings" });
    const lines = within(table).getAllByRole("row").slice(1);
    expect(lines.map((l) => l.textContent)).toEqual([
      expect.stringContaining("3/6"),
      // Ben: 5, 5 and an X counted as 7.
      expect.stringContaining("5.67/6"),
    ]);
    expect(screen.getByText(/An X counts as 7 in the average/)).toBeTruthy();
  });

  it("shows the period's leaders overall and for each game", () => {
    render(
      <Scoreboard rows={rows} me={1} today={today} state={state({ view: "leaders" })} />,
    );
    expect(
      screen.getByRole("table", { name: "Overall standings for the period" }),
    ).toBeTruthy();
    const games = screen.getByRole("list", { name: "Each game's leaders" });
    expect(within(games).getByText("Wordle")).toBeTruthy();
    expect(within(games).getByText("Krillion")).toBeTruthy();
    expect(within(games).getByText(/Nobody has 3 plays yet/)).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Accuracy" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Total games played" })).toBeTruthy();
    const week = screen.getByRole("link", { name: "Week" });
    expect(week.getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "All time" }).getAttribute("href")).toContain(
      "period=all",
    );
  });
});
