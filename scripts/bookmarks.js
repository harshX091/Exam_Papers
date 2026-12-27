(function () {
  const BM_KEY = 'sn_bookmarks';
  const RECENT_KEY = 'sn_recent';
  const MAX_RECENT = 8;
  const MAX_BOOKMARKS = 40;

  function normalizeFile(file) {
    let s = String(file || '').replace(/^\/+/, '');
    try {
      while (/%[0-9A-Fa-f]{2}/.test(s)) {
        const decoded = decodeURIComponent(s);
        if (decoded === s) break;
        s = decoded;
      }
    } catch {}
    return s;
  }

  function readList(key) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.map(item => item ? { ...item, file: normalizeFile(item.file) } : item);
    } catch {
      return [];
    }
  }

  function writeList(key, list) {
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch {}
  }

  window.SNBookmarks = {
    getBookmarks() {
      return readList(BM_KEY);
    },
    isBookmarked(file) {
      const target = normalizeFile(file);
      return readList(BM_KEY).some(item => normalizeFile(item.file) === target);
    },
    toggleBookmark(item) {
      const target = normalizeFile(item && item.file);
      if (!target) return false;
      const list = readList(BM_KEY);
      const idx = list.findIndex(x => normalizeFile(x.file) === target);
      if (idx >= 0) {
        list.splice(idx, 1);
        writeList(BM_KEY, list);
        return false;
      }
      list.unshift({
        file: target,
        title: item.title || target.split('/').pop(),
        subject: item.subject || '',
        sem: item.sem || '',
        courseType: item.courseType || '',
        subtitle: item.subtitle || ''
      });
      writeList(BM_KEY, list.slice(0, MAX_BOOKMARKS));
      return true;
    },
    getRecent() {
      return readList(RECENT_KEY);
    },
    recordRecent(item) {
      const target = normalizeFile(item && item.file);
      if (!target) return;
      const list = readList(RECENT_KEY).filter(x => normalizeFile(x.file) !== target);
      list.unshift({
        file: target,
        title: item.title || target.split('/').pop(),
        subject: item.subject || '',
        sem: item.sem || '',
        courseType: item.courseType || '',
        viewedAt: Date.now()
      });
      writeList(RECENT_KEY, list.slice(0, MAX_RECENT));
    }
  };
})();
