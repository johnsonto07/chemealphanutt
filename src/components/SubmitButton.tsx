"use client";

import { useFormStatus } from "react-dom";

// A form's submit button that disables itself while the form is sending, so
// a double tap can't submit twice. Optionally asks first.
export default function SubmitButton({
  children,
  pendingText,
  confirmMessage,
  className,
}: {
  children: React.ReactNode;
  pendingText?: string;
  confirmMessage?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className={className}
      onClick={(e) => {
        if (confirmMessage && !confirm(confirmMessage)) e.preventDefault();
      }}
    >
      {pending ? (pendingText ?? children) : children}
    </button>
  );
}
