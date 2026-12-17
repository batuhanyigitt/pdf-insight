import type { Entities } from '@pdf-insight/shared';
import { Building2 } from 'lucide-react';

import { pl } from '../../i18n/pl';
import { EmptyNote, ResultSection } from './ResultSection';

function initials(name: string): string {
  return name
    .split(/\s+/u)
    .filter((part) => part.length > 0)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export function PartiesSection({ entities }: { readonly entities: Entities }) {
  return (
    <ResultSection id="parties-title" title={pl.results.parties}>
      <div className="grid gap-8 sm:grid-cols-2">
        <div>
          <h4 className="text-sm font-medium text-graphite">{pl.results.organizations}</h4>
          {entities.organizations.length === 0 ? (
            <div className="mt-3">
              <EmptyNote>{pl.results.empty.organizations}</EmptyNote>
            </div>
          ) : (
            <ul className="mt-3 flex flex-col gap-2.5">
              {entities.organizations.map((organization) => (
                <li key={organization} className="flex items-start gap-3">
                  <span
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-desk"
                    aria-hidden="true"
                  >
                    <Building2 className="size-4 text-ink" />
                  </span>
                  <span className="pt-1 font-medium">{organization}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h4 className="text-sm font-medium text-graphite">{pl.results.people}</h4>
          {entities.people.length === 0 ? (
            <div className="mt-3">
              <EmptyNote>{pl.results.empty.people}</EmptyNote>
            </div>
          ) : (
            <ul className="mt-3 flex flex-col gap-2.5">
              {entities.people.map((person) => (
                <li key={person} className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex size-8 shrink-0 items-center justify-center rounded-full border border-rule-strong text-xs font-semibold text-ink-soft"
                  >
                    {initials(person)}
                  </span>
                  <span>{person}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </ResultSection>
  );
}
