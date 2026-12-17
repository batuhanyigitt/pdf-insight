import type { ReactNode } from 'react';

interface ResultSectionProps {
  readonly id: string;
  readonly title: string;
  /** Short supporting fact shown next to the title, e.g. the number of items. */
  readonly aside?: string;
  readonly children: ReactNode;
}

export function ResultSection({ id, title, aside, children }: ResultSectionProps) {
  return (
    <section aria-labelledby={id} className="border-t border-rule px-5 py-8 sm:px-8">
      <div className="flex items-baseline justify-between gap-4">
        <h3 id={id} className="type-heading text-xl">
          {title}
        </h3>
        {aside !== undefined && <p className="text-sm text-graphite">{aside}</p>}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function EmptyNote({ children }: { readonly children: ReactNode }) {
  return <p className="text-sm text-graphite">{children}</p>;
}
