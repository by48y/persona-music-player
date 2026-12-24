import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright';
import { tracks } from '../catalog.js';

const root = resolve(import.meta.dirname, '..');
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'};
const server = createServer(async (req,res) => {
  try {
    const file = resolve(root, `.${decodeURIComponent(new URL(req.url, 'http://localhost').pathname === '/' ? '/index.html' : new URL(req.url, 'http://localhost').pathname)}`);
    if (!file.startsWith(root + sep)) throw new Error('Outside root');
    const data = await readFile(file);
    res.writeHead(200, {'Content-Type':mime[extname(file)] || 'text/plain'}).end(data);
  } catch { res.writeHead(404).end(); }
});
let browser, url;
before(async () => {
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  url = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || 'chrome'});
});
after(async () => { await browser?.close(); await new Promise(resolve => server.close(resolve)); });

// Deterministic UI tests replace the network player; they do not verify real YouTube playback.
const fake = `window.YT={Player:class {
  constructor(node,o){this.e=o.events;this.id=o.videoId;this.t=0;this.f=document.createElement('iframe');node.replaceWith(this.f);window.fake=this;setTimeout(()=>this.e.onReady({target:this}),0);}
  getIframe(){return this.f} getVideoData(){return {video_id:this.id}} setVolume(v){this.volume=v} isMuted(){return false} unMute(){}
  loadVideoById(id){this.id=id;this.t=0;this.playVideo()} playVideo(){this.e.onStateChange({target:this,data:1})} pauseVideo(){this.e.onStateChange({target:this,data:2})}
  end(){this.e.onStateChange({target:this,data:0})} seekTo(v){this.t=v} getDuration(){return 240} getCurrentTime(){return this.t} destroy(){this.f.remove()}
}};`;

test('catalog: all 12 distinct YouTube tracks and three seed URLs', async () => {
  const seed = JSON.parse(await readFile(resolve(root,'lagu-resmi.json'),'utf8'));
  assert.equal(new Set(tracks.map(t=>t.id)).size,12);
  assert.ok(tracks.every(t=>/^[\w-]{11}$/.test(t.id)));
  for(const t of seed.lagu) assert.ok(tracks.some(track => track.id === new URL(t.youtube).searchParams.get('v')));
});

for (const width of [320,390,1024,1440]) test(`flow at ${width}px`, async () => {
  const page = await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  await page.addInitScript(fake);
  const fit = async () => assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
  await page.goto(url); await fit();
  await page.locator('a[href="#station/p3"]').click();
  await page.locator('#search').fill('color');
  assert.equal(await page.locator('.track-row').count(),1);
  await page.locator('#mood').selectOption('Energik');
  assert.equal(await page.locator('.track-row').count(),0);
  await page.locator('#mood').selectOption('Santai');
  await page.locator('[data-action=favorite]').click();
  await page.locator('[data-action=enqueue]').click();
  await page.locator('.track-trigger').click();
  await page.waitForFunction(()=>document.querySelector('#shell').dataset.playing==='yes');
  assert.equal(await page.evaluate(()=>fake.id),'j9Sn1nFGQQ8');
  await fit();
  const control = action => page.locator(`#main-controls [data-action=${action}]`);
  await control('play').click();
  assert.equal(await control('play').getAttribute('aria-label'),'Putar');
  await control('play').click();
  await page.locator('#main-controls [data-control=seek]').evaluate(e=>{e.value=45;e.dispatchEvent(new Event('change',{bubbles:true}));});
  assert.equal(await page.evaluate(()=>fake.t),45);
  await control('previous').click();
  assert.equal(await page.evaluate(()=>fake.t),0);
  await page.locator('#main-controls [data-control=volume]').evaluate(e=>{e.value=31;e.dispatchEvent(new Event('input',{bubbles:true}));});
  assert.equal(await page.evaluate(()=>fake.volume),31);
  await control('repeat').click();
  await page.evaluate(()=>fake.end());
  assert.equal(await page.evaluate(()=>fake.id),'j9Sn1nFGQQ8');
  await control('repeat').click();
  await control('shuffle').click();
  await control('next').click(); // explicit queue takes priority over shuffle
  assert.equal(await page.evaluate(()=>fake.id),'j9Sn1nFGQQ8');
  assert.equal(await page.locator('#queue-count').textContent(),'0');
  await control('next').click();
  assert.notEqual(await page.evaluate(()=>fake.id),'j9Sn1nFGQQ8');
  await page.evaluate(()=>window.original=document.querySelector('#youtube-frame iframe'));
  await page.locator('nav [data-action=favorites]').click();
  assert.equal(await page.locator('.track-row').count(),1);
  await page.locator('nav [data-action=about]').click(); await fit();
  await page.locator('.brand').click(); await fit();
  for (const key of ['p4','p5']) {
    await page.locator(`a[href="#station/${key}"]`).click(); await fit();
    await page.locator('.track-trigger').first().click(); await fit();
    assert.equal(await page.evaluate(()=>original===document.querySelector('#youtube-frame iframe')),true);
    assert.equal(await page.locator('.device-stage').count(),1);
    await page.locator('.brand').click();
  }
  await page.locator('[data-action=close-player]').click();
  assert.equal(await page.locator('#youtube-frame iframe').count(),0);
  await page.reload();
  await page.locator('nav [data-action=favorites]').click();
  assert.equal(await page.locator('.track-row').count(),1);
  assert.deepEqual(errors,[]);
  await page.close();
});