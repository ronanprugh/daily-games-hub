"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "../lib/db";
import { createSession, currentUser, destroySession } from "../lib/auth";
import { hashPassword, validateCredentials, verifyPassword } from "../lib/password";
import { GAMES_BY_SLUG } from "../data/games";
import { extractBoard, MAX_RAW_LENGTH } from "../lib/share";
import { readEntry } from "../lib/entry";
import { formatScore } from "../lib/format";
import { dayIn, formatDay, playDayError, TZ_COOKIE } from "../lib/day";

export interface ActionResult {
  error?: string;
  /** What was saved, in words, e.g. "Wordle 4/6 · today". */
  saved?: string;
}

export async function signUp(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const username = String(form.get("username") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const code = String(form.get("code") ?? "").trim();

  const invalid = validateCredentials(username, password);
  if (invalid) return { error: invalid };

  // When SIGNUP_CODE is set, the hub is invite-only. It is a public URL, so
  // without this anyone who finds it can create an account.
  const required = process.env["SIGNUP_CODE"];
  if (required && code !== required) return { error: "That invite code is not right." };

  const ci = username.toLowerCase();
  const existing = (await sql()`
    SELECT 1 FROM users WHERE username_ci = ${ci} LIMIT 1
  `) as unknown[];
  if (existing.length > 0) return { error: "That username is taken." };

  const rows = (await sql()`
    INSERT INTO users (username, username_ci, password)
    VALUES (${username}, ${ci}, ${await hashPassword(password)})
    RETURNING id
  `) as { id: number }[];

  const id = rows[0]?.id;
  if (id === undefined) return { error: "Could not create that account." };
  await createSession(id);
  redirect("/");
}

export async function signIn(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const username = String(form.get("username") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (username === "" || password === "") {
    return { error: "Enter a username and password." };
  }

  const rows = (await sql()`
    SELECT id, password FROM users WHERE username_ci = ${username.toLowerCase()} LIMIT 1
  `) as { id: number; password: string }[];

  const user = rows[0];
  // Deliberately the same message for "no such user" and "wrong password":
  // telling them apart hands out a list of who has an account.
  const WRONG = { error: "Username or password is not right." };
  if (!user) {
    // Still spend the time a real verification would, so the response time
    // does not reveal whether the username exists.
    await verifyPassword(password, "scrypt$32768$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAA");
    return WRONG;
  }
  if (!(await verifyPassword(password, user.password))) return WRONG;

  await createSession(user.id);
  redirect("/");
}

export async function signOut(): Promise<void> {
  await destroySession();
  redirect("/login");
}

/**
 * Records (or corrects) one day's result from the entry box.
 *
 * The game, the day and the score all come from the text, read by the same
 * `readEntry` the box previews with — the form sends nothing else, so there
 * is nothing for the client to get out of step.
 *
 * Upserts on (user, game, day), so saving twice edits rather than
 * duplicating — which is what makes the unique constraint the source of
 * truth for "did I play today".
 */
export async function saveEntry(
  _prev: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const user = await currentUser();
  if (!user) return { error: "You are signed out. Sign in and try again." };

  const raw = String(form.get("entry") ?? "")
    .replace(/\r\n?/g, "\n")
    .trim();
  if (raw.length > MAX_RAW_LENGTH) return { error: "That is too long to be a score." };

  const today = dayIn((await cookies()).get(TZ_COOKIE)?.value);
  const reading = readEntry(raw, today);
  if ("error" in reading) return { error: reading.error };
  const { slug, day, result: parsed } = reading;

  const game = GAMES_BY_SLUG.get(slug);
  if (!game) return { error: "Unknown game." };
  const dayError = playDayError(day, today);
  if (dayError) return { error: dayError };

  await sql()`
    INSERT INTO scores (player_id, game_id, date_played, points, solved, board, raw)
    VALUES (${user.id}, ${slug}, ${day}, ${parsed.score}, ${parsed.solved},
            ${extractBoard(raw)}, ${raw})
    ON CONFLICT (player_id, game_id, date_played) DO UPDATE
       SET points = EXCLUDED.points,
           solved = EXCLUDED.solved,
           board = EXCLUDED.board,
           raw = EXCLUDED.raw,
           updated_at = now()
  `;
  revalidatePath("/");
  const when = day === today ? "today" : formatDay(day, true);
  return {
    saved: `${game.name} ${formatScore(game, parsed.score, parsed.solved)} · ${when}`,
  };
}

export async function clearEntry(
  _prev: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const user = await currentUser();
  if (!user) return { error: "You are signed out." };
  const slug = String(form.get("slug") ?? "");
  const day = String(form.get("day") ?? "");
  await sql()`
    DELETE FROM scores
     WHERE player_id = ${user.id} AND game_id = ${slug} AND date_played = ${day}
  `;
  revalidatePath("/");
  return {};
}
