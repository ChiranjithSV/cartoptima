if (typeof importScripts === "function") {
  importScripts("adapters.js", "matcher.js", "engine.js", "assistant.js");
} else if (typeof require === "function") {
  var { ADAPTERS, DEMO, normalizeItem, classifyHttpResponse } = require("./adapters.js");
  var Engine = require("./engine.js");
  var CartAssistant = require("./assistant.js");
}

const cache = new Map();
const TTL = 5 * 60 * 1000;
const FETCH_TIMEOUT_MS = 8000;
const ALARM_NAME = "cartoptima-price-check";
const ALARM_PERIOD_MIN = 360; // 6 hours
const REFILL_ALARM_NAME = "cartoptima-refill-check";
const REFILL_ALARM_PERIOD_MIN = 720; // 12 hours check for 30-day refill reminders
const SNAPSHOT_DEDUPE_MS = 5 * 60 * 1000;
// 1x1 transparent PNG fallback for headless Node unit tests; runtime uses extension icon128.png.
const NOTIF_ICON_DATA_URL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

function getNotifIconUrl() {
  if (typeof chrome !== "undefined" && chrome.runtime && typeof chrome.runtime.getURL === "function") {
    return chrome.runtime.getURL("icons/icon128.png");
  }
  return NOTIF_ICON_DATA_URL;
}

async function runOne(adapter, query, fetchImpl = fetch) {
  const t0 = Date.now();
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), FETCH_TIMEOUT_MS);
  const url = adapter.searchUrl(query);

  try {
    const res = await fetchImpl(url, {
      signal: ctl.signal,
      credentials: "omit",
      headers: {
        "Accept": "text/html,application/json,*/*",
        "Accept-Language": "en-US,en;q=0.9"
      }
    });
    const body = await res.text();
    clearTimeout(to);

    let items = [];
    if (res.ok) {
      try {
        items = adapter.parse(body, query).map(item => ({
          ...item,
          platformId: item.platformId || adapter.id,
          store: item.store || adapter.name,
          fetchedAt: Date.now()
        }));
      } catch (parseErr) {
        return {
          id: adapter.id,
          store: adapter.name,
          color: adapter.color,
          searchPageUrl: url,
          ok: false,
          status: res.status,
          statusKind: "error",
          error: "Parser error: " + String(parseErr.message || parseErr),
          ms: Date.now() - t0,
          count: 0,
          items: [],
          sample: body.slice(0, 400)
        };
      }
    }

    const diag = items.length > 0
      ? { kind: "ok", reason: null }
      : classifyHttpResponse(adapter, res.status, body);

    return {
      id: adapter.id,
      store: adapter.name,
      color: adapter.color,
      searchPageUrl: url,
      ok: res.ok && diag.kind !== "blocked",
      status: res.status,
      statusKind: diag.kind,
      error: diag.reason,
      ms: Date.now() - t0,
      count: items.length,
      items,
      sample: body.slice(0, 400)
    };
  } catch (err) {
    clearTimeout(to);
    const isTimeout = err && err.name === "AbortError";
    return {
      id: adapter.id,
      store: adapter.name,
      color: adapter.color,
      searchPageUrl: url,
      ok: false,
      status: 0,
      statusKind: isTimeout ? "timeout" : "error",
      error: isTimeout ? "Request timed out" : String((err && err.message) || err),
      ms: Date.now() - t0,
      count: 0,
      items: [],
      sample: ""
    };
  }
}

function getBestListingForQuery(query, items) {
  const realItems = (items || []).filter(r => r && !r.synthetic);
  const ranked = Engine.rank(query, realItems);
  const pool = ranked.match.length ? ranked.match : ranked.verify;
  const inStockPool = Engine.sortRows(pool.filter(r => r.inStock !== false && r.price > 0), "price");
  return inStockPool[0] || null;
}

