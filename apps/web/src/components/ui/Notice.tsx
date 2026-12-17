import { CircleAlert, Info, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

type NoticeTone = 'caution' | 'info';

const TONES: Record<NoticeTone, { readonly icon: LucideIcon; readonly classes: string }> = {
  caution: { icon: CircleAlert, classes: 'border-[#f3d9b1] bg-caution-soft text-caution' },
  info: { icon: Info, classes: 'border-rule bg-desk text-ink-soft' },
};

export function Notice({
  tone,
  children,
}: {
  readonly tone: NoticeTone;
  readonly children: ReactNode;
}) {
  const { icon: Icon, classes } = TONES[tone];
  return (
    <div className={`flex gap-3 rounded-xl border px-4 py-3 text-sm leading-relaxed ${classes}`}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}
