import { SCHEMA_VERSION } from '@pdf-insight/shared';

import { pl } from '../../i18n/pl';

export function AppFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-6 text-sm text-slate-600 sm:flex-row sm:justify-between sm:px-6">
        <p>{pl.footer.note}</p>
        <p>
          {pl.footer.schemaVersion}: <span className="font-mono">{SCHEMA_VERSION}</span>
        </p>
      </div>
    </footer>
  );
}
