import type { Metadata, Viewport } from "next";
import "./globals.css";
import { TimeZoneSync } from "../components/TimeZoneSync";

export const metadata: Metadata = {
  title: "Daily Games Hub",
  description: "Every daily game in one place, with scores and streaks.",
};

// Lets the phone tab bar pad itself clear of the home indicator.
export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        <TimeZoneSync />
        <div className="mx-auto w-full max-w-3xl px-4 pt-6 pb-24 sm:pb-6">{children}</div>
      </body>
    </html>
  );
}
