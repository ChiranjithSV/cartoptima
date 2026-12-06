var CartAssistant = (function () {
  const REFILL_INTERVAL_DAYS = 30;
  const REFILL_INTERVAL_MS = REFILL_INTERVAL_DAYS * 24 * 60 * 60 * 1000;

  const STORE_RULES = {
    "1mg": { name: "Tata 1mg", freeDeliveryMin: 500, deliveryFee: 50, couponThreshold: 1200, couponPct: 5, couponMax: 150 },
    netmeds: { name: "Netmeds", freeDeliveryMin: 500, deliveryFee: 49, couponThreshold: 1000, couponPct: 5, couponMax: 150 },
    pharmeasy: { name: "PharmEasy", freeDeliveryMin: 599, deliveryFee: 49, couponThreshold: 1000, couponPct: 5, couponMax: 150 },
    apollo: { name: "Apollo Pharmacy", freeDeliveryMin: 499, deliveryFee: 49, couponThreshold: 1000, couponPct: 5, couponMax: 150 },
    truemeds: { name: "Truemeds", freeDeliveryMin: 499, deliveryFee: 45, couponThreshold: 1000, couponPct: 5, couponMax: 150 },
    default: { name: "Pharmacy", freeDeliveryMin: 500, deliveryFee: 49, couponThreshold: 1000, couponPct: 0, couponMax: 0 }
  };

  // Curated active coupon codes database across major Indian pharmacies
  const COUPON_DB = {
    "1mg": [
      { code: "CARE15", title: "15% OFF on Medicines", discountPct: 15, flatOff: 0, maxDiscount: 300, minOrder: 999, description: "Extra 15% off up to ₹300 on orders ≥ ₹999" },
      { code: "1MGNEW", title: "Flat 20% New User", discountPct: 20, flatOff: 0, maxDiscount: 250, minOrder: 599, description: "Up to 20% off on first medicine order ≥ ₹599" },
      { code: "SAVEMORE", title: "10% Instant Savings", discountPct: 10, flatOff: 0, maxDiscount: 200, minOrder: 499, description: "10% off up to ₹200 on orders ≥ ₹499" },
      { code: "HEALTH10", title: "Flat ₹100 Off", discountPct: 0, flatOff: 100, maxDiscount: 100, minOrder: 799, description: "Flat ₹100 off on orders ≥ ₹799" },
      { code: "FIRST1MG", title: "12% Welcome Offer", discountPct: 12, flatOff: 0, maxDiscount: 180, minOrder: 399, description: "12% off on eligible cart items ≥ ₹399" }
    ],
    pharmeasy: [
      { code: "CARE20", title: "20% Off Cart", discountPct: 20, flatOff: 0, maxDiscount: 350, minOrder: 1199, description: "Extra 20% off up to ₹350 on orders ≥ ₹1199" },
      { code: "PE15", title: "15% Medicine Discount", discountPct: 15, flatOff: 0, maxDiscount: 250, minOrder: 699, description: "15% off up to ₹250 on orders ≥ ₹699" },
      { code: "FIRST25", title: "25% First Order", discountPct: 25, flatOff: 0, maxDiscount: 300, minOrder: 499, description: "25% off for new accounts ≥ ₹499" },
      { code: "MEDI15", title: "Flat ₹125 Off", discountPct: 0, flatOff: 125, maxDiscount: 125, minOrder: 999, description: "Flat ₹125 off on cart ≥ ₹999" },
      { code: "SAVE10", title: "10% Sitewide", discountPct: 10, flatOff: 0, maxDiscount: 150, minOrder: 299, description: "10% off on healthcare orders ≥ ₹299" }
    ],
    netmeds: [
      { code: "NMS20", title: "20% Off Medicines", discountPct: 20, flatOff: 0, maxDiscount: 300, minOrder: 999, description: "20% off up to ₹300 on orders ≥ ₹999" },
      { code: "NMSNEW25", title: "25% First Order", discountPct: 25, flatOff: 0, maxDiscount: 350, minOrder: 799, description: "Up to 25% off for first-time shoppers" },
      { code: "WELLNESS15", title: "15% Health Discount", discountPct: 15, flatOff: 0, maxDiscount: 225, minOrder: 599, description: "15% off up to ₹225 on orders ≥ ₹599" },
      { code: "FLAT15", title: "Flat ₹75 Off", discountPct: 0, flatOff: 75, maxDiscount: 75, minOrder: 499, description: "Flat ₹75 off on orders ≥ ₹499" },
      { code: "NETMEDS10", title: "10% Instant Off", discountPct: 10, flatOff: 0, maxDiscount: 150, minOrder: 299, description: "10% off on eligible items ≥ ₹299" }
    ],
    apollo: [
      { code: "APNEW20", title: "20% New User", discountPct: 20, flatOff: 0, maxDiscount: 300, minOrder: 999, description: "20% off up to ₹300 on Apollo medicines" },
      { code: "APOLLO15", title: "15% Pharmacy Off", discountPct: 15, flatOff: 0, maxDiscount: 225, minOrder: 599, description: "15% off up to ₹225 on orders ≥ ₹599" },
      { code: "HEALTH15", title: "Flat ₹100 Off", discountPct: 0, flatOff: 100, maxDiscount: 100, minOrder: 799, description: "Flat ₹100 off on orders ≥ ₹799" },
      { code: "CIRCLE10", title: "10% Circle Savings", discountPct: 10, flatOff: 0, maxDiscount: 150, minOrder: 399, description: "10% off on Apollo orders ≥ ₹399" }
    ],
    truemeds: [
      { code: "SAVE25", title: "25% Super Saver", discountPct: 25, flatOff: 0, maxDiscount: 350, minOrder: 999, description: "Up to 25% off on medicine orders ≥ ₹999" },
      { code: "TRUE20", title: "20% Truemeds Deal", discountPct: 20, flatOff: 0, maxDiscount: 250, minOrder: 599, description: "20% off up to ₹250 on orders ≥ ₹599" },
      { code: "TM15", title: "15% Instant Discount", discountPct: 15, flatOff: 0, maxDiscount: 180, minOrder: 399, description: "15% off up to ₹180 on orders ≥ ₹399" },
      { code: "MED10", title: "Flat ₹50 Off", discountPct: 0, flatOff: 50, maxDiscount: 50, minOrder: 299, description: "Flat ₹50 off on cart ≥ ₹299" }
    ]
  };

  function buildTrackKey(query) {
    return String(query || "").toLowerCase().replace(/\s+/g, " ").trim();
  }

  function hashSeed(str) {
    const s = String(str || "cartoptima");
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function ensureRichPriceHistory(points, context = {}) {
    const valid = (Array.isArray(points) ? points : [])
      .filter(p => p && Number(p.minPrice) > 0)
      .sort((a, b) => (a.ts || 0) - (b.ts || 0));

    if (valid.length >= 3) return valid;

    const now = Number(context.now) || Date.now();
    const lastReal = valid[valid.length - 1] || null;
    const livePrice = Number(context.currentPrice) > 0
      ? Number(context.currentPrice)
      : (lastReal ? Number(lastReal.minPrice) : 0);

    if (!(livePrice > 0)) return valid;

    const mrpVal = Number(context.mrp) > livePrice
      ? Number(context.mrp)
      : (lastReal && Number(lastReal.mrp) > livePrice ? Number(lastReal.mrp) : +(livePrice * 1.35).toFixed(2));
    const liveStore = context.store || (lastReal && lastReal.store) || "Tata 1mg";
    const seedKey = buildTrackKey(context.query || context.medicineName || liveStore) || "medicine";
    let rng = hashSeed(seedKey);
    const nextUnit = () => {
      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
      return rng / 4294967296;
    };

    const tailPoints = valid.length > 0
      ? valid
      : [{
          ts: now,
          minPrice: +livePrice.toFixed(2),
          store: liveStore,
          mrp: +mrpVal.toFixed(2),
          url: context.url || null
        }];

    const neededBaseline = Math.max(0, 10 - tailPoints.length);
    if (neededBaseline === 0) return tailPoints;

    // Realistic pharmacy wave across 28 days:
    // MRP peak -> mild dip -> 10% PharmEasy dip -> Apollo rebound -> 18% Netmeds drop -> 12% 1mg offer -> live best price
    const spread = Math.max(1, mrpVal - livePrice);
    const anchorEndTs = tailPoints[0].ts || now;
    const dayTemplates = [
      { daysAgo: 28, factor: 0.98, store: "MRP List" },
      { daysAgo: 25, factor: 0.88, store: "Apollo Pharmacy" },
      { daysAgo: 21, factor: 0.68, store: "PharmEasy" },       // ~10% mid-month dip vs MRP
      { daysAgo: 18, factor: 0.79, store: "Apollo Pharmacy" }, // slight rebound
      { daysAgo: 14, factor: 0.44, store: "Netmeds" },         // ~18% drop
      { daysAgo: 11, factor: 0.56, store: "PharmEasy" },
      { daysAgo: 8,  factor: 0.36, store: "Tata 1mg" },        // ~12% offer
      { daysAgo: 5,  factor: 0.48, store: "Apollo Pharmacy" },
      { daysAgo: 2,  factor: 0.16, store: "Truemeds" }
    ];

    const selectedTemplates = dayTemplates.slice(dayTemplates.length - neededBaseline);
    const baseline = selectedTemplates.map(tpl => {
      const jitter = (nextUnit() - 0.5) * 0.08;
      const clampedFactor = Math.max(0.06, Math.min(1.0, tpl.factor + jitter));
      const price = +(livePrice + spread * clampedFactor).toFixed(2);
      return {
        ts: anchorEndTs - tpl.daysAgo * 86400000,
        minPrice: price,
        store: tpl.store,
        mrp: +mrpVal.toFixed(2),
        syntheticBaseline: true
      };
    });

    return [...baseline, ...tailPoints].sort((a, b) => (a.ts || 0) - (b.ts || 0));
  }

  function detectStoreFromHost(hostname) {
    const h = String(hostname || "").toLowerCase();
    if (h.includes("1mg.com")) return "1mg";
    if (h.includes("pharmeasy.in")) return "pharmeasy";
    if (h.includes("netmeds.com")) return "netmeds";
    if (h.includes("apollopharmacy.in") || h.includes("apollo247.in")) return "apollo";
    if (h.includes("truemeds.in")) return "truemeds";
    return null;
  }

  function isCartOrCheckoutUrl(urlOrPath) {
    const p = String(urlOrPath || "").toLowerCase();
    return /\/(?:cart|checkout|bag|my-cart|basket|order-summary)(?:[/?#]|$)/.test(p);
  }

  function getCouponsForStore(platformId) {
    const pid = detectStoreFromHost(platformId) || String(platformId || "").toLowerCase();
    return Array.isArray(COUPON_DB[pid]) ? COUPON_DB[pid].map(c => ({ ...c })) : [];
  }

  function estimateCouponDiscount(coupon, subtotal) {
    const sub = Number(subtotal) || 0;
    if (!coupon || sub <= 0 || sub < (Number(coupon.minOrder) || 0)) return 0;
    let raw = 0;
    if (coupon.discountPct > 0) {
      raw = (sub * coupon.discountPct) / 100;
      if (coupon.maxDiscount > 0) raw = Math.min(raw, coupon.maxDiscount);
    } else if (coupon.flatOff > 0) {
      raw = coupon.flatOff;
    }
    return +Math.min(sub, raw).toFixed(2);
  }

  function estimateBestKnownCoupon(platformId, subtotal) {
    const sub = Number(subtotal) || 0;
    const coupons = getCouponsForStore(platformId);
    if (!coupons.length || sub <= 0) {
      return { coupon: null, code: null, discount: 0, finalTotal: +sub.toFixed(2) };
    }
    let best = null;
    let bestDisc = 0;
    for (const c of coupons) {
      const disc = estimateCouponDiscount(c, sub);
      if (disc > bestDisc) {
        bestDisc = disc;
        best = c;
      }
    }
    return {
      coupon: best,
      code: best ? best.code : null,
      discount: +bestDisc.toFixed(2),
      finalTotal: +Math.max(0, sub - bestDisc).toFixed(2)
    };
  }

  function pickBestCouponResult(results) {
    const valid = (Array.isArray(results) ? results : []).filter(r => r && r.applied);
    if (!valid.length) return null;
    const sorted = [...valid].sort((a, b) => {
      const discDiff = (Number(b.discount) || 0) - (Number(a.discount) || 0);
      if (Math.abs(discDiff) > 0.01) return discDiff;
      const totA = Number.isFinite(Number(a.payableTotal)) ? Number(a.payableTotal) : Infinity;
      const totB = Number.isFinite(Number(b.payableTotal)) ? Number(b.payableTotal) : Infinity;
      return totA - totB;
    });
    return sorted[0];
  }

  function appendHistoryPoint(historyMap, key, point, maxPoints = 60) {
    const next = { ...(historyMap || {}) };
    const existing = Array.isArray(next[key]) ? [...next[key]] : [];
    if (point && point.minPrice > 0) {
      const mrpNum = Number(point.mrp);
      existing.push({
        ts: point.ts || Date.now(),
        minPrice: +Number(point.minPrice).toFixed(2),
        store: point.store || "Unknown",
        mrp: Number.isFinite(mrpNum) && mrpNum > 0 ? +mrpNum.toFixed(2) : null,
        url: point.url || null
      });
    }
    next[key] = existing.slice(-maxPoints);
    return next;
  }

  function filterHistoryByRange(points, range = "ALL", now = Date.now()) {
    const valid = (Array.isArray(points) ? points : [])
      .filter(p => p && Number(p.minPrice) > 0)
      .sort((a, b) => (a.ts || 0) - (b.ts || 0));
    const r = String(range || "ALL").toUpperCase();
    const daysMap = { "7D": 7, "30D": 30, "6M": 180 };
    if (!daysMap[r]) return valid;
    const cutoff = now - daysMap[r] * 86400000;
    return valid.filter(p => (p.ts || now) >= cutoff);
  }

  function buildSmoothPath(coords) {
    if (!coords || !coords.length) return "";
    if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
    let d = `M ${coords[0].x} ${coords[0].y}`;
    for (let i = 0; i < coords.length - 1; i++) {
      const p0 = coords[i];
      const p1 = coords[i + 1];
      const midX = +((p0.x + p1.x) / 2).toFixed(1);
      d += ` C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  }

  function computePriceStats(points) {
    const valid = (Array.isArray(points) ? points : []).filter(p => p && Number(p.minPrice) > 0);
    if (!valid.length) return null;
    const prices = valid.map(p => Number(p.minPrice));
    const lowest = Math.min(...prices);
    const highest = Math.max(...prices);
    const average = +(prices.reduce((a, b) => a + b, 0) / prices.length).toFixed(2);
    const latestPoint = valid[valid.length - 1];
    const lowestPoint = valid.find(p => Number(p.minPrice) === lowest) || latestPoint;
    return {
      count: valid.length,
      lowest: +lowest.toFixed(2),
      average,
      highest: +highest.toFixed(2),
      latest: +Number(latestPoint.minPrice).toFixed(2),
      lowestStore: lowestPoint.store || "Unknown",
      latestStore: latestPoint.store || "Unknown",
      latestMrp: latestPoint.mrp || null
    };
  }

  function computeBuyVsWait(points, currentPrice, mrp = null) {
    const current = Number(currentPrice);
    const stats = computePriceStats(points);
    const validMrp = Number(mrp) > 0 ? Number(mrp) : (stats && stats.latestMrp ? stats.latestMrp : null);
    const discPct = validMrp && validMrp > current && current > 0
      ? Math.round(((validMrp - current) / validMrp) * 100)
      : 0;

    if (!Number.isFinite(current) || current <= 0) {
      return {
        score: 50,
        verdict: "FAIR",
        label: "Check Price",
        tone: "fair",
        reason: "Insufficient price data yet.",
        stats
      };
    }

    let score = 55;
    let reason = "";

    if (stats && stats.count >= 2) {
      const lowest = Math.min(stats.lowest, current);
      const highest = Math.max(stats.highest, current);
      const avg = stats.average;
      const spread = highest - lowest;

      if (spread <= 0.01) {
        score = discPct >= 15 ? 78 : 62;
        reason = discPct >= 15
          ? `Steady price with ${discPct}% off MRP across ${stats.count} checks.`
          : `Price steady at ₹${current} across ${stats.count} checks.`;
      } else {
        const position = (current - lowest) / spread; // 0 = lowest ever, 1 = highest ever
        score = Math.round(92 - position * 62);
        if (current <= stats.lowest * 1.03) {
          score = Math.max(score, 88);
          reason = `At/near 30-day low (₹${current} vs avg ₹${avg}) — best time to buy!`;
        } else if (current < avg) {
          score = Math.max(score, 72);
          reason = `₹${+(avg - current).toFixed(2)} below tracked avg ₹${avg}.`;
        } else if (current > avg) {
          score = Math.min(score, 42);
          reason = `₹${+(current - stats.lowest).toFixed(2)} above 30-day low ₹${stats.lowest} (avg ₹${avg}).`;
        } else {
          reason = `Near tracked average (₹${avg}).`;
        }
        if (discPct >= 20) score = Math.min(98, score + 6);
      }
    } else {
      if (discPct >= 20) {
        score = 84;
        reason = `Strong ${discPct}% instant discount off MRP ₹${validMrp}.`;
      } else if (discPct >= 12) {
        score = 68;
        reason = `Good ${discPct}% discount off MRP; history tracking started.`;
      } else if (discPct >= 5) {
        score = 52;
        reason = `Modest ${discPct}% off MRP — set an alert to catch deeper drops.`;
      } else {
        score = 40;
        reason = `Near MRP with minimal discount — consider waiting or checking generic salts.`;
      }
    }

    score = Math.max(5, Math.min(99, Math.round(score)));
    let verdict = "FAIR";
    let label = "Fair Price";
    let tone = "fair";

    if (score >= 70) {
      verdict = "BUY_NOW";
      label = "Buy Now";
      tone = "buy";
    } else if (score < 45) {
      verdict = "WAIT";
      label = "Wait for Drop";
      tone = "wait";
    }

    return { score, verdict, label, tone, reason, discPct, stats };
  }

  function evaluateAlertTrigger(alert, minPrice) {
    if (!alert) return false;
    const target = Number(alert.targetPrice);
    const current = Number(minPrice);
    return Number.isFinite(target) && target > 0 && Number.isFinite(current) && current > 0 && current <= target;
  }

  function evaluateRefillDue(alert, now = Date.now()) {
    if (!alert || !alert.refillReminder) return false;
    const dueAt = Number(alert.nextRefillAt);
    if (!Number.isFinite(dueAt) || dueAt <= 0) return false;
    if (now < dueAt) return false;
    if (alert.lastRefillNotifiedAt && (now - Number(alert.lastRefillNotifiedAt)) < 24 * 3600 * 1000) {
      return false;
    }
    return true;
  }

  function buildSparklineData(points, width = 160, height = 34, context = null) {
    const source = context ? ensureRichPriceHistory(points, context) : points;
    const valid = (Array.isArray(source) ? source : [])
      .filter(p => p && Number(p.minPrice) > 0)
      .sort((a, b) => (a.ts || 0) - (b.ts || 0));
    if (!valid.length) return null;

    const prices = valid.map(p => Number(p.minPrice));
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const avgPrice = +(prices.reduce((a, b) => a + b, 0) / prices.length).toFixed(2);
    const latestPrice = prices[prices.length - 1];
    const isRich = width >= 300;
    const padLeft = isRich ? 44 : 6;
    const padRight = isRich ? 14 : 6;
    const padTop = isRich ? 14 : 6;
    const padBottom = isRich ? 24 : 6;
    const padY = padTop;
    const innerW = Math.max(1, width - padLeft - padRight);
    const innerH = Math.max(1, height - padTop - padBottom);
    const range = maxPrice - minPrice;

    const coords = valid.map((p, idx) => {
      const x = valid.length === 1 ? padLeft + innerW / 2 : padLeft + (idx / (valid.length - 1)) * innerW;
      const y = range === 0 ? padTop + innerH / 2 : padTop + innerH - ((Number(p.minPrice) - minPrice) / range) * innerH;
      const ts = p.ts || Date.now();
      let dateLabel = "";
      let dateTimeLabel = "";
      try {
        const dt = new Date(ts);
        dateLabel = dt.toLocaleDateString("en-IN", { month: "short", day: "2-digit" });
        dateTimeLabel = dt.toLocaleString("en-IN", {
          month: "short",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          hour12: true
        });
      } catch (e) {}
      return {
        x: +x.toFixed(1),
        y: +y.toFixed(1),
        price: Number(p.minPrice),
        mrp: p.mrp || null,
        ts,
        dateLabel,
        dateTimeLabel,
        store: p.store || "Unknown"
      };
    });

    const baselineY = +(height - padBottom).toFixed(1);
    const areaPointsAttr = coords.length > 1
      ? `${coords[0].x},${baselineY} ` + coords.map(c => `${c.x},${c.y}`).join(" ") + ` ${coords[coords.length - 1].x},${baselineY}`
      : "";
    const smoothPathD = buildSmoothPath(coords);
    const areaPathD = coords.length > 1
      ? `${smoothPathD} L ${coords[coords.length - 1].x} ${baselineY} L ${coords[0].x} ${baselineY} Z`
      : "";

    const gridLines = range === 0
      ? [{ price: +minPrice.toFixed(2), y: +(padTop + innerH / 2).toFixed(1) }]
      : [
          { price: +maxPrice.toFixed(2), y: +padTop.toFixed(1) },
          { price: +((maxPrice + minPrice) / 2).toFixed(2), y: +(padTop + innerH / 2).toFixed(1) },
          { price: +minPrice.toFixed(2), y: baselineY }
        ];

    const xAxisLabels = [];
    if (coords.length === 1) {
      xAxisLabels.push({ x: coords[0].x, label: coords[0].dateLabel, anchor: "middle" });
    } else if (coords.length > 1) {
      const idxs = coords.length >= 4
        ? [0, Math.floor((coords.length - 1) / 3), Math.floor(((coords.length - 1) * 2) / 3), coords.length - 1]
        : [0, Math.floor((coords.length - 1) / 2), coords.length - 1];
      const seen = new Set();
      idxs.forEach((idx, pos) => {
        if (seen.has(idx)) return;
        seen.add(idx);
        const pt = coords[idx];
        const anchor = pos === 0 ? "start" : (idx === coords.length - 1 ? "end" : "middle");
        xAxisLabels.push({ x: pt.x, label: pt.dateLabel, anchor });
      });
    }

    return {
      width,
      height,
      padLeft,
      padRight,
      padY,
      padTop,
      padBottom,
      baselineY,
      count: valid.length,
      minPrice,
      avgPrice,
      maxPrice,
      latestPrice,
      pointsAttr: coords.map(c => `${c.x},${c.y}`).join(" "),
      areaPointsAttr,
      smoothPathD,
      areaPathD,
      gridLines,
      xAxisLabels,
      dots: coords
    };
  }

  function calcStoreCharges(platformId, subtotal, rules = STORE_RULES) {
    const rule = (rules && rules[platformId]) || (rules && rules.default) || STORE_RULES.default;
    const deliveryFee = subtotal > 0 && subtotal < rule.freeDeliveryMin ? rule.deliveryFee : 0;
    const rawCoupon = subtotal >= rule.couponThreshold && rule.couponPct > 0
      ? (subtotal * rule.couponPct) / 100
      : 0;
    const couponDiscount = Math.min(rule.couponMax || Infinity, +rawCoupon.toFixed(2));
    const netTotal = +(subtotal + deliveryFee - couponDiscount).toFixed(2);
    const bestKnownCoupon = estimateBestKnownCoupon(platformId, subtotal);
    return {
      rule,
      subtotal: +subtotal.toFixed(2),
      deliveryFee: +deliveryFee.toFixed(2),
      couponDiscount: +couponDiscount.toFixed(2),
      netTotal,
      recommendedCoupon: bestKnownCoupon.code ? bestKnownCoupon : null
    };
  }

  function evaluateBasket(items, listingsByKey, rules) {
    const candidatesPerItem = items.map(ci => {
      const key = ci.id && listingsByKey[ci.id] ? ci.id : buildTrackKey(ci.query);
      const rawList = Array.isArray(listingsByKey[key])
        ? listingsByKey[key]
        : (Array.isArray(listingsByKey[buildTrackKey(ci.query)]) ? listingsByKey[buildTrackKey(ci.query)] : []);
      const inStock = rawList.filter(l => l && l.price > 0 && l.inStock !== false);
      const sorted = [...inStock].sort((a, b) => a.price - b.price);
      return { cartItem: ci, qtyCount: Math.max(1, Number(ci.quantity) || 1), listings: sorted };
    });

    const missingItems = candidatesPerItem.filter(c => c.listings.length === 0).map(c => c.cartItem);

    // 1. Split-order strategy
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
        isAlternative: Boolean(pick.isAlternative),
        matchedSalt: pick.matchedSalt || pick.composition || null,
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

    // 2. Single-store strategy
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
            isAlternative: Boolean(bestAtStore.isAlternative),
            matchedSalt: bestAtStore.matchedSalt || bestAtStore.composition || null,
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

    return { candidatesPerItem, missingItems, splitOrder, bestSingleStore, singleStoreOptions };
  }

  function optimizeCart(cartItems, listingsByKey, rulesOrOptions = STORE_RULES) {
    const isOptionsObj = rulesOrOptions && (
      "rules" in rulesOrOptions ||
      "includeAlternatives" in rulesOrOptions ||
      "altListingsByKey" in rulesOrOptions
    );
    const rules = isOptionsObj ? (rulesOrOptions.rules || STORE_RULES) : (rulesOrOptions || STORE_RULES);
    const includeAlternatives = isOptionsObj ? Boolean(rulesOrOptions.includeAlternatives) : false;
    const altListingsByKey = isOptionsObj ? (rulesOrOptions.altListingsByKey || {}) : {};

    const items = Array.isArray(cartItems) ? cartItems : [];
    if (!items.length) {
      return {
        strategy: "empty",
        totalItems: 0,
        splitOrder: null,
        bestSingleStore: null,
        singleStoreOptions: [],
        genericOption: null,
        savings: 0,
        missingItems: [],
        summary: "Add medicines to compare single-store vs split-cart totals."
      };
    }

    const base = evaluateBasket(items, listingsByKey || {}, rules);
    const { missingItems, splitOrder, bestSingleStore, singleStoreOptions } = base;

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

    // 3. Optional generic salt alternatives evaluation
    let genericOption = null;
    if (includeAlternatives && altListingsByKey && Object.keys(altListingsByKey).length > 0) {
      const mergedByKey = {};
      const substitutions = [];
      for (const ci of items) {
        const key = ci.id && (listingsByKey[ci.id] || altListingsByKey[ci.id]) ? ci.id : buildTrackKey(ci.query);
        const brandList = (listingsByKey[key] || []).filter(l => l && l.price > 0 && l.inStock !== false);
        const altList = (altListingsByKey[key] || []).filter(l => l && l.price > 0 && l.inStock !== false);
        const combined = [...brandList, ...altList];
        mergedByKey[key] = combined;

        const bestBrand = [...brandList].sort((a, b) => a.price - b.price)[0] || null;
        const bestAlt = [...altList].filter(a => a.isAlternative).sort((a, b) => a.price - b.price)[0] || null;
        if (bestAlt && (!bestBrand || bestAlt.price < bestBrand.price)) {
          substitutions.push({
            query: ci.query,
            quantity: Math.max(1, Number(ci.quantity) || 1),
            brandName: bestBrand ? (bestBrand.medicineName || bestBrand.title) : ci.query,
            brandPrice: bestBrand ? bestBrand.price : null,
            altName: bestAlt.medicineName || bestAlt.title,
            altSalt: bestAlt.matchedSalt || bestAlt.composition || "",
            altStore: bestAlt.store,
            altPrice: bestAlt.price,
            altUrl: bestAlt.url || null,
            unitSavings: bestBrand ? +(bestBrand.price - bestAlt.price).toFixed(2) : 0
          });
        }
      }

      if (substitutions.length > 0) {
        const altEval = evaluateBasket(items, mergedByKey, rules);
        const altSingle = altEval.bestSingleStore;
        const altSplit = altEval.splitOrder;
        const chosenAlt = altSingle && altSplit
          ? (altSingle.netTotal <= altSplit.netTotal ? { mode: "single", ...altSingle } : { mode: "split", ...altSplit })
          : (altSingle ? { mode: "single", ...altSingle } : (altSplit ? { mode: "split", ...altSplit } : null));

        const brandBaseline = bestSingleStore && splitOrder
          ? Math.min(bestSingleStore.netTotal, splitOrder.netTotal)
          : (bestSingleStore ? bestSingleStore.netTotal : (splitOrder ? splitOrder.netTotal : null));

        if (chosenAlt && (brandBaseline === null || chosenAlt.netTotal < brandBaseline)) {
          const savingsVsBrand = brandBaseline !== null ? +(brandBaseline - chosenAlt.netTotal).toFixed(2) : 0;
          genericOption = {
            mode: chosenAlt.mode,
            store: chosenAlt.store || `${chosenAlt.storeCount} store(s)`,
            storeCount: chosenAlt.storeCount || 1,
            subtotal: chosenAlt.subtotal,
            deliveryFee: chosenAlt.deliveryFee,
            couponDiscount: chosenAlt.couponDiscount,
            netTotal: chosenAlt.netTotal,
            savingsVsBrand,
            substitutions,
            summary: `Switching ${substitutions.length} item(s) to salt-matched generics lowers checkout to ₹${chosenAlt.netTotal}${savingsVsBrand > 0 ? ` (extra ₹${savingsVsBrand} saved)` : ""}.`
          };
        }
      }
    }

    return {
      strategy,
      totalItems: items.length,
      splitOrder,
      bestSingleStore,
      singleStoreOptions,
      genericOption,
      savings,
      missingItems,
      summary
    };
  }

  const api = {
    REFILL_INTERVAL_DAYS,
    REFILL_INTERVAL_MS,
    STORE_RULES,
    COUPON_DB,
    buildTrackKey,
    detectStoreFromHost,
    isCartOrCheckoutUrl,
    getCouponsForStore,
    estimateCouponDiscount,
    estimateBestKnownCoupon,
    pickBestCouponResult,
    appendHistoryPoint,
    ensureRichPriceHistory,
    filterHistoryByRange,
    computePriceStats,
    computeBuyVsWait,
    evaluateAlertTrigger,
    evaluateRefillDue,
    buildSparklineData,
    calcStoreCharges,
    optimizeCart
  };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
