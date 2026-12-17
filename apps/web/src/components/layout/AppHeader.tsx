import { FileSearch } from 'lucide-react';

import { pl } from '../../i18n/pl';

export function AppHeader() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-4 sm:px-6">
        <span
          className="flex size-9 items-center justify-center rounded-lg bg-brand-700 text-white"
          aria-hidden="true"
        >
          <FileSearch className="size-5" />
        </span>
        <p className="text-lg font-semibold tracking-tight">{pl.app.name}</p>
      </div>
    </header>
  );
}
