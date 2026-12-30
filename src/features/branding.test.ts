// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Runtime } from '../runtime';
import { Scope } from '../runtime/scope';
import { twitterName, twitterTitle } from './branding';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const runtime = {} as Runtime;

beforeEach(() => {
  document.head.innerHTML = '<title>Home / X</title>';
});
afterEach(() => {
  document.head.innerHTML = '';
});

describe('twitterTitle', () => {
  it('names the site Twitter where X names itself, and leaves the rest alone', () => {
    expect(twitterTitle('Home / X')).toBe('Home / Twitter');
    expect(twitterTitle('(2) Home / X')).toBe('(2) Home / Twitter');
    expect(twitterTitle('X')).toBe('Twitter');
    expect(twitterTitle('Jack (@jack) on X: "just setting up my twttr" / X')).toBe(
      'Jack (@jack) on Twitter: "just setting up my twttr" / Twitter',
    );
    expect(twitterTitle('Xavier (@xavier) / X')).toBe('Xavier (@xavier) / Twitter');
    expect(twitterTitle('SpaceX launch')).toBe('SpaceX launch');
    expect(twitterTitle('Home / Twitter')).toBe('Home / Twitter');
  });
});

describe('Twitter tab title', () => {
  it('renames the title, follows X’s changes, and restores X’s own when switched off', async () => {
    const scope = new Scope();
    twitterName.activate!({ scope, runtime });
    expect(document.title).toBe('Home / Twitter');
    document.title = '(3) Notifications / X';
    await flush();
    expect(document.title).toBe('(3) Notifications / Twitter');
    scope.dispose();
    expect(document.title).toBe('(3) Notifications / X');
  });
});
