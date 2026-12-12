"use client";
import { createClient, type AuthError } from "@supabase/supabase-js";
import { useState, useEffect, type FormEvent } from "react";
import Tracker from "./Tracker";
const sms = process.env.NEXT_PUBLIC_ENABLE_BD_SMS === "true";
function phoneNumber(raw: string) {
  const s = raw
    .replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 2534))
    .replace(/[ ()-]/g, "")
    .replace(/^\+?88/, "");
  return /^01[3-9]\d{8}$/.test(s) ? "+88" + s : "";
}
function reason(e: AuthError) {
  if (e.status === 429)
    return "Too many attempts. Wait a few minutes before trying again.";
  if (e.status === 403 || e.code === "signup_disabled")
    return "Registration may be disabled. Ask the site owner to check Supabase sign-ups and providers.";
  if (e.code === "invalid_credentials")
    return "Sign-in failed. Choose a verification code to access your account or create one.";
  if (e.code === "email_not_confirmed")
    return "Verify your email using a code first.";
  if (e.code === "otp_expired")
    return "The code is invalid or expired. Request another code.";
  if (e.code === "email_address_not_authorized")
    return "Email delivery is restricted. Ask the site owner to configure SMTP.";
  if (e.status >= 500)
    return "Delivery or authentication failed. Check the provider settings and Supabase Auth logs.";
  return e.message;
}
export default function Page() {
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
  const [owner, setOwner] = useState(""),
    [ready, setReady] = useState(false),
    [busy, wait] = useState(false),
    [error, report] = useState(""),
    [phone, usePhone] = useState(false),
    [address, change] = useState(""),
    [mode, step] = useState<"tracker" | "send" | "verify" | "password" | "set">(
      "tracker",
    );
  useEffect(() => {
    if (!client) {
      setReady(true);
      return;
    }
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      setOwner(session?.user.id || "");
      setReady(true);
      if (event === "SIGNED_OUT") step("tracker");
    });
    return () => subscription.unsubscribe();
  }, [client]);
  function go(m: typeof mode) {
    report("");
    step(m);
  }
  async function logout() {
    if (!client) return;
    wait(true);
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
      change("");
      go("tracker");
    } catch {
      window.alert(
        "Could not confirm sign-out. Clear site data on this device before sharing it.",
      );
    } finally {
      wait(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!client || busy) return;
    const data = new FormData(e.currentTarget);
    const password = String(data.get("password") ?? "");
    const token = String(data.get("code") ?? "").trim();
    const target = phone ? phoneNumber(address) : address.trim();
    report("");
    wait(true);
    try {
      if (mode === "set") {
        if (!owner) {
          go("send");
          return;
        }
        if ([...password].length < 15)
          return report("Use 15 or more characters.");
        if (password !== data.get("again"))
          return report("The two passwords do not match.");
        const r = await client.auth.updateUser({ password });
        if (r.error) return report(reason(r.error));
        change("");
        go("tracker");
        return;
      }
      if (!target)
        return report(
          phone
            ? "Enter a Bangladeshi mobile number such as 01712345678."
            : "Enter a valid email.",
        );
      const identity = phone ? { phone: target } : { email: target };
      if (mode === "send") {
        const r = await client.auth.signInWithOtp({
          ...identity,
          options: { shouldCreateUser: true },
        });
        if (r.error) return report(reason(r.error));
        change(target);
        go("verify");
        return;
      }
      if (mode === "verify") {
        const r = await client.auth.verifyOtp(
          phone
            ? { phone: target, token, type: "sms" }
            : { email: target, token, type: "email" },
        );
        if (r.error) return report(reason(r.error));
        if (!r.data.session)
          return report(
            "Verification did not start a session. Request another code.",
          );
        setOwner(r.data.session.user.id);
        go("set");
        return;
      }
      const r = await client.auth.signInWithPassword({ ...identity, password });
      if (r.error) return report(reason(r.error));
      change("");
      go("tracker");
    } catch {
      report(
        "Could not reach the authentication service. Check your connection.",
      );
    } finally {
      wait(false);
    }
  }
  if (mode === "tracker")
    return (
      <Tracker
        key={owner || "local"}
        owner={owner}
        client={owner ? client : null}
        offerSync={true}
        pending={!ready || busy}
        logout={owner ? logout : () => go("send")}
      />
    );
  const setup = mode === "set",
    verify = mode === "verify",
    pass = mode === "password";
  return (
    <main className="login">
      <article>
        <img src="/favicon.svg" alt="" width="46" />
        <h1>
          {setup
            ? "Verified"
            : verify
              ? "Enter your code"
              : pass
                ? "Sign in"
                : "Sync your progress"}
        </h1>
        {!client ? (
          <p>
            Cloud sync needs a Supabase URL and publishable key in Vercel. You
            can still use this browser.
          </p>
        ) : (
          <>
            <p>
              {setup
                ? "You’re signed in. Keep using codes or set a password for future visits. This replaces any existing password."
                : verify
                  ? "Enter the code sent to " + address + "."
                  : pass
                    ? "Use your CourseTrack password."
                    : "A code will verify your contact and create an account if needed. Use the same sign-in method on every device."}
            </p>
            {setup && (
              <button
                style={{ marginTop: 14 }}
                disabled={busy}
                onClick={() => {
                  change("");
                  go("tracker");
                }}
              >
                Continue without changing password
              </button>
            )}
            <form key={mode + String(phone)} onSubmit={submit}>
              {!verify && !setup && (
                <label>
                  {phone ? "Bangladesh mobile number" : "Email address"}
                  <input
                    required
                    value={address}
                    onChange={(e) => change(e.target.value)}
                    autoComplete={phone ? "tel" : "email"}
                    type={phone ? "tel" : "email"}
                    placeholder={phone ? "01XXXXXXXXX" : "you@example.com"}
                  />
                </label>
              )}
              {verify && (
                <label>
                  Verification code
                  <input
                    name="code"
                    required
                    inputMode="numeric"
                    pattern="[0-9]+"
                    autoComplete="one-time-code"
                  />
                </label>
              )}
              {(pass || setup) && (
                <label>
                  {setup ? "New password (15+ characters)" : "Password"}
                  <input
                    required
                    type="password"
                    name="password"
                    autoComplete={setup ? "new-password" : "current-password"}
                  />
                </label>
              )}
              {setup && (
                <label>
                  Confirm password
                  <input
                    required
                    name="again"
                    type="password"
                    autoComplete="new-password"
                  />
                </label>
              )}
              <button disabled={busy}>
                {busy
                  ? "Please wait…"
                  : setup
                    ? "Save password"
                    : verify
                      ? "Verify code"
                      : pass
                        ? "Sign in"
                        : "Send verification code"}
              </button>
            </form>
            {!setup && (
              <div style={{ display: "grid", gap: 8 }}>
                <button
                  disabled={busy}
                  onClick={() => go(mode === "send" ? "password" : "send")}
                >
                  {pass
                    ? "Use a code or reset password"
                    : verify
                      ? "Change address or request another code"
                      : "Use an existing password"}
                </button>
                {sms && !verify && (
                  <button
                    disabled={busy}
                    onClick={() => {
                      usePhone(!phone);
                      change("");
                      report("");
                    }}
                  >
                    {phone ? "Use email" : "Use a Bangladesh mobile number"}
                  </button>
                )}
              </div>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {!setup && (
          <button
            disabled={busy}
            style={{ background: "transparent", color: "#6044c3" }}
            onClick={() => {
              change("");
              go("tracker");
            }}
          >
            Back to tracker
          </button>
        )}
      </article>
    </main>
  );
}
