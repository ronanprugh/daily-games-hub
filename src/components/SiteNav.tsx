"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "../app/actions";

/** Outline icons, drawn in currentColor so they follow the tab's state. */
const ICONS = {
  play: <path d="M7 4.5v15l12-7.5-12-7.5Z" strokeLinejoin="round" />,
  scoreboard: (
    <>
      <path d="M4 20V11M10 20V5M16 20v-7M22 20H2" strokeLinecap="round" />
    </>
  ),
  history: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4" strokeLinecap="round" />
    </>
  ),
};

const TABS = [
  { href: "/", label: "Play", icon: ICONS.play },
  { href: "/scoreboard", label: "Scoreboard", icon: ICONS.scoreboard },
  { href: "/history", label: "My History", icon: ICONS.history },
] as const;

/**
 * The three top-level pages as tabs. On a phone they're a bar fixed to the
 * bottom of the screen, in thumb reach; from `sm` up they sit along the top.
 * Sign-out stays at the top either way, out of the way of the tabs.
 */
export function SiteNav({ username }: { username: string }) {
  const path = usePathname();
  return (
    <div className="flex items-end justify-end gap-3 sm:mb-4 sm:justify-between sm:border-b sm:border-[var(--sun-line)]">
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-[var(--line)] bg-[var(--card)] pb-[env(safe-area-inset-bottom)] sm:static sm:z-auto sm:gap-1 sm:border-0 sm:bg-transparent sm:pb-0"
      >
        {TABS.map((tab) => {
          const on = tab.href === "/" ? path === "/" : path.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={on ? "page" : undefined}
              className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs whitespace-nowrap sm:-mb-px sm:min-h-11 sm:flex-none sm:flex-row sm:border-b-2 sm:px-3 sm:text-sm ${
                on
                  ? "font-semibold text-[var(--fg)] sm:border-[var(--fg)]"
                  : "text-[var(--muted)] hover:text-[var(--fg)] sm:border-transparent"
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={on ? 2 : 1.6}
                className="size-6 sm:hidden"
              >
                {tab.icon}
              </svg>
              {tab.label}
            </Link>
          );
        })}
      </nav>
      <form action={signOut}>
        <button
          className="min-h-11 text-xs whitespace-nowrap text-[var(--muted)] hover:underline"
          aria-label={`Sign out ${username}`}
          title={`Signed in as ${username}`}
        >
          Sign out
        </button>
      </form>
    </div>
  );
}
