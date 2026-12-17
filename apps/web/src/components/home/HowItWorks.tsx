import { Download, FileUp, ScanText, Sparkles, type LucideIcon } from 'lucide-react';

import { pl } from '../../i18n/pl';

const STEP_ICONS: readonly LucideIcon[] = [FileUp, ScanText, Sparkles, Download];

export function HowItWorks() {
  return (
    <section aria-labelledby="steps-title">
      <h2 id="steps-title" className="text-lg font-semibold">
        {pl.steps.title}
      </h2>
      <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {pl.steps.items.map((step, index) => {
          const Icon = STEP_ICONS[index] ?? Sparkles;
          return (
            <li key={step.title} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2">
                <Icon className="size-5 text-brand-700" aria-hidden="true" />
                <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  {pl.steps.stepLabel} {index + 1}
                </span>
              </div>
              <h3 className="mt-2 font-medium">{step.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{step.description}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
