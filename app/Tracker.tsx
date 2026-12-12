"use client";
import { useState, useEffect, useRef } from "react";
import {
  HardDrive,
  CloudCheck,
  CloudOff,
  BookOpen,
  Landmark,
  Atom,
  CodeXml,
  Layers,
  Compass,
  BriefcaseBusiness,
  Flag,
  Search,
  ChevronDown,
  LockKeyhole,
  Check,
  Clock3,
  CircleCheck,
  CircleDashed,
  X,
  ListFilter,
  Info,
} from "lucide-react";
import { names, targets, courses, totals, type Data } from "./courses";
const icons = [
  Landmark,
  Atom,
  CodeXml,
  Flag,
  Layers,
  Compass,
  BriefcaseBusiness,
];
const colors = [
  "#6744df",
  "#2678dc",
  "#029681",
  "#dd8431",
  "#c052ae",
  "#528a38",
  "#596680",
];
const fmt = (s: string) => s.replace(/^([A-Z]{3})(\d)/, "$1 $2");
const sum = (a: number[]) => a.reduce((n, x) => n + x, 0);
import type { SupabaseClient } from "@supabase/supabase-js";
export default function Tracker({
  client,
  owner,
  logout,
  offerSync = false,
  pending = false,
}: {
  client: SupabaseClient | null;
  offerSync?: boolean;
  pending?: boolean;
  owner: string;
  logout: () => void;
}) {
  const [d, set] = useState<Data>({}),
    [sync, status] = useState("Connecting"),
    [cat, choose] = useState(0),
    [query, search] = useState(""),
    [filter, filterBy] = useState("All courses");
  const modal = useRef<HTMLDialogElement>(null),
    rev = useRef(0),
    busy = useRef(false);
  const [copyable, offerCopy] = useState(false);
  const storageKey = "coursetrack.guest.v1";
  function localData(): Data {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
    return Object.fromEntries(
      Object.entries(saved).filter(
        ([k, v]) =>
          typeof v === "string" &&
          (k === "name"
            ? v.length <= 80
            : courses.some((c) => c.id === k) &&
              ["done", "active", ""].includes(v)),
      ),
    ) as Data;
  }
  async function copyGuest() {
    if (!client || busy.current) return;
    busy.current = true;
    rev.current++;
    status("Saving…");
    try {
      const rows = Object.entries(localData())
        .filter(([, value]) => value)
        .map(([code, value]) => ({ user_id: owner, code, value }));
      if (rows.length) {
        const { error } = await client.from("progress").insert(rows);
        if (error) throw error;
      }
      offerCopy(false);
    } catch {
      window.alert(
        "Could not copy browser progress. Your local data is unchanged.",
      );
    } finally {
      busy.current = false;
      refresh();
    }
  }
  async function refresh(code = "", value = "") {
    if (busy.current) return;
    const n = ++rev.current;
    if (code) {
      busy.current = true;
      status("Saving…");
    }
    try {
      if (!owner) {
        const saved = localData();
        if (code) {
          saved[code] = value;
          localStorage.setItem(storageKey, JSON.stringify(saved));
        }
        set(saved);
        status("This browser");
        return;
      }
      if (!client) throw Error();
      const {
        data: { session },
      } = await client.auth.getSession();
      if (!session || session.user.id !== owner) throw Error("Session changed");
      const res = await fetch("/api/progress", {
        method: code ? "POST" : "GET",
        headers: {
          Authorization: "Bearer " + session.access_token,
          ...(code
            ? { "Content-Type": "application/json", "x-track": "1" }
            : {}),
        },
        body: code ? JSON.stringify({ code, value }) : undefined,
        cache: "no-store",
      });
      if (res.status === 401) {
        logout();
        return;
      }
      if (!res.ok) throw Error();
      const next = await res.json();
      if (rev.current === n) {
        try {
          offerCopy(
            !Object.keys(next).length &&
              Object.values(localData()).some(Boolean),
          );
        } catch {
          offerCopy(false);
        }
        set(next);
        status("Synced");
      }
    } catch {
      if (n === rev.current) status(code ? "Save failed" : "Offline");
    } finally {
      if (code) busy.current = false;
    }
  }
  useEffect(() => {
    const update = () => {
      if (!document.hidden) refresh();
    };
    update();
    const timer = setInterval(update, 12000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  const done = totals(d),
    incl = totals(d, true),
    earned = sum(done),
    pct = Math.floor((earned / 130) * 100),
    disabled = pending || !["Synced", "This browser"].includes(sync);
  const core = courses
    .filter(
      (c) => c.cat === 2 || /^(MAT|PHY|CHE|BIO|ENG|BEN|PHI|CSE115)/.test(c.id),
    )
    .every((c) => d[c.id] === "done");
  const met = (p: string) =>
    p === "core" ? core : +p > 0 ? earned >= +p : d[p] === "done";
  const q = query.toLowerCase().replace(/\s/g, "");
  const rows = courses
    .map((c) => {
      const missing = c.requires.some((p) => !met(p));
      const other =
        c.group.includes("Choose one") &&
        courses.some(
          (x) => x.group === c.group && x.id !== c.id && d[x.id] === "done",
        );
      const state =
        d[c.id] === "done"
          ? "Completed"
          : d[c.id] === "active"
            ? "In progress"
            : other || (c.cat === 4 && done[4] === 9)
              ? "Optional"
              : missing
                ? "Locked"
                : c.note?.startsWith("Check") || c.id === "OPEN"
                  ? "Verify"
                  : "Available";
      return { ...c, state };
    })
    .filter(
      (c) =>
        (q
          ? (c.id + c.title).toLowerCase().replace(/\s/g, "").includes(q)
          : cat === c.cat) &&
        (filter === "All courses" ||
          filter === c.state ||
          (filter === "Remaining" &&
            !["Completed", "Optional"].includes(c.state))),
    );
  return (
    <>
      <header>
        <nav>
          <img src="/favicon.svg" width="38" alt="" />
          <strong>CourseTrack</strong>
          <span className="uni">NSU CSE</span>
          <button
            className="sync"
            disabled={!["Offline", "Save failed"].includes(sync)}
            onClick={() => refresh()}
          >
            {["Offline", "Save failed"].includes(sync) ? (
              <CloudOff />
            ) : owner ? (
              <CloudCheck />
            ) : (
              <HardDrive />
            )}
            {sync}
            {["Offline", "Save failed"].includes(sync) && " · Reload"}
          </button>
          <button className="guide" onClick={() => modal.current?.showModal()}>
            <BookOpen />
            Curriculum
          </button>
          {owner || offerSync ? (
            <button className="exit" disabled={pending} onClick={logout}>
              {owner ? "Sign out" : "Sync"}
            </button>
          ) : null}
        </nav>
      </header>
      <main>
        {owner && copyable && (
          <button className="guide" disabled={disabled} onClick={copyGuest}>
            Copy this browser’s checklist to your empty cloud account
          </button>
        )}
        <section className="hero">
          <div
            className="ring"
            style={{
              background:
                "conic-gradient(#6945df " +
                (earned / 130) * 360 +
                "deg,#dcd5fa 0)",
            }}
          >
            <div>
              <b>{pct}%</b>Complete
            </div>
          </div>
          <div>
            <h1>Degree progress</h1>
            <p>BS in Computer Science and Engineering</p>
            <div className="stats">
              {["Completed", "In progress", "Remaining"].map((label, i) => {
                const Icon = [CircleCheck, Clock3, CircleDashed][i];
                return (
                  <div key={label}>
                    <div>
                      <Icon />
                      {label}
                    </div>
                    <b>{[earned, sum(incl) - earned, 130 - earned][i]}</b>{" "}
                    credits
                  </div>
                );
              })}
            </div>
          </div>
        </section>
        <div className="grid">
          <aside>
            <h2>Categories</h2>
            {names.map((name, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={name}
                  aria-pressed={cat === i && !q}
                  onClick={() => {
                    choose(i);
                    search("");
                    filterBy("All courses");
                  }}
                >
                  <i style={{ color: colors[i], background: colors[i] + "13" }}>
                    <Icon />
                  </i>
                  <div>
                    {name}
                    <small>
                      {i === 6
                        ? d.CSE498 === "done"
                          ? "Done"
                          : "Noncredit"
                        : done[i] + " / " + targets[i]}
                    </small>
                    <div className="track">
                      <div
                        style={{
                          background: colors[i],
                          width:
                            (i === 6
                              ? +(d.CSE498 === "done")
                              : done[i] / targets[i]) *
                              100 +
                            "%",
                        }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </aside>
          <article>
            <div className="title">
              <h2>{q ? "Search results" : names[cat]}</h2>
              <span>
                {q
                  ? rows.length + " matches"
                  : cat === 6
                    ? "Noncredit"
                    : done[cat] + " of " + targets[cat] + " credits"}
              </span>
            </div>
            <div className="controls">
              <label>
                <Search />
                <input
                  placeholder="Search all courses"
                  aria-label="Search all courses"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                {query && (
                  <button aria-label="Clear" onClick={() => search("")}>
                    <X />
                  </button>
                )}
              </label>
              <label>
                <ListFilter />
                <select
                  aria-label="Filter by status"
                  value={filter}
                  onChange={(e) => filterBy(e.target.value)}
                >
                  {[
                    "All courses",
                    "Remaining",
                    "Available",
                    "In progress",
                    "Completed",
                    "Locked",
                    "Verify",
                    "Optional",
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <ChevronDown />
              </label>
            </div>
            {!q && cat === 4 && (
              <p>
                Choose three electives, including two from one trail. Without a
                pair, only six credits count.
              </p>
            )}
            {!q && cat === 5 && (
              <p>
                Enter a 3-credit course that does not overlap with another
                requirement.
              </p>
            )}
            {!rows.length && (
              <p>
                No matching courses.{" "}
                <button
                  onClick={() => {
                    search("");
                    filterBy("All courses");
                  }}
                >
                  Clear filters
                </button>
              </p>
            )}
            {rows.map((c, j) => {
              const checked = c.state === "Completed";
              return (
                <div key={c.id}>
                  {rows[j - 1]?.group !== c.group && (
                    <h3>
                      {q ? names[c.cat] + " / " : ""}
                      {c.group}
                    </h3>
                  )}
                  <div className="row">
                    <button
                      className={"box " + (checked ? "checked" : "")}
                      disabled={disabled}
                      role="checkbox"
                      aria-checked={checked}
                      aria-label={"Complete " + c.id}
                      onClick={() => refresh(c.id, checked ? "" : "done")}
                    >
                      {checked && <Check />}
                    </button>
                    <div className="desc">
                      <b>{fmt(c.id)}</b> <span>{c.title}</span>
                      {c.id === "OPEN" && (
                        <form
                          key={d.name || "-"}
                          onSubmit={(e) => {
                            e.preventDefault();
                            const value = String(
                              new FormData(e.currentTarget).get("name"),
                            ).trim();
                            if (
                              courses.some(
                                (x) =>
                                  x.id !== "OPEN" &&
                                  value
                                    .toUpperCase()
                                    .replace(/\s/g, "")
                                    .startsWith(x.id) &&
                                  d[x.id],
                              )
                            )
                              return alert("This course is already recorded.");
                            refresh("name", value);
                          }}
                        >
                          <input
                            name="name"
                            aria-label="Open elective name"
                            placeholder="Course code and title"
                            maxLength={80}
                            defaultValue={d.name}
                          />
                          <button disabled={disabled}>Save</button>
                        </form>
                      )}
                      {(c.requires.length > 0 || c.note) && (
                        <small>
                          {c.requires.length > 0 && "Prereq. "}
                          {c.requires
                            .map((p) =>
                              p === "core"
                                ? "major core, math, sciences, ethics & languages"
                                : +p > 0
                                  ? p + " credits"
                                  : fmt(p),
                            )
                            .join(" + ")}{" "}
                          {c.note}
                        </small>
                      )}
                    </div>
                    <span className="credit">{c.cr} cr</span>
                    <label className={"pill " + c.state.split(" ")[0]}>
                      {c.state === "Locked" && <LockKeyhole />}
                      {c.state}
                      <ChevronDown />
                      <select
                        disabled={disabled}
                        aria-label={c.id + " status"}
                        value={d[c.id] || ""}
                        onChange={(e) => refresh(c.id, e.target.value)}
                      >
                        <option value="">Not started</option>
                        <option value="active">In progress</option>
                        <option value="done">Completed</option>
                      </select>
                    </label>
                  </div>
                </div>
              );
            })}
          </article>
        </div>
        <footer>
          <Info />
          Remaining credits include courses in progress. Check zero-credit
          requirements separately.
        </footer>
      </main>
      <dialog ref={modal}>
        <button aria-label="Close" onClick={() => modal.current?.close()}>
          <X />
        </button>
        <h2>NSU CSE curriculum</h2>
        <p>
          130 credits plus the noncredit internship. Mark each completed course
          with its checkbox. Use the status menu for current courses. Approved
          waivers can be recorded as complete if they satisfy the full
          requirement.
        </p>
        <p>
          Credits count once per choice group. SEPS courses shared with
          University Core count only in SEPS. Record each separate lab,
          including zero-credit labs.
        </p>
        <p>
          Availability estimates use recorded courses. Locked courses can still
          be recorded for exceptions. Confirm placement, instructor consent, and
          older course codes with advising.
        </p>
        <p>
          The Registrar’s map takes priority for PHY 108, EEE 141, CHE 101 and
          CSE 331 where department descriptions differ. ENG 111 and CSE 173
          include the department’s additional prerequisites. CSE 499A requires
          100 credits and the listed core subjects.
        </p>
        <a
          href="https://ece.northsouth.edu/undergraduate/academics/programs/bs-cse/"
          target="_blank"
          rel="noreferrer"
        >
          Department requirements
        </a>{" "}
        ·{" "}
        <a
          href="https://www.northsouth.edu/assets/files/Registrar/Course/BSCSE---Flowchart.pdf"
          target="_blank"
          rel="noreferrer"
        >
          Registrar’s course map
        </a>
      </dialog>
    </>
  );
}
