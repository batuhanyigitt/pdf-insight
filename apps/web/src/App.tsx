import { AiProcessingNotice } from './components/home/AiProcessingNotice';
import { HowItWorks } from './components/home/HowItWorks';
import { UploadPlaceholder } from './components/home/UploadPlaceholder';
import { AppFooter } from './components/layout/AppFooter';
import { AppHeader } from './components/layout/AppHeader';
import { pl } from './i18n/pl';

export function App() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only rounded-md bg-white px-3 py-2 font-medium text-brand-700 shadow focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        {pl.app.skipToContent}
      </a>
      <AppHeader />
      <main
        id="main"
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-10 sm:px-6"
      >
        <section aria-labelledby="intro-title" className="max-w-2xl">
          <h1
            id="intro-title"
            className="text-2xl font-bold tracking-tight text-balance sm:text-3xl"
          >
            {pl.intro.title}
          </h1>
          <p className="mt-3 text-slate-600">{pl.intro.description}</p>
        </section>
        <UploadPlaceholder />
        <AiProcessingNotice />
        <HowItWorks />
      </main>
      <AppFooter />
    </div>
  );
}
