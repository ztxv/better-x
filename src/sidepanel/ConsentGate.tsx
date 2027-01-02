import { useEffect, useState, type ReactNode } from 'react';
import { DISCLOSURE } from '#edition/consent';
import { PRODUCT_NAME } from '#edition/brand';
import { giveConsent, hasConsent, onConsent } from '../lib/consent';

/**
 * Shows the panel only once the person has agreed to what the extension does with their data, in
 * an edition that asks. The welcome page asks first; this is for someone who closed it.
 */
export function ConsentGate({ children }: { children: ReactNode }) {
  const [yes, setYes] = useState<boolean | null>(DISCLOSURE ? null : true);
  useEffect(() => {
    if (!DISCLOSURE) return;
    const stop = onConsent(() => setYes(true));
    // Agreeing on another page while this is read must not be undone by the older answer.
    void hasConsent().then(
      (answer) => setYes((now) => now || answer),
      () => setYes((now) => now ?? false),
    );
    return stop;
  }, []);
  if (yes) return children;
  if (yes === null || !DISCLOSURE) return null;
  return (
    <main className="consent">
      <p className="consent-name">{PRODUCT_NAME}</p>
      <h1>{DISCLOSURE.title}</h1>
      <dl>
        {DISCLOSURE.points.map(({ title, text }) => (
          <div key={title}>
            <dt>{title}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      <p>{DISCLOSURE.promise}</p>
      <button type="button" className="consent-agree" onClick={() => void giveConsent()}>
        Agree and start
      </button>
      <p className="consent-note">
        Nothing runs on X until you agree.{' '}
        <a href={DISCLOSURE.policy} target="_blank" rel="noreferrer">
          Privacy policy
        </a>
      </p>
    </main>
  );
}
