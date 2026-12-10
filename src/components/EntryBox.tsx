"use client";

import { useActionState, type RefObject } from "react";
import { saveEntry, type ActionResult } from "../app/actions";
import { GAMES_BY_SLUG } from "../data/games";
import { formatDay, playDayError } from "../lib/day";
import { readEntry, typedGame } from "../lib/entry";
import { detectGame } from "../lib/share";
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
 * read from what is typed or pasted (see lib/entry.ts); the list below only
 * helps by filling in a game's name.
 */
export function EntryBox({
  today,
  draft,
  setDraft,
  boxRef,
}: {
  today: string;
  draft: string;
  setDraft: (value: string) => void;
  boxRef: RefObject<HTMLTextAreaElement | null>;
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
    <form action={save} className="mb-4">
      {/* A textarea, not an input: shares are multi-line, and an input
          silently flattens the line breaks the parsers read. */}
      <textarea
        ref={boxRef}
        name="entry"
        rows={draft.includes("\n") ? 6 : 2}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onPaste={(event) => {
          // Opening a game from the list leaves just its name here. A share
          // pasted after it replaces the name rather than trailing it, so the
          // saved text is the share exactly as the game wrote it.
          const pasted = event.clipboardData.getData("text");
          const named = typedGame(draft.trim());
          if (named && named.rest === "" && !draft.includes("\n") && detectGame(pasted)) {
            event.preventDefault();
            setDraft(pasted);
          }
        }}
        placeholder="Paste a share, or type “Wordle 4/6 yesterday”"
        aria-label="Score entry"
        onKeyDown={(event) => {
          // Cmd/Ctrl+Enter saves; plain Enter is a newline, as pastes need.
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
        className="block w-full resize-y rounded border border-[var(--line)] bg-white px-3 py-2 font-mono text-sm leading-5"
      />
      <div className="mt-1 flex items-start justify-between gap-3">
        <p
          aria-live="polite"
          className={`min-h-11 flex-1 pt-1 text-xs ${
            state.error && !live?.ok ? "text-red-600" : "text-[var(--muted)]"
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
          className="min-h-11 rounded border border-[var(--line)] px-4 text-sm disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
