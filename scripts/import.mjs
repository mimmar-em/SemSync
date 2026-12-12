import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { courses } from "../app/courses.ts";
const {
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
  IMPORT_EMAIL: email,
  IMPORT_PASSWORD: password,
} = process.env;
if (!url || !key || !email || !password || !process.argv[2])
  throw Error("See README for required import settings and file path.");
const obj = JSON.parse(readFileSync(process.argv[2], "utf8"));
if (!obj || typeof obj !== "object" || Array.isArray(obj))
  throw Error("Expected the original progress object.");
const entries = Object.entries(obj);
if (!entries.length) throw Error("No rows to import.");
for (const [code, value] of entries) {
  if (
    typeof value !== "string" ||
    !(code === "name"
      ? value.length <= 80
      : courses.some((c) => c.id === code) &&
        ["", "active", "done"].includes(value))
  )
    throw Error("Invalid course or value. Nothing imported.");
}
const client = createClient(url, key, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});
const { data, error } = await client.auth.signInWithPassword({
  email,
  password,
});
if (error || !data.user) throw Error("Sign-in failed.");
try {
  const existing = await client.from("progress").select("code").limit(1);
  if (existing.error)
    throw Error("Check the database migration and access policies.");
  if (existing.data.length)
    throw Error(
      "This account already has progress. Import stopped to protect it.",
    );
  const result = await client
    .from("progress")
    .insert(
      entries.map(([code, value]) => ({ code, value, user_id: data.user.id })),
    );
  if (result.error)
    throw Error("Insert failed. Check the destination before retrying.");
  console.log("Imported " + entries.length + " records.");
} finally {
  await client.auth.signOut({ scope: "local" });
}
