import puppeteer from 'puppeteer-core';
import path from 'path';
import os from 'os';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MY\\.gemini\\antigravity\\brain\\d58f156e-404f-4f66-818d-bac29d65a711';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const uniqueUserDataDir = path.join(os.tmpdir(), 'puppeteer_printer_' + Date.now());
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

  // Close-up of Gamma 3D Printing Bench (printer at X=47.41, Y=1.2, Z=1.07)
  // Camera at (45.8, 1.45, 2.2) looking toward (47.45, 1.15, 1.15) -> yaw ~ -Math.PI/2 + 0.55
  await page.evaluate(() => window.__teleportCamera?.(45.7, 1.45, 2.1, -1.0, -0.15));
  await sleep(1500);
  await page.screenshot({ path: path.join(artifactDir, 'verify_gamma_printer.png') });

  console.log('Gamma printer screenshot saved. Errors:', errors.length, errors);
  await browser.close();
  process.exit(errors.length > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
