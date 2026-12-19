"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import AuthShell from "@/components/AuthShell";
import IconField from "@/components/IconField";
import { Lock } from "@/components/icons";
import PasswordInput from "@/components/PasswordInput";
import { createClient } from "@/lib/supabase/client";
import { primaryButton } from "@/components/ui";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (password !== confirm) return setError("Passwords don't match.");

    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setLoading(false);
      return setError(error.message);
    }
    router.push("/");
    router.refresh();
  }

  return (
    <AuthShell title="Choose a new password">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <IconField label="New password" icon={<Lock />} hint="At least 8 characters.">
          <PasswordInput
            placeholder="New password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />
        </IconField>
        <IconField label="Confirm new password" icon={<Lock />}>
          <PasswordInput
            placeholder="Confirm new password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            required
          />
        </IconField>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <button disabled={loading} className={primaryButton}>
          {loading ? "Saving..." : "Save password"}
        </button>
      </form>
    </AuthShell>
  );
}
