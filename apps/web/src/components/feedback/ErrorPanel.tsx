import { CircleSlash, RotateCcw, TriangleAlert, Upload } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { errorTitleKey, pl } from '../../i18n/pl';
import type { AppError } from '../../lib/errors';
import { Button } from '../ui/Button';

interface ErrorPanelProps {
  readonly error: AppError;
  /** Retrying needs a document that was read successfully. */
  readonly canRetry: boolean;
  readonly onRetry: () => void;
  readonly onChooseAnother: () => void;
}

/** F-06 error state: what happened, in plain Polish, and the way forward. */
export function ErrorPanel({ error, canRetry, onRetry, onChooseAnother }: ErrorPanelProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const titleKey = errorTitleKey(error.code);
  const isCancelled = titleKey === 'cancelled';
  const showRetry = canRetry && (error.retryable || isCancelled);

  useEffect(() => {
    headingRef.current?.focus();
  }, [error]);

  return (
    <section
      aria-labelledby="error-title"
      className="rounded-2xl border border-rule bg-paper p-6 sm:p-8"
    >
      <div className="flex flex-col gap-5 sm:flex-row">
        <span
          aria-hidden="true"
          className={`flex size-11 shrink-0 items-center justify-center rounded-full ${
            isCancelled ? 'bg-desk text-ink' : 'bg-danger-soft text-danger'
          }`}
        >
          {isCancelled ? <CircleSlash className="size-5" /> : <TriangleAlert className="size-5" />}
        </span>
        <div className="min-w-0">
          <h2 id="error-title" ref={headingRef} tabIndex={-1} className="type-heading text-2xl">
            {pl.errorTitles[titleKey]}
          </h2>
          <p role="alert" className="mt-2 max-w-[60ch] leading-relaxed text-ink-soft">
            {pl.errors[error.code]}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {showRetry && (
              <Button variant="dark" icon={RotateCcw} onClick={onRetry}>
                {pl.errorPanel.retry}
              </Button>
            )}
            <Button
              variant={showRetry ? 'secondary' : 'dark'}
              icon={Upload}
              onClick={onChooseAnother}
            >
              {pl.errorPanel.chooseAnother}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
