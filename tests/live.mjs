import { chromium } from 'playwright';
import { tracks } from '../catalog.js';

const base = process.argv[2] || 'http://127.0.0.1:8400/';
const browser = await chromium.launch({channel: 'chrome'});
const page = await browser.newPage({viewport:{width:1440,height:900}, reducedMotion:'reduce'});
let failed = 0;
try {
  for (const track of tracks) {
    try {
      await page.goto(`${base}#station/${track.world}`);
      await page.locator(`.track-trigger[data-id="${track.id}"]`).click();
      await page.waitForFunction(() => {
        const p = document.querySelector('#main-controls [data-time=current]');
        return p && p.textContent !== '0:00' && document.querySelector('#shell').dataset.playing === 'yes';
      }, null, {timeout:18000});
      console.log(`PLAYING ${track.id} ${track.title}`);
    } catch {
      failed++;
      console.log(`FAILED ${track.id} ${track.title}: ${await page.locator('#player-message').textContent()} (${await page.locator('#play-status').textContent()})`);
    }
  }
} finally {
  await browser.close();
}
if (failed) process.exitCode = 1;