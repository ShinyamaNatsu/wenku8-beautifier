/* 纸间 · 本地阅读足迹（每次打开章节记 1 次） */
(() => {
  'use strict';
  const WK = (window.WK = window.WK || {});
  const KEY = 'wk8.activity.v1';
  const RECENT_LIMIT = 200;
  const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

  const pad2 = (n) => String(n).padStart(2, '0');
  const clean = (value, max = 160) => String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, max);
  const countOf = (value) => Math.max(0, Math.floor(Number(value) || 0));

  function dayKey(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);
    if (!Number.isFinite(d.getTime())) return '';
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function blank() {
    return { v: 1, days: {}, books: {}, recent: [] };
  }

  function normalize(raw) {
    const out = blank();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;

    if (raw.days && typeof raw.days === 'object' && !Array.isArray(raw.days)) {
      for (const [day, entry] of Object.entries(raw.days)) {
        if (!DAY_RE.test(day) || !entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
        const books = {};
        let bookSum = 0;
        if (entry.b && typeof entry.b === 'object' && !Array.isArray(entry.b)) {
          for (const [bookId, value] of Object.entries(entry.b)) {
            const n = countOf(value);
            if (!bookId || !n) continue;
            books[bookId] = n;
            bookSum += n;
          }
        }
        const n = countOf(entry.n) || bookSum;
        if (n) out.days[day] = { n, b: books };
      }
    }

    if (raw.books && typeof raw.books === 'object' && !Array.isArray(raw.books)) {
      for (const [bookId, book] of Object.entries(raw.books)) {
        if (!bookId || !book || typeof book !== 'object' || Array.isArray(book)) continue;
        out.books[bookId] = {
          title: clean(book.title),
          href: typeof book.href === 'string' ? book.href : '',
          count: countOf(book.count),
          lastAt: Number(book.lastAt) || 0,
        };
      }
    }

    if (Array.isArray(raw.recent)) {
      out.recent = raw.recent
        .filter((item) => item && typeof item === 'object' && DAY_RE.test(String(item.day || '')))
        .slice(0, RECENT_LIMIT)
        .map((item) => ({
          at: Number(item.at) || 0,
          day: String(item.day),
          bookId: String(item.bookId || ''),
          bookTitle: clean(item.bookTitle),
          chapterId: String(item.chapterId || ''),
          chapterTitle: clean(item.chapterTitle),
          href: typeof item.href === 'string' ? item.href : '',
          percent: Math.min(100, Math.max(0, Math.round(Number(item.percent) || 0))),
        }));
    }

    return out;
  }

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return blank();
      return normalize(JSON.parse(raw));
    } catch (_) {
      return blank();
    }
  }

  function write(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (_) {
      return false;
    }
  }

  function recordChapter(input = {}) {
    const source = input && typeof input === 'object' ? input : {};
    const at = Number.isFinite(Number(source.at)) ? Number(source.at) : Date.now();
    const date = new Date(at);
    const day = dayKey(date);
    if (!day) return null;

    const bookTitle = clean(source.bookTitle) || '轻小说文库';
    let bookId = String(source.bookId == null ? '' : source.bookId).trim();
    if (!bookId) bookId = clean(source.bookHref) || bookTitle;
    const chapterTitle = clean(source.chapterTitle) || '未命名章节';

    const data = read();
    const dayEntry = data.days[day] && typeof data.days[day] === 'object' ? data.days[day] : { n: 0, b: {} };
    dayEntry.n = countOf(dayEntry.n) + 1;
    if (!dayEntry.b || typeof dayEntry.b !== 'object' || Array.isArray(dayEntry.b)) dayEntry.b = {};
    dayEntry.b[bookId] = countOf(dayEntry.b[bookId]) + 1;
    data.days[day] = dayEntry;

    const book = data.books[bookId] && typeof data.books[bookId] === 'object' ? data.books[bookId] : {};
    data.books[bookId] = {
      title: bookTitle,
      href: typeof source.bookHref === 'string' && source.bookHref ? source.bookHref : book.href || '',
      count: countOf(book.count) + 1,
      lastAt: at,
    };

    data.recent.unshift({
      at,
      day,
      bookId,
      bookTitle,
      chapterId: String(source.chapterId == null ? '' : source.chapterId),
      chapterTitle,
      href: typeof source.href === 'string' ? source.href : '',
      percent: Math.min(100, Math.max(0, Math.round(Number(source.percent) || 0))),
    });
    data.recent = data.recent.slice(0, RECENT_LIMIT);

    write(data);
    return data;
  }

  function years(snapshot = read()) {
    const list = new Set([String(new Date().getFullYear())]);
    for (const day of Object.keys((snapshot && snapshot.days) || {})) {
      if (DAY_RE.test(day)) list.add(day.slice(0, 4));
    }
    return Array.from(list).sort((a, b) => Number(b) - Number(a));
  }

  WK.activity = {
    KEY,
    RECENT_LIMIT,
    dayKey,
    read,
    recordChapter,
    years,
    _normalize: normalize,
  };
})();
