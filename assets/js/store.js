(function (globalScope) {
  const STORAGE_KEYS = {
    PUBLISHED: 'portfolio_published_data',
    DRAFT: 'portfolio_draft_data',
    HISTORY: 'portfolio_version_history',
    MESSAGES: 'portfolio_contact_messages',
    SESSION: 'portfolio_admin_session',
    PASSCODE: 'portfolio_admin_passcode',
  };

  const DEFAULT_PASSCODE = 'admin123';
  const MAX_HISTORY_ITEMS = 30;

  const getStorage = () => {
    if (typeof globalScope !== 'undefined' && globalScope.localStorage) {
      return globalScope.localStorage;
    }
    return null;
  };

  const deepClone = (obj) => JSON.parse(JSON.stringify(obj));

  const generateId = (prefix = 'item') =>
    `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  const escapeHtml = (value) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const safeUrl = (url) => {
    const trimmed = String(url || '').trim();
    if (!trimmed) return '';
    if (
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('./') ||
      trimmed.startsWith('/') ||
      trimmed.startsWith('data:image/') ||
      trimmed.startsWith('data:application/pdf')
    ) {
      return trimmed;
    }
    return '';
  };

  const readJsonStorage = (key, fallback = null) => {
    const storage = getStorage();
    if (!storage) return fallback;
    try {
      const raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };

  const writeJsonStorage = (key, value) => {
    const storage = getStorage();
    if (!storage) return false;
    try {
      storage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      if (err && err.name === 'QuotaExceededError') {
        throw new Error('Browser LocalStorage quota exceeded. Use smaller images/PDFs or export & reset.');
      }
      throw err;
    }
  };

  const fetchBaseData = async (jsonPath = './data/portfolio-data.json') => {
    const isFileProtocol =
      typeof globalScope !== 'undefined' &&
      globalScope.location &&
      globalScope.location.protocol === 'file:';

    if (!isFileProtocol && typeof fetch === 'function') {
      try {
        const response = await fetch(jsonPath, { cache: 'no-store' });
        if (!response.ok) {
          throw new Error(`Failed to load ${jsonPath} (HTTP ${response.status})`);
        }
        return await response.json();
      } catch (err) {
        if (typeof globalScope !== 'undefined' && globalScope.DEFAULT_PORTFOLIO_DATA) {
          return deepClone(globalScope.DEFAULT_PORTFOLIO_DATA);
        }
        throw err;
      }
    }

    if (typeof globalScope !== 'undefined' && globalScope.DEFAULT_PORTFOLIO_DATA) {
      return deepClone(globalScope.DEFAULT_PORTFOLIO_DATA);
    }

    throw new Error(`Failed to load ${jsonPath}`);
  };

  const getPublishedData = (baseData) => {
    const stored = readJsonStorage(STORAGE_KEYS.PUBLISHED, null);
    return stored ? deepClone(stored) : deepClone(baseData);
  };

  const getDraftData = (baseData) => {
    const stored = readJsonStorage(STORAGE_KEYS.DRAFT, null);
    if (stored) return deepClone(stored);
    return getPublishedData(baseData);
  };

  const getPublicData = async ({ preview = false, jsonPath = './data/portfolio-data.json' } = {}) => {
    const storedDraft = readJsonStorage(STORAGE_KEYS.DRAFT, null);
    const storedPublished = readJsonStorage(STORAGE_KEYS.PUBLISHED, null);

    if (preview && storedDraft) {
      return { data: deepClone(storedDraft), source: 'draft' };
    }
    if (storedPublished) {
      return { data: deepClone(storedPublished), source: 'localStorage' };
    }

    const baseData = await fetchBaseData(jsonPath);
    return { data: baseData, source: 'json' };
  };

  const hasUnsavedDraft = (baseData) => {
    const draft = readJsonStorage(STORAGE_KEYS.DRAFT, null);
    if (!draft) return false;
    const published = getPublishedData(baseData);
    return JSON.stringify(draft) !== JSON.stringify(published);
  };

  const getVersionHistory = () => readJsonStorage(STORAGE_KEYS.HISTORY, []);

  const appendVersionHistory = (data, label, type = 'draft') => {
    const history = getVersionHistory();
    const entry = {
      id: generateId('ver'),
      timestamp: new Date().toISOString(),
      label: label || 'Saved snapshot',
      type,
      data: deepClone(data),
    };
    const nextHistory = [entry, ...history].slice(0, MAX_HISTORY_ITEMS);
    writeJsonStorage(STORAGE_KEYS.HISTORY, nextHistory);
    return nextHistory;
  };

  const saveDraft = (draftData, label = 'Saved draft', { recordHistory = true } = {}) => {
    const cloned = deepClone(draftData);
    writeJsonStorage(STORAGE_KEYS.DRAFT, cloned);
    if (recordHistory) {
      appendVersionHistory(cloned, label, 'draft');
    }
    return cloned;
  };

  const publishDraft = (draftData, label = 'Published portfolio changes') => {
    const cloned = deepClone(draftData);
    cloned.settings = cloned.settings || {};
    cloned.settings.lastUpdated = new Date().toISOString();
    writeJsonStorage(STORAGE_KEYS.DRAFT, cloned);
    writeJsonStorage(STORAGE_KEYS.PUBLISHED, cloned);
    appendVersionHistory(cloned, label, 'publish');
    return cloned;
  };

  const discardDraft = (baseData) => {
    const published = getPublishedData(baseData);
    writeJsonStorage(STORAGE_KEYS.DRAFT, published);
    return published;
  };

  const restoreVersion = (versionId) => {
    const history = getVersionHistory();
    const match = history.find((item) => item.id === versionId);
    if (!match) {
      throw new Error('Version snapshot not found.');
    }
    const restored = deepClone(match.data);
    writeJsonStorage(STORAGE_KEYS.DRAFT, restored);
    appendVersionHistory(restored, `Restored: ${match.label}`, 'restore');
    return restored;
  };

  const resetAllLocalOverrides = (baseData) => {
    const storage = getStorage();
    if (storage) {
      storage.removeItem(STORAGE_KEYS.PUBLISHED);
      storage.removeItem(STORAGE_KEYS.DRAFT);
    }
    const fresh = deepClone(baseData);
    writeJsonStorage(STORAGE_KEYS.DRAFT, fresh);
    appendVersionHistory(fresh, 'Reset to repository portfolio-data.json', 'reset');
    return fresh;
  };

  const validatePortfolioData = (data) => {
    const errors = [];
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { valid: false, errors: ['Root JSON value must be an object.'] };
    }

    const requiredObjects = ['profile', 'about', 'resume', 'settings'];
    requiredObjects.forEach((key) => {
      if (!data[key] || typeof data[key] !== 'object' || Array.isArray(data[key])) {
        errors.push(`Missing or invalid "${key}" object.`);
      }
    });

    const requiredArrays = ['education', 'skills', 'projects', 'internships', 'certifications'];
    requiredArrays.forEach((key) => {
      if (!Array.isArray(data[key])) {
        errors.push(`Missing or invalid "${key}" array.`);
      }
    });

    if (data.profile && typeof data.profile === 'object') {
      if (!String(data.profile.name || '').trim()) errors.push('profile.name is required.');
      if (!String(data.profile.title || '').trim()) errors.push('profile.title is required.');
      if (!String(data.profile.email || '').trim()) errors.push('profile.email is required.');
    }

    if (data.settings && typeof data.settings === 'object') {
      if (!data.settings.visibleSections || typeof data.settings.visibleSections !== 'object') {
        errors.push('settings.visibleSections object is required.');
      }
    }

    return { valid: errors.length === 0, errors };
  };

  const normalizeImportedData = (raw) => {
    const data = deepClone(raw);
    const ensureIds = (list, prefix) =>
      (list || []).map((item, idx) => ({
        id: item.id || generateId(prefix),
        displayOrder: item.displayOrder ?? idx + 1,
        isPublished: item.isPublished !== false,
        ...item,
      }));

    data.education = ensureIds(data.education, 'edu');
    data.skills = ensureIds(data.skills, 'skill');
    data.projects = ensureIds(data.projects, 'proj');
    data.internships = ensureIds(data.internships, 'intern');
    data.certifications = ensureIds(data.certifications, 'cert');
    data.settings.lastUpdated = data.settings.lastUpdated || new Date().toISOString();
    return data;
  };

  const exportPublishedJson = (baseData) => {
    const published = getPublishedData(baseData);
    return JSON.stringify(published, null, 2);
  };

  const importPortfolioJson = (jsonString, { publishImmediately = true } = {}) => {
    let parsed;
    try {
      parsed = JSON.parse(jsonString);
    } catch {
      throw new Error('Invalid JSON syntax. Please check the file and try again.');
    }

    const validation = validatePortfolioData(parsed);
    if (!validation.valid) {
      throw new Error(`Invalid portfolio-data.json structure: ${validation.errors.join(' ')}`);
    }

    const normalized = normalizeImportedData(parsed);
    writeJsonStorage(STORAGE_KEYS.DRAFT, normalized);
    if (publishImmediately) {
      writeJsonStorage(STORAGE_KEYS.PUBLISHED, normalized);
    }
    appendVersionHistory(normalized, 'Imported portfolio-data.json', 'import');
    return normalized;
  };

  const upsertCollectionItem = (data, collectionKey, item, prefix = 'item') => {
    const next = deepClone(data);
    if (!Array.isArray(next[collectionKey])) next[collectionKey] = [];
    const list = next[collectionKey];

    if (item.id) {
      const idx = list.findIndex((entry) => entry.id === item.id);
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...item };
        return next;
      }
    }

    list.push({
      ...item,
      id: item.id || generateId(prefix),
    });
    return next;
  };

  const deleteCollectionItem = (data, collectionKey, id) => {
    const next = deepClone(data);
    next[collectionKey] = (next[collectionKey] || []).filter((entry) => entry.id !== id);
    return next;
  };

  const reorderCollectionItem = (data, collectionKey, id, direction) => {
    const next = deepClone(data);
    const list = [...(next[collectionKey] || [])].sort(
      (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)
    );
    const idx = list.findIndex((item) => item.id === id);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= list.length) {
      return next;
    }
    const [moved] = list.splice(idx, 1);
    list.splice(targetIdx, 0, moved);
    next[collectionKey] = list.map((item, i) => ({ ...item, displayOrder: i + 1 }));
    return next;
  };

  const createUndoRedoManager = (initialState) => {
    let current = deepClone(initialState);
    const undoStack = [];
    const redoStack = [];

    return {
      getState: () => deepClone(current),
      canUndo: () => undoStack.length > 0,
      canRedo: () => redoStack.length > 0,
      undoCount: () => undoStack.length,
      redoCount: () => redoStack.length,
      reset: (nextState) => {
        current = deepClone(nextState);
        undoStack.length = 0;
        redoStack.length = 0;
      },
      commit: (nextState, label = 'Edit') => {
        undoStack.push({ state: deepClone(current), label });
        if (undoStack.length > 40) undoStack.shift();
        redoStack.length = 0;
        current = deepClone(nextState);
        return deepClone(current);
      },
      undo: () => {
        if (undoStack.length === 0) return null;
        const prev = undoStack.pop();
        redoStack.push({ state: deepClone(current), label: prev.label });
        current = deepClone(prev.state);
        return { state: deepClone(current), label: prev.label };
      },
      redo: () => {
        if (redoStack.length === 0) return null;
        const next = redoStack.pop();
        undoStack.push({ state: deepClone(current), label: next.label });
        current = deepClone(next.state);
        return { state: deepClone(current), label: next.label };
      },
    };
  };

  // Contact Messages (LocalStorage)
  const getMessages = () => readJsonStorage(STORAGE_KEYS.MESSAGES, []);

  const addMessage = ({ senderName, email, subject, message }) => {
    const list = getMessages();
    const record = {
      id: generateId('msg'),
      senderName: String(senderName || '').trim(),
      email: String(email || '').trim(),
      subject: String(subject || 'Portfolio Inquiry').trim(),
      message: String(message || '').trim(),
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    writeJsonStorage(STORAGE_KEYS.MESSAGES, [record, ...list]);
    return record;
  };

  const toggleMessageRead = (id) => {
    const list = getMessages().map((m) => (m.id === id ? { ...m, isRead: !m.isRead } : m));
    writeJsonStorage(STORAGE_KEYS.MESSAGES, list);
    return list;
  };

  const deleteMessage = (id) => {
    const list = getMessages().filter((m) => m.id !== id);
    writeJsonStorage(STORAGE_KEYS.MESSAGES, list);
    return list;
  };

  // Simple Static Admin Auth (LocalStorage)
  const getAdminPasscode = () => {
    const storage = getStorage();
    if (!storage) return DEFAULT_PASSCODE;
    return storage.getItem(STORAGE_KEYS.PASSCODE) || DEFAULT_PASSCODE;
  };

  const verifyAdminLogin = (username, passcode) => {
    const expected = getAdminPasscode();
    const cleanUser = String(username || '').trim();
    if (!cleanUser || passcode !== expected) {
      return false;
    }
    writeJsonStorage(STORAGE_KEYS.SESSION, {
      loggedIn: true,
      username: cleanUser,
      loginAt: new Date().toISOString(),
    });
    return true;
  };

  const getAdminSession = () => readJsonStorage(STORAGE_KEYS.SESSION, null);

  const isAdminLoggedIn = () => Boolean(getAdminSession()?.loggedIn);

  const logoutAdmin = () => {
    const storage = getStorage();
    if (storage) storage.removeItem(STORAGE_KEYS.SESSION);
  };

  const changeAdminPasscode = (currentPasscode, newPasscode) => {
    if (currentPasscode !== getAdminPasscode()) {
      throw new Error('Current passcode is incorrect.');
    }
    if (String(newPasscode || '').length < 4) {
      throw new Error('New passcode must be at least 4 characters.');
    }
    const storage = getStorage();
    if (storage) storage.setItem(STORAGE_KEYS.PASSCODE, String(newPasscode));
    return true;
  };

  const readFileAsDataUrl = (file, { allowedTypes = [], maxBytes = 2 * 1024 * 1024 } = {}) =>
    new Promise((resolve, reject) => {
      if (!file) return reject(new Error('No file selected.'));
      if (allowedTypes.length > 0 && !allowedTypes.includes(file.type)) {
        return reject(new Error(`Unsupported file type (${file.type}).`));
      }
      if (file.size > maxBytes) {
        const mb = (maxBytes / (1024 * 1024)).toFixed(1);
        return reject(new Error(`File exceeds ${mb} MB LocalStorage-safe limit.`));
      }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read selected file.'));
      reader.readAsDataURL(file);
    });

  const PortfolioStore = {
    STORAGE_KEYS,
    DEFAULT_PASSCODE,
    deepClone,
    generateId,
    escapeHtml,
    safeUrl,
    fetchBaseData,
    getPublishedData,
    getDraftData,
    getPublicData,
    hasUnsavedDraft,
    getVersionHistory,
    saveDraft,
    publishDraft,
    discardDraft,
    restoreVersion,
    resetAllLocalOverrides,
    validatePortfolioData,
    exportPublishedJson,
    importPortfolioJson,
    upsertCollectionItem,
    deleteCollectionItem,
    reorderCollectionItem,
    createUndoRedoManager,
    getMessages,
    addMessage,
    toggleMessageRead,
    deleteMessage,
    getAdminPasscode,
    verifyAdminLogin,
    getAdminSession,
    isAdminLoggedIn,
    logoutAdmin,
    changeAdminPasscode,
    readFileAsDataUrl,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PortfolioStore;
  } else {
    globalScope.PortfolioStore = PortfolioStore;
  }
})(typeof window !== 'undefined' ? window : globalThis);
