import puppeteer from 'puppeteer-core';
import path from 'path';
import os from 'os';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MY\\.gemini\\antigravity\\brain\\d58f156e-404f-4f66-818d-bac29d65a711';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const uniqueUserDataDir = path.join(os.tmpdir(), 'puppeteer_chairs_' + Date.now());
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
      break;
    } catch {
      // next
    }
  }
  if (!connected) throw new Error('Could not connect to dev server');
  await sleep(2500);

  // 1. Alpha Seating & Chair Close-up
  await page.evaluate(() => window.__teleportCamera?.(8.0, 1.4, 8.8, 0.35, -0.22));
  await sleep(1000);
  await page.screenshot({ path: path.join(artifactDir, 'verify_chairs_alpha.png') });

  // 2. Beta Seating
  await page.evaluate(() => window.__teleportCamera?.(24.0, 1.4, 8.8, 0.35, -0.22));
  await sleep(1000);
  await page.screenshot({ path: path.join(artifactDir, 'verify_chairs_beta.png') });

  // 3. Gamma Seating
  await page.evaluate(() => window.__teleportCamera?.(40.0, 1.4, 8.8, 0.35, -0.22));
  await sleep(1000);
  await page.screenshot({ path: path.join(artifactDir, 'verify_chairs_gamma.png') });

  console.log('Chair verification screenshots saved. Errors:', errors.length, errors);
  await browser.close();
  process.exit(errors.length > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
