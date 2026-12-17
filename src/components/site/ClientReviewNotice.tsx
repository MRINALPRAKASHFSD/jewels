import type { ReactNode } from "react";

export function ClientReviewNotice({
  title = "Review draft",
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <aside
      role="note"
      aria-label={title}
      className="border-y border-champagne/30 bg-secondary/50 py-5"
    >
      <div className="mx-auto flex w-full max-w-[1440px] gap-4 px-5 text-sm leading-relaxed sm:px-8 lg:px-14">
        <span className="eyebrow mt-1 shrink-0 text-champagne">{title}</span>
        <p className="max-w-4xl text-muted-foreground">{children}</p>
      </div>
    </aside>
  );
}
