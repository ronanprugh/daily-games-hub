import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { GAMES } from "../data/games";
import { statsForGame } from "../lib/stats";
import { GameList, type GameListSection } from "./GameList";

// The box and rows import server actions; these tests never submit.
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

/** The game names, in order, as the rows show them. */
const rowNames = () =>
  screen
    .getAllByRole("listitem")
    .map((li) => li.querySelector("a span")?.firstChild?.textContent?.trim() ?? "");

describe("GameList search", () => {
  it("shows every game with an empty search", () => {
    render(<GameList sections={sections} day={day} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(GAMES.length);
  });

  it("filters as you type, and Escape clears it", () => {
    render(<GameList sections={sections} day={day} />);
    const box = screen.getByLabelText("Search games");
    fireEvent.change(box, { target: { value: "wordle" } });
    const names = rowNames();
    expect(names).toContain("Wordle");
    expect(names.every((n) => n.toLowerCase().includes("wordle"))).toBe(true);

    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.getAllByRole("listitem")).toHaveLength(GAMES.length);
  });

  it("says so when nothing matches", () => {
    render(<GameList sections={sections} day={day} />);
    fireEvent.change(screen.getByLabelText("Search games"), { target: { value: "zzz" } });
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    expect(screen.getByText(/No games match/)).toBeTruthy();
  });

  it("shows favourites on top, once, until a search is typed", () => {
    render(<GameList sections={sections} day={day} favorites={["globle", "wordle"]} />);
    const headings = screen.getAllByRole("heading").map((h) => h.textContent);
    expect(headings[0]).toBe("Favorites");
    const names = rowNames();
    expect(names.slice(0, 2)).toEqual(["Globle", "Wordle"]);
    expect(names.filter((n) => n === "Wordle")).toHaveLength(1);
    expect(screen.getAllByRole("listitem")).toHaveLength(GAMES.length);

    fireEvent.change(screen.getByLabelText("Search games"), { target: { value: "w" } });
    expect(screen.queryByText("Favorites")).toBeNull();
  });
});

describe("the single entry box", () => {
  it("is the only place to type a score", () => {
    render(<GameList sections={sections} day={day} />);
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    expect(screen.getByLabelText("Score entry")).toBeTruthy();
  });

  it("leaves the box alone when a game is opened", () => {
    render(<GameList sections={sections} day={day} />);
    const box = screen.getByLabelText("Score entry") as HTMLTextAreaElement;
    fireEvent.click(screen.getByRole("link", { name: "Play Wordle" }));
    expect(box.value).toBe("");
  });

  it("says what it will save as you type", () => {
    render(<GameList sections={sections} day={day} />);
    const box = screen.getByLabelText("Score entry");
    fireEvent.change(box, { target: { value: "wordle 4/6 yesterday" } });
    expect(screen.getByText("Will save: Wordle · 4/6 · Nov 28")).toBeTruthy();

    fireEvent.change(box, { target: { value: "4/6" } });
    expect(screen.getByText(/Couldn't tell which game/)).toBeTruthy();
  });

  it("makes each row a link to the game itself, in a new tab", () => {
    render(<GameList sections={sections} day={day} />);
    const play = screen.getByRole("link", { name: "Play Wordle" });
    expect(play.getAttribute("href")).toBe("https://www.nytimes.com/games/wordle");
    expect(play.getAttribute("target")).toBe("_blank");
    expect(screen.getAllByRole("link")).toHaveLength(GAMES.length);
  });
});

describe("saved to an iPhone's home screen", () => {
  it("sends the tap to Safari, unless the game has its own app to open", () => {
    // fireEvent returns false when the handler stopped the link's own action.
    // jsdom can't navigate, and says so on console.error.
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    render(<GameList sections={sections} day={day} />);
    const play = screen.getByRole("link", { name: "Play Globle" });
    const withApp = screen.getByRole("link", { name: "Play Wordle" });
    expect(fireEvent.click(play)).toBe(true);

    Object.defineProperty(navigator, "standalone", { value: true, configurable: true });
    expect(fireEvent.click(play)).toBe(false);
    expect(fireEvent.click(withApp)).toBe(true);
    Reflect.deleteProperty(navigator, "standalone");
    error.mockRestore();
  });
});
