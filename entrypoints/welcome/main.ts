import { DISCLOSURE } from '#edition/consent';
import { giveConsent, hasConsent, onConsent } from '../../src/lib/consent';

const ask = document.getElementById('ask')!;
const start = document.getElementById('start')!;

function show(agreed: boolean) {
  ask.hidden = agreed;
  start.hidden = !agreed;
}

if (DISCLOSURE) {
  ask.querySelector('h1')!.textContent = DISCLOSURE.title;
  ask.querySelector('ul')!.append(
    ...DISCLOSURE.points.map(({ title, text }) => {
      const item = document.createElement('li');
      const heading = document.createElement('h2');
      const body = document.createElement('p');
      heading.textContent = title;
      body.textContent = text;
      item.append(heading, body);
      return item;
    }),
  );
  ask.querySelector('.promise')!.textContent = DISCLOSURE.promise;
  ask.querySelector('a')!.href = DISCLOSURE.policy;
  ask.querySelector('button')!.addEventListener('click', () => void giveConsent());
  // Also when the answer is given in the panel while this page is open.
  onConsent(() => {
    const here = ask.contains(document.activeElement);
    show(true);
    if (here) start.querySelector('h1')!.focus();
  });
}
void hasConsent().then(show, () => show(false));
