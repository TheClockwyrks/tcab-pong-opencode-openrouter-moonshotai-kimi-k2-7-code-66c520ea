import { chromium } from 'playwright';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const PROOF_DIR = path.join(ROOT, 'proof');
const TMP_DIR = path.join(PROOF_DIR, 'tmp');
const PORT = 9876;

function ensureDirs() {
  for (const dir of [PROOF_DIR, TMP_DIR]) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const safeUrl = (req.url || '/').split('?')[0];
      let filePath = path.join(DIST_DIR, safeUrl === '/' ? 'index.html' : safeUrl);
      const ext = path.extname(filePath) || '.html';
      const mime = {
        '.html': 'text/html',
        '.js': 'application/javascript',
        '.css': 'text/css',
        '.png': 'image/png',
        '.mp4': 'video/mp4',
      }[ext] || 'application/octet-stream';
      fs.readFile(filePath, (err, data) => {
        if (err) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        res.writeHead(200, { 'Content-Type': mime });
        res.end(data);
      });
    });
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function pressEnter(page) {
  await page.keyboard.down('Enter');
  await wait(150);
  await page.keyboard.up('Enter');
}

async function convertWebmToMp4(webmPath, mp4Path) {
  const ffmpegPath = (await import('ffmpeg-static')).default;
  if (!ffmpegPath) throw new Error('ffmpeg-static binary not found');
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath, ['-y', '-i', webmPath, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28', '-an', '-movflags', '+faststart', mp4Path]);
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}`));
    });
    proc.on('error', reject);
  });
}

async function main() {
  ensureDirs();
  const server = await startServer();
  console.log(`Server running on http://127.0.0.1:${PORT}`);

  try {
    const browser = await chromium.launch({ args: ['--no-sandbox'] });

    // Title + gameplay screenshots
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();

    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console error: ${msg.text()}`);
    });

    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle' });
    await wait(500);

    if (errors.length) {
      console.error('Errors found on load:', errors);
      throw new Error('Page errors on load');
    }

    await page.screenshot({ path: path.join(PROOF_DIR, 'title.png') });
    console.log('Captured proof/title.png');

    // Start a solo match. SOLO is the first menu item and already selected.
    await pressEnter(page);
    await wait(1200); // countdown

    // Let the rally run briefly so the trail/score reflect live play.
    await wait(2500);
    await page.screenshot({ path: path.join(PROOF_DIR, 'gameplay.png') });
    console.log('Captured proof/gameplay.png');

    await ctx.close();

    // Rally video clip
    const vCtx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: { dir: TMP_DIR, size: { width: 1280, height: 720 } },
    });
    const vPage = await vCtx.newPage();
    await vPage.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle' });
    await wait(500);
    await pressEnter(vPage);
    await wait(1200);

    // Move paddle up and down enough to ensure several hits and a visible trail.
    const start = Date.now();
    while (Date.now() - start < 5000) {
      await vPage.keyboard.down('KeyW');
      await wait(300);
      await vPage.keyboard.up('KeyW');
      await vPage.keyboard.down('KeyS');
      await wait(300);
      await vPage.keyboard.up('KeyS');
    }
    await vCtx.close();

    let webmFile = fs.readdirSync(TMP_DIR).find((f) => f.endsWith('.webm'));
    if (!webmFile) throw new Error('No recorded webm found');
    webmFile = path.join(TMP_DIR, webmFile);
    await convertWebmToMp4(webmFile, path.join(PROOF_DIR, 'rally.mp4'));
    console.log('Captured proof/rally.mp4');

    // Game-over screenshot. Start another match and do not play, letting the AI
    // win quickly. Then capture the match-over screen.
    const endCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const endPage = await endCtx.newPage();
    await endPage.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle' });
    await wait(500);
    await pressEnter(endPage);
    await wait(1200);
    // Leave paddle idle. Matches finish within two minutes in this mode.
    await wait(150000);
    await endPage.screenshot({ path: path.join(PROOF_DIR, 'game-over.png') });
    console.log('Captured proof/game-over.png');
    await endCtx.close();

    await browser.close();
  } finally {
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
