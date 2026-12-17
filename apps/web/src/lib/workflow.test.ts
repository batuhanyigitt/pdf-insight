import { createValidAnalysisResult } from '@pdf-insight/shared/testing';
import { describe, expect, it } from 'vitest';

import {
  initialWorkflowState,
  workflowReducer,
  type ExtractedDocument,
  type WorkflowAction,
  type WorkflowState,
} from './workflow';

const file = { name: 'umowa.pdf', size: 1024 };
const document: ExtractedDocument = {
  pageCount: 2,
  pages: [
    { pageNumber: 1, text: 'Treść' },
    { pageNumber: 2, text: '' },
  ],
  pagesWithoutText: [2],
  ocrPages: [],
  characterCount: 5,
};

function run(...actions: WorkflowAction[]): WorkflowState {
  return actions.reduce(workflowReducer, initialWorkflowState);
}

describe('workflowReducer', () => {
  it('goes from reading through analysis to a result', () => {
    const state = run(
      { type: 'readingStarted', file },
      { type: 'readingProgressed', phase: 'text', current: 1, total: 2 },
      { type: 'analysisStarted', document, startedAt: 0 },
      { type: 'analysisSucceeded', result: createValidAnalysisResult() },
    );
    expect(state.status).toBe('success');
  });

  it('tracks reading progress', () => {
    const state = run(
      { type: 'readingStarted', file },
      { type: 'readingProgressed', phase: 'ocr', current: 1, total: 2 },
    );
    expect(state).toMatchObject({
      status: 'reading',
      progress: { phase: 'ocr', current: 1, total: 2 },
    });
  });

  it('keeps the document when the analysis fails, so it can be retried', () => {
    const failed = run(
      { type: 'readingStarted', file },
      { type: 'analysisStarted', document, startedAt: 0 },
      { type: 'failed', error: { code: 'AI_UPSTREAM_ERROR', retryable: true } },
    );
    expect(failed).toMatchObject({ status: 'failed', document });

    const retried = workflowReducer(failed, { type: 'analysisStarted', document, startedAt: 1 });
    expect(retried.status).toBe('analyzing');
  });

  it('has no document when reading the PDF fails', () => {
    const state = run(
      { type: 'readingStarted', file },
      { type: 'failed', error: { code: 'PDF_ENCRYPTED', retryable: false } },
    );
    expect(state).toMatchObject({ status: 'failed', document: null });
  });

  it('keeps the extracted document when it cannot be analysed', () => {
    const state = run(
      { type: 'readingStarted', file },
      { type: 'documentRejected', document, error: { code: 'TEXT_TOO_SHORT', retryable: false } },
    );
    expect(state).toMatchObject({ status: 'failed', document, error: { code: 'TEXT_TOO_SHORT' } });
  });

  it('shows a rejected file on the start screen', () => {
    const state = run({
      type: 'fileRejected',
      error: { code: 'FILE_TOO_LARGE', retryable: false },
    });
    expect(state).toEqual({
      status: 'idle',
      rejection: { code: 'FILE_TOO_LARGE', retryable: false },
    });
  });

  it('ignores events that do not belong to the current state', () => {
    const idle = run({ type: 'analysisSucceeded', result: createValidAnalysisResult() });
    expect(idle).toBe(initialWorkflowState);
  });

  it('opens a result from the history', () => {
    const entry = {
      id: '1',
      savedAt: '2026-12-17T10:00:00.000Z',
      fileName: 'umowa.pdf',
      fileSize: 1,
      result: createValidAnalysisResult(),
    };
    expect(run({ type: 'historyOpened', entry })).toEqual({ status: 'archived', entry });
  });

  it('returns to the start screen on reset', () => {
    const state = run({ type: 'readingStarted', file }, { type: 'reset' });
    expect(state).toBe(initialWorkflowState);
  });
});
