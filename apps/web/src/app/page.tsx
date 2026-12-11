"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { ThemeToggle } from "@/lib/theme";

export default function HomePage() {
  const { user, loading, login, signup } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user && !success) router.replace("/app");
  }, [loading, user, router, success]);

  function switchMode(next: "login" | "signup") {
    setMode(next);
    setError(null);
    setSuccess(null);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      if (mode === "login") {
        await login(email, password);
        setSuccess("Logged in. Opening your library…");
      } else {
        await signup(email, password);
        setSuccess("Account created. Opening your library…");
      }
      window.setTimeout(() => router.push("/app"), 700);
    } catch (err) {
      setSuccess(null);
      setError(
        err instanceof Error
          ? err.message
          : mode === "signup"
            ? "Could not create account. Try again."
            : "Could not log in. Check your email and password.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative min-h-screen px-6 py-10 md:px-10">
      <div className="absolute top-5 right-5 md:top-8 md:right-8">
        <ThemeToggle />
      </div>
      <div className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-6xl items-center gap-12 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="max-w-xl">
          <p className="mb-4 text-sm font-medium tracking-[0.18em] text-[var(--accent)] uppercase">
            ViralLens
          </p>
          <h1 className="display text-5xl leading-[1.05] text-[var(--ink)] md:text-6xl">
            Chat with your documents.
          </h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-[var(--muted)]">
            Upload private PDFs and text files, then ask plain-language questions.
            Answers stay grounded in your files and show where they came from.
          </p>
        </section>

        <section className="rounded-3xl border border-[var(--line)] bg-[var(--panel)] p-8 shadow-[var(--shadow)]">
          <div className="mb-6 flex gap-2 rounded-full bg-[var(--chip)] p-1">
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className={`flex-1 rounded-full px-4 py-2 text-sm font-medium transition ${
                mode === "signup"
                  ? "bg-[var(--ink)] text-[var(--on-ink)]"
                  : "text-[var(--muted)]"
              }`}
            >
              Sign up
            </button>
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`flex-1 rounded-full px-4 py-2 text-sm font-medium transition ${
                mode === "login"
                  ? "bg-[var(--ink)] text-[var(--on-ink)]"
                  : "text-[var(--muted)]"
              }`}
            >
              Log in
            </button>
          </div>

          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <label className="block">
              <span className="mb-1.5 block text-sm text-[var(--muted)]">Email</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                aria-invalid={Boolean(error)}
                className="w-full rounded-2xl border border-[var(--line)] bg-[var(--input-bg)] px-4 py-3 outline-none ring-[var(--accent)] focus:ring-2"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm text-[var(--muted)]">
                Password (8+ characters)
              </span>
              <input
                type="password"
                required
                minLength={8}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
                aria-invalid={Boolean(error)}
                className="w-full rounded-2xl border border-[var(--line)] bg-[var(--input-bg)] px-4 py-3 outline-none ring-[var(--accent)] focus:ring-2"
              />
            </label>

            <div aria-live="polite" className="min-h-[3rem]">
              {error ? (
                <p
                  role="alert"
                  className="rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
                >
                  {error}
                </p>
              ) : null}
              {success ? (
                <p className="rounded-2xl border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-4 py-3 text-sm text-[var(--accent)]">
                  {success}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={busy || loading || Boolean(success)}
              className="w-full rounded-2xl bg-[var(--accent)] px-4 py-3 font-medium text-[var(--on-accent)] transition hover:brightness-95 disabled:opacity-60"
            >
              {busy
                ? mode === "signup"
                  ? "Creating account…"
                  : "Logging in…"
                : success
                  ? "Redirecting…"
                  : mode === "signup"
                    ? "Create account"
                    : "Log in"}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
