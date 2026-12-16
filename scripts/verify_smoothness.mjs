import puppeteer from 'puppeteer-core';
import path from 'path';
import os from 'os';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const uniqueUserDataDir = path.join(os.tmpdir(), 'puppeteer_smooth_' + Date.now());
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: 'new',
    userDataDir: uniqueUserDataDir,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });

  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  let connected = false;
  for (const port of [5173, 5174]) {
    try {
      await page.goto(`http://localhost:${port}/campus`, { waitUntil: 'domcontentloaded', timeout: 10000 });
      await page.waitForSelector('canvas', { timeout: 10000 });
      connected = true;
      console.log(`Connected on port ${port}`);
      break;
    } catch {
      // try next
    }
  }
  if (!connected) throw new Error('Could not connect to dev server');

  await sleep(2500);

  // Teleport inside Alpha facing Alpha-Beta door and walk through
  await page.evaluate(() => {
    window.__teleportCamera?.(11.0, 1.65, 6.0, -Math.PI / 2, 0);
  });
  await sleep(500);

  // Measure rAF frame deltas while holding W for 2 seconds
  await page.keyboard.down('KeyW');
  const metrics = await page.evaluate(async () => {
    const deltas = [];
    let last = performance.now();
    await new Promise((resolve) => {
      const start = last;
      function tick(now) {
        deltas.push(now - last);
        last = now;
        if (now - start < 2000) requestAnimationFrame(tick);
        else resolve();
      }
      requestAnimationFrame(tick);
    });
    const avg = deltas.reduce((a, b) => a + b, 0) / deltas.length;
    const max = Math.max(...deltas);
    return {
      frames: deltas.length,
      avgFrameMs: Number(avg.toFixed(2)),
      maxFrameMs: Number(max.toFixed(2)),
      perfStats: window.__perfStats,
      finalPos: window.__useStore?.getState().playerPosition,
      doorStates: window.__useStore?.getState().doorStates,
    };
  });
  await page.keyboard.up('KeyW');

  console.log('SMOOTHNESS METRICS:', JSON.stringify(metrics, null, 2));
  console.log('CONSOLE ERRORS:', errors.length, errors);

  await browser.close();
  process.exit(errors.length > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
