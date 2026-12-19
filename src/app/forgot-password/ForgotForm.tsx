"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import AuthShell from "@/components/AuthShell";
import IconField from "@/components/IconField";
import { Mail } from "@/components/icons";
import { input, primaryButton } from "@/components/ui";

export default function ForgotForm({ expired }: { expired: boolean }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/confirm`,
    });
    setLoading(false);
    if (error) return setError(error.message);
    setSent(true);
  }

  return (
    <AuthShell title="Reset password" subtitle="We'll email you a link to choose a new one.">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {expired && (
          <p role="alert" className="text-sm text-danger">
            That link expired or was already used. Request a new one.
          </p>
        )}
        {sent ? (
          <p className="rounded-2xl border border-line bg-card p-4 text-center">
            If an account uses that email, a reset link is on its way. Check your inbox.
          </p>
        ) : (
          <>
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
            {error && (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            )}
            <button disabled={loading} className={primaryButton}>
              {loading ? "Sending..." : "Send reset link"}
            </button>
          </>
        )}
        <Link href="/login" className="mt-2 py-1 text-center text-sm underline underline-offset-4">
          Back to log in
        </Link>
      </form>
    </AuthShell>
  );
}
