import { apiClient, type ApiClient } from './client';

/**
 * Demo mode serves a sample result without calling the AI, so the interface can be
 * reviewed before the LLM integration is configured. It exists only on the dev server:
 * `import.meta.env.DEV` is false in production builds, so this branch and the demo
 * module are removed from the bundle.
 */
export const isDemoMode = import.meta.env.DEV && import.meta.env.VITE_DEMO_MODE === 'true';

const demoClient: ApiClient = {
  async analyze(request, signal) {
    const { analyzeWithDemo } = await import('./demo/demo-client');
    return analyzeWithDemo(request, signal);
  },
};

export const analysisClient: ApiClient = isDemoMode ? demoClient : apiClient;
