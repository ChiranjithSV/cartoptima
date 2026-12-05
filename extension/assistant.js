var CartAssistant = (function () {
  const STORE_RULES = {
    "1mg": { name: "Tata 1mg", freeDeliveryMin: 500, deliveryFee: 50, couponThreshold: 1200, couponPct: 5, couponMax: 150 },
    netmeds: { name: "Netmeds", freeDeliveryMin: 500, deliveryFee: 49, couponThreshold: 1000, couponPct: 5, couponMax: 150 },
    pharmeasy: { name: "PharmEasy", freeDeliveryMin: 599, deliveryFee: 49, couponThreshold: 1000, couponPct: 5, couponMax: 150 },
    apollo: { name: "Apollo Pharmacy", freeDeliveryMin: 499, deliveryFee: 49, couponThreshold: 1000, couponPct: 5, couponMax: 150 },
    truemeds: { name: "Truemeds", freeDeliveryMin: 499, deliveryFee: 45, couponThreshold: 1000, couponPct: 5, couponMax: 150 },
    default: { name: "Pharmacy", freeDeliveryMin: 500, deliveryFee: 49, couponThreshold: 1000, couponPct: 0, couponMax: 0 }
  };

  function buildTrackKey(query) {
    return String(query || "").toLowerCase().replace(/\s+/g, " ").trim();
  }

  function appendHistoryPoint(historyMap, key, point, maxPoints = 30) {
    const next = { ...(historyMap || {}) };
    const existing = Array.isArray(next[key]) ? [...next[key]] : [];
    if (point && point.minPrice > 0) {
      existing.push({
        ts: point.ts || Date.now(),
        minPrice: +Number(point.minPrice).toFixed(2),
        store: point.store || "Unknown",
        url: point.url || null
      });
    }
    next[key] = existing.slice(-maxPoints);
    return next;
  }

  function evaluateAlertTrigger(alert, minPrice) {
    if (!alert) return false;
    const target = Number(alert.targetPrice);
    const current = Number(minPrice);
    return Number.isFinite(target) && target > 0 && Number.isFinite(current) && current > 0 && current <= target;
  }

  function buildSparklineData(points, width = 160, height = 34) {
    const valid = (Array.isArray(points) ? points : []).filter(p => p && Number(p.minPrice) > 0);
    if (!valid.length) return null;

    const prices = valid.map(p => Number(p.minPrice));
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const latestPrice = prices[prices.length - 1];
    const padX = 4;
    const padY = 5;
    const innerW = Math.max(1, width - padX * 2);
    const innerH = Math.max(1, height - padY * 2);
    const range = maxPrice - minPrice;

    const coords = valid.map((p, idx) => {
      const x = valid.length === 1 ? width / 2 : padX + (idx / (valid.length - 1)) * innerW;
      const y = range === 0 ? height / 2 : padY + innerH - ((Number(p.minPrice) - minPrice) / range) * innerH;
      return { x: +x.toFixed(1), y: +y.toFixed(1), price: Number(p.minPrice), ts: p.ts, store: p.store };
    });

    return {
      width,
      height,
      count: valid.length,
      minPrice,
      maxPrice,
      latestPrice,
      pointsAttr: coords.map(c => `${c.x},${c.y}`).join(" "),
      dots: coords
    };
  }

  function calcStoreCharges(platformId, subtotal, rules = STORE_RULES) {
    const rule = rules[platformId] || rules.default || STORE_RULES.default;
    const deliveryFee = subtotal > 0 && subtotal < rule.freeDeliveryMin ? rule.deliveryFee : 0;
    const rawCoupon = subtotal >= rule.couponThreshold && rule.couponPct > 0
      ? (subtotal * rule.couponPct) / 100
      : 0;
    const couponDiscount = Math.min(rule.couponMax || Infinity, +rawCoupon.toFixed(2));
    const netTotal = +(subtotal + deliveryFee - couponDiscount).toFixed(2);
    return {
      rule,
      subtotal: +subtotal.toFixed(2),
      deliveryFee: +deliveryFee.toFixed(2),
      couponDiscount: +couponDiscount.toFixed(2),
      netTotal
    };
  }

  function optimizeCart(cartItems, listingsByKey, rules = STORE_RULES) {
    const items = Array.isArray(cartItems) ? cartItems : [];
    if (!items.length) {
      return {
        strategy: "empty",
        totalItems: 0,
        splitOrder: null,
        bestSingleStore: null,
        singleStoreOptions: [],
        savings: 0,
        missingItems: [],
        summary: "Add medicines to compare single-store vs split-cart totals."
      };
    }

    const candidatesPerItem = items.map(ci => {
      const key = ci.id && listingsByKey[ci.id] ? ci.id : buildTrackKey(ci.query);
      const rawList = Array.isArray(listingsByKey[key]) ? listingsByKey[key] : (Array.isArray(listingsByKey[buildTrackKey(ci.query)]) ? listingsByKey[buildTrackKey(ci.query)] : []);
      const inStock = rawList.filter(l => l && l.price > 0 && l.inStock !== false);
      const sorted = [...inStock].sort((a, b) => a.price - b.price);
      return { cartItem: ci, qtyCount: Math.max(1, Number(ci.quantity) || 1), listings: sorted };
    });

    const missingItems = candidatesPerItem.filter(c => c.listings.length === 0).map(c => c.cartItem);

    // 1. Split-order strategy: pick cheapest in-stock listing per item across all stores
    const splitBuckets = {};
    const splitSelections = [];
    for (const entry of candidatesPerItem) {
      if (!entry.listings.length) continue;
      const pick = entry.listings[0];
      const pid = pick.platformId || buildTrackKey(pick.store);
      if (!splitBuckets[pid]) {
        splitBuckets[pid] = { platformId: pid, store: pick.store, subtotal: 0, items: [] };
      }
      const lineTotal = +(pick.price * entry.qtyCount).toFixed(2);
      splitBuckets[pid].subtotal = +(splitBuckets[pid].subtotal + lineTotal).toFixed(2);
      splitBuckets[pid].items.push({
        query: entry.cartItem.query,
        medicineName: pick.medicineName || pick.title,
        unitPrice: pick.price,
        quantity: entry.qtyCount,
        lineTotal,
        url: pick.url
      });
      splitSelections.push({ item: entry.cartItem, pick, lineTotal });
    }

    const splitStoreBreakdowns = Object.values(splitBuckets).map(b => ({
      ...b,
      ...calcStoreCharges(b.platformId, b.subtotal, rules)
    }));
    const splitNetTotal = +splitStoreBreakdowns.reduce((acc, s) => acc + s.netTotal, 0).toFixed(2);
    const splitSubtotal = +splitStoreBreakdowns.reduce((acc, s) => acc + s.subtotal, 0).toFixed(2);
    const splitDelivery = +splitStoreBreakdowns.reduce((acc, s) => acc + s.deliveryFee, 0).toFixed(2);
    const splitCoupon = +splitStoreBreakdowns.reduce((acc, s) => acc + s.couponDiscount, 0).toFixed(2);

    const splitOrder = splitSelections.length ? {
      storeCount: splitStoreBreakdowns.length,
      coveredCount: splitSelections.length,
      subtotal: splitSubtotal,
      deliveryFee: splitDelivery,
      couponDiscount: splitCoupon,
      netTotal: splitNetTotal,
      stores: splitStoreBreakdowns
    } : null;

    // 2. Single-store strategy: evaluate every store appearing in candidates
    const storeMetaMap = new Map();
    for (const entry of candidatesPerItem) {
      for (const l of entry.listings) {
        const pid = l.platformId || buildTrackKey(l.store);
        if (!storeMetaMap.has(pid)) storeMetaMap.set(pid, l.store);
      }
    }

    const singleStoreOptions = [];
    for (const [pid, storeName] of storeMetaMap.entries()) {
      let subtotal = 0;
      const storeItems = [];
      for (const entry of candidatesPerItem) {
        const bestAtStore = entry.listings.find(l => (l.platformId || buildTrackKey(l.store)) === pid);
        if (bestAtStore) {
          const lineTotal = +(bestAtStore.price * entry.qtyCount).toFixed(2);
          subtotal = +(subtotal + lineTotal).toFixed(2);
          storeItems.push({
            query: entry.cartItem.query,
            medicineName: bestAtStore.medicineName || bestAtStore.title,
            unitPrice: bestAtStore.price,
            quantity: entry.qtyCount,
            lineTotal,
            url: bestAtStore.url
          });
        }
      }
      if (!storeItems.length) continue;
      const charges = calcStoreCharges(pid, subtotal, rules);
      singleStoreOptions.push({
        platformId: pid,
        store: storeName,
        coveredCount: storeItems.length,
        fullCoverage: storeItems.length === items.length,
        items: storeItems,
        ...charges
      });
    }

    singleStoreOptions.sort((a, b) => {
      if (a.fullCoverage !== b.fullCoverage) return a.fullCoverage ? -1 : 1;
      return a.netTotal - b.netTotal;
    });

    const fullSingle = singleStoreOptions.filter(o => o.fullCoverage);
    const bestSingleStore = fullSingle[0] || null;

    let strategy = "split";
    let savings = 0;
    let summary = "";

    if (bestSingleStore && splitOrder) {
      if (bestSingleStore.netTotal <= splitOrder.netTotal) {
        strategy = "single";
        savings = +(splitOrder.netTotal - bestSingleStore.netTotal).toFixed(2);
        summary = savings > 0
          ? `Ordering all ${items.length} items from ${bestSingleStore.store} saves ₹${savings} vs splitting across ${splitOrder.storeCount} stores (after delivery & coupons).`
          : `${bestSingleStore.store} matches the lowest split total (₹${bestSingleStore.netTotal}) in a single delivery.`;
      } else {
        strategy = "split";
        savings = +(bestSingleStore.netTotal - splitOrder.netTotal).toFixed(2);
        summary = `Splitting across ${splitOrder.storeCount} pharmacies saves ₹${savings} compared to the cheapest single store (${bestSingleStore.store}).`;
      }
    } else if (splitOrder) {
      strategy = "split";
      summary = `No single pharmacy stocked all ${items.length} medicines; splitting across ${splitOrder.storeCount} store(s) totals ₹${splitOrder.netTotal}.`;
    } else {
      strategy = "unavailable";
      summary = "No in-stock listings found for the medicines in your cart.";
    }

    return {
      strategy,
      totalItems: items.length,
      splitOrder,
      bestSingleStore,
      singleStoreOptions,
      savings,
      missingItems,
      summary
    };
  }

  const api = {
    STORE_RULES,
    buildTrackKey,
    appendHistoryPoint,
    evaluateAlertTrigger,
    buildSparklineData,
    calcStoreCharges,
    optimizeCart
  };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
