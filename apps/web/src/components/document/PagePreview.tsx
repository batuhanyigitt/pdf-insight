import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { useEffect, useRef, useState } from 'react';

import { useElementWidth } from '../../hooks/useElementWidth';
import { pl } from '../../i18n/pl';

type PreviewStatus = 'loading' | 'ready' | 'error';

const MAX_PIXEL_RATIO = 2;

/** Renders one PDF page to a canvas sized to the available width (sharp on HiDPI screens). */
export function PagePreview({
  pdf,
  pageNumber,
}: {
  readonly pdf: PDFDocumentProxy;
  readonly pageNumber: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const width = useElementWidth(containerRef);
  const [status, setStatus] = useState<PreviewStatus>('loading');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null || width === 0) {
      return undefined;
    }
    let cancelled = false;
    // A function, not the variable itself: the flag changes while `render` awaits.
    const isCancelled = () => cancelled;
    let task: RenderTask | null = null;
    setStatus('loading');

    const render = async () => {
      const page = await pdf.getPage(pageNumber);
      if (isCancelled()) {
        return;
      }
      const pixelRatio = Math.min(Math.max(window.devicePixelRatio, 1), MAX_PIXEL_RATIO);
      const scale = (width / page.getViewport({ scale: 1 }).width) * pixelRatio;
      const viewport = page.getViewport({ scale });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      task = page.render({ canvas, viewport });
      await task.promise;
      if (!isCancelled()) {
        setStatus('ready');
      }
    };

    render().catch((error: unknown) => {
      const wasCancelled = error instanceof Error && error.name === 'RenderingCancelledException';
      if (!isCancelled() && !wasCancelled) {
        setStatus('error');
      }
    });

    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdf, pageNumber, width]);

  return (
    <div ref={containerRef} className="relative">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={pl.document.previewAlt(pageNumber)}
        className={`block h-auto w-full bg-white shadow-paper ${status === 'ready' ? '' : 'invisible'}`}
      />
      {status !== 'ready' && (
        <div className="absolute inset-0 flex items-center justify-center rounded-sm bg-paper p-6 text-center text-sm text-graphite">
          {status === 'loading' ? (
            <span className="flex items-center gap-2">
              <span className="size-4 animate-spin rounded-full border-2 border-rule border-t-ink" />
              {pl.document.previewLoading}
            </span>
          ) : (
            pl.document.previewError
          )}
        </div>
      )}
    </div>
  );
}
