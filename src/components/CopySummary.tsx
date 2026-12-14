"use client";

import { useState } from "react";

/** Copies today's one-line-per-game summary, built on the server. */
export function CopySummary({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // The clipboard can be refused (permissions, insecure context).
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="min-h-11 rounded border border-[var(--line)] px-3 text-sm"
    >
      {copied ? "Copied" : "Copy today’s summary"}
    </button>
  );
}
