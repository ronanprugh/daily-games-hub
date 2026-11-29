/**
 * Sets a new password for an existing user, for when it has been forgotten.
 *
 *   DATABASE_URL=... pnpm reset-password <username>
 *
 * The password is read from the terminal with echo off and never appears in
 * argv, the shell history, or the environment. Every session that user holds
 * is deleted, so any device still signed in with the old password is signed
 * out.
 */
import { neon } from "@neondatabase/serverless";
import { hashPassword, validateCredentials } from "../src/lib/password";

function askHidden(prompt: string): Promise<string> {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) throw new Error("Run this in an interactive terminal.");
  stdout.write(prompt);
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding("utf8");
  return new Promise((resolve, reject) => {
    let value = "";
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          stdout.write("\n");
          resolve(value);
          return;
        }
        if (ch === "\u0003") {
          stdin.setRawMode(false);
          stdout.write("\n");
          reject(new Error("Cancelled."));
          return;
        }
        if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
        else value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

const username = process.argv[2];
const url = process.env.DATABASE_URL;
if (!username) throw new Error("Usage: pnpm reset-password <username>");
if (!url) throw new Error("Set DATABASE_URL first.");

const sql = neon(url);
const users = (await sql`
  SELECT id, username FROM users WHERE username_ci = ${username.toLowerCase()}
`) as { id: string; username: string }[];
const user = users[0];
if (!user) throw new Error(`No user named ${username}.`);

const password = await askHidden(`New password for ${user.username}: `);
const invalid = validateCredentials(user.username, password);
if (invalid) throw new Error(invalid);
if ((await askHidden("Again: ")) !== password)
  throw new Error("Passwords did not match.");

const hash = await hashPassword(password);
await sql`UPDATE users SET password = ${hash} WHERE id = ${user.id}`;
const ended = (await sql`
  DELETE FROM sessions WHERE user_id = ${user.id} RETURNING token_hash
`) as unknown[];
console.log(
  `Password updated for ${user.username}. Signed out ${ended.length} session(s).`,
);
