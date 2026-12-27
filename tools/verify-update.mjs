import fs from 'node:fs/promises';
import path from 'node:path';
import { VERIFY, delay, launch, newPage, openPopup, setSettings, goto, shot, useLocalFixtures } from './harness.mjs';
import {
  UPDATE_KEY,
  ALARM_NAME,
  CHECK_INTERVAL_MINUTES,
  parseVersion,
  compareVersions,
  summarizeNotes,
  normalizeRelease,
} from '../extension/src/background/update.js';

/**
 * GitHub Releases 更新检查的单元 + 真实 Chrome UI 回归。
 * 这个套件使用全新的 update-profile，不读取登录态，也不会提交任何表单。
 */
const OUT = path.join(VERIFY, 'verify-update');
const PROFILE = path.join(VERIFY, 'update-profile');
await fs.mkdir(OUT, { recursive: true });
const results = [];
let failures = 0;
function check(name, pass, detail = '') {
  const ok = Boolean(pass);
  results.push({ name, pass: ok, detail: String(detail ?? '') });
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}

const packageVersion = JSON.parse(await fs.readFile(path.join(VERIFY, '..', 'package.json'), 'utf8')).version;
const REPO = 'ShinyamaNatsu/wenku8-beautifier';
const fakeVersion = '9.9.9';
const fakeRelease = {
  currentVersion: null,
  checkedAt: new Date().toISOString(),
  latestVersion: fakeVersion,
  tagName: `v${fakeVersion}`,
  hasUpdate: true,
  htmlUrl: `https://github.com/${REPO}/releases/tag/v${fakeVersion}`,
  zipUrl: `https://github.com/${REPO}/releases/download/v${fakeVersion}/zhijian-wenku8-v${fakeVersion}.zip`,
  name: `纸间 v${fakeVersion}`,
  notes: '更新\n· 自动检查 GitHub Releases\n· 站点页面提示',
  publishedAt: '2026-12-27T12:00:00Z',
  noRelease: false,
  error: '',
};

async function waitFor(popup, fn, timeout = 30000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    try {
      if (await popup.evaluate(fn)) return true;
    } catch (_) {
      /* page may be navigating */
    }
    await delay(300);
  }
  return false;
}

// ============ 单元检查 ============
console.log('— 单元检查（不依赖网络 / Chrome）—');
const p1 = parseVersion('v0.3.1');
const p2 = parseVersion('0.2');
const p3 = parseVersion('2026.12.27-beta.1');
const p4 = parseVersion('latest');
check('版本号解析支持 v 前缀、两段/三段与预发布后缀', JSON.stringify(p1) === '[0,3,1]' && JSON.stringify(p2) === '[0,2,0]' && JSON.stringify(p3) === '[2026,12,27]' && p4 === null, JSON.stringify({ p1, p2, p3, p4 }));
check('版本比较：新版本 / 同版本 / 旧版本', compareVersions('v0.3.0', '0.2.0') === 1 && compareVersions('v0.2.0', '0.2.0') === 0 && compareVersions('v0.1.9', '0.2.0') === -1);
const normalized = normalizeRelease(
  {
    tag_name: 'v0.3.0',
    name: '纸间 v0.3.0',
    html_url: `https://github.com/${REPO}/releases/tag/v0.3.0`,
    body: '## 更新\n- **新增** 自动检查更新\n- 修复 X',
    published_at: '2026-12-27T12:00:00Z',
    assets: [{ name: 'zhijian-wenku8-v0.3.0.zip', browser_download_url: `https://github.com/${REPO}/releases/download/v0.3.0/zhijian-wenku8-v0.3.0.zip` }],
  },
  '0.2.0'
);
check('Release 规范化：新版本、说明、发布页与 zip 资产', normalized.hasUpdate === true && normalized.latestVersion === '0.3.0' && normalized.htmlUrl.startsWith(`https://github.com/${REPO}/releases/`) && normalized.zipUrl.endsWith('.zip') && normalized.notes.includes('新增 自动检查更新') && normalized.notes.includes('更新') && !normalized.notes.includes('##'), JSON.stringify({ latest: normalized.latestVersion, notes: normalized.notes }));
check('相同版本不提示更新', normalizeRelease({ tag_name: 'v0.2.0', html_url: `https://github.com/${REPO}/releases/tag/v0.2.0`, body: '' }, '0.2.0').hasUpdate === false);
const unsafe = normalizeRelease(
  {
    tag_name: 'v0.3.0',
    html_url: 'javascript:alert(1)',
    body: '',
    assets: [{ name: 'evil.zip', browser_download_url: 'https://evil.example/evil.zip' }],
  },
  '0.2.0'
);
check('只接受本仓库的 Release / 资产链接', unsafe.htmlUrl === '' && unsafe.zipUrl === '', JSON.stringify({ html: unsafe.htmlUrl, zip: unsafe.zipUrl }));
check('说明提取去掉常见 Markdown 标记并限制长度', summarizeNotes('# 标题\n- **粗体** 与 `code`\n[链接](https://example.com)').includes('标题') && summarizeNotes('x'.repeat(600), 50).length === 50 && summarizeNotes('x'.repeat(600), 50).endsWith('…'));

