import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { GAMES } from "../data/games";
import { statsForGame } from "../lib/stats";
import { GameList, type GameListSection } from "./GameList";

// The rows import server actions; the list's filtering never calls them.
vi.mock("../app/actions", () => ({
  saveEntry: vi.fn(async () => ({})),
  clearEntry: vi.fn(async () => ({})),
}));

const day = "2026-11-29";
const sections: GameListSection[] = [
  {
    key: "all",
    label: "All",
    games: GAMES.map((game) => ({
      game,
      today: null,
      stats: statsForGame(game.slug, [], day),
    })),
  },
];

describe("GameList search", () => {
  it("shows every game with an empty search", () => {
    render(<GameList sections={sections} day={day} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(GAMES.length);
  });

  it("filters as you type, and Escape clears it", () => {
    render(<GameList sections={sections} day={day} />);
    const box = screen.getByLabelText("Search games");
    fireEvent.change(box, { target: { value: "wordle" } });
    const names = screen.getAllByRole("link").map((a) => a.textContent);
    expect(names).toContain("Wordle");
    expect(names.every((n) => n?.toLowerCase().includes("wordle"))).toBe(true);

    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.getAllByRole("listitem")).toHaveLength(GAMES.length);
  });

  it("says so when nothing matches", () => {
    render(<GameList sections={sections} day={day} />);
    fireEvent.change(screen.getByLabelText("Search games"), { target: { value: "zzz" } });
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    expect(screen.getByText(/No games match/)).toBeTruthy();
  });

  it("opens the paste box on focus", () => {
    render(<GameList sections={sections} day={day} />);
    const box = screen.getByLabelText("Score for Wordle");
    expect(box.getAttribute("rows")).toBe("1");
    fireEvent.focus(box);
    expect(box.getAttribute("rows")).toBe("5");
  });

  it("shows favourites on top, once, until a search is typed", () => {
    render(<GameList sections={sections} day={day} favorites={["globle", "wordle"]} />);
    const headings = screen.getAllByRole("heading").map((h) => h.textContent);
    expect(headings[0]).toBe("Favorites");
    const names = screen.getAllByRole("link").map((a) => a.textContent);
    expect(names.slice(0, 2)).toEqual(["Globle", "Wordle"]);
    expect(names.filter((n) => n === "Wordle")).toHaveLength(1);
    expect(screen.getAllByRole("listitem")).toHaveLength(GAMES.length);

    fireEvent.change(screen.getByLabelText("Search games"), { target: { value: "w" } });
    expect(screen.queryByText("Favorites")).toBeNull();
  });

  it("logs an earlier day from a row's button", () => {
    render(<GameList sections={sections} day={day} />);
    const row = screen.getByLabelText("Score for Wordle").closest("li");
    if (!row) throw new Error("no row");
    const toggle = Array.from(row.querySelectorAll("button")).find(
      (b) => b.textContent === "Earlier day",
    );
    if (!toggle) throw new Error("no Earlier day button");
    fireEvent.click(toggle);
    const picker = screen.getByLabelText("Day to log Wordle for") as HTMLInputElement;
    expect(picker.value).toBe("2026-11-28");
    expect(picker.max).toBe(day);
    expect(toggle.textContent).toBe("Today");
    fireEvent.click(toggle);
    expect(screen.queryByLabelText("Day to log Wordle for")).toBeNull();
  });
});
