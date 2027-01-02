// Soft, sculpted little portraits: 160 px squares.
import fs from 'node:fs';
const P = {
  priya: {
    bg: ['#ffb36b', '#e2506a'],
    skin: ['#c98a5e', '#8f5634'],
    hair: '#1d1216',
    cloth: ['#3b4bd8', '#232b86'],
    style: 'long',
  },
  ada: {
    bg: ['#8fe0c8', '#1f8f8a'],
    skin: ['#8a5536', '#52301d'],
    hair: '#17100f',
    cloth: ['#ffd15c', '#e08b21'],
    style: 'afro',
  },
  mika: {
    bg: ['#c9b6ff', '#6a55d6'],
    skin: ['#f4cfae', '#d49a76'],
    hair: '#14141b',
    cloth: ['#f5f5f7', '#b9bcc9'],
    style: 'bob',
  },
  sam: {
    bg: ['#9fd4ff', '#2b74d6'],
    skin: ['#eebd95', '#c07f58'],
    hair: '#6b3f20',
    cloth: ['#20242c', '#0c0e13'],
    style: 'quiff',
    beard: true,
  },
  jordan: {
    bg: ['#ffe08a', '#f0902f'],
    skin: ['#a86d47', '#6b3f26'],
    hair: '#1b1210',
    cloth: ['#16a37b', '#0b5f4b'],
    style: 'fade',
    glasses: true,
  },
  lena: {
    bg: ['#ffc4d6', '#dc5f93'],
    skin: ['#fbd9be', '#dfa383'],
    hair: '#d9a04e',
    cloth: ['#26365e', '#131d38'],
    style: 'bun',
  },
  tomas: {
    bg: ['#b7ecd9', '#3a8f86'],
    skin: ['#f3c8a4', '#c98a63'],
    hair: '#9aa0ab',
    cloth: ['#c8452f', '#7d2219'],
    style: 'beanie',
    beard: true,
  },
  river: {
    bg: ['#a6e3ff', '#2f7fbf'],
    skin: ['#eebf98', '#bf815b'],
    hair: '#191a22',
    cloth: ['#ff8a5c', '#c94a2c'],
    style: 'quiff',
  },
  noor: {
    bg: ['#f2c9a0', '#b56a4c'],
    skin: ['#dca77c', '#a56c46'],
    hair: '#2c6f72',
    cloth: ['#2c6f72', '#174547'],
    style: 'scarf',
  },
  you: {
    bg: ['#7cc4ff', '#1566d8'],
    skin: ['#e6b288', '#b27650'],
    hair: '#2a1b16',
    cloth: ['#f5f5f7', '#c3c8d4'],
    style: 'fade',
  },
};
const head = 'M80 34c20 0 31 14 31 35 0 25-14 43-31 43S49 94 49 69c0-21 11-35 31-35Z';
const back = {
  long: 'M80 20c31 0 45 21 45 52 0 30 5 52 11 62-20 9-92 9-112 0 6-10 11-32 11-62 0-31 14-52 45-52Z',
  afro: 'M80 6c33 0 56 20 56 50 0 29-20 48-56 48S24 85 24 56C24 26 47 6 80 6Z',
  bob: 'M80 19c32 0 45 20 45 48 0 22 0 34-5 44-16 6-64 6-80 0-5-10-5-22-5-44 0-28 13-48 45-48Z',
  bun: 'M80 2c11 0 18 7 18 16 0 5-2 9-5 12 17 6 26 20 26 42H41c0-22 9-36 26-42-3-3-5-7-5-12 0-9 7-16 18-16Z',
  scarf: 'M80 16c35 0 48 24 48 54 0 32-8 58-20 72H52C40 128 32 102 32 70c0-30 13-54 48-54Z',
};
const front = {
  long: 'M47 76c-3-32 9-50 33-50 25 0 36 18 33 50-4-14-9-24-19-31-12 9-33 10-41 8-3 6-5 14-6 23Z',
  afro: 'M49 66c-3-22 10-38 31-38s34 16 31 38c-4-11-10-17-17-19-9 3-22 3-29 0-7 2-12 8-16 19Z',
  bob: 'M46 78c-4-34 8-52 34-52s38 18 34 52c-2-10-4-17-6-22-16 3-40 3-56 0-2 5-4 12-6 22Z',
  bun: 'M48 70c-2-26 9-43 32-43s34 17 32 43c-4-14-13-23-22-27-13 11-33 10-42 27Z',
  quiff:
    'M48 68c-6-26 4-46 30-48 20-3 38 8 35 28-1 8-2 14-3 20-2-10-5-16-9-20-14 2-30-1-38-8-7 6-12 14-15 28Z',
  fade: 'M48 66c-4-25 9-41 32-41s36 16 32 41c-2-8-4-13-7-17-14-4-36-4-50 0-3 4-5 9-7 17Z',
  beanie: 'M44 60c-2-28 12-45 36-45s38 17 36 45c-20-6-52-6-72 0Z',
  scarf: 'M50 84c-9-34 5-56 30-56s39 22 30 56c0-22-8-40-30-40S50 62 50 84Z',
};
const svg = (k) => {
  const p = P[k],
    g = (id, [a, b], x = '') =>
      `<linearGradient id="${id}" x2=".35" y2="1" ${x}><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160"><defs>${g('b', p.bg)}${g('s', p.skin)}${g('c', p.cloth)}<radialGradient id="l" cx=".3" cy=".18" r=".9"><stop stop-color="#fff" stop-opacity=".42"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></radialGradient><radialGradient id="h" cx=".36" cy=".12" r=".8"><stop stop-color="#fff" stop-opacity=".3"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
<rect width="160" height="160" fill="url(#b)"/><rect width="160" height="160" fill="url(#l)"/><g transform="translate(0 8)">${back[p.style] ? `<path d="${back[p.style]}" fill="${p.hair}"/>` : ''}
<path d="M14 160c2-28 24-38 50-41h32c26 3 48 13 50 41Z" fill="url(#c)"/><path d="M64 96h32v22c0 10-7 17-16 17s-16-7-16-17Z" fill="${p.skin[1]}"/>${p.style === 'afro' || p.style === 'scarf' ? '' : `<circle cx="48" cy="72" r="7" fill="${p.skin[1]}"/><circle cx="112" cy="72" r="7" fill="${p.skin[1]}"/>`}
<path d="${head}" fill="url(#s)"/><path d="${head}" fill="url(#h)"/>${p.beard ? `<path d="M49 74c0 26 13 42 31 42s31-16 31-42c-4 12-9 16-15 16-5-4-27-4-32 0-6 0-11-4-15-16Z" fill="${p.hair}" opacity=".92"/>` : ''}
<path d="M62 66q5-4 10 0M88 66q5-4 10 0" stroke="${p.style === 'scarf' ? '#2a1712' : p.hair}" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".75"/><circle cx="67" cy="74" r="3.3" fill="#1b1216"/><circle cx="93" cy="74" r="3.3" fill="#1b1216"/><path d="M71 93q9 8 18 0" stroke="${p.beard ? '#fff' : '#6e2c26'}" stroke-width="3.2" fill="none" stroke-linecap="round" opacity=".8"/>
${p.glasses ? '<g fill="#fff" fill-opacity=".14" stroke="#14161c" stroke-width="3.2"><rect x="54" y="64" width="23" height="19" rx="8"/><rect x="83" y="64" width="23" height="19" rx="8"/><path d="M77 72h6" fill="none"/></g>' : ''}
${front[p.style] ? `<path d="${front[p.style]}" fill="${p.style === 'beanie' ? '#2f5d9e' : p.hair}"/><path d="${front[p.style]}" fill="url(#h)" opacity=".55"/>` : ''}${p.style === 'beanie' ? '<path d="M42 50c22-7 54-7 76 0v13c-22-6-54-6-76 0Z" fill="#244a80"/>' : ''}</g></svg>`;
};
const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });
for (const k of Object.keys(P)) fs.writeFileSync(`${out}/${k}.svg`, svg(k).replace(/\n/g, ''));
fs.writeFileSync(
  `${out}/nimbus.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160"><defs><linearGradient id="b" x2=".4" y2="1"><stop stop-color="#8ad9ff"/><stop offset="1" stop-color="#2f6bff"/></linearGradient><linearGradient id="c" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#d5e6ff"/></linearGradient></defs><rect width="160" height="160" fill="url(#b)"/><path d="M52 112a24 24 0 0 1-3-48 33 33 0 0 1 63-5 27 27 0 0 1-2 53Z" fill="url(#c)"/></svg>`,
);