async function recordAutoSnapshot(query, items, storageApi, opts = {}) {
  if (!storageApi) return null;
  try {
    const key = CartAssistant.buildTrackKey(query);
    if (!key) return null;
    const best = getBestListingForQuery(query, items);
    if (!best) return null;

    const now = opts.nowFn ? opts.nowFn() : Date.now();
    const data = await storageApi.get(["trackedAlerts", "priceHistory"]);
    const trackedAlerts = { ...(data.trackedAlerts || {}) };
    let priceHistory = { ...(data.priceHistory || {}) };

    const existingList = Array.isArray(priceHistory[key]) ? priceHistory[key] : [];
    const lastPt = existingList[existingList.length - 1];
    const isDuplicateRecent = Boolean(
      !opts.forceAppend &&
      lastPt &&
      lastPt.minPrice === +Number(best.price).toFixed(2) &&
      lastPt.store === (best.store || "Unknown") &&
      (now - (lastPt.ts || 0)) < SNAPSHOT_DEDUPE_MS
    );

    if (!isDuplicateRecent) {
      priceHistory = CartAssistant.appendHistoryPoint(priceHistory, key, {
        ts: now,
        minPrice: best.price,
        store: best.store,
        mrp: best.mrp || null,
        url: best.url
      });
    }

    if (trackedAlerts[key]) {
      trackedAlerts[key] = {
        ...trackedAlerts[key],
        currentBestPrice: best.price,
        currentBestStore: best.store,
        currentBestUrl: best.url,
        lastCheckedAt: now,
        triggered: CartAssistant.evaluateAlertTrigger(trackedAlerts[key], best.price)
      };
    }

    await storageApi.set({ trackedAlerts, priceHistory });
    return { key, best, priceHistory, trackedAlerts };
  } catch (e) {
    return null;
  }
}

async function recordPageSnapshot(payload, opts = {}) {
  const storageApi = getStorageApi(opts.storageApi);
  if (!storageApi || !payload) return null;
  const key = CartAssistant.buildTrackKey(payload.query || payload.medicineName);
  const price = Number(payload.minPrice ?? payload.price);
  if (!key || !(price > 0)) return null;

  const now = opts.nowFn ? opts.nowFn() : Date.now();
  const data = await storageApi.get(["priceHistory"]);
  let priceHistory = { ...(data.priceHistory || {}) };
  const existing = Array.isArray(priceHistory[key]) ? priceHistory[key] : [];
  const lastPt = existing[existing.length - 1];
  const isDuplicateRecent = Boolean(
    !opts.forceAppend &&
    lastPt &&
    lastPt.minPrice === +price.toFixed(2) &&
    lastPt.store === (payload.store || "Visited Store") &&
    (now - (lastPt.ts || 0)) < SNAPSHOT_DEDUPE_MS
  );

  if (!isDuplicateRecent) {
    priceHistory = CartAssistant.appendHistoryPoint(priceHistory, key, {
      ts: now,
      minPrice: price,
      store: payload.store || "Visited Store",
      mrp: payload.mrp || null,
      url: payload.url || null
    });
    await storageApi.set({ priceHistory });
  }
  return { key, priceHistory };
}

async function search(query, demo, options = {}) {
  const key = String(query || "").trim().toLowerCase();
  const forceRefresh = Boolean(options.forceRefresh);
  let hit = !forceRefresh ? cache.get(key) : null;

  if (!hit || Date.now() - hit.t > TTL) {
    const stores = await Promise.all(ADAPTERS.map(a => runOne(a, query, options.fetchImpl)));
    hit = { t: Date.now(), stores };
    cache.set(key, hit);
  }

  const stores = [...hit.stores];
  let items = stores.flatMap(s => s.items);

  const storageApi = getStorageApi(options.storageApi);
  if (!options.skipHistory && storageApi) {
    await recordAutoSnapshot(query, items, storageApi, { nowFn: options.nowFn });
  }

  if (demo) {
    const demoItems = DEMO.map(d => normalizeItem({
      ...d,
      url: null,
      text: "",
      synthetic: true
    }, { platformId: "demo", store: d.store, synthetic: true }))
      .filter(Boolean)
      .map(i => ({ ...i, fetchedAt: Date.now() }));
    items = items.concat(demoItems);
    stores.push({
      id: "demo",
      store: "Demo (synthetic)",
      color: "#64748b",
      ok: true,
      status: 200,
      statusKind: "ok",
      error: null,
      count: demoItems.length,
      ms: 0
    });
  }

  return {
    query,
    stores: stores.map(({ items: _items, ...meta }) => meta),
    items,
    cached: !forceRefresh && Date.now() - hit.t > 1000
  };
}

function getStorageApi(override) {
  if (override) return override;
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) return chrome.storage.local;
  return null;
}

function getNotificationsApi(override) {
  if (override) return override;
  if (typeof chrome !== "undefined" && chrome.notifications) return chrome.notifications;
  return null;
}

async function ensurePriceCheckAlarm() {
  if (typeof chrome === "undefined" || !chrome.alarms) return;
  try {
    const existing = await chrome.alarms.get(ALARM_NAME);
    if (!existing) {
      chrome.alarms.create(ALARM_NAME, { periodInMinutes: ALARM_PERIOD_MIN });
    }
    const refillExisting = await chrome.alarms.get(REFILL_ALARM_NAME);
    if (!refillExisting) {
      chrome.alarms.create(REFILL_ALARM_NAME, { periodInMinutes: REFILL_ALARM_PERIOD_MIN });
    }
  } catch (e) {}
}

