import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { courses, targets, totals } from "../app/courses.ts";
test("Course list and degree limits", () => {
  assert.equal(courses.length, 89);
  assert.equal(new Set(courses.map((c) => c.id)).size, 89);
  assert.deepEqual(
    totals(Object.fromEntries(courses.map((c) => [c.id, "done"]))),
    targets,
  );
  assert.equal(
    targets.reduce((a, b) => a + b),
    130,
  );
  assert.deepEqual(courses.find((c) => c.id === "CSE373").requires, [
    "CSE225",
    "MAT361",
  ]);
  assert.deepEqual(courses.find((c) => c.id === "CSE499A").requires, [
    "100",
    "core",
  ]);
});
test("Choices, elective trails and fractional credits", () => {
  const d = {
    ECO101: "done",
    ECO104: "done",
    CSE440: "done",
    CSE411: "done",
    CSE401: "done",
    CSE445: "active",
    CSE499A: "done",
    CSE499B: "active",
  };
  assert.deepEqual(totals(d), [3, 0, 0, 1.5, 6, 0, 0]);
  assert.deepEqual(totals(d, true), [3, 0, 0, 3, 9, 0, 0]);
});
test("PostgreSQL migration, constraints and user isolation", async () => {
  const db = new PGlite();
  const a = "00000000-0000-4000-8000-000000000001",
    b = "00000000-0000-4000-8000-000000000002";
  try {
    await db.exec(`create role authenticated; create role anon; create schema auth;
 create table auth.users(id uuid primary key);
 insert into auth.users values ('${a}'),('${b}');
 create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid')::uuid $$;
 grant usage on schema auth to authenticated;`);
    await db.exec(
      readFileSync("supabase/migrations/0001_progress.sql", "utf8"),
    );
    await db.exec("set role anon");
    await assert.rejects(
      db.query("select * from progress"),
      /permission denied/,
    );
    await db.exec(`reset role; set role authenticated; set test.uid='${a}'`);
    await db.exec(
      "insert into progress(code,value) values ('ENG102','active')",
    );
    await db.exec(
      "insert into progress(code,value) values ('ENG102','done') on conflict(user_id,code) do update set value=excluded.value",
    );
    await assert.rejects(
      db.exec("update progress set value='invalid'"),
      /constraint/,
    );
    await db.exec(`set test.uid='${b}'`);
    assert.equal((await db.query("select * from progress")).rows.length, 0);
    await assert.rejects(
      db.exec(`insert into progress values ('${a}','MAT120','done')`),
      /row-level security/,
    );
    await db.exec(
      "insert into progress(code,value) values ('ENG102','active')",
    );
    await db.exec(`set test.uid='${a}'`);
    assert.deepEqual((await db.query("select value from progress")).rows, [
      { value: "done" },
    ]);
  } finally {
    await db.close();
  }
});
