"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { safeNext } from "@/lib/next";
import PasswordInput from "@/components/PasswordInput";
import { createClient } from "@/lib/supabase/client";
import AuthShell from "@/components/AuthShell";
import IconField from "@/components/IconField";
import { Lock, Mail } from "@/components/icons";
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
    <AuthShell subtitle="go to class. compete with friends. prove your presence.">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <IconField label="Email" icon={<Mail />}>
          <input
            className={input}
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </IconField>
        <IconField label="Password" icon={<Lock />}>
          <PasswordInput
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </IconField>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <button disabled={loading} className={`${primaryButton} mt-1`}>
          {loading ? "Logging in..." : "Log in"}
        </button>
        <div className="mt-2 flex flex-col items-center gap-3 text-sm">
          <Link href={`/signup${qs}`} className="py-1 underline underline-offset-4">
            Create account
          </Link>
          <Link href="/forgot-password" className="py-1 text-muted underline underline-offset-4">
            Forgot password?
          </Link>
        </div>
      </form>
    </AuthShell>
  );
}
