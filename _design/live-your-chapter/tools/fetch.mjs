// node tools/fetch.mjs → downloads the chosen Commons files (2560px renders) into
// assets/photos/<id>.jpg and writes CREDITS.md. Paced for the Commons rate limit.
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
const SHOTS = {
  // act I — archival
  wright: 'First flight2.jpg', track: 'Track and field stadium-2.jpg', aldrin: 'Aldrin Apollo 11 original.jpg',
  earth: 'NASA-Apollo8-Dec24-Earthrise-b.jpg', huddle: 'Romania water polo team huddle.jpg',
  // act II — your years
  valley: 'Men laughing by green valley (Unsplash).jpg', tracks: 'Three friends by train tracks (Unsplash).jpg',
  graffiti: 'Laughing girl in front of graffiti (Unsplash).jpg', hack: 'Hackathon NYC 330 (17192752229).jpg',
  study: 'Students learning together (Unsplash).jpg', bridge: 'Testing a bridge in Hood River (8638270452).jpg',
  band: 'Band member introducing a song (Unsplash).jpg', wheel: 'Womens wheelchair basketball (Unsplash).jpg',
  hockey: "Netherland women's field hockey team huddle 2016-08-19.jpg", hike: 'Mountain hiking sunset follow @kalenemsley on ig (Unsplash).jpg',
  pier: 'Jakob Owens 2016 (Unsplash).jpg', balloons: 'Daniela Cuevas 2015 (Unsplash).jpg',
  // act III
  phoneguy: 'Man on a smartphone (Unsplash).jpg',
  // act IV — climax
  concert: 'Audience enjoying a concert (Unsplash).jpg', shoulders: 'Friends (Unsplash).jpg', stage: 'Scalene (Unsplash).jpg',
  sunsetgrp: 'Wasting The Day Away (Unsplash).jpg', rowing: 'Fluidesign Quad Rowing Team At Dawn.jpg',
  hands: 'Put your hands in the air (Unsplash).jpg', van: 'Road trip (Unsplash).jpg', carint: 'Road trip interior (Unsplash).jpg',
  funny: "You're so funny (Unsplash).jpg", jump: 'Orange sunset celebration (Unsplash).jpg', silsky: 'SILHOUETTE SKY (Unsplash).jpg',
  park: 'Hanging Out in the Park (Unsplash).jpg', festival: 'Young festival goers (Unsplash).jpg',
  guitar: 'Outdoor acoustic guitar performance (Unsplash).jpg', volunteers: 'September 15, 2012 Volunteers at Anacostia River cleanup in Washington, D.C. (8165233850).jpg',
  leap: 'Leap (Unsplash).jpg', grad: 'A high school graduate at a graduation ceremony.jpg',
};
const UA = { 'user-agent': 'live-your-chapter-film/1.0 (asset research script)' };
const wait = ms => new Promise(r => setTimeout(r, ms));
const strip = s => (s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const dir = new URL('../assets/photos/', import.meta.url).pathname; mkdirSync(dir, { recursive: true });
const credits = [];
for (const [id, title] of Object.entries(SHOTS)) {
  const api = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', titles: 'File:' + title, prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '2560', iiextmetadatafilter: 'LicenseShortName|Artist|Credit' });
  let j; for (let a = 0; a < 5; a++) { try { j = await (await fetch(api, { headers: UA })).json(); break; } catch { await wait(8000 * (a + 1)); } }
  const ii = Object.values(j.query.pages)[0].imageinfo[0], m = ii.extmetadata;
  credits.push(`| ${id} | ${title} | ${strip(m.Artist?.value)} | ${strip(m.LicenseShortName?.value)} | ${ii.descriptionurl} |`);
  const out = dir + id + '.jpg';
  if (!existsSync(out)) {
    const src = ii.width > 2560 ? ii.thumburl : ii.url;
    for (let a = 0; a < 4; a++) { const r = await fetch(src, { headers: UA }); if (r.ok) { writeFileSync(out, Buffer.from(await r.arrayBuffer())); break; } console.log(id, 'retry', r.status); await wait(10000 * (a + 1)); }
    console.log(id, ii.width + 'x' + ii.height);
  }
  await wait(1500);
}
writeFileSync(new URL('../CREDITS.md', import.meta.url), `# Photo credits\n\nAll photographs are from Wikimedia Commons under a public-domain, CC0 or CC BY licence (no share-alike).\nCC BY images require the credit below wherever the film is published (e.g. in the video description).\n\n| id | file | author | licence | source |\n|---|---|---|---|---|\n${credits.join('\n')}\n`);
console.log('done', credits.length);
