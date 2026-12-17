import { Code2 } from 'lucide-react';
import type { MouseEvent } from 'react';

import { pl } from '../../i18n/pl';
import { BrandMark } from './BrandMark';

const REPOSITORY_URL = 'https://github.com/batuhanyigitt/pdf-insight';
const HOME_URL = import.meta.env.BASE_URL;

export function AppHeader({ onHome }: { readonly onHome: () => void }) {
  const handleHome = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    onHome();
  };

  return (
    <header className="border-b border-rule bg-paper">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <a href={HOME_URL} onClick={handleHome} className="flex items-center gap-2.5">
          <BrandMark className="size-8" />
          <span className="type-heading text-lg">{pl.app.name}</span>
        </a>
        <a
          href={REPOSITORY_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-ink-soft hover:bg-ink/5 hover:text-ink"
        >
          <Code2 className="size-4" aria-hidden="true" />
          {pl.app.repository}
        </a>
      </div>
    </header>
  );
}
