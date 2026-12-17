import { FlaskConical } from 'lucide-react';

import { pl } from '../../i18n/pl';

export function DemoBanner() {
  return (
    <aside aria-label={pl.app.demoLabel} className="bg-ink text-white">
      <p className="mx-auto flex max-w-6xl items-start gap-2.5 px-4 py-2.5 text-sm sm:px-6">
        <FlaskConical className="mt-0.5 size-4 shrink-0 text-marker" aria-hidden="true" />
        {pl.app.demoBanner}
      </p>
    </aside>
  );
}