async function checkTrackedAlerts(opts = {}) {
  const storageApi = getStorageApi(opts.storageApi);
  const notificationsApi = getNotificationsApi(opts.notificationsApi);
  const searchFn = opts.searchFn || ((q) => search(q, false, { forceRefresh: true, skipHistory: true }));
  const now = opts.nowFn ? opts.nowFn() : Date.now();
  if (!storageApi) return { checked: 0, triggered: [], refillTriggered: [] };

  const data = await storageApi.get(["trackedAlerts", "priceHistory", "notifUrls"]);
  const trackedAlerts = { ...(data.trackedAlerts || {}) };
  let priceHistory = { ...(data.priceHistory || {}) };
  const notifUrls = { ...(data.notifUrls || {}) };
  const keys = Object.keys(trackedAlerts);
  const triggeredList = [];
  const refillTriggeredList = [];

  for (const key of keys) {
    const alert = trackedAlerts[key];
    if (!alert || !alert.query) continue;

    let updated = { ...alert, lastCheckedAt: now };
    try {
      const res = await searchFn(alert.query);
      const best = getBestListingForQuery(alert.query, res.items || []);
      if (best) {
        priceHistory = CartAssistant.appendHistoryPoint(priceHistory, key, {
          ts: now,
          minPrice: best.price,
          store: best.store,
          mrp: best.mrp || null,
          url: best.url
        });

        const isHit = CartAssistant.evaluateAlertTrigger(alert, best.price);
        const shouldNotify = isHit && (
          !alert.lastNotifiedAt ||
          best.price < (alert.lastNotifiedPrice ?? Infinity) ||
          (now - alert.lastNotifiedAt) >= 12 * 3600 * 1000
        );

        updated = {
          ...updated,
          currentBestPrice: best.price,
          currentBestStore: best.store,
          currentBestUrl: best.url,
          triggered: isHit,
          lastNotifiedAt: shouldNotify ? now : alert.lastNotifiedAt,
          lastNotifiedPrice: shouldNotify ? best.price : alert.lastNotifiedPrice
        };

        if (shouldNotify) {
          const notifId = `cartoptima-drop-${key.replace(/[^a-z0-9]+/gi, "-")}-${now}`;
          if (best.url) notifUrls[notifId] = best.url;
          if (notificationsApi && typeof notificationsApi.create === "function") {
            notificationsApi.create(notifId, {
              type: "basic",
              iconUrl: getNotifIconUrl(),
              title: `Price Drop: ${alert.medicineName || alert.query}`,
              message: `Now ₹${best.price} on ${best.store} (target ₹${alert.targetPrice}). Click to open.`,
              priority: 2
            });
          }
          triggeredList.push({ key, price: best.price, store: best.store, url: best.url, notifId });
        }
      }
    } catch (e) {}

    // Evaluate 30-day monthly refill reminder
    if (CartAssistant.evaluateRefillDue(updated, now)) {
      const refillNotifId = `cartoptima-refill-${key.replace(/[^a-z0-9]+/gi, "-")}-${now}`;
      const openUrl = updated.currentBestUrl || null;
      if (openUrl) notifUrls[refillNotifId] = openUrl;
      if (notificationsApi && typeof notificationsApi.create === "function") {
        notificationsApi.create(refillNotifId, {
          type: "basic",
          iconUrl: getNotifIconUrl(),
          title: `30-Day Refill Reminder: ${updated.medicineName || updated.query}`,
          message: updated.currentBestPrice
            ? `Time to refill! Best seen price ₹${updated.currentBestPrice} on ${updated.currentBestStore || "pharmacy"}. Click to reorder.`
            : `Time for your 30-day medicine refill check. Open CartOptima to compare prices.`,
          priority: 2
        });
      }
      updated.lastRefillNotifiedAt = now;
      updated.nextRefillAt = now + CartAssistant.REFILL_INTERVAL_MS;
      refillTriggeredList.push({ key, medicineName: updated.medicineName || updated.query, notifId: refillNotifId, url: openUrl });
    }

    trackedAlerts[key] = updated;
  }

  await storageApi.set({ trackedAlerts, priceHistory, notifUrls });
  return { checked: keys.length, triggered: triggeredList, refillTriggered: refillTriggeredList, trackedAlerts, priceHistory };
}