// ============ 真实 Chrome UI ============
console.log('\n— 真实 Chrome 弹窗 / 页面提示 —');
await fs.rm(PROFILE, { recursive: true, force: true });
await fs.mkdir(PROFILE, { recursive: true });
const browser = await launch({ extension: true, profile: PROFILE });
try {
  let popup = await openPopup(browser);
  await setSettings(popup, { enabled: true, theme: 'light' });

  const initialOk = await waitFor(
    popup,
    async () => {
      const stored = await chrome.storage.local.get('wk8.update');
      const info = stored['wk8.update'];
      const btn = document.querySelector('#pp-update-check');
      return Boolean(info && info.checkedAt && !info.error && btn && !btn.disabled);
    },
    30000
  );
  const initial = await popup.evaluate(async () => (await chrome.storage.local.get('wk8.update'))['wk8.update'] || null);
  check('后台检查完成并写入更新状态（真实 GitHub API）', initialOk && initial && initial.error === '', initial ? JSON.stringify({ latest: initial.latestVersion, noRelease: initial.noRelease, current: initial.currentVersion }) : '(none)');
  const alarm = await popup.evaluate(
    (name) =>
      new Promise((resolve) => {
        chrome.alarms.get(name, (a) => resolve(a ? { name: a.name, periodInMinutes: a.periodInMinutes } : null));
      }),
    ALARM_NAME
  );
  check('后台已注册 12 小时更新检查定时器', Boolean(alarm && alarm.periodInMinutes === CHECK_INTERVAL_MINUTES), JSON.stringify(alarm));

  // 重新打开弹窗，确保自动检查请求结束，再注入一个可预测的“新版本”状态测试 UI。
  await popup.close();
  await delay(500);
  popup = await openPopup(browser);
  await waitFor(popup, () => {
    const btn = document.querySelector('#pp-update-check');
    return Boolean(btn && !btn.disabled);
  }, 30000);
  await delay(1000);

  const normalUi = await popup.evaluate(() => ({
    state: document.querySelector('#pp-update')?.dataset.state || '',
    status: document.querySelector('#pp-update-status')?.textContent || '',
  }));
  if (initial && initial.hasUpdate) {
    check('弹窗初始状态与“发现新版本”一致', normalUi.state === 'update' && normalUi.status.includes(`发现新版本 v${initial.latestVersion}`), normalUi.status);
  } else if (initial && initial.latestVersion) {
    check('无新版本时弹窗显示已是最新版本', normalUi.state === 'latest' && normalUi.status.includes(`已是最新版本 v${initial.latestVersion}`), normalUi.status);
  } else {
    check('尚未发布 Release 时弹窗给出明确状态', normalUi.state === 'latest' && normalUi.status.includes('尚无已发布版本'), normalUi.status);
  }

  const version = await popup.evaluate(() => chrome.runtime.getManifest().version);
  check('扩展 manifest 版本与 package.json 一致', version === packageVersion, `${version} == ${packageVersion}`);
  check('弹窗底部版本号从 manifest 动态读取', (await popup.$eval('#pp-version', (el) => el.textContent || '')).includes(`v${version}`));

  await shot(popup, OUT, 'popup-normal-light.png', { fullPage: true });
  await setSettings(popup, { theme: 'dark' });
  await delay(400);
  await shot(popup, OUT, 'popup-normal-dark.png', { fullPage: true });
  await setSettings(popup, { theme: 'light' });
  await delay(400);

  const fake = { ...fakeRelease, currentVersion: version };
  await popup.evaluate(async (info) => {
    await chrome.storage.local.set({ 'wk8.update': info });
  }, fake);
  const shown = await waitFor(popup, () => (document.querySelector('#pp-update-status')?.textContent || '').includes('发现新版本 v9.9.9'), 5000);
  check('弹窗显示发现新版本', shown, await popup.$eval('#pp-update-status', (el) => el.textContent || ''));
  const popupInfo = await popup.evaluate(() => {
    const detail = document.querySelector('#pp-update-detail');
    const release = document.querySelector('#pp-update-release');
    const asset = document.querySelector('#pp-update-asset');
    return {
      detailVisible: Boolean(detail && !detail.hidden),
      meta: document.querySelector('#pp-update-meta')?.textContent || '',
      notes: document.querySelector('#pp-update-notes')?.textContent || '',
      release: release?.getAttribute('href') || '',
      asset: asset?.getAttribute('href') || '',
      state: document.querySelector('#pp-update')?.dataset.state || '',
    };
  });
  check('弹窗展示当前/最新版本、说明与两个仓库链接', popupInfo.detailVisible && popupInfo.state === 'update' && popupInfo.meta.includes(`当前 v${version}`) && popupInfo.meta.includes(`最新 v${fakeVersion}`) && popupInfo.notes.includes('自动检查') && popupInfo.release === fakeRelease.htmlUrl && popupInfo.asset === fakeRelease.zipUrl, JSON.stringify(popupInfo));
  await shot(popup, OUT, 'popup-update-light.png', { fullPage: true });

  // 历史版本提示：站点头部出现更新 chip
  const page = await newPage(browser);
  await useLocalFixtures(page);
  await goto(page, 'https://www.wenku8.net/book/3057.htm', { extension: true });
  await page.waitForSelector('.wk-update-chip', { timeout: 8000 }).catch(() => {});
  const chip = await page.evaluate(() => {
    const el = document.querySelector('#wk-header .wk-update-chip');
    return {
      exists: Boolean(el),
      text: el?.textContent.replace(/\s+/g, ' ').trim() || '',
      href: el?.getAttribute('href') || '',
      target: el?.getAttribute('target') || '',
      rel: el?.getAttribute('rel') || '',
      icon: Boolean(el?.querySelector('svg')),
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  check('站点头部显示更新提示并指向本仓库 Release', chip.exists && chip.text.includes(`更新 v${fakeVersion}`) && chip.href === fakeRelease.htmlUrl && chip.target === '_blank' && chip.rel.includes('noopener') && chip.icon && chip.overflow <= 1, JSON.stringify(chip));
  await shot(page, OUT, 'page-update-chip.png');

  // 失败状态
  await popup.bringToFront();
  await popup.evaluate(async () => {
    const now = new Date().toISOString();
    await chrome.storage.local.set({
      'wk8.update': {
        currentVersion: chrome.runtime.getManifest().version,
        checkedAt: now,
        latestVersion: '',
        hasUpdate: false,
        htmlUrl: '',
        zipUrl: '',
        notes: '',
        error: '网络不可用',
      },
    });
  });
  const errorShown = await waitFor(popup, () => (document.querySelector('#pp-update-status')?.textContent || '').includes('检查失败：网络不可用'), 5000);
  const errorDetailHidden = await popup.evaluate(() => Boolean(document.querySelector('#pp-update-detail')?.hidden));
  check('检查失败时弹窗显示错误状态', errorShown && errorDetailHidden);

  // 不留下测试注入的假版本状态
  await popup.evaluate(async () => {
    await chrome.storage.local.remove('wk8.update');
  });

  const ownWarnings = browser.__wkErrors.filter((line) => /\[纸间\]/.test(line));
  check('没有纸间自身的运行时报错', ownWarnings.length === 0, ownWarnings.join(' || '));

  console.log(`\n结果：${results.length - failures}/${results.length} 通过，失败 ${failures}`);
  await fs.writeFile(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), failures, results, diagnostics: browser.__wkErrors }, null, 2));
  await fs.writeFile(path.join(OUT, 'results.md'), ['# 纸间 · GitHub Releases 更新检查验证', '', ...results.map((r) => `- ${r.pass ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ' — ' + r.detail : ''}`), '', `失败：${failures}`].join('\n'));
} catch (error) {
  failures += 1;
  console.error('VERIFY UPDATE FAILED:', error);
  try {
    await fs.writeFile(path.join(OUT, 'failure.txt'), String(error && error.stack ? error.stack : error));
    await fs.writeFile(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), failures, results, failure: String(error) }, null, 2));
  } catch (_) {
    /* ignore */
  }
  process.exitCode = 1;
} finally {
  await browser.close();
  if (failures > 0) process.exitCode = 1;
}
