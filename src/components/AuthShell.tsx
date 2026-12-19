import Wordmark from "@/components/Wordmark";
import { SCENES } from "@/lib/banners";

// Sign-in pages: the night campus scene on top, the form on a dark sheet.
export default function AuthShell({ title, subtitle, children }: { title?: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="-mx-4 -mt-[calc(env(safe-area-inset-top)+1rem)] -mb-[calc(env(safe-area-inset-bottom)+7rem)] flex min-h-dvh flex-col">
      <div className="relative h-[34dvh] min-h-48 shrink-0 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={SCENES.login} alt="" width={768} height={512} className="h-full w-full object-cover object-[50%_35%]" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-background to-transparent" />
      </div>
      <div className="relative -mt-8 flex flex-1 flex-col gap-5 rounded-t-3xl border-t border-line bg-background px-6 pt-7 pb-[calc(env(safe-area-inset-bottom)+2rem)]">
        <div className="flex flex-col items-center gap-1.5 text-center">
          <Wordmark className="text-5xl" />
          {title && <h1 className="mt-1 text-xl font-bold">{title}</h1>}
          {subtitle && <p className="text-muted">{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