async function saveAlert(payload, opts = {}) {
  const storageApi = getStorageApi(opts.storageApi);
  if (!storageApi) return null;
  const key = CartAssistant.buildTrackKey(payload.query);
  const rawTarget = payload.targetPrice != null && payload.targetPrice !== "" ? Number(payload.targetPrice) : null;
  const targetPrice = rawTarget && Number.isFinite(rawTarget) && rawTarget > 0 ? +rawTarget.toFixed(2) : null;
  const refillReminder = Boolean(payload.refillReminder);

  if (!key || (!targetPrice && !refillReminder)) {
    throw new Error("Valid query and targetPrice or refillReminder are required");
  }

  const data = await storageApi.get(["trackedAlerts", "priceHistory"]);
  const trackedAlerts = { ...(data.trackedAlerts || {}) };
  let priceHistory = { ...(data.priceHistory || {}) };
  const now = opts.nowFn ? opts.nowFn() : Date.now();
  const prev = trackedAlerts[key];
  const currentBestPrice = payload.currentBestPrice > 0 ? Number(payload.currentBestPrice) : (prev ? prev.currentBestPrice : null);
  const effectiveTarget = targetPrice || (prev ? prev.targetPrice : null);

  const entry = {
    key,
    query: payload.query.trim(),
    medicineName: payload.medicineName || (prev && prev.medicineName) || payload.query.trim(),
    targetPrice: effectiveTarget,
    currentBestPrice,
    currentBestStore: payload.currentBestStore || (prev && prev.currentBestStore) || null,
    currentBestUrl: payload.currentBestUrl || (prev && prev.currentBestUrl) || null,
    refillReminder,
    refillDays: CartAssistant.REFILL_INTERVAL_DAYS,
    nextRefillAt: refillReminder
      ? ((prev && prev.nextRefillAt) || (now + CartAssistant.REFILL_INTERVAL_MS))
      : null,
    lastRefillNotifiedAt: prev ? prev.lastRefillNotifiedAt : null,
    createdAt: (prev && prev.createdAt) || now,
    lastCheckedAt: now,
    triggered: currentBestPrice && effectiveTarget
      ? CartAssistant.evaluateAlertTrigger({ targetPrice: effectiveTarget }, currentBestPrice)
      : false
  };
  trackedAlerts[key] = entry;

  if (payload.currentBestPrice > 0) {
    priceHistory = CartAssistant.appendHistoryPoint(priceHistory, key, {
      ts: now,
      minPrice: Number(payload.currentBestPrice),
      store: payload.currentBestStore || "Unknown",
      mrp: payload.currentBestMrp || null,
      url: payload.currentBestUrl || null
    });
  }

  await storageApi.set({ trackedAlerts, priceHistory });
  await ensurePriceCheckAlarm();
  return { alert: entry, trackedAlerts, priceHistory };
}

async function toggleRefillReminder(key, enabled, payload = {}, opts = {}) {
  const storageApi = getStorageApi(opts.storageApi);
  if (!storageApi) return null;
  const normKey = CartAssistant.buildTrackKey(key);
  if (!normKey) return null;

  const now = opts.nowFn ? opts.nowFn() : Date.now();
  const data = await storageApi.get(["trackedAlerts", "priceHistory"]);
  const trackedAlerts = { ...(data.trackedAlerts || {}) };
  const existing = trackedAlerts[normKey];
  const nextEnabled = Boolean(enabled);

  if (!existing && !nextEnabled) {
    return { trackedAlerts, priceHistory: data.priceHistory || {} };
  }

  trackedAlerts[normKey] = {
    ...(existing || {
      key: normKey,
      query: (payload.query || normKey).trim(),
      medicineName: payload.medicineName || payload.query || normKey,
      targetPrice: payload.targetPrice > 0 ? +Number(payload.targetPrice).toFixed(2) : null,
      currentBestPrice: payload.currentBestPrice > 0 ? Number(payload.currentBestPrice) : null,
      currentBestStore: payload.currentBestStore || null,
      currentBestUrl: payload.currentBestUrl || null,
      createdAt: now,
      lastCheckedAt: now,
      triggered: false
    }),
    refillReminder: nextEnabled,
    refillDays: CartAssistant.REFILL_INTERVAL_DAYS,
    nextRefillAt: nextEnabled ? (now + CartAssistant.REFILL_INTERVAL_MS) : null
  };

  await storageApi.set({ trackedAlerts });
  await ensurePriceCheckAlarm();
  return { alert: trackedAlerts[normKey], trackedAlerts, priceHistory: data.priceHistory || {} };
}

async function deleteAlert(key, opts = {}) {
  const storageApi = getStorageApi(opts.storageApi);
  if (!storageApi) return null;
  const normKey = CartAssistant.buildTrackKey(key);
  const data = await storageApi.get(["trackedAlerts", "priceHistory"]);
  const trackedAlerts = { ...(data.trackedAlerts || {}) };
  delete trackedAlerts[normKey];
  await storageApi.set({ trackedAlerts });
  return { trackedAlerts, priceHistory: data.priceHistory || {} };
}

