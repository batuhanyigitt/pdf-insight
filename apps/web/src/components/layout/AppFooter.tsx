import { pl } from '../../i18n/pl';

export function AppFooter() {
  return (
    <footer className="border-t border-rule">
      <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-sm text-graphite sm:flex-row sm:justify-between sm:px-6">
        <p>{pl.footer.note}</p>
        <p>{pl.footer.schemaVersion}</p>
      </div>
    </footer>
  );
}
