// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Runtime } from '../runtime';
import { Scope } from '../runtime/scope';
import { birdIcon, twitterBird } from './twitter-bird';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const runtime = {} as Runtime;
const icon = () => document.head.querySelector<HTMLLinkElement>('link[rel~="icon"]')!;

beforeEach(() => {
  document.head.innerHTML =
    '<title>Home / X</title><link rel="shortcut icon" href="//abs.twimg.com/favicons/twitter.3.ico">';
});
afterEach(() => {
  document.head.innerHTML = '';
});

describe('Twitter bird icon', () => {
  it('swaps X’s icon for the bird, adds the dot for notifications, and puts X’s back', async () => {
    const scope = new Scope();
    twitterBird.activate!({ scope, runtime });
    expect(icon().getAttribute('href')).toBe(birdIcon());
    icon().setAttribute('href', '//abs.twimg.com/favicons/twitter-pip.3.ico');
    await flush();
    expect(icon().getAttribute('href')).toBe(birdIcon(true));
    scope.dispose();
    expect(icon().getAttribute('href')).toBe('//abs.twimg.com/favicons/twitter-pip.3.ico');
  });

  it('also catches an icon link X adds later', async () => {
    const scope = new Scope();
    twitterBird.activate!({ scope, runtime });
    const added = document.createElement('link');
    added.rel = 'icon';
    added.href = 'https://abs.twimg.com/favicons/twitter.3.ico';
    document.head.append(added);
    await flush();
    expect(added.getAttribute('href')).toBe(birdIcon());
    scope.dispose();
  });

  it('is a well-formed SVG data URL in the Twitter blue', () => {
    const svg = decodeURIComponent(birdIcon().replace('data:image/svg+xml,', ''));
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 24 24">/);
    expect(svg).toContain('fill="#1d9bf0"');
    expect(svg).not.toContain('circle');
    expect(decodeURIComponent(birdIcon(true))).toContain('circle');
  });
});
