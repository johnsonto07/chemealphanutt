"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { safeNext } from "@/lib/next";
import PasswordInput from "@/components/PasswordInput";
import { createClient } from "@/lib/supabase/client";
import { input, primaryButton } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  // Carries ?next= between login and sign-up, e.g. from an invite link.
  const [qs, setQs] = useState("");
  useEffect(() => setQs(window.location.search), []);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setLoading(false);
      return setError(
        error.message === "Invalid login credentials" ? "Wrong email or password." : error.message,
      );
    }
    router.push(safeNext(new URLSearchParams(window.location.search).get("next")));
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pt-16">
      <div className="mb-4 flex flex-col items-center gap-2 text-center">
        <h1 className="text-5xl font-bold tracking-tight">presence</h1>
        <p className="text-muted">go to class. compete with friends. prove your presence.</p>
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-sm text-muted">Email</span>
        <input
          className={input}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm text-muted">Password</span>
        <PasswordInput
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />
      </label>
      <button disabled={loading} className={primaryButton}>
        {loading ? "Logging in..." : "Log in"}
      </button>
      {error && <p className="text-sm text-red-300">{error}</p>}
      <div className="flex justify-between text-sm">
        <Link href={`/signup${qs}`} className="underline">
          Create account
        </Link>
        <Link href="/forgot-password" className="underline">
          Forgot password?
        </Link>
      </div>
    </form>
  );
}
