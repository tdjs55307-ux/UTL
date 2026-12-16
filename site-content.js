(function () {
  var storageKey = 'union-local-content-v1';
  var mediaSignalKey = 'union-local-media-signal';
  var mediaMetaKey = 'union-media-meta-v1';
  var updatedAtKey = 'union-content-updated-at-v1'; // آخر updatedAt مؤكَّد من الخادم
  var databaseName = 'union-local-media-v1';
  var storeName = 'media';
  var publicCategories = ['news', 'archive', 'achievements', 'eye-public'];
  var privateCategories = ['professional-registrations', 'requests', 'complaints', 'proposals', 'eye'];
  // مفاتيح المحتوى المركزي التي تُزامن مع الخادم (GET/POST /content)
  var bundleKeys = ['news', 'ticker', 'bannedNames', 'bannedMemberUids', 'notifications', 'eyeStories',
    'statisticsRegistry', 'professionalRegistrationNumbers', 'media'];
  // ربط أسماء المجموعات المحلية بأنواع الاستمارات في الخادم
  var submissionTypes = {
    requests: 'request',
    complaints: 'complaint',
    professionalRegistrations: 'professional-registration',
    proposals: 'proposal',
    eyeReports: 'eye-report'
  };
  var adminVerified = !!(window.UnionAPI && window.UnionAPI.isAdmin);
  // استعادة آخر updatedAt من الخادم من الجلسة السابقة لتجنب إعادة التحميل غير الضرورية
  var serverUpdatedAt = (function () {
    try { return Number(localStorage.getItem(updatedAtKey)) || 0; } catch (e) { return 0; }
  }());
  var serverSubmissions = [];   // آخر لقطة من الخادم (للمدير)
  var syncStarted = false;
  var defaults = {
    news: [],
    ticker: '',
    chatMessages: [],
    bannedNames: [],
    bannedMemberUids: [],
    requests: [],
    complaints: [],
    professionalRegistrations: [],
    statisticsRegistry: [],
    professionalRegistrationNumbers: [],
    proposals: [],
    eyeReports: [],
    notifications: [],
    eyeStories: [],
    media: [],
    visits: 0,
    adminReadAt: 0
  };
  var databasePromise;

  function api() {
    if (window.UnionAPI) return window.UnionAPI;
    throw new Error('خدمة الاتصال بالخلفية غير متاحة. حدّث الصفحة ثم حاول مجددًا.');
  }

  function currentUid() {
    try { return api().uid || 'guest'; } catch (error) { return 'guest'; }
  }

  function emptyData() {
    return {
      news: [], ticker: '',       chatMessages: [], bannedNames: [], bannedMemberUids: [], requests: [],
      complaints: [], professionalRegistrations: [], statisticsRegistry: [],
      professionalRegistrationNumbers: [], proposals: [], eyeReports: [],
      notifications: [], eyeStories: [], media: [], visits: 0, adminReadAt: 0
    };
  }

  function sanitize(data) {
    var merged = Object.assign({}, defaults, data || {});
    Object.keys(defaults).forEach(function (key) {
      if (key === 'ticker') {
        if (typeof merged[key] !== 'string') merged[key] = '';
      } else if (key === 'visits' || key === 'adminReadAt') {
        if (!Number.isFinite(merged[key]) || merged[key] < 0) merged[key] = 0;
      } else if (Array.isArray(defaults[key]) && !Array.isArray(merged[key])) {
        merged[key] = [];
      }
    });
    return merged;
  }

  function load() {
    startServerSync();
    var raw;
    try { raw = localStorage.getItem(storageKey); } catch (error) { console.error('Could not read local site content.', error); throw error; }
    if (!raw) return emptyData();
    var data;
    try { data = JSON.parse(raw); } catch (error) {
      console.error('Local site content is not valid JSON.', error);
      return emptyData();
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return emptyData();
    return sanitize(data);
  }

  function persistLocal(data) {
    try { localStorage.setItem(storageKey, JSON.stringify(data)); } catch (error) {
      console.error('Could not save local site content.', error); throw error;
    }
  }

  function replaceBundle(data, bundle) {
    bundleKeys.forEach(function (key) {
      if (bundle[key] !== undefined) data[key] = bundle[key];
    });
    return data;
  }

  function dispatchChanged() {
    window.dispatchEvent(new CustomEvent('union-local-content-changed'));
  }

  // ---------- المزامنة المركزية ----------
  function startServerSync() {
    if (syncStarted) return;
    syncStarted = true;
    pullContent();
    var pollMs = (window.UNION_CONFIG && window.UNION_CONFIG.contentPollMs) || 60000;
    setInterval(function () { pullContent(); }, pollMs);
    window.addEventListener('online', function () { pullContent(); if (adminVerified) refreshSubmissions(); });
  }

  function pullContent() {
    Promise.resolve().then(function () { return api().getContent(); }).then(function (result) {
      if (!result || !result.content) return;
      if (result.updatedAt && result.updatedAt <= serverUpdatedAt) return;
      serverUpdatedAt = result.updatedAt || Date.now();
      // احفظ updatedAt محلياً حتى لا تُعيد الزيارة التالية التحميل بلا داعٍ
      try { localStorage.setItem(updatedAtKey, String(serverUpdatedAt)); } catch (e) {}
      var data = load.__current ? load.__current() : null;
      data = data || (function () {
        try { return JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch (e) { return {}; }
      })();
      data = sanitize(data);
      replaceBundle(data, result.content);
      persistLocal(data);
      dispatchChanged();
    }).catch(function (error) {
      console.warn('Could not pull central content.', error);
    });
  }

  function save(data) {
    // ترحيل ميتاداتا الوسائط العامة المحلية إلى الحزمة المركزية عند أول حفظ من المدير
    data.media = centralMediaOf(data);
    persistLocal(data);
    dispatchChanged();
    var chain = Promise.resolve();
    if (adminVerified) {
      // انشر المحتوى المركزي ثم زامن الاستمارات مع الخادم
      chain = api().putContent(bundleOf(data)).then(function () {
        serverUpdatedAt = Date.now();
        try { localStorage.setItem(updatedAtKey, String(serverUpdatedAt)); } catch (e) {}
        return syncSubmissionsWithServer(data);
      }).catch(function (error) {
        console.error('Could not push central content.', error);
        window.dispatchEvent(new CustomEvent('server-sync-error', { detail: error }));
      });
    }
    return chain;
  }

  function bundleOf(data) {
    var bundle = {};
    bundleKeys.forEach(function (key) { bundle[key] = data[key]; });
    return bundle;
  }

  // ---------- الاستمارات ----------
  function submitPrivate(collection, item) {
    var type = submissionTypes[collection];
    if (!type) return Promise.reject(new Error('نوع الإرسال غير مسموح.'));
    var record = Object.assign({}, item, {
      ownerUid: currentUid(),
      createdAt: Number(item.createdAt) || Date.now(),
      status: item.status || 'pending'
    });
    var name = record.name || record.fullName || '';
    var data = load();
    var normalizedName = String(name).trim().replace(/\s+/g, ' ').toLowerCase();
    var bannedByName = (data.bannedNames || []).some(function (banned) {
      return typeof banned === 'string'
        && banned.trim().replace(/\s+/g, ' ').toLowerCase() === normalizedName;
    });
    var bannedByUid = (data.bannedMemberUids || []).indexOf(record.ownerUid) !== -1;
    if (bannedByName || bannedByUid) {
      return Promise.reject(new Error('تم حظر هذا العضو ولا يمكنه إرسال استمارات.'));
    }
    var claim = record.number
      ? Promise.resolve(record.number)
      : Promise.resolve().then(function () {
        // الرقم المهني يُحجز عالمياً في الخادم (لا ازدواج بين الأجهزة)
        return api().claimProfessionalNumber().then(function (res) { return res.number; });
      });
    return claim.then(function (number) {
      if (type === 'professional-registration') record.number = String(number);
      return api().submitForm(type, record, name);
    }).then(function (result) {
      record.serverId = result.id;
      record.remoteStatus = 'pending';
      var data = load();
      if (!Array.isArray(data[collection])) data[collection] = [];
      var existing = data[collection].findIndex(function (entry) { return entry && entry.id === record.id; });
      if (existing !== -1) data[collection][existing] = Object.assign({}, data[collection][existing], record);
      else data[collection].unshift(record);
      if (type === 'professional-registration' && record.number
        && data.professionalRegistrationNumbers.indexOf(String(record.number)) === -1) {
        data.professionalRegistrationNumbers.push(String(record.number));
      }
      persistLocal(data);
      dispatchChanged();
      return record;
    }).catch(function (error) {
      var wrapped = new Error('تعذر إرسال الاستمارة إلى الإدارة: ' + (error && error.message ? error.message : 'خطأ غير معروف'));
      wrapped.code = 'site/submission-uncertain';
      throw wrapped;
    });
  }

  function collectionForType(type) {
    var found = null;
    Object.keys(submissionTypes).forEach(function (collection) {
      if (submissionTypes[collection] === type) found = collection;
    });
    return found;
  }

  // للمدير: جلب كل الاستمارات من الخادم ودمجها محلياً
  function refreshSubmissions() {
    if (!adminVerified) return Promise.resolve();
    return api().listSubmissions().then(function (items) {
      serverSubmissions = items || [];
      var data = load();
      var byId = {};
      serverSubmissions.forEach(function (sub) { byId[sub.id] = sub; });
      // حدّث/أدرج عناصر الخادم
      Object.keys(submissionTypes).forEach(function (collection) {
        var type = submissionTypes[collection];
        var list = Array.isArray(data[collection]) ? data[collection] : [];
        var seenServerIds = {};
        serverSubmissions.forEach(function (sub) {
          if (sub.type !== type) return;
          seenServerIds[sub.id] = true;
          var mapped = mapSubmissionItem(sub);
          var index = list.findIndex(function (entry) { return entry && (entry.serverId === sub.id || entry.id === sub.id); });
          if (index !== -1) list[index] = Object.assign({}, list[index], mapped);
          else list.unshift(mapped);
        });
        // أزف العناصر المرتبطة بالخادم ولم تعد موجودة فيه
        data[collection] = list.filter(function (entry) {
          if (entry && entry.serverId && !byId[entry.serverId]) return false;
          return true;
        });
      });
      persistLocal(data);
      dispatchChanged();
      return serverSubmissions;
    }).catch(function (error) {
      console.error('Could not refresh submissions from the server.', error);
      return [];
    });
  }

  function mapSubmissionItem(sub) {
    var collection = collectionForType(sub.type);
    var record = Object.assign({}, sub.data || {}, {
      id: sub.data && sub.data.id ? sub.data.id : sub.id,
      serverId: sub.id,
      status: sub.status,
      remoteStatus: sub.status,
      remoteNote: sub.note || '',
      createdAt: sub.createdAt,
      updatedAt: sub.updatedAt,
      submitterName: sub.name || ''
    });
    if (collection === 'professionalRegistrations' && record.number === undefined && sub.data) {
      record.number = sub.data.number;
    }
    return record;
  }

  // عند حفظ المدير: طبّق تغييرات الحالة/الحذف على الخادم
  function syncSubmissionsWithServer(data) {
    if (!adminVerified) return Promise.resolve();
    var operations = [];
    serverSubmissions.forEach(function (sub) {
      var collection = collectionForType(sub.type);
      if (!collection) return;
      var entry = (data[collection] || []).find(function (item) {
        return item && (item.serverId === sub.id || item.id === sub.id);
      });
      if (!entry) {
        operations.push(api().deleteSubmission(sub.id).catch(logSyncError));
        return;
      }
      var nextStatus = entry.status || entry.remoteStatus || sub.status;
      if (nextStatus !== sub.status || (entry.remoteNote || '') !== (sub.note || '')) {
        operations.push(api().updateSubmission(sub.id, nextStatus, entry.remoteNote || entry.note || '')
          .then(function () {
            sub.status = nextStatus;
            sub.note = entry.remoteNote || entry.note || '';
          }).catch(logSyncError));
      }
    });
    return Promise.all(operations).then(function () {
      return refreshSubmissions();
    });
  }

  function logSyncError(error) {
    console.error('Could not sync a submission with the server.', error);
  }

  function claimProfessionalNumber() {
    return api().claimProfessionalNumber().then(function (result) {
      if (!result || !result.number) throw new Error('تعذر حجز الرقم المهني.');
      return result.number;
    });
  }

  function createId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  }

  var VISIT_KEY = 'union-last-visit-day';
  function recordVisit() {
    // سجّل مرة واحدة فقط في اليوم لكل جهاز
    var today = new Date().toISOString().slice(0, 10); // "2026-12-14"
    try {
      if (localStorage.getItem(VISIT_KEY) === today) return; // سُجِّل اليوم مسبقاً
      localStorage.setItem(VISIT_KEY, today);
    } catch (e) { /* إذا تعذّر localStorage نكمل بدون تسجيل */ return; }
    var data = load();
    data.visits += 1;
    persistLocal(data);
    if (window.UnionAPI && window.UnionAPI.recordVisit) {
      window.UnionAPI.recordVisit().catch(function (error) {
        console.warn('Could not record the visit on the server.', error);
      });
    }
    return data.visits;
  }

  function signalMediaChanged() {
    try { localStorage.setItem(mediaSignalKey, createId()); } catch (error) {
      console.error('Could not notify other tabs about local media changes.', error);
    }
  }

  window.addEventListener('storage', function (event) {
    if (event.key === storageKey) window.dispatchEvent(new CustomEvent('union-local-content-changed'));
    if (event.key === mediaSignalKey) window.dispatchEvent(new CustomEvent('union-local-media-changed'));
  });

  function openDatabase() {
    if (databasePromise) return databasePromise;
    databasePromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) {
        reject(new Error('تخزين الملفات غير مدعوم في هذا المتصفح.'));
        return;
      }
      var request = indexedDB.open(databaseName, 1);
      request.onupgradeneeded = function () {
        if (!request.result.objectStoreNames.contains(storeName)) {
          request.result.createObjectStore(storeName, { keyPath: 'id' });
        }
      };
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () {
        reject(new Error('تعذر فتح مخزن الملفات المحلي.'));
      };
    });
    return databasePromise;
  }

  function localMediaList(category) {
    return openDatabase().then(function (database) {
      return new Promise(function (resolve, reject) {
        var transaction = database.transaction(storeName, 'readonly');
        var request = transaction.objectStore(storeName).getAll();
        request.onsuccess = function () {
          resolve(request.result.filter(function (item) { return !category || item.category === category; }));
        };
        request.onerror = function () {
          reject(new Error('تعذر تحميل الملفات المحلية.'));
        };
      });
    }).catch(function (error) {
      console.warn('Legacy local media store is unavailable.', error);
      return [];
    });
  }

  function withTimeout(promise, milliseconds, message, operationName) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timeout = window.setTimeout(function () {
        settled = true;
        reject(new Error(message));
      }, milliseconds);
      Promise.resolve(promise).then(function (value) {
        if (settled) { console.warn(operationName + ' completed after its timeout.'); return; }
        settled = true;
        window.clearTimeout(timeout);
        resolve(value);
      }, function (error) {
        if (settled) { console.error(operationName + ' failed after its timeout.', error); return; }
        settled = true;
        window.clearTimeout(timeout);
        reject(error);
      });
    });
  }

  // ---- media metadata (localStorage) ----

  function readLegacyMediaMeta() {
    try {
      var raw = localStorage.getItem(mediaMetaKey);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.filter(function (item) { return item && item.id && item.key; }) : [];
    } catch (error) {
      console.error('Could not read local media metadata.', error);
      return [];
    }
  }

  // ميتاداتا الوسائط: المركزية (من الحزمة المتزامنة عبر /content) + المحلية على هذا الجهاز
  function readMediaMeta() {
    var central = [];
    try {
      var raw = localStorage.getItem(storageKey);
      var data = raw ? JSON.parse(raw) : {};
      if (data && Array.isArray(data.media)) {
        central = data.media.filter(function (item) { return item && item.id && item.key; });
      }
    } catch (error) {
      console.error('Could not read central media metadata.', error);
    }
    var ids = {};
    var out = [];
    central.concat(readLegacyMediaMeta()).forEach(function (item) {
      if (item && item.id && item.key && !ids[item.id]) {
        ids[item.id] = 1;
        out.push(item);
      }
    });
    return out;
  }

  // الوسائط العامة فقط تُنشر في الحزمة المركزية (الخاصة تبقى محلية على جهاز مقدمها)
  function centralMediaOf(data) {
    var list = Array.isArray(data && data.media)
      ? data.media.filter(function (m) { return m && m.id && m.key; })
      : [];
    var ids = {};
    list.forEach(function (m) { ids[m.id] = 1; });
    readLegacyMediaMeta().forEach(function (m) {
      if (m && m.id && m.key && isPublicCategory(m.category) && !ids[m.id]) {
        ids[m.id] = 1;
        list.push(m);
      }
    });
    return list;
  }

  function writeMediaMeta(list) {
    try { localStorage.setItem(mediaMetaKey, JSON.stringify(list)); } catch (error) {
      console.error('Could not save local media metadata.', error); throw error;
    }
    var data = load();
    data.media = centralMediaOf(data);
    persistLocal(data);
    if (adminVerified) {
      save(data);
    } else {
      dispatchChanged();
      signalMediaChanged();
    }
  }

  function updateMediaMeta(id, updater) {
    var list = readMediaMeta();
    var index = list.findIndex(function (item) { return item.id === id; });
    if (index === -1) return null;
    var updated = updater(Object.assign({}, list[index]));
    if (updated === null) list.splice(index, 1);
    else list[index] = updated;
    writeMediaMeta(list);
    return updated;
  }

  function isPublicCategory(category) { return publicCategories.indexOf(category) !== -1; }
  function isPrivateCategory(category) { return privateCategories.indexOf(category) !== -1; }

  // ---- uploads (S3 via UnionAPI presigned URLs) ----

  function uploadBytes(file, onProgress, kind) {
    if (typeof onProgress === 'function') { try { onProgress(0.1); } catch (error) { /* best-effort */ } }
    return withTimeout(
      api().uploadMedia(file, kind || 'media'),
      180000,
      'استغرق رفع المرفق أكثر من 3 دقائق. تحقق من الاتصال وحاول مجددًا.',
      'Media upload'
    ).then(function (result) {
      if (typeof onProgress === 'function') { try { onProgress(1); } catch (error) { /* best-effort */ } }
      if (!result || !result.key) throw new Error('لم يصل مفتاح الملف المرفوع من الخلفية.');
      return result.key;
    });
  }

  function storeMediaRecord(category, title, file, id, onProgress) {
    if (!isPublicCategory(category) && !isPrivateCategory(category)) {
      return Promise.reject(new Error('قسم الوسائط غير مدعوم.'));
    }
    if (isPublicCategory(category) && !adminVerified) {
      return Promise.reject(new Error('يلزم دخول المدير لإضافة وسائط عامة.'));
    }
    var uploadKind = isPublicCategory(category) || adminVerified ? 'media' : 'submission';
    return uploadBytes(file, onProgress, uploadKind).then(function (key) {
      var metadata = {
        id: id,
        category: category,
        categories: [category],
        title: String(title || file.name || '').trim() || String(file.name || 'مرفق'),
        name: file.name || 'upload',
        type: file.type,
        createdAt: Date.now(),
        key: key,
        ownerUid: currentUid()
      };
      writeMediaMeta(readMediaMeta().concat([metadata]));
      return metadata;
    });
  }

  function addMedia(category, title, file, onProgress) {
    if (!file || typeof file.type !== 'string'
      || (file.type.indexOf('image/') !== 0 && file.type.indexOf('video/') !== 0)) {
      return Promise.reject(new Error('اختر صورة أو فيديو صالحًا.'));
    }
    if (file.size > 25 * 1024 * 1024) {
      return Promise.reject(new Error('حجم الملف يتجاوز الحد (25 ميغابايت).'));
    }
    return storeMediaRecord(category, title, file, createId(), onProgress);
  }

  function listMedia(category) {
    var isPrivate = category ? isPrivateCategory(category) : false;
    return Promise.all([
      localMediaList(category),
      Promise.resolve().then(function () {
        var items = readMediaMeta().filter(function (item) {
          if (!category) return true;
          return item.category === category
            || (Array.isArray(item.categories) && item.categories.indexOf(category) !== -1);
        });
        return Promise.all(items.map(function (item) {
          return api().mediaUrl(item.key).then(function (url) {
            var enriched = Object.assign({}, item, { url: url });
            if (!isPrivate) return enriched;
            return fetch(url).then(function (response) {
              if (!response.ok) throw new Error('تعذر تحميل المرفق (' + response.status + ').');
              return response.blob();
            }).then(function (blob) {
              return Object.assign(enriched, { blob: blob });
            }).catch(function (error) {
              console.error('Could not download a private media blob.', item.id, error);
              return enriched;
            });
          }).catch(function (error) {
            console.error('Could not resolve a media URL.', item.id, error);
            return Object.assign({}, item);
          });
        }));
      })
    ]).then(function (results) {
      var localItems = results[0] || [];
      var remoteItems = results[1] || [];
      var ids = new Set(remoteItems.map(function (item) { return item.id; }));
      return remoteItems.concat(localItems.filter(function (item) { return !ids.has(item.id); }))
        .sort(function (a, b) { return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0); });
    });
  }

  // رابط أي مرفق: عبر مفتاح S3 إن وُجد (يعمل على كل الأجهزة)
  function attachmentUrl(attachment) {
    if (!attachment) return Promise.reject(new Error('مرفق غير صالح.'));
    if (attachment.key) return api().mediaUrl(attachment.key);
    return listMedia().then(function (items) {
      var media = items.find(function (entry) { return entry.id === attachment.id; });
      if (media && media.url) return media.url;
      throw new Error('تعذر العثور على المرفق: ' + (attachment.label || attachment.name || ''));
    });
  }

  function deleteMedia(id) {
    return Promise.resolve().then(function () {
      var list = readMediaMeta();
      var item = list.find(function (entry) { return entry.id === id; });
      if (item && isPublicCategory(item.category) && !adminVerified) {
        throw new Error('لا تملك صلاحية حذف هذا المرفق.');
      }
      if (item) writeMediaMeta(list.filter(function (entry) { return entry.id !== id; }));
      return localMediaList().then(function (items) {
        if (!items.some(function (entry) { return entry.id === id; })) return;
        return openDatabase().then(function (database) {
          return new Promise(function (resolve, reject) {
            var transaction = database.transaction(storeName, 'readwrite');
            transaction.objectStore(storeName).delete(id);
            transaction.oncomplete = resolve;
            transaction.onerror = function () { reject(new Error('تعذر حذف الملف المحلي.')); };
          });
        });
      });
    }).then(function () {
      signalMediaChanged();
    });
  }

  // ---- Union Eye approval ----

  function setEyeReportApproval(id, approved) {
    return Promise.resolve().then(function () {
      if (!adminVerified) throw new Error('يلزم دخول المدير لمراجعة البلاغ.');
      var data = load();
      var report = data.eyeReports.find(function (item) { return item.id === id; });
      if (!report) throw new Error('تعذر العثور على منشور عين الاتحاد.');
      report.approved = approved;
      report.status = approved ? 'approved' : 'pending';
      report.reviewedAt = approved ? Date.now() : null;
      var publicationMediaId = report.editedMediaId || report.mediaId;
      if (publicationMediaId) {
        updateMediaMeta(publicationMediaId, function (media) {
          var categories = Array.isArray(media.categories) ? media.categories.slice() : [media.category];
          var index = categories.indexOf('eye-public');
          if (approved && index === -1) categories.push('eye-public');
          if (!approved && index !== -1) categories.splice(index, 1);
          return Object.assign({}, media, { categories: categories });
        });
      }
      data.eyeStories = data.eyeReports.filter(function (item) { return item.approved === true; })
        .map(function (item) {
          return {
            id: item.id,
            title: item.title,
            text: item.text,
            mediaId: item.editedMediaId || item.mediaId || '',
            mediaKey: item.editedMediaKey || item.mediaKey || '',
            mediaType: item.editedMediaId ? item.editedMediaType || '' : item.mediaType || '',
            createdAt: item.createdAt,
            approved: true
          };
        });
      return save(data);
    });
  }

  function saveEyeReportEditedMedia(id, file, onProgress) {
    if (!file || typeof file.type !== 'string' || file.type.indexOf('video/') !== 0 || !file.size) {
      return Promise.reject(new Error('اختر فيديو معدلًا صالحًا للحفظ.'));
    }
    if (file.size > 25 * 1024 * 1024) {
      return Promise.reject(new Error('حجم الفيديو المعدل يتجاوز الحد (25 ميغابايت).'));
    }
    return Promise.resolve().then(function () {
      if (!adminVerified) throw new Error('يلزم دخول المدير لحفظ تعديل الفيديو.');
      var data = load();
      var report = data.eyeReports.find(function (item) { return item.id === id; });
      if (!report) throw new Error('تعذر العثور على منشور عين الاتحاد.');
      if (report.approved === true) throw new Error('ألغِ نشر المنشور قبل تعديل الفيديو.');
      var previousMediaId = report.editedMediaId;
      var title = 'نسخة معدلة - ' + String(report.title || 'عين الاتحاد');
      return storeMediaRecord('eye', title, file, createId(), onProgress).then(function (media) {
        report.editedMediaId = media.id;
        report.editedMediaKey = media.key;
        report.editedMediaType = media.type;
        return save(data).then(function () {
          if (!previousMediaId || previousMediaId === media.id) {
            return { mediaId: media.id, previousMediaDeleted: true };
          }
          return deleteMedia(previousMediaId).then(function () {
            return { mediaId: media.id, previousMediaDeleted: true };
          }).catch(function (error) {
            console.error('Could not remove the previous edited Union Eye video.', error);
            return { mediaId: media.id, previousMediaDeleted: false };
          });
        }).catch(function (error) {
          return deleteMedia(media.id).catch(function (cleanupError) {
            console.error('Could not remove an unlinked edited Union Eye video.', cleanupError);
          }).then(function () { throw error; });
        });
      });
    });
  }

  // ---- admin gate ----

  function promptForAdminKey() { /* no admin key required */ }

  function connectAdmin() {
    if (!api().isAdmin) return Promise.reject(new Error('تسجيل دخول الإدارة مطلوب.'));
    adminVerified = true;
    return refreshSubmissions().then(function () { return { uid: currentUid() }; });
  }

  function loginAdmin() {
    return connectAdmin();
  }

  function logoutAdmin() {
    return Promise.resolve().then(function () {
      if (window.UnionAPI) api().clearAdminSession();
      adminVerified = false;
    });
  }

  // ---- chat avatars (S3 via UnionAPI) ----

  function uploadChatAvatar(file) {
    if (!file || file.type !== 'image/jpeg' || file.size <= 0 || file.size > 360 * 1024) {
      return Promise.reject(new Error('صورة الملف الشخصي غير صالحة أو يتجاوز حجمها الحد المسموح.'));
    }
    return withTimeout(
      api().uploadMedia(file, 'avatar'),
      60000,
      'استغرق رفع صورة الملف الشخصي أكثر من دقيقة. تحقق من الاتصال وحاول مجددًا.',
      'Avatar upload'
    ).then(function (result) {
      if (!result || !result.key) throw new Error('لم يصل مفتاح الصورة المرفوعة من الخلفية.');
      return result.key;
    });
  }

  window.SiteContent = {
    load: load,
    save: save,
    loginAdmin: loginAdmin,
    logoutAdmin: logoutAdmin,
    connectAdmin: connectAdmin,
    submitPrivate: submitPrivate,
    claimProfessionalNumber: claimProfessionalNumber,
    refreshSubmissions: refreshSubmissions,
    attachmentUrl: attachmentUrl,
    setEyeReportApproval: setEyeReportApproval,
    saveEyeReportEditedMedia: saveEyeReportEditedMedia,
    isAdmin: function () { return adminVerified; },
    createId: createId,
    recordVisit: recordVisit,
    uploadChatAvatar: uploadChatAvatar,
    addMedia: addMedia,
    listMedia: listMedia,
    deleteMedia: deleteMedia
  };

  window.SiteContent.ready = Promise.resolve();
}());
