import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { EntryRow } from "../lib/stats";
import { HistoryView } from "./HistoryView";

const today = "2026-12-10";
const rows: EntryRow[] = [
  { game_slug: "wordle", played_on: "2026-12-09", score: 3, solved: true },
  { game_slug: "wordle", played_on: "2026-12-08", score: 5, solved: true },
  { game_slug: "wordle", played_on: "2026-12-07", score: 4, solved: true },
  { game_slug: "krillion", played_on: "2026-12-09", score: 360, solved: true },
];

describe("HistoryView", () => {
  it("shades the month and opens a day's scores with their ranks", () => {
    render(<HistoryView rows={rows} today={today} />);
    expect(screen.getByText("December 2026")).toBeTruthy();
    const day = screen.getByLabelText("Wednesday, December 9: 2 games");
    fireEvent.click(day);
    const panel = screen.getByLabelText("Day details");
    expect(within(panel).getByText("Wordle")).toBeTruthy();
    expect(within(panel).getByText("best of 3")).toBeTruthy();
    expect(within(panel).getByText("Krillion")).toBeTruthy();
    expect(within(panel).getByText("only play")).toBeTruthy();
  });

  it("goes from a day's game to that game's history", () => {
    render(<HistoryView rows={rows} today={today} />);
    fireEvent.click(screen.getByLabelText("Tuesday, December 8: 1 game"));
    fireEvent.click(within(screen.getByLabelText("Day details")).getByText("Wordle"));
    expect(
      screen.getByRole("tab", { name: "By game" }).getAttribute("aria-selected"),
    ).toBe("true");
    expect(screen.getByText("Wordle results by guesses")).toBeTruthy();
    expect(screen.getAllByRole("row")).toHaveLength(4);
  });

  it("does not go past this month", () => {
    render(<HistoryView rows={rows} today={today} />);
    expect((screen.getByLabelText("Next month") as HTMLButtonElement).disabled).toBe(
      true,
    );
  });
});
