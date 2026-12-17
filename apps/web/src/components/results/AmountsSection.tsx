import type { Amount } from '@pdf-insight/shared';

import { pl } from '../../i18n/pl';
import { formatAmount } from '../../lib/format';
import { EmptyNote, ResultSection } from './ResultSection';

export function AmountsSection({ amounts }: { readonly amounts: readonly Amount[] }) {
  return (
    <ResultSection
      id="amounts-title"
      title={pl.results.amounts}
      {...(amounts.length > 0 && { aside: pl.results.amountCount(amounts.length) })}
    >
      {amounts.length === 0 ? (
        <EmptyNote>{pl.results.empty.amounts}</EmptyNote>
      ) : (
        <table className="w-full border-collapse text-left">
          <thead className="sr-only sm:not-sr-only">
            <tr className="text-xs font-medium text-graphite">
              <th scope="col" className="pb-2 font-medium sm:w-[14rem]">
                {pl.results.amountColumn}
              </th>
              <th scope="col" className="pb-2 font-medium">
                {pl.results.contextColumn}
              </th>
            </tr>
          </thead>
          <tbody>
            {amounts.map((amount, index) => (
              <tr
                key={`${String(amount.value)}-${amount.context}-${String(index)}`}
                className="flex flex-col gap-1 border-t border-rule py-3 sm:table-row"
              >
                <td className="align-top sm:py-3 sm:pr-6">
                  <mark className="marker marker-sweep bg-transparent font-semibold whitespace-nowrap text-ink tabular-nums">
                    {formatAmount(amount.value, amount.currency)}
                  </mark>
                  {amount.currency === null && (
                    <span className="ml-2 text-xs text-graphite">{pl.results.noCurrency}</span>
                  )}
                </td>
                <td className="align-top text-ink-soft sm:py-3">{amount.context}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </ResultSection>
  );
}
