// A form field with an icon inside the input on the left. The label stays
// readable by screen readers; `hint` shows under the input.
export default function IconField({
  label,
  icon,
  hint,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="sr-only">{label}</span>
      <span className="relative block [&_input]:pl-12">
        <span className="pointer-events-none absolute inset-y-0 left-0 z-10 flex w-12 items-center justify-center text-muted">
          {icon}
        </span>
        {children}
      </span>
      {hint && <span className="px-1 text-xs text-muted">{hint}</span>}
    </label>
  );
}
