import type { AnalysisResult } from '@pdf-insight/shared';
import { Check, Copy, Download } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { pl } from '../../i18n/pl';
import { toPrettyJson } from '../../lib/download';
import { tokenizeJson, type JsonTokenKind } from '../../lib/json-tokens';
import { Button } from '../ui/Button';

const TOKEN_CLASSES: Record<JsonTokenKind, string> = {
  key: 'text-marker',
  string: 'text-[#e9ece5]',
  number: 'text-[#f7c873]',
  literal: 'text-[#9fc3ff]',
  punctuation: 'text-white/50',
  space: '',
};

type CopyState = 'idle' | 'copied' | 'failed';

interface JsonSectionProps {
  readonly result: AnalysisResult;
  readonly onDownload: () => void;
}

/** F-05: JSON preview with syntax colouring (rendered as text, never as HTML), copy and download. */
export function JsonSection({ result, onDownload }: JsonSectionProps) {
  const json = useMemo(() => toPrettyJson(result), [result]);
  const tokens = useMemo(() => tokenizeJson(json), [json]);
  const [copyState, setCopyState] = useState<CopyState>('idle');

  useEffect(() => {
    if (copyState === 'idle') {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setCopyState('idle');
    }, 2000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [copyState]);

  const copy = () => {
    navigator.clipboard.writeText(json).then(
      () => {
        setCopyState('copied');
      },
      () => {
        setCopyState('failed');
      },
    );
  };

  const copyLabel =
    copyState === 'copied'
      ? pl.json.copied
      : copyState === 'failed'
        ? pl.json.copyFailed
        : pl.json.copy;

  return (
    <section
      aria-labelledby="json-title"
      className="overflow-hidden rounded-2xl bg-code text-white"
    >
      <div className="flex flex-col gap-4 border-b border-white/10 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div>
          <h3 id="json-title" className="type-heading text-xl">
            {pl.json.title}
          </h3>
          <p className="mt-1 text-sm text-white/65">{pl.json.description}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            icon={copyState === 'copied' ? Check : Copy}
            onClick={copy}
            className="border border-white/20 text-white hover:border-white/50"
            variant="quiet"
          >
            <span aria-live="polite">{copyLabel}</span>
          </Button>
          <Button size="sm" variant="primary" icon={Download} onClick={onDownload}>
            {pl.json.download}
          </Button>
        </div>
      </div>
      <pre
        tabIndex={0}
        role="region"
        aria-label={pl.json.viewerLabel}
        className="max-h-[30rem] overflow-auto px-5 py-5 font-mono text-[0.8125rem] leading-6 break-words whitespace-pre-wrap sm:px-8"
      >
        <code>
          {tokens.map((token, index) => (
            <span key={index} className={TOKEN_CLASSES[token.kind]}>
              {token.text}
            </span>
          ))}
        </code>
      </pre>
    </section>
  );
}
