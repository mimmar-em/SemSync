import { createClient } from "@supabase/supabase-js";
import { courses } from "../../courses";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const reply = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
async function handle(req: Request, write: boolean) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return reply({ error: "Missing configuration" }, 503);
  const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return reply({ error: "Sign in required" }, 401);
  if (write && req.headers.get("x-track") !== "1")
    return reply({ error: "Forbidden" }, 403);
  try {
    const db = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: { headers: { Authorization: "Bearer " + token } },
    });
    const {
      data: { user },
      error,
    } = await db.auth.getUser(token);
    if (error || !user)
      return reply(
        { error: "Invalid session" },
        error && error.status && error.status >= 500 ? 503 : 401,
      );
    if (write) {
      const body = await req.json().catch(() => null);
      const { code, value } = body ?? {};
      if (
        typeof value !== "string" ||
        !(code === "name"
          ? value.length <= 80
          : courses.some((c) => c.id === code) &&
            ["", "active", "done"].includes(value))
      )
        return reply({ error: "Invalid progress" }, 400);
      const result = await db
        .from("progress")
        .upsert(
          { user_id: user.id, code, value },
          { onConflict: "user_id,code" },
        );
      if (result.error) return reply({ error: "Save failed" }, 503);
    }
    const rows = await db
      .from("progress")
      .select("code,value")
      .eq("user_id", user.id);
    if (rows.error) return reply({ error: "Read failed" }, 503);
    return reply(Object.fromEntries(rows.data.map((x) => [x.code, x.value])));
  } catch {
    return reply({ error: "Service unavailable" }, 503);
  }
}
export function GET(req: Request) {
  return handle(req, false);
}
export function POST(req: Request) {
  return handle(req, true);
}
