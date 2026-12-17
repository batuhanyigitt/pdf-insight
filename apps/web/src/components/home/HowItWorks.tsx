import { pl } from '../../i18n/pl';

/** The four steps of the flow from the brief; numbered because they are a real sequence. */
export function HowItWorks() {
  return (
    <section aria-labelledby="steps-title">
      <h2 id="steps-title" className="type-heading text-lg">
        {pl.home.stepsTitle}
      </h2>
      <ol className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2">
        {pl.home.steps.map((step, index) => (
          <li key={step.title} className="flex gap-4">
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full border border-ink text-sm font-semibold tabular-nums"
            >
              {index + 1}
            </span>
            <div>
              <h3 className="font-semibold">{step.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-graphite">{step.description}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
