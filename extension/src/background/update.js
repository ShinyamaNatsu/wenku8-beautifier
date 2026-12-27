/* 纸间 · GitHub Releases 更新检查（MV3 module service worker）
 *
 * 只读取公开仓库的 latest release（匿名 GitHub API），不携带任何账号信息。
 * Chrome 不允许未上架扩展静默覆盖本地文件，所以这里只「检查 + 提示」，
 * 下载与替换 extension 目录仍由用户在扩展页完成。
 */
const REPO = 'ShinyamaNatsu/wenku8-beautifier';
export const UPDATE_KEY = 'wk8.update';
export const ALARM_NAME = 'wk8-update-check';
export const CHECK_INTERVAL_MINUTES = 12 * 60;
const STALE_MS = CHECK_INTERVAL_MINUTES * 60 * 1000;
const RELEASE_PAGE_BASE = `https://github.com/${REPO}/releases/`;
const RELEASE_ASSET_BASE = `https://github.com/${REPO}/releases/download/`;
const API_LATEST = `https://api.github.com/repos/${REPO}/releases/latest`;

export function parseVersion(raw) {
  const match = String(raw || '')
    .trim()
    .match(/^v?(\d+(?:\.\d+){0,2})(?:[-+].*)?$/i);
  if (!match) return null;
  const parts = match[1].split('.').map(Number);
  while (parts.length < 3) parts.push(0);
  return parts;
}

export function compareVersions(latest, current) {
  const a = Array.isArray(latest) ? latest : parseVersion(latest);
  const b = Array.isArray(current) ? current : parseVersion(current);
  if (!a || !b) return null;
  for (let i = 0; i < 3; i += 1) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    if (x > y) return 1;
    if (x < y) return -1;
  }
  return 0;
}

export function summarizeNotes(body, max = 320) {
  const text = String(body || '')
    .replace(/\r\n?/g, '\n')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s*[-*+]\s+/gm, '· ')
    .replace(/^\s*\d+\.\s+/gm, '· ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

function validReleasePage(url) {
  return typeof url === 'string' && url.startsWith(RELEASE_PAGE_BASE);
}

export function normalizeRelease(release, currentVersion) {
  if (!release || typeof release !== 'object') throw new Error('无效的 Release 数据');
  const tag = String(release.tag_name || '').trim();
  const parts = parseVersion(tag);
  if (!parts) throw new Error('无法解析 Release 版本号');
  const latestVersion = parts.join('.');
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const zipAsset = assets.find(
    (asset) =>
      asset &&
      typeof asset.browser_download_url === 'string' &&
      asset.browser_download_url.startsWith(RELEASE_ASSET_BASE) &&
      /\.zip(?:\?|$)/i.test(String(asset.name || asset.browser_download_url))
  );
  return {
    currentVersion,
    checkedAt: new Date().toISOString(),
    latestVersion,
    tagName: tag,
    hasUpdate: compareVersions(latestVersion, currentVersion) === 1,
    htmlUrl: validReleasePage(release.html_url) ? release.html_url : '',
    zipUrl: zipAsset ? zipAsset.browser_download_url : '',
    name:
      typeof release.name === 'string' && release.name.trim()
        ? release.name.trim().slice(0, 120)
        : `纸间 v${latestVersion}`,
    notes: summarizeNotes(release.body),
    publishedAt: typeof release.published_at === 'string' ? release.published_at : '',
    noRelease: false,
    error: '',
  };
}

function manifestVersion() {
  try {
    return chrome.runtime.getManifest().version || '0.0.0';
  } catch (_) {
    return '0.0.0';
  }
}

function describeError(error) {
  const message = String((error && error.message) || error || '');
  if (/Failed to fetch|NetworkError|Load failed/i.test(message)) return '网络不可用';
  if (/403|rate limit/i.test(message)) return 'GitHub API 限流';
  if (/404/.test(message)) return '找不到 GitHub Release';
  return message.slice(0, 80) || '检查失败';
}

async function ensureAlarm() {
  try {
    const existing = await chrome.alarms.get(ALARM_NAME);
    if (!existing) {
      await chrome.alarms.create(ALARM_NAME, { periodInMinutes: CHECK_INTERVAL_MINUTES });
    }
  } catch (_) {
    /* 没有 alarms 权限 / 测试环境时忽略 */
  }
}

async function saveUpdate(info) {
  await chrome.storage.local.set({ [UPDATE_KEY]: info });
  return info;
}

function freshCache(info, currentVersion) {
  if (!info || info.currentVersion !== currentVersion || info.error) return false;
  const checked = Date.parse(info.checkedAt);
  return Number.isFinite(checked) && Date.now() - checked < STALE_MS;
}

function noReleaseInfo(currentVersion, tagName = '') {
  return {
    currentVersion,
    checkedAt: new Date().toISOString(),
    latestVersion: '',
    tagName,
    hasUpdate: false,
    htmlUrl: '',
    zipUrl: '',
    name: '',
    notes: '',
    publishedAt: '',
    noRelease: true,
    error: '',
  };
}

export async function checkForUpdate({ force = false } = {}) {
  const currentVersion = manifestVersion();
  await ensureAlarm();

  let previous = null;
  try {
    const stored = await chrome.storage.local.get(UPDATE_KEY);
    previous = stored[UPDATE_KEY] || null;
  } catch (_) {
    previous = null;
  }

  if (!force && freshCache(previous, currentVersion)) return previous;

  try {
    const response = await fetch(API_LATEST, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
    });
    if (response.status === 404) {
      return saveUpdate(noReleaseInfo(currentVersion));
    }
    if (!response.ok) {
      throw new Error(`GitHub API HTTP ${response.status}`);
    }
    const data = await response.json();
    return saveUpdate(normalizeRelease(data, currentVersion));
  } catch (error) {
    const failed = {
      ...(previous && typeof previous === 'object' ? previous : {}),
      currentVersion,
      checkedAt: new Date().toISOString(),
      error: describeError(error),
    };
    if (typeof failed.hasUpdate !== 'boolean') failed.hasUpdate = false;
    return saveUpdate(failed);
  }
}

function initBackground() {
  if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.onInstalled) return;

  chrome.runtime.onInstalled.addListener(() => {
    void checkForUpdate({ force: false }).catch(() => {});
  });
  chrome.runtime.onStartup.addListener(() => {
    void checkForUpdate({ force: false }).catch(() => {});
  });
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm && alarm.name === ALARM_NAME) void checkForUpdate({ force: true }).catch(() => {});
  });
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || message.type !== 'wk8:checkUpdate') return false;
    checkForUpdate({ force: Boolean(message.force) })
      .then(sendResponse)
      .catch((error) => {
        sendResponse({
          currentVersion: manifestVersion(),
          checkedAt: new Date().toISOString(),
          hasUpdate: false,
          error: describeError(error),
        });
      });
    return true;
  });
}

initBackground();
