import type { AnalyzeRequest } from '@pdf-insight/shared';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';

import type { ApiClient } from '../api/client';
import { checkExtractedDocument } from '../lib/document-checks';
import { toAppError } from '../lib/errors';
import { validatePdfFile } from '../lib/file-validation';
import {
  initialWorkflowState,
  workflowReducer,
  type ExtractedDocument,
  type WorkflowState,
} from '../lib/workflow';

export interface DocumentAnalysis {
  readonly state: WorkflowState;
  /** The open PDF, kept for the page preview while the document is on screen. */
  readonly pdf: PDFDocumentProxy | null;
  readonly selectFile: (file: File) => void;
  readonly retry: () => void;
  readonly cancel: () => void;
  readonly reset: () => void;
}

/**
 * Orchestrates the whole flow: validate → read the PDF in the browser → analyse → result.
 * Each selected file starts a new "run"; results of an older run are ignored, so a slow
 * response can never overwrite a newer document.
 */
export function useDocumentAnalysis(client: ApiClient): DocumentAnalysis {
  const [state, dispatch] = useReducer(workflowReducer, initialWorkflowState);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const runRef = useRef(0);
  const pdfRef = useRef<PDFDocumentProxy | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const releasePdf = useCallback(() => {
    const current = pdfRef.current;
    pdfRef.current = null;
    setPdf(null);
    if (current !== null) {
      void current.loadingTask.destroy();
    }
  }, []);

  const analyze = useCallback(
    async (document: ExtractedDocument, fileName: string, run: number) => {
      const controller = new AbortController();
      controllerRef.current = controller;
      dispatch({ type: 'analysisStarted', document, startedAt: Date.now() });
      try {
        const result = await client.analyze(toRequest(fileName, document), controller.signal);
        if (runRef.current === run) {
          dispatch({ type: 'analysisSucceeded', result });
        }
      } catch (error) {
        if (runRef.current === run) {
          dispatch({ type: 'failed', error: toAppError(error) });
        }
      } finally {
        if (controllerRef.current === controller) {
          controllerRef.current = null;
        }
      }
    },
    [client],
  );

  const processFile = useCallback(
    async (file: File) => {
      runRef.current += 1;
      const run = runRef.current;
      const isCurrent = () => runRef.current === run;
      controllerRef.current?.abort();
      releasePdf();

      const rejection = await validatePdfFile(file);
      if (!isCurrent()) {
        return;
      }
      if (rejection !== null) {
        dispatch({ type: 'fileRejected', error: { code: rejection, retryable: false } });
        return;
      }

      dispatch({ type: 'readingStarted', file: { name: file.name, size: file.size } });
      let document: ExtractedDocument;
      try {
        // PDF.js is loaded on demand, so the start screen stays light.
        const { extractDocument, loadPdf } = await import('../lib/pdf/extract');
        const loaded = await loadPdf(file);
        if (!isCurrent()) {
          void loaded.loadingTask.destroy();
          return;
        }
        pdfRef.current = loaded;
        setPdf(loaded);
        document = await extractDocument(loaded, (current, total) => {
          if (isCurrent()) {
            dispatch({ type: 'readingProgressed', current, total });
          }
        });
      } catch (error) {
        if (isCurrent()) {
          dispatch({ type: 'failed', error: toAppError(error) });
        }
        return;
      }
      if (!isCurrent()) {
        return;
      }

      const problem = checkExtractedDocument(document);
      if (problem !== null) {
        dispatch({
          type: 'documentRejected',
          document,
          error: { code: problem, retryable: false },
        });
        return;
      }
      await analyze(document, file.name, run);
    },
    [analyze, releasePdf],
  );

  const selectFile = useCallback(
    (file: File) => {
      void processFile(file);
    },
    [processFile],
  );

  const retry = useCallback(() => {
    if (state.status === 'failed' && state.document !== null) {
      void analyze(state.document, state.file.name, runRef.current);
    }
  }, [analyze, state]);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
  }, []);

  const reset = useCallback(() => {
    runRef.current += 1;
    controllerRef.current?.abort();
    releasePdf();
    dispatch({ type: 'reset' });
  }, [releasePdf]);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
      void pdfRef.current?.loadingTask.destroy();
    };
  }, []);

  return { state, pdf, selectFile, retry, cancel, reset };
}

function toRequest(fileName: string, document: ExtractedDocument): AnalyzeRequest {
  return { fileName, pageCount: document.pageCount, pages: [...document.pages] };
}
