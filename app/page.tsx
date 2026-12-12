"use client";
import { createClient } from "@supabase/supabase-js";
import { useState, useEffect, type FormEvent } from "react";
import Tracker from "./Tracker";
export default function Page() {
  const [loginOpen, showLogin] = useState(false);
  const [client] = useState(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
      key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key || typeof window === "undefined") return null;
    try {
      return createClient(url, key, { auth: { detectSessionInUrl: false } });
    } catch {
      return null;
    }
  });
  const [owner, setOwner] = useState<string | null>(null);
  const [waiting, wait] = useState(true),
    [error, report] = useState("");
  useEffect(() => {
    if (!client) {
      report("Configure Supabase using the deployment guide.");
      wait(false);
      return;
    }
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_, session) => {
      if (session) showLogin(false);
      setOwner(session?.user.id ?? null);
      wait(false);
    });
    return () => subscription.unsubscribe();
  }, [client]);
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!client) return;
    const form = new FormData(e.currentTarget);
    report("");
    wait(true);
    try {
      const result = await client.auth.signInWithPassword({
        email: String(form.get("email")).trim(),
        password: String(form.get("password")),
      });
      if (result.error)
        report("Sign-in failed. Check your email and password.");
    } catch {
      report("Could not reach the sign-in service.");
    } finally {
      wait(false);
    }
  }
  async function logout() {
    if (!client) return;
    setOwner(null);
    wait(true);
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
    } catch {
      report(
        "Sign-out could not be confirmed. Clear site data on this device.",
      );
    } finally {
      wait(false);
    }
  }
  if (owner && client)
    return (
      <Tracker key={owner} client={client} owner={owner} logout={logout} />
    );
  if (!loginOpen)
    return (
      <Tracker
        key="local"
        owner=""
        client={null}
        logout={() => showLogin(true)}
        offerSync={!!client}
        pending={waiting}
      />
    );
  return (
    <main className="login">
      <article>
        <img src="/favicon.svg" alt="" width="46" />
        <h1>CourseTrack</h1>
        <p>
          Sync across devices. Your browser checklist stays separate. You can
          copy it to an empty cloud account after signing in.
        </p>
        <form onSubmit={login}>
          <label>
            Email
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <button disabled={waiting || !client}>
            {waiting ? "Connecting…" : "Sign in"}
          </button>
        </form>
        <button
          type="button"
          disabled={waiting}
          onClick={() => showLogin(false)}
        >
          Back to tracker
        </button>
        {error && <p role="alert">{error}</p>}
      </article>
    </main>
  );
}
