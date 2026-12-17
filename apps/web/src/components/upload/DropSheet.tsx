import { CircleAlert, FileUp } from 'lucide-react';
import { useEffect, useId, useState, type ChangeEvent, type DragEvent } from 'react';

import { pl } from '../../i18n/pl';
import type { AppError } from '../../lib/errors';

interface DropSheetProps {
  readonly onFile: (file: File) => void;
  readonly rejection: AppError | null;
}

/** Skeleton lines of the paper sheet; `marked` lines carry the highlighter stroke. */
const SHEET_LINES = [
  { width: 'w-[92%]', marked: false },
  { width: 'w-[78%]', marked: true },
  { width: 'w-[96%]', marked: false },
  { width: 'w-[64%]', marked: false },
  { width: 'w-[88%]', marked: true },
] as const;

/**
 * F-01: the drop zone drawn as a sheet of paper. The real control is a visually hidden
 * file input, so the zone works with a mouse, a keyboard (Tab, Enter) and screen readers.
 */
export function DropSheet({ onFile, rejection }: DropSheetProps) {
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const [isDragging, setIsDragging] = useState(false);

  // Dropping a file next to the zone must not make the browser navigate away to the PDF.
  useEffect(() => {
    const preventNavigation = (event: globalThis.DragEvent) => {
      event.preventDefault();
    };
    window.addEventListener('dragover', preventNavigation);
    window.addEventListener('drop', preventNavigation);
    return () => {
      window.removeEventListener('dragover', preventNavigation);
      window.removeEventListener('drop', preventNavigation);
    };
  }, []);

  const handleDragOver = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLLabelElement>) => {
    const next = event.relatedTarget;
    if (!(next instanceof Node) || !event.currentTarget.contains(next)) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files.item(0);
    if (file !== null) {
      onFile(file);
    }
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.item(0) ?? null;
    // Reset, so choosing the same file again still triggers a change.
    event.currentTarget.value = '';
    if (file !== null) {
      onFile(file);
    }
  };

  const describedBy = rejection === null ? hintId : `${errorId} ${hintId}`;

  return (
    <div>
      <label
        htmlFor={inputId}
        onDragEnter={handleDragOver}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`group relative block cursor-pointer overflow-hidden rounded-md bg-paper transition-[transform,box-shadow] duration-200 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-4 has-[input:focus-visible]:outline-ink ${
          isDragging
            ? '-translate-y-1 shadow-lift ring-2 ring-ink'
            : 'shadow-paper hover:shadow-lift'
        }`}
      >
        <input
          id={inputId}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          aria-label={pl.dropzone.choose}
          aria-describedby={describedBy}
          aria-invalid={rejection !== null}
          onChange={handleChange}
        />

        {/* Folded corner of the sheet. */}
        <span
          aria-hidden="true"
          className="absolute top-0 right-0 size-9 bg-[linear-gradient(225deg,var(--color-desk)_50%,var(--color-rule)_50%)]"
        />

        <span aria-hidden="true" className="block px-7 pt-9 sm:px-10 sm:pt-11">
          <span className="block h-3 w-2/5 rounded-[3px] bg-ink" />
          <span className="mt-6 flex flex-col gap-3">
            {SHEET_LINES.map((line, index) => (
              <span
                key={index}
                className={`block h-2.5 rounded-[3px] transition-colors duration-300 ${line.width} ${
                  line.marked || isDragging ? 'bg-marker' : 'bg-rule'
                }`}
              />
            ))}
          </span>
        </span>

        <span className="flex flex-col items-center px-7 pt-10 pb-9 text-center sm:px-10 sm:pb-11">
          <FileUp className="size-7 text-ink" aria-hidden="true" />
          <span className="type-heading mt-4 text-xl">
            {isDragging ? pl.dropzone.titleActive : pl.dropzone.title}
          </span>
          <span className="mt-2 text-sm text-graphite">{pl.dropzone.or}</span>
          <span className="mt-3 inline-flex h-11 items-center rounded-[10px] bg-ink px-5 text-[0.9375rem] font-semibold text-white transition-colors group-hover:bg-ink-soft">
            {pl.dropzone.choose}
          </span>
          <span id={hintId} className="mt-4 text-sm text-graphite">
            {pl.dropzone.hint}
          </span>
        </span>
      </label>

      {rejection !== null && (
        <p
          id={errorId}
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#f5c6c2] bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {pl.errors[rejection.code]}
        </p>
      )}
    </div>
  );
}
