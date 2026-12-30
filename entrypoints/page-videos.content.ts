import { answerVideoRequests } from '../src/x/page-videos';

/** The half of `src/x/page-videos.ts` that must run in X's own world to see X's data. */
export default defineContentScript({
  matches: ['https://x.com/*', 'https://twitter.com/*'],
  runAt: 'document_idle',
  world: 'MAIN',
  main() {
    answerVideoRequests();
  },
});
