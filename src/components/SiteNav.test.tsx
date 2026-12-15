import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { SiteNav } from "./SiteNav";

const path = vi.hoisted(() => ({ current: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => path.current }));
vi.mock("../app/actions", () => ({ signOut: vi.fn() }));

describe("SiteNav", () => {
  it("shows the three tabs, marking the one you're on", () => {
    path.current = "/scoreboard";
    render(<SiteNav username="ana" />);
    const tabs = screen.getAllByRole("link");
    expect(tabs.map((t) => t.textContent)).toEqual(["Play", "Scoreboard", "My History"]);
    expect(
      screen.getByRole("link", { name: "Scoreboard" }).getAttribute("aria-current"),
    ).toBe("page");
    expect(
      screen.getByRole("link", { name: "Play" }).getAttribute("aria-current"),
    ).toBeNull();
    expect(screen.getByRole("button", { name: "Sign out ana" })).toBeTruthy();
  });

  it("marks Play on the main page only", () => {
    path.current = "/";
    render(<SiteNav username="ana" />);
    expect(screen.getByRole("link", { name: "Play" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(
      screen.getByRole("link", { name: "My History" }).getAttribute("aria-current"),
    ).toBeNull();
  });
});
