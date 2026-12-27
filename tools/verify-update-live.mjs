import fs from 'node:fs/promises';
import path from 'node:path';
import { EXTENSION, VERIFY, delay, launch, openPopup, setSettings, shot } from './harness.mjs';
import { parseVersion, compareVersions } from '../extension/src/background/update.js';

/**
 * 真实 GitHub Releases 更新链路验收：
 * 1. 读取仓库的 latest release；
 * 2. 复制一份扩展，把 manifest 版本临时改回 0.1.0（模拟旧版本安装）；
 * 3. 在全新 Chrome profile 中加载旧版本，验证后台真的从 GitHub 拉到新版本，
 *    弹窗出现「发现新版本」与对应下载链接。
 * 仅访问公开 GitHub API，不使用任何登录态/Token。
 */
const REPO = 'ShinyamaNatsu/wenku8-beautifier';
const OUT = path.join(VERIFY, 'verify-update-live');
const PROFILE = path.join(VERIFY, 'update-live-profile');
const COPY = path.join(VERIFY, 'update-old-version');
await fs.mkdir(OUT, { recursive: true });
const results = [];
let failures = 0;
function check(name, pass, detail = '') {
  const ok = Boolean(pass);
  results.push({ name, pass: ok, detail: String(detail ?? '') });
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}
async function waitFor(popup, fn, timeout = 30000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    try {
      if (await popup.evaluate(fn)) return true;
    } catch (_) {
      /* ignore while loading */
    }
    await delay(300);
  }
  return false;
}

let browser = null;
try {
  console.log('— 准备 —');
  const releaseResponse = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'zhijian-update-verifier', 'Cache-Control': 'no-cache' },
  });
  if (!releaseResponse.ok) throw new Error(`GitHub latest release HTTP ${releaseResponse.status}`);
  const release = await releaseResponse.json();
  const expectedVersion = parseVersion(release.tag_name)?.join('.') || '';
  const zipAsset = (release.assets || []).find((a) => /\.zip$/.test(a.name || ''));
  check('GitHub 仓库存在 latest release', Boolean(expectedVersion), `${release.tag_name || '?'} / assets=${(release.assets || []).length}`);
  check('Release 附带 zip 更新包', Boolean(zipAsset), zipAsset?.name || '(none)');
  check('latest 版本高于旧版本 0.1.0', compareVersions(expectedVersion, '0.1.0') === 1, expectedVersion);

  await fs.rm(PROFILE, { recursive: true, force: true });
  await fs.mkdir(PROFILE, { recursive: true });
  await fs.rm(COPY, { recursive: true, force: true });
  await fs.mkdir(COPY, { recursive: true });
  await fs.cp(EXTENSION, path.join(COPY, 'extension'), {
    recursive: true,
    filter: (source) => !path.basename(source).startsWith('_metadata') && path.basename(source) !== '.git',
  });
  const manifestPath = path.join(COPY, 'extension', 'manifest.json');
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  manifest.version = '0.1.0';
  await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  console.log(`旧版本副本：${manifestPath} → 0.1.0`);

  browser = await launch({ extension: true, extensionPath: path.join(COPY, 'extension'), profile: PROFILE });
  const popup = await openPopup(browser);
  await setSettings(popup, { enabled: true, theme: 'light' });

  const ready = await waitFor(
    popup,
    async () => {
      const stored = await chrome.storage.local.get('wk8.update');
      const info = stored['wk8.update'];
      return Boolean(info && info.checkedAt && info.latestVersion && !info.error);
    },
    30000
  );
  const info = await popup.evaluate(async () => (await chrome.storage.local.get('wk8.update'))['wk8.update'] || null);
  check('旧版本后台从真实 GitHub 拉到新版本', ready && info && info.currentVersion === '0.1.0' && info.latestVersion === expectedVersion && info.hasUpdate === true && info.htmlUrl === release.html_url && Boolean(zipAsset) && info.zipUrl === zipAsset.browser_download_url, JSON.stringify(info));

  const uiReady = await waitFor(popup, () => (document.querySelector('#pp-update-status')?.textContent || '').includes('发现新版本'), 10000);
  const ui = await popup.evaluate(() => ({
    status: document.querySelector('#pp-update-status')?.textContent || '',
    detailVisible: Boolean(document.querySelector('#pp-update-detail') && !document.querySelector('#pp-update-detail').hidden),
    release: document.querySelector('#pp-update-release')?.getAttribute('href') || '',
    asset: document.querySelector('#pp-update-asset')?.getAttribute('href') || '',
  }));
  check('旧版本弹窗显示真实新版本与下载入口', uiReady && ui.detailVisible && ui.status.includes(`发现新版本 v${expectedVersion}`) && ui.release === release.html_url && Boolean(zipAsset) && ui.asset === zipAsset.browser_download_url, JSON.stringify(ui));
  await shot(popup, OUT, 'popup-real-update.png', { fullPage: true });

  const alarm = await popup.evaluate(
    () =>
      new Promise((resolve) => {
        chrome.alarms.get('wk8-update-check', (a) => resolve(a ? a.periodInMinutes : null));
      })
  );
  check('定时检查器已注册（12 小时）', alarm === 720, String(alarm));

  const ownWarnings = browser.__wkErrors.filter((line) => /\[纸间\]/.test(line));
  check('没有纸间自身的运行时报错', ownWarnings.length === 0, ownWarnings.join(' || '));

  console.log(`\n结果：${results.length - failures}/${results.length} 通过，失败 ${failures}`);
  await fs.writeFile(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), failures, results, release: { tag: release.tag_name, html_url: release.html_url, asset: zipAsset?.name || '' }, diagnostics: browser.__wkErrors }, null, 2));
  await fs.writeFile(path.join(OUT, 'results.md'), ['# 纸间 · 真实 GitHub Releases 更新链路验证', '', ...results.map((r) => `- ${r.pass ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ' — ' + r.detail : ''}`), '', `失败：${failures}`].join('\n'));
} catch (error) {
  failures += 1;
  console.error('VERIFY UPDATE LIVE FAILED:', error);
  try {
    await fs.writeFile(path.join(OUT, 'failure.txt'), String(error && error.stack ? error.stack : error));
    await fs.writeFile(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), failures, results, failure: String(error) }, null, 2));
  } catch (_) {
    /* ignore */
  }
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  await fs.rm(COPY, { recursive: true, force: true }).catch(() => {});
  await fs.rm(PROFILE, { recursive: true, force: true }).catch(() => {});
  if (failures > 0) process.exitCode = 1;
}
