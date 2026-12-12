// Local integration test. Run after npm run build with ports 50121 and 50122 free.
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
const id = "00000000-0000-4000-8000-000000000001";
const db = new Map();
const server = createServer(async (req, res) => {
  res.setHeader("content-type", "application/json");
  const send = (code, data) => {
    res.writeHead(code);
    res.end(JSON.stringify(data));
  };
  if (req.headers.authorization !== "Bearer test-session")
    return send(401, { message: "invalid" });
  if (req.url === "/auth/v1/user")
    return send(200, {
      id,
      email: "test@example.invalid",
      app_metadata: {},
      user_metadata: {},
    });
  if (!req.url.startsWith("/rest/v1/progress?")) return send(404, {});
  if (req.method === "POST") {
    let body = "";
    for await (const chunk of req) body += chunk;
    const row = JSON.parse(body);
    if (row.user_id !== id) return send(403, {});
    db.set(row.code, row.value);
    return send(201, null);
  }
  if (!req.url.includes("user_id=eq." + id)) return send(403, {});
  send(
    200,
    [...db].map(([code, value]) => ({ code, value })),
  );
});
server.listen(50121, "127.0.0.1");
await once(server, "listening");
const app = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "-p",
    "50122",
    "-H",
    "127.0.0.1",
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:50121",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    },
  },
);
try {
  const url = "http://127.0.0.1:50122/api/progress";
  const call = (body, token = "test-session") =>
    fetch(url, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + token,
        "x-track": "1",
        "content-type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  for (let n = 0; n < 100; n++) {
    try {
      await fetch(url);
      break;
    } catch {
      await delay(100);
    }
  }
  assert.equal((await fetch(url)).status, 401);
  assert.equal((await call(null, "invalid")).status, 401);
  assert.equal((await call({ code: "INVALID", value: "done" })).status, 400);
  assert.equal(
    (await call({ code: "ENG102", value: "done", user_id: "wrong" })).status,
    200,
  );
  assert.deepEqual(await (await call()).json(), { ENG102: "done" });
  console.log("API smoke checks passed.");
} finally {
  app.kill();
  server.close();
}
