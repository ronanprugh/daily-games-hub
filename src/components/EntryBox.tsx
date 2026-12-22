"use client";

import { useActionState } from "react";
import { saveEntry, type ActionResult } from "../app/actions";
import { GAMES_BY_SLUG } from "../data/games";
import { formatDay, playDayError } from "../lib/day";
import { readEntry } from "../lib/entry";
import { formatScore } from "../lib/format";

/** What the box will save, in words, or why it can't — read as you type. */
function preview(draft: string, today: string): { text: string; ok: boolean } | null {
  if (draft.trim() === "") return null;
  const reading = readEntry(draft, today);
  if ("error" in reading) return { text: reading.error, ok: false };
  const game = GAMES_BY_SLUG.get(reading.slug);
  if (!game) return { text: "Unknown game.", ok: false };
  const dayError = playDayError(reading.day, today);
  if (dayError) return { text: dayError, ok: false };
  const when = reading.day === today ? "today" : formatDay(reading.day, true);
  const from = reading.dayFrom === "share" ? " (date from the share)" : "";
  return {
    text: `${game.name} · ${formatScore(game, reading.result.score, reading.result.solved)} · ${when}${from}`,
    ok: true,
  };
}

/**
 * The only place a score goes in. The game, the day and the score are all
 * read from what is typed or pasted (see lib/entry.ts).
 */
export function EntryBox({
  today,
  draft,
  setDraft,
}: {
  today: string;
  draft: string;
  setDraft: (value: string) => void;
}) {
  // The draft is cleared only on a successful save: a paste that fails to
  // parse stays in the box so it can be fixed rather than re-copied.
  const [state, save, saving] = useActionState<ActionResult, FormData>(
    async (prev, form) => {
      const result = await saveEntry(prev, form);
      if (!result.error) setDraft("");
      return result;
    },
    {},
  );
  const live = preview(draft, today);

  return (
    // Sticky, so the box stays in reach while the list scrolls under it: the
    // bottom of the page header's yellow card, which stays when the rest
    // scrolls away. It must sit above anything raised inside a row (see
    // GameCard) or that would paint over it, and below the phone tab bar.
    <form
      action={save}
      className="sticky top-0 z-20 -mx-4 mb-4 rounded-b-3xl bg-[var(--sun)] px-4 pt-3 pb-3 shadow-[0_10px_16px_-10px_rgb(16_35_58/0.35)] sm:px-6"
    >
      {/* A textarea, not an input: shares are multi-line, and an input
          silently flattens the line breaks the parsers read. */}
      <textarea
        name="entry"
        rows={draft.includes("\n") ? 6 : 2}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Paste a share, or type “Wordle 4/6 yesterday”"
        aria-label="Score entry"
        onKeyDown={(event) => {
          // Cmd/Ctrl+Enter saves; plain Enter is a newline, as pastes need.
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
        className="block w-full resize-y rounded-xl border border-[var(--sun-line)] bg-[var(--card)] px-3 py-2 font-mono text-sm leading-5"
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <p
          aria-live="polite"
          className={`flex-1 text-xs ${
            state.error && !live?.ok ? "text-[var(--error)]" : "text-[var(--muted)]"
          }`}
        >
          {live
            ? live.ok
              ? `Will save: ${live.text}`
              : live.text
            : (state.error ?? (state.saved ? `Saved: ${state.saved}` : ""))}
        </p>
        <button
          type="submit"
          disabled={saving || draft.trim() === ""}
          className="min-h-11 rounded-full bg-[var(--accent)] px-6 text-sm font-semibold text-white disabled:bg-[var(--card)] disabled:text-[var(--muted)]"
        >
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
