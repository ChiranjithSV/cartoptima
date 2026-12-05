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
// 1x1 transparent PNG data URI fallback so chrome.notifications.create always has a valid iconUrl.
const NOTIF_ICON_DATA_URL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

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
  const ranked = Engine.rank(query, items || []);
  const pool = ranked.match.length ? ranked.match : ranked.verify;
  const inStockPool = Engine.sortRows(pool.filter(r => r.inStock !== false && r.price > 0), "price");
  return inStockPool[0] || null;
}

async function recordSnapshotIfTracked(query, items, storageApi) {
  if (!storageApi) return;
  try {
    const key = CartAssistant.buildTrackKey(query);
    const data = await storageApi.get(["trackedAlerts", "priceHistory"]);
    const trackedAlerts = data.trackedAlerts || {};
    if (!trackedAlerts[key]) return;
    const best = getBestListingForQuery(query, items);
    if (!best) return;
    const nextHistory = CartAssistant.appendHistoryPoint(data.priceHistory || {}, key, {
      ts: Date.now(),
      minPrice: best.price,
      store: best.store,
      url: best.url
    });
    trackedAlerts[key] = {
      ...trackedAlerts[key],
      currentBestPrice: best.price,
      currentBestStore: best.store,
      currentBestUrl: best.url,
      lastCheckedAt: Date.now(),
      triggered: CartAssistant.evaluateAlertTrigger(trackedAlerts[key], best.price)
    };
    await storageApi.set({ trackedAlerts, priceHistory: nextHistory });
  } catch (e) {}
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

  if (!options.skipHistory && typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    await recordSnapshotIfTracked(query, items, chrome.storage.local);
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
  } catch (e) {}
}

async function checkTrackedAlerts(opts = {}) {
  const storageApi = getStorageApi(opts.storageApi);
  const notificationsApi = getNotificationsApi(opts.notificationsApi);
  const searchFn = opts.searchFn || ((q) => search(q, false, { forceRefresh: true, skipHistory: true }));
  const now = opts.nowFn ? opts.nowFn() : Date.now();
  if (!storageApi) return { checked: 0, triggered: [] };

  const data = await storageApi.get(["trackedAlerts", "priceHistory", "notifUrls"]);
  const trackedAlerts = { ...(data.trackedAlerts || {}) };
  let priceHistory = { ...(data.priceHistory || {}) };
  const notifUrls = { ...(data.notifUrls || {}) };
  const keys = Object.keys(trackedAlerts);
  const triggeredList = [];

  for (const key of keys) {
    const alert = trackedAlerts[key];
    if (!alert || !alert.query) continue;
    try {
      const res = await searchFn(alert.query);
      const best = getBestListingForQuery(alert.query, res.items || []);
      if (!best) {
        trackedAlerts[key] = { ...alert, lastCheckedAt: now };
        continue;
      }

      priceHistory = CartAssistant.appendHistoryPoint(priceHistory, key, {
        ts: now,
        minPrice: best.price,
        store: best.store,
        url: best.url
      });

      const isHit = CartAssistant.evaluateAlertTrigger(alert, best.price);
      const shouldNotify = isHit && (
        !alert.lastNotifiedAt ||
        best.price < (alert.lastNotifiedPrice ?? Infinity) ||
        (now - alert.lastNotifiedAt) >= 12 * 3600 * 1000
      );

      trackedAlerts[key] = {
        ...alert,
        currentBestPrice: best.price,
        currentBestStore: best.store,
        currentBestUrl: best.url,
        lastCheckedAt: now,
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
            iconUrl: NOTIF_ICON_DATA_URL,
            title: `Price Drop: ${alert.medicineName || alert.query}`,
            message: `Now ₹${best.price} on ${best.store} (target ₹${alert.targetPrice}). Click to open.`,
            priority: 2
          });
        }
        triggeredList.push({ key, price: best.price, store: best.store, url: best.url, notifId });
      }
    } catch (e) {
      trackedAlerts[key] = { ...alert, lastCheckedAt: now };
    }
  }

  await storageApi.set({ trackedAlerts, priceHistory, notifUrls });
  return { checked: keys.length, triggered: triggeredList, trackedAlerts, priceHistory };
}

async function saveAlert(payload, opts = {}) {
  const storageApi = getStorageApi(opts.storageApi);
  if (!storageApi) return null;
  const key = CartAssistant.buildTrackKey(payload.query);
  const targetPrice = Number(payload.targetPrice);
  if (!key || !(targetPrice > 0)) throw new Error("Valid query and targetPrice are required");

  const data = await storageApi.get(["trackedAlerts", "priceHistory"]);
  const trackedAlerts = { ...(data.trackedAlerts || {}) };
  let priceHistory = { ...(data.priceHistory || {}) };
  const now = Date.now();
  const currentBestPrice = payload.currentBestPrice > 0 ? Number(payload.currentBestPrice) : null;

  const entry = {
    key,
    query: payload.query.trim(),
    medicineName: payload.medicineName || payload.query.trim(),
    targetPrice: +targetPrice.toFixed(2),
    currentBestPrice,
    currentBestStore: payload.currentBestStore || null,
    currentBestUrl: payload.currentBestUrl || null,
    createdAt: trackedAlerts[key]?.createdAt || now,
    lastCheckedAt: now,
    triggered: currentBestPrice ? CartAssistant.evaluateAlertTrigger({ targetPrice }, currentBestPrice) : false
  };
  trackedAlerts[key] = entry;

  if (currentBestPrice) {
    priceHistory = CartAssistant.appendHistoryPoint(priceHistory, key, {
      ts: now,
      minPrice: currentBestPrice,
      store: payload.currentBestStore || "Unknown",
      url: payload.currentBestUrl || null
    });
  }

  await storageApi.set({ trackedAlerts, priceHistory });
  await ensurePriceCheckAlarm();
  return { alert: entry, trackedAlerts, priceHistory };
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
      if (alarm && alarm.name === ALARM_NAME) checkTrackedAlerts();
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
    checkTrackedAlerts,
    saveAlert,
    deleteAlert,
    manageCart,
    getBestListingForQuery
  };
}
