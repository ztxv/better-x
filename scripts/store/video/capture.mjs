/**
 * Films the real extension for the video: every post as its own picture, before and after Clean,
 * the page in every theme, saves, a download and a search. Writes pictures and film.json to `out`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { openSession, sleep } from '../session.mjs';

/** The theme the second half of the video is in. */
export const LAST = 'ember';

export async function capture(out) {
  fs.mkdirSync(out, { recursive: true });
  // Tall enough that nothing has to be scrolled to be photographed.
  const s = await openSession({ width: 1280, height: 3000, scale: 3 });
  const film = { pieces: {}, sheets: [], library: [] };
  const { page } = s;
  const shot = async (from, name, clip) => {
    await from.screenshot({
      path: path.join(out, `${name}.png`),
      clip,
      captureBeyondViewport: false,
    });
    return { file: `${name}.png`, w: clip.width, h: clip.height };
  };
  const theme = async (id) => {
    const now = await s.settings();
    await s.configure({ ...now, xTheme: { ...now.xTheme, active: id, matchPanel: true } });
    await sleep(350);
  };
  /** Each visible post or module of the feed, by its author or its text. */
  const cells = () =>
    page.evaluate(
      (seen) =>
        [...document.querySelectorAll('[data-testid="cellInnerDiv"]')].flatMap((cell) => {
          const { x, y, width, height } = cell.getBoundingClientRect();
          const name = cell.querySelector('article .name, b, h2, .more')?.textContent.trim();
          const save = cell.querySelector('.bx-control')?.getBoundingClientRect();
          // A second post by the same person gets a number.
          const nth = (seen[name] = (seen[name] ?? 0) + 1);
          return height < 2
            ? []
            : [
                {
                  name: nth > 1 ? `${name} ${nth}` : name,
                  x,
                  y,
                  width,
                  height,
                  save: save && { x: save.x - x + save.width / 2, y: save.y - y + save.height / 2 },
                },
              ];
        }),
      {},
    );
  const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const film_cells = async (label) => {
    const list = [];
    for (const { name, save, ...clip } of await cells())
      list.push({ name, save, ...(await shot(page, `${label}-${slug(name)}`, clip)) });
    return list;
  };
  const sheet = async (id) => {
    // The page as a browser window would show it: 1130 x 800 around X's three columns.
    film.sheets.push({
      id,
      ...(await shot(page, `sheet-${id}`, { x: 75, y: 0, width: 1130, height: 800 })),
    });
  };
  try {
    await s.configure({ theme: 'dark', features: {}, values: {} });
    await sleep(400);
    await page.mouse.move(2, 2);
    film.pieces.before = await film_cells('before');
    // The whole page before Clean, and where the things Clean hides are on it.
    const window = { x: 75, y: 0, width: 1130, height: 800 };
    film.before = await shot(page, 'page-before', window);
    film.junk = await page.evaluate(
      (at) =>
        Object.fromEntries(
          Object.entries({
            Ad: '[data-testid="placementTracking"]',
            Upsell: '[data-testid="inlinePrompt"]',
            Grok: 'header a[href="/i/grok"]',
            Premium: 'header a[href="/i/premium_sign_up"]',
            'Who to follow': 'aside .side-card:has(.user)',
          }).map(([name, selector]) => {
            const { x, y, width, height } = document
              .querySelector(selector)
              .getBoundingClientRect();
            return [name, { x: x - at.x, y: y - at.y, width, height }];
          }),
        ),
      window,
    );

    const panel = await s.panel(800);
    await panel.bringToFront();
    await panel.click('#customize-tab');
    await sleep(400);
    const card = async (name) => {
      const box = await panel.evaluate(() => {
        const button = [...document.querySelectorAll('button')].find((b) =>
          /^Clean/.test(b.innerText),
        );
        const { x, y, width, height } = button.getBoundingClientRect();
        return { x: x - 2, y: y - 2, width: width + 4, height: height + 4 };
      });
      return shot(panel, name, box);
    };
    film.clean = [await card('clean-off')];
    await panel.evaluate(() =>
      [...document.querySelectorAll('button')].find((b) => /^Clean/.test(b.innerText)).click(),
    );
    await sleep(500);
    film.clean.push(await card('clean-on'));
    film.customize = await shot(panel, 'panel-customize', { x: 0, y: 0, width: 400, height: 800 });

    await page.bringToFront();
    await sleep(300);
    film.kept = (await cells()).map((cell) => cell.name);
    await sheet('off');
    const ids = await panel.evaluate(() => document.querySelectorAll('#themes-tab').length);
    if (!ids) throw new Error('No Themes tab.');
    const presets = fs
      .readFileSync(new URL('../../../src/themes/presets.ts', import.meta.url), 'utf8')
      .matchAll(
        /id: '([^']+)',\s+title: '([^']+)'[\s\S]*?bg: '([^']+)'[\s\S]*?raised: '([^']+)'[\s\S]*?text: '([^']+)'[\s\S]*?accent: '([^']+)'/g,
      );
    film.themes = [...presets].map(([, id, title, bg, raised, text, accent]) => ({
      id,
      title,
      bg,
      raised,
      text,
      accent,
    }));
    if (film.themes.length !== 12) throw new Error(`Found ${film.themes.length} themes, not 12.`);
    for (const { id } of film.themes) {
      await theme(id);
      await sheet(id);
    }

    // Saving, in the last theme.
    await theme(LAST);
    await page.mouse.move(2, 2);
    film.pieces.after = await film_cells('after');
    for (const name of ['ztxv', 'Adam', 'marlin', 'nullboy']) await s.save(name);
    // The photo is downloaded too, from the button beside its save icon.
    await s.save('atlas', { keepMenu: true });
    await page.hover('.bx-chip-action'); // keeps the offer open while it is photographed
    await sleep(250);
    const ada = async (name) => {
      const cell = (await cells()).find((c) => c.name === 'atlas');
      const { save, name: _, ...clip } = cell;
      const button = await page.evaluate(() => {
        const box = document.querySelector('.bx-chip-action')?.getBoundingClientRect();
        return box && { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      });
      film[name] = {
        ...(await shot(page, name, clip)),
        save,
        button: button && { x: button.x - clip.x, y: button.y - clip.y },
      };
    };
    await ada('photo-saved');
    await page.click('.bx-chip-action');
    await page.waitForFunction(() =>
      /Downloaded/.test(document.querySelector('.bx-status')?.textContent ?? ''),
    );
    await sleep(150);
    await ada('photo-downloaded');
    if (!(await page.$('.bx-chip')))
      throw new Error('The chip closed before it was photographed. Try again.');
    film.downloaded = fs.readdirSync(s.downloads, { recursive: true });
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.activeElement?.blur());
    await page.mouse.move(2, 2);
    await sleep(400);
    film.pieces.saved = await film_cells('saved');

    await panel.bringToFront();
    await panel.click('#library-tab');
    await panel.evaluate(() => document.activeElement?.blur());
    await sleep(700);
    const whole = { x: 0, y: 0, width: 400, height: 800 };
    film.library.push(await shot(panel, 'library-0', whole));
    const input = 'input[placeholder^="Search your"]';
    await panel.click(input);
    let typed = '';
    for (const letter of 'harbor') {
      typed += letter;
      await panel.keyboard.type(letter);
      await sleep(350);
      film.library.push({ ...(await shot(panel, `library-${typed.length}`, whole)), typed });
    }
  } finally {
    await s.close();
  }
  fs.writeFileSync(path.join(out, 'film.json'), JSON.stringify(film, null, 1));
  return film;
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const film = await capture(path.resolve(process.argv[2] ?? '.output/video/film'));
  console.log(film.pieces.before.map((p) => `${p.name} ${p.w}x${p.h}`).join(' | '));
  console.log('kept', film.kept.join(' | '), '\ndownloaded', film.downloaded);
}
