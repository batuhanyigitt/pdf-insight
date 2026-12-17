import { ShieldCheck } from 'lucide-react';

import { pl } from '../../i18n/pl';

/** Security requirement from the brief: users are told that the file content goes to an AI API. */
export function AiProcessingNotice() {
  return (
    <aside
      aria-labelledby="privacy-title"
      className="flex gap-3 rounded-xl border border-brand-100 bg-brand-50 p-4 text-sm"
    >
      <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand-700" aria-hidden="true" />
      <div>
        <h2 id="privacy-title" className="font-semibold text-brand-800">
          {pl.privacy.title}
        </h2>
        <p className="mt-1 text-slate-700">{pl.privacy.body}</p>
      </div>
    </aside>
  );
}