async function manageCart(action, payload = {}, opts = {}) {
  const storageApi = getStorageApi(opts.storageApi);
  if (!storageApi) return [];
  const data = await storageApi.get(["optimaCart"]);
  let cart = Array.isArray(data.optimaCart) ? [...data.optimaCart] : [];

  if (action === "get") return cart;
  if (action === "clear") {
    await storageApi.set({ optimaCart: [] });
    return [];
  }
  if (action === "add") {
    const qKey = CartAssistant.buildTrackKey(payload.query || payload.medicineName);
    if (!qKey) return cart;
    const existing = cart.find(c => c.id === qKey);
    if (existing) {
      existing.quantity = Math.max(1, (existing.quantity || 1) + (Number(payload.quantity) || 1));
    } else {
      cart.push({
        id: qKey,
        query: (payload.query || payload.medicineName).trim(),
        medicineName: payload.medicineName || payload.query.trim(),
        composition: payload.composition || "",
        quantity: Math.max(1, Number(payload.quantity) || 1),
        addedAt: Date.now()
      });
    }
    await storageApi.set({ optimaCart: cart });
    return cart;
  }
  if (action === "setQty") {
    const qty = Number(payload.quantity);
    if (qty <= 0) cart = cart.filter(c => c.id !== payload.id);
    else cart = cart.map(c => c.id === payload.id ? { ...c, quantity: qty } : c);
    await storageApi.set({ optimaCart: cart });
    return cart;
  }
  if (action === "remove") {
    cart = cart.filter(c => c.id !== payload.id);
    await storageApi.set({ optimaCart: cart });
    return cart;
  }
  return cart;
}

if (typeof chrome !== "undefined") {
  if (chrome.runtime && chrome.runtime.onInstalled) {
    chrome.runtime.onInstalled.addListener(() => { ensurePriceCheckAlarm(); });
  }
  if (chrome.runtime && chrome.runtime.onStartup) {
    chrome.runtime.onStartup.addListener(() => { ensurePriceCheckAlarm(); });
  }
  if (chrome.alarms && chrome.alarms.onAlarm) {
    chrome.alarms.onAlarm.addListener(alarm => {
      if (alarm && (alarm.name === ALARM_NAME || alarm.name === REFILL_ALARM_NAME)) {
        checkTrackedAlerts();
      }
    });
  }
  if (chrome.notifications && chrome.notifications.onClicked) {
    chrome.notifications.onClicked.addListener(async notifId => {
      try {
        const data = await chrome.storage.local.get(["notifUrls"]);
        const url = data.notifUrls && data.notifUrls[notifId];
        if (url && /^https?:\/\//i.test(url)) {
          chrome.tabs.create({ url });
        }
        chrome.notifications.clear(notifId);
      } catch (e) {}
    });
  }
  if (chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _, send) => {
      if (!msg || !msg.type) return;
      if (msg.type === "search") {
        search(msg.query, msg.demo, { forceRefresh: Boolean(msg.forceRefresh) }).then(send);
        return true;
      }
      if (msg.type === "recordPageSnapshot") {
        recordPageSnapshot(msg.payload).then(send);
        return true;
      }
      if (msg.type === "getAlertsAndHistory") {
        chrome.storage.local.get(["trackedAlerts", "priceHistory"]).then(d => send({
          trackedAlerts: d.trackedAlerts || {},
          priceHistory: d.priceHistory || {}
        }));
        return true;
      }
      if (msg.type === "saveAlert") {
        saveAlert(msg.payload).then(send).catch(e => send({ error: e.message }));
        return true;
      }
      if (msg.type === "toggleRefillReminder") {
        toggleRefillReminder(msg.key, msg.enabled, msg.payload || {}).then(send);
        return true;
      }
      if (msg.type === "deleteAlert") {
        deleteAlert(msg.key).then(send);
        return true;
      }
      if (msg.type === "checkAlertsNow") {
        checkTrackedAlerts().then(send);
        return true;
      }
      if (msg.type === "cartAction") {
        manageCart(msg.action, msg.payload).then(cart => send({ cart }));
        return true;
      }
    });
  }
}

if (typeof module !== "undefined") {
  module.exports = {
    runOne,
    search,
    recordAutoSnapshot,
    recordPageSnapshot,
    checkTrackedAlerts,
    saveAlert,
    toggleRefillReminder,
    deleteAlert,
    manageCart,
    getBestListingForQuery
  };
}
