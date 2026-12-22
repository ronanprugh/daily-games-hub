import type { ReactNode } from "react";
import { SiteNav } from "./SiteNav";

/**
 * The yellow card across the top of every page: tabs, title, and whatever
 * the page adds. It cancels the layout's gutter to reach the screen's edges.
 *
 * `open` leaves its bottom edge square, for the main page, where the entry
 * box carries on the same yellow and has the rounded edge itself.
 */
export function PageHeader({
  username,
  title,
  open = false,
  children,
}: {
  username: string;
  title: string;
  open?: boolean;
  children?: ReactNode;
}) {
  return (
    <header
      className={`-mx-4 -mt-6 bg-[var(--sun)] px-4 pt-3 sm:px-6 ${
        open ? "" : "mb-5 rounded-b-3xl pb-5"
      }`}
    >
      <SiteNav username={username} />
      <h1 className="text-2xl font-semibold">{title}</h1>
      {children}
    </header>
  );
}
