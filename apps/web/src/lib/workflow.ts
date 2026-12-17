import type { AnalysisResult, PageText } from '@pdf-insight/shared';

import type { AppError } from './errors';
import type { HistoryEntry } from './history';

/**
 * The analysis workflow as an explicit state machine. Every screen of the app is derived
 * from one of these states, so impossible combinations (a result without a document,
 * a spinner after an error) cannot be represented.
 */

export interface SelectedFile {
  readonly name: string;
  readonly size: number;
}

export interface ExtractedDocument {
  readonly pageCount: number;
  readonly pages: readonly PageText[];
  /** Pages that still have no text after OCR (or without OCR). */
  readonly pagesWithoutText: readonly number[];
  /** Pages whose text was recognised with OCR (F-10). */
  readonly ocrPages: readonly number[];
  readonly characterCount: number;
}

export interface ReadingProgress {
  /** `text`: reading the text layer; `ocr`: recognising scanned pages. */
  readonly phase: 'text' | 'ocr';
  readonly current: number;
  readonly total: number | null;
}

export type WorkflowState =
  | { readonly status: 'idle'; readonly rejection: AppError | null }
  | { readonly status: 'reading'; readonly file: SelectedFile; readonly progress: ReadingProgress }
  | {
      readonly status: 'analyzing';
      readonly file: SelectedFile;
      readonly document: ExtractedDocument;
      readonly startedAt: number;
    }
  | {
      readonly status: 'success';
      readonly file: SelectedFile;
      readonly document: ExtractedDocument;
      readonly result: AnalysisResult;
    }
  | {
      readonly status: 'failed';
      readonly file: SelectedFile;
      readonly document: ExtractedDocument | null;
      readonly error: AppError;
    }
  /** A result opened from the local history (F-09); the PDF itself is not stored. */
  | { readonly status: 'archived'; readonly entry: HistoryEntry };

export type WorkflowAction =
  | { readonly type: 'fileRejected'; readonly error: AppError }
  | { readonly type: 'readingStarted'; readonly file: SelectedFile }
  | {
      readonly type: 'readingProgressed';
      readonly phase: ReadingProgress['phase'];
      readonly current: number;
      readonly total: number;
    }
  | {
      readonly type: 'documentRejected';
      readonly document: ExtractedDocument;
      readonly error: AppError;
    }
  | {
      readonly type: 'analysisStarted';
      readonly document: ExtractedDocument;
      readonly startedAt: number;
    }
  | { readonly type: 'analysisSucceeded'; readonly result: AnalysisResult }
  | { readonly type: 'failed'; readonly error: AppError }
  | { readonly type: 'historyOpened'; readonly entry: HistoryEntry }
  | { readonly type: 'reset' };

export const initialWorkflowState: WorkflowState = { status: 'idle', rejection: null };

export function workflowReducer(state: WorkflowState, action: WorkflowAction): WorkflowState {
  switch (action.type) {
    case 'fileRejected':
      return { status: 'idle', rejection: action.error };

    case 'readingStarted':
      return {
        status: 'reading',
        file: action.file,
        progress: { phase: 'text', current: 0, total: null },
      };

    case 'readingProgressed':
      return state.status === 'reading'
        ? {
            ...state,
            progress: { phase: action.phase, current: action.current, total: action.total },
          }
        : state;

    case 'documentRejected':
      return state.status === 'reading'
        ? { status: 'failed', file: state.file, document: action.document, error: action.error }
        : state;

    case 'analysisStarted':
      return state.status === 'reading' || state.status === 'failed'
        ? {
            status: 'analyzing',
            file: state.file,
            document: action.document,
            startedAt: action.startedAt,
          }
        : state;

    case 'analysisSucceeded':
      return state.status === 'analyzing'
        ? { status: 'success', file: state.file, document: state.document, result: action.result }
        : state;

    case 'failed':
      if (state.status === 'reading') {
        return { status: 'failed', file: state.file, document: null, error: action.error };
      }
      if (state.status === 'analyzing') {
        return {
          status: 'failed',
          file: state.file,
          document: state.document,
          error: action.error,
        };
      }
      return state;

    case 'historyOpened':
      return { status: 'archived', entry: action.entry };

    case 'reset':
      return initialWorkflowState;
  }
}
