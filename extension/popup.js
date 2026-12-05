const $ = id => document.getElementById(id);

const h = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (cls) el.className = cls;
  return el;
};

const PLATFORMS = {
  "1mg": { label: "1mg", color: "#ff6f61" },
  netmeds: { label: "NM", color: "#1fa9ac" },
  pharmeasy: { label: "PE", color: "#10847e" },
  apollo: { label: "AP", color: "#00738a" },
  truemeds: { label: "TM", color: "#1a66ff" },
  demo: { label: "DM", color: "#64748b" }
};

let lastResult = null;
let matchMode = "exact"; // "exact" | "alt"
let alertsState = { trackedAlerts: {}, priceHistory: {} };
let cartState = [];

function formatInr(n) {
  if (n == null || !Number.isFinite(Number(n))) return "?";
  const num = Number(n);
  return "₹" + (Number.isInteger(num) ? num : num.toFixed(2));
}

function createSparklineSvg(points) {
  const data = CartAssistant.buildSparklineData(points, 150, 32);
  if (!data) return null;
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("width", String(data.width));
  svg.setAttribute("height", String(data.height));
  svg.setAttribute("viewBox", `0 0 ${data.width} ${data.height}`);

  const poly = document.createElementNS(ns, "polyline");
  poly.setAttribute("fill", "none");
  poly.setAttribute("stroke", "#0b7a8c");
  poly.setAttribute("stroke-width", "2");
  poly.setAttribute("stroke-linecap", "round");
  poly.setAttribute("stroke-linejoin", "round");
  poly.setAttribute("points", data.pointsAttr);
  svg.appendChild(poly);

  const last = data.dots[data.dots.length - 1];
  if (last) {
    const dot = document.createElementNS(ns, "circle");
    dot.setAttribute("cx", String(last.x));
    dot.setAttribute("cy", String(last.y));
    dot.setAttribute("r", "3");
    dot.setAttribute("fill", "#19945d");
    svg.appendChild(dot);
  }
  return { svg, data };
}

function updateCounts() {
  $("alertsCount").textContent = String(Object.keys(alertsState.trackedAlerts || {}).length);
  $("cartCount").textContent = String(cartState.reduce((s, c) => s + (c.quantity || 1), 0));
}

async function refreshStoredState() {
  try {
    const [aRes, cRes] = await Promise.all([
      chrome.runtime.sendMessage({ type: "getAlertsAndHistory" }),
      chrome.runtime.sendMessage({ type: "cartAction", action: "get" })
    ]);
    if (aRes) alertsState = aRes;
    if (cRes && Array.isArray(cRes.cart)) cartState = cRes.cart;
    updateCounts();
    renderAlertsView();
    renderCartItems();
  } catch (e) {}
}

// Navigation tabs
document.querySelectorAll(".nav-tab").forEach(btn => {
  btn.addEventListener("click", () => {
    const view = btn.dataset.view;
    document.querySelectorAll(".nav-tab").forEach(b => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".view-panel").forEach(p => { p.hidden = p.id !== `view-${view}`; });
    if (view === "alerts") renderAlertsView();
    if (view === "cart") renderCartItems();
  });
});

// Exact vs Generic Alternatives toggle
document.querySelectorAll(".mode-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    matchMode = btn.dataset.mode;
    document.querySelectorAll(".mode-btn").forEach(b => b.classList.toggle("active", b === btn));
    if (lastResult) render(lastResult);
  });
});

function updateClearButton() {
  $("clearBtn").hidden = !$("q").value;
}
$("q").addEventListener("input", updateClearButton);
$("clearBtn").addEventListener("click", () => {
  $("q").value = "";
  updateClearButton();
  $("q").focus();
});

$("searchForm").addEventListener("submit", e => {
  e.preventDefault();
  go();
});
$("sortMode").addEventListener("change", () => {
  if (lastResult) render(lastResult);
});
$("demo").addEventListener("change", () => {
  if ($("q").value.trim()) go();
});

function showLoading(query) {
  $("chips").replaceChildren();
  $("bannerSlot").replaceChildren();
  $("sparkSlot").replaceChildren();
  const wrap = h("div", null, "loading-wrap");
  const head = h("div", null, "loading-header");
  head.append(h("span", null, "spinner"), h("span", `Fetching prices across pharmacies for "${query}"…`));
  wrap.append(head);
  for (let i = 0; i < 3; i++) wrap.append(h("div", null, "skeleton-card"));
  $("out").replaceChildren(wrap);
}

async function go() {
  const q = $("q").value.trim();
  if (!q) return;
  $("go").disabled = true;
  showLoading(q);

  try {
    const res = await chrome.runtime.sendMessage({
      type: "search",
      query: q,
      demo: $("demo").checked
    });
    lastResult = res;
    await refreshStoredState();
    render(res);
  } catch (err) {
    $("bannerSlot").replaceChildren();
    $("out").replaceChildren(h("div", `Could not fetch pharmacy results: ${err.message}`, "alert-banner error"));
  } finally {
    $("go").disabled = false;
  }
}

function renderStorePills(stores) {
  const container = $("chips");
  container.replaceChildren();
  const blockedOrFailed = [];

  stores.forEach(s => {
    const cls = s.ok && s.count > 0
      ? "store-pill ok"
      : (s.statusKind === "blocked" || s.statusKind === "dynamic" ? "store-pill warn" : "store-pill fail");
    const det = h("details", null, cls);
    const sum = h("summary");
    const dot = h("span", null, "dot");
    dot.style.background = s.ok && s.count > 0 ? "#19945d" : (s.statusKind === "blocked" || s.statusKind === "dynamic" ? "#d99b26" : "#b42318");

    const statusText = s.ok && s.count > 0
      ? `${s.store}: ${s.count}`
      : `${s.store}: ${s.error || (s.status ? "HTTP " + s.status : "unavailable")}`;

    if (!(s.ok && s.count > 0) && s.id !== "demo") blockedOrFailed.push(s.store);
    sum.append(dot, h("span", statusText));
    det.append(sum);

    const detailLines = [];
    if (s.status) detailLines.push(`HTTP ${s.status} • ${s.ms} ms`);
    else if (s.ms != null) detailLines.push(`${s.ms} ms`);
    if (s.error) detailLines.push(`Reason: ${s.error}`);
    if (s.sample) detailLines.push(s.sample);
    if (detailLines.length) det.append(h("pre", detailLines.join("\n")));
    container.append(det);
  });

  const bannerSlot = $("bannerSlot");
  bannerSlot.replaceChildren();
  const workingCount = stores.filter(s => s.ok && s.count > 0 && s.id !== "demo").length;
  if (blockedOrFailed.length > 0 && workingCount > 0) {
    bannerSlot.append(
      h("div", `Partial availability: ${blockedOrFailed.join(", ")} could not be queried directly. Showing results from available pharmacies.`, "alert-banner")
    );
  }
}

function renderSearchSparkline(query) {
  const slot = $("sparkSlot");
  slot.replaceChildren();
  const key = CartAssistant.buildTrackKey(query);
  const pts = (alertsState.priceHistory || {})[key] || [];
  const built = createSparklineSvg(pts);
  if (!built) return;
  const box = h("div", null, "spark-banner");
  const info = h("span", `Tracked price history (${built.data.count} checks): Min ${formatInr(built.data.minPrice)} • Max ${formatInr(built.data.maxPrice)}`);
  box.append(info, built.svg);
  slot.append(box);
}

function buildCard(row, query, options = {}) {
  const { isBest = false, isVerify = false } = options;
  const classes = ["card"];
  if (isBest) classes.push("best");
  if (isVerify) classes.push("verify");
  if (row.inStock === false) classes.push("out-of-stock");

  const card = h("article", null, classes.join(" "));
  const rowWrap = h("div", null, "card-row");
  const main = h("div", null, "card-main");

  const top = h("div", null, "card-top");
  const pInfo = PLATFORMS[row.platformId] || { label: (row.store || "?").slice(0, 2).toUpperCase(), color: "#0b7a8c" };
  const pBadge = h("span", null, "platform-badge");
  const pLogo = h("span", pInfo.label, "platform-logo");
  pLogo.style.background = pInfo.color;
  pBadge.append(pLogo, h("span", row.store));
  top.append(pBadge);

  if (isBest) top.append(h("span", "★ Best Price", "best-badge"));
  top.append(h("span", row.inStock !== false ? "In Stock" : "Out of Stock", "stock-badge " + (row.inStock !== false ? "in" : "out")));
  if (row.isAlternative) top.append(h("span", "Generic / Salt Match", "alt-badge"));
  if (row.synthetic) top.append(h("span", "Synthetic Demo", "demo-badge"));
  main.append(top);

  main.append(h("h3", row.medicineName || row.title, "med-name"));

  const meta = h("div", null, "med-meta");
  const packLabel = row.packSize || (row.qty ? `${row.qty} ${row.unit || ""}`.trim() : null);
  if (packLabel) meta.append(h("span", packLabel, "pack-pill"));
  if (row.matchedSalt || row.composition) meta.append(h("span", row.matchedSalt || row.composition));
  else if (row.marketer) meta.append(h("span", row.marketer));
  if (meta.childNodes.length) main.append(meta);

  if (row.why && row.why.length) main.append(h("div", "Verify: " + row.why.join("; "), "verify-reason"));
  if (row.notes && row.notes.length) main.append(h("div", "Note: " + row.notes.join("; "), "note-reason"));

  const right = h("div", null, "card-right");
  const priceBlock = h("div", null, "price-block");
  const priceRow = h("div", null, "price-row");
  priceRow.append(h("span", formatInr(row.price), "final-price"));
  if (row.mrp && row.mrp > row.price) priceRow.append(h("span", formatInr(row.mrp), "mrp-strike"));
  if (row.discountPct && row.discountPct > 0) priceRow.append(h("span", `${row.discountPct}% OFF`, "discount-pill"));
  priceBlock.append(priceRow);
  if (row.perUnit) priceBlock.append(h("div", `${formatInr(row.perUnit)} / ${row.unit || "unit"}`, "per-unit"));
  right.append(priceBlock);

  rowWrap.append(main, right);
  card.append(rowWrap);

  const actionsBar = h("div", null, "card-actions-bar");
  const alertBtn = h("button", "🔔 Set Price Alert", "btn-secondary");
  const addCartBtn = h("button", "+ Optima Cart", "btn-secondary");

  const hasValidUrl = row.url && /^https?:\/\//i.test(row.url);
  const buyBtn = h("a", hasValidUrl ? "Buy / View ↗" : "No Direct Link", "buy-btn" + (hasValidUrl ? "" : " disabled"));
  if (hasValidUrl) {
    buyBtn.href = row.url;
    buyBtn.target = "_blank";
    buyBtn.rel = "noopener noreferrer";
  }
  actionsBar.append(alertBtn, addCartBtn, buyBtn);
  card.append(actionsBar);

  const inlineAlert = h("div", null, "inline-alert-form");
  inlineAlert.hidden = true;
  const targetInput = document.createElement("input");
  targetInput.type = "number";
  targetInput.step = "0.5";
  targetInput.min = "1";
  targetInput.value = String(Math.max(1, Math.floor(row.price * 0.9)));
  const saveAlertBtn = h("button", "Save Target", "btn-primary btn-sm");
  inlineAlert.append(h("span", "Alert when ≤ ₹"), targetInput, saveAlertBtn);
  card.append(inlineAlert);

  alertBtn.addEventListener("click", () => { inlineAlert.hidden = !inlineAlert.hidden; });
  saveAlertBtn.addEventListener("click", async () => {
    const targetVal = parseFloat(targetInput.value);
    if (!(targetVal > 0)) return;
    saveAlertBtn.disabled = true;
    const res = await chrome.runtime.sendMessage({
      type: "saveAlert",
      payload: {
        query,
        medicineName: row.medicineName || row.title,
        targetPrice: targetVal,
        currentBestPrice: row.price,
        currentBestStore: row.store,
        currentBestUrl: row.url
      }
    });
    if (res && res.trackedAlerts) {
      alertsState = { trackedAlerts: res.trackedAlerts, priceHistory: res.priceHistory || {} };
      updateCounts();
      renderSearchSparkline(query);
    }
    saveAlertBtn.disabled = false;
    alertBtn.textContent = "🔔 Alert Saved ✓";
    inlineAlert.hidden = true;
  });

  addCartBtn.addEventListener("click", async () => {
    const resp = await chrome.runtime.sendMessage({
      type: "cartAction",
      action: "add",
      payload: {
        query,
        medicineName: row.medicineName || row.title,
        composition: row.composition || "",
        quantity: 1
      }
    });
    if (resp && resp.cart) {
      cartState = resp.cart;
      updateCounts();
      renderCartItems();
    }
    addCartBtn.textContent = "Added to Cart ✓";
    setTimeout(() => { addCartBtn.textContent = "+ Optima Cart"; }, 1400);
  });

  return card;
}

function copySummary(res, matches, verify, rejected) {
  const line = (x, i) =>
    `${i + 1}. ${x.store} | ${x.medicineName || x.title} | ${x.packSize || (x.qty ? `${x.qty} ${x.unit || ""}` : "pack ?")} | ${formatInr(x.price)}${x.mrp ? ` (MRP ${formatInr(x.mrp)})` : ""}${x.discountPct ? ` ${x.discountPct}% OFF` : ""} | ${x.stockStatus || "In Stock"}${x.perUnit ? ` | ${formatInr(x.perUnit)}/unit` : ""}${x.url ? ` | ${x.url}` : ""}`;

  const txt = [
    `CartOptima results for "${res.query}" (${new Date().toLocaleString()})`,
    "Price information only, not medical advice.",
    "",
    "COMPARABLE MATCHES:",
    ...matches.map(line),
    "",
    "NEEDS MANUAL VERIFICATION:",
    ...verify.map(line),
    "",
    `${rejected} listing(s) rejected.`
  ].join("\n");

  return navigator.clipboard.writeText(txt);
}

function render(res) {
  renderStorePills(res.stores || []);
  renderSearchSparkline(res.query);

  const ranked = matchMode === "alt"
    ? Engine.rankAlternatives(res.query, res.items || [])
    : Engine.rank(res.query, res.items || []);

  const sortMode = $("sortMode").value;
  const sortedMatches = Engine.sortRows(ranked.match, sortMode);
  const sortedVerify = Engine.sortRows(ranked.verify, sortMode);

  const out = $("out");
  out.replaceChildren();

  if (matchMode === "alt" && ranked.targetSalt) {
    out.append(h("div", `Showing generic / salt alternatives containing: ${ranked.targetSalt}`, "alert-banner good"));
  }

  if (!sortedMatches.length && !sortedVerify.length) {
    const empty = h("div", null, "empty-state");
    empty.append(
      h("p", matchMode === "alt" ? `No salt-matched alternatives found for "${res.query}"` : `No listings found for "${res.query}"`, "empty-title"),
      h("p", matchMode === "alt"
        ? "Try searching the generic salt name directly (e.g. \"paracetamol 500 mg tablet\") or switch to Exact Brand Match."
        : "Try including strength and dosage form (e.g. \"paracetamol 500 mg tablet\" or \"dolo 650\").", "empty-sub")
    );
    out.append(empty);
    return;
  }

  if (sortedMatches.length) {
    const summaryBar = h("div", null, "summary-bar");
    const leftSum = h("div");
    leftSum.append(h("div", `${sortedMatches.length} comparable option${sortedMatches.length === 1 ? "" : "s"}`, "summary-text"));

    const bestItem = sortedMatches.find(x => x.inStock !== false) || sortedMatches[0];
    if (sortedMatches.length > 1) {
      const highest = sortedMatches.at(-1);
      const savingsPct = highest.price > bestItem.price
        ? Math.round(((highest.price - bestItem.price) / highest.price) * 100)
        : 0;
      leftSum.append(h("div", `Lowest: ${formatInr(bestItem.price)} on ${bestItem.store}${savingsPct > 0 ? ` (save up to ${savingsPct}%)` : ""}`, "summary-sub"));
    }

    const cp = h("button", "Copy results", "btn-secondary");
    cp.addEventListener("click", async () => {
      try {
        await copySummary(res, sortedMatches, sortedVerify, ranked.rejected);
        cp.textContent = "Copied!";
        setTimeout(() => { cp.textContent = "Copy results"; }, 1800);
      } catch (e) {
        cp.textContent = "Copy failed";
      }
    });

    summaryBar.append(leftSum, cp);
    out.append(summaryBar);

    const list = h("div", null, "cards-list");
    let bestAssigned = false;
    sortedMatches.forEach(row => {
      const isBest = !bestAssigned && row.inStock !== false;
      if (isBest) bestAssigned = true;
      list.append(buildCard(row, res.query, { isBest }));
    });
    out.append(list);
  } else {
    const emptyMatch = h("div", null, "empty-state");
    emptyMatch.append(
      h("p", "No exact strength & pack matches found", "empty-title"),
      h("p", "Review the listings below that need manual verification, or refine your query.", "empty-sub")
    );
    out.append(emptyMatch);
  }

  if (sortedVerify.length) {
    const secHead = h("div", null, "section-head");
    secHead.append(h("span", `Needs manual verification (${sortedVerify.length})`));
    out.append(secHead);

    const vList = h("div", null, "cards-list");
    sortedVerify.forEach(row => vList.append(buildCard(row, res.query, { isVerify: true })));
    out.append(vList);
  }

  out.append(
    h(
      "p",
      `${ranked.rejected} listing(s) filtered out • Fetched ${new Date().toLocaleTimeString()}${res.cached ? " (cached)" : ""}`,
      "meta-foot"
    )
  );
}

// --- Price Alerts Tab ---
function renderAlertsView() {
  const container = $("alertsList");
  if (!container) return;
  container.replaceChildren();

  const alerts = Object.values(alertsState.trackedAlerts || {});
  if (!alerts.length) {
    const empty = h("div", null, "empty-state");
    empty.append(
      h("p", "No price alerts set yet", "empty-title"),
      h("p", "Click \"Set Price Alert\" on any medicine card to track price drops every 6 hours.", "empty-sub")
    );
    container.append(empty);
    return;
  }

  alerts.sort((a, b) => (b.triggered ? 1 : 0) - (a.triggered ? 1 : 0) || (b.createdAt - a.createdAt));

  alerts.forEach(al => {
    const card = h("article", null, "card" + (al.triggered ? " best" : ""));
    const top = h("div", null, "card-row");
    const main = h("div", null, "card-main");
    const badges = h("div", null, "card-top");
    if (al.triggered) badges.append(h("span", "Target Met!", "best-badge"));
    if (al.currentBestStore) badges.append(h("span", al.currentBestStore, "platform-badge"));
    main.append(badges, h("h3", al.medicineName || al.query, "med-name"));

    const meta = h("div", null, "med-meta");
    meta.append(
      h("span", `Target: ≤ ${formatInr(al.targetPrice)}`),
      h("span", `Current: ${al.currentBestPrice ? formatInr(al.currentBestPrice) : "pending"}`)
    );
    main.append(meta);

    const pts = (alertsState.priceHistory || {})[al.key] || [];
    const built = createSparklineSvg(pts);
    if (built) {
      const spWrap = h("div", null, "med-meta");
      spWrap.append(built.svg, h("span", `${built.data.count} checks`));
      main.append(spWrap);
    }

    const actions = h("div", null, "card-right");
    const btnRow = h("div", null, "panel-actions");
    if (al.currentBestUrl && /^https?:\/\//i.test(al.currentBestUrl)) {
      const openLink = h("a", "Open ↗", "buy-btn");
      openLink.href = al.currentBestUrl;
      openLink.target = "_blank";
      openLink.rel = "noopener noreferrer";
      btnRow.append(openLink);
    }
    const delBtn = h("button", "Remove", "btn-secondary");
    delBtn.addEventListener("click", async () => {
      const res = await chrome.runtime.sendMessage({ type: "deleteAlert", key: al.key });
      if (res) alertsState = res;
      updateCounts();
      renderAlertsView();
    });
    btnRow.append(delBtn);
    actions.append(btnRow);

    top.append(main, actions);
    card.append(top);
    container.append(card);
  });
}

$("checkAlertsBtn").addEventListener("click", async () => {
  const btn = $("checkAlertsBtn");
  btn.disabled = true;
  btn.textContent = "Checking…";
  try {
    const res = await chrome.runtime.sendMessage({ type: "checkAlertsNow" });
    if (res && res.trackedAlerts) alertsState = { trackedAlerts: res.trackedAlerts, priceHistory: res.priceHistory || {} };
    updateCounts();
    renderAlertsView();
  } finally {
    btn.disabled = false;
    btn.textContent = "Check Now";
  }
});

// --- Optima Cart Tab ---
function renderCartItems() {
  const list = $("cartItemsList");
  if (!list) return;
  list.replaceChildren();

  if (!cartState.length) {
    const empty = h("div", null, "empty-state");
    empty.append(
      h("p", "Your Optima Cart List is empty", "empty-title"),
      h("p", "Add 2 or more medicines above or from search results to find the cheapest single-store vs split-cart checkout.", "empty-sub")
    );
    list.append(empty);
    $("cartOptimizationResult").replaceChildren();
    return;
  }

  cartState.forEach(item => {
    const card = h("div", null, "card");
    const row = h("div", null, "card-row");
    const info = h("div", null, "card-main");
    info.append(h("div", item.medicineName || item.query, "med-name"));
    info.append(h("div", `Query: ${item.query}`, "panel-sub"));

    const controls = h("div", null, "qty-box");
    const minus = h("button", "−", "qty-btn");
    const qtyTxt = h("span", String(item.quantity || 1));
    const plus = h("button", "+", "qty-btn");
    const rm = h("button", "×", "btn-secondary");

    minus.addEventListener("click", async () => {
      const res = await chrome.runtime.sendMessage({ type: "cartAction", action: "setQty", payload: { id: item.id, quantity: (item.quantity || 1) - 1 } });
      if (res && res.cart) { cartState = res.cart; updateCounts(); renderCartItems(); }
    });
    plus.addEventListener("click", async () => {
      const res = await chrome.runtime.sendMessage({ type: "cartAction", action: "setQty", payload: { id: item.id, quantity: (item.quantity || 1) + 1 } });
      if (res && res.cart) { cartState = res.cart; updateCounts(); renderCartItems(); }
    });
    rm.addEventListener("click", async () => {
      const res = await chrome.runtime.sendMessage({ type: "cartAction", action: "remove", payload: { id: item.id } });
      if (res && res.cart) { cartState = res.cart; updateCounts(); renderCartItems(); }
    });

    controls.append(minus, qtyTxt, plus, rm);
    row.append(info, controls);
    card.append(row);
    list.append(card);
  });
}

$("cartAddForm").addEventListener("submit", async e => {
  e.preventDefault();
  const val = $("cartQuickInput").value.trim();
  if (!val) return;
  const res = await chrome.runtime.sendMessage({
    type: "cartAction",
    action: "add",
    payload: { query: val, medicineName: val, quantity: 1 }
  });
  $("cartQuickInput").value = "";
  if (res && res.cart) {
    cartState = res.cart;
    updateCounts();
    renderCartItems();
  }
});

$("clearCartBtn").addEventListener("click", async () => {
  const res = await chrome.runtime.sendMessage({ type: "cartAction", action: "clear" });
  if (res && res.cart) {
    cartState = res.cart;
    updateCounts();
    renderCartItems();
  }
});

$("optimizeCartBtn").addEventListener("click", async () => {
  if (!cartState.length) return;
  const btn = $("optimizeCartBtn");
  const slot = $("cartOptimizationResult");
  btn.disabled = true;
  btn.textContent = "Optimizing…";
  slot.replaceChildren(h("div", "Fetching live store prices for every medicine in your cart…", "alert-banner"));

  try {
    const listingsByKey = {};
    const searches = await Promise.all(cartState.map(ci =>
      chrome.runtime.sendMessage({ type: "search", query: ci.query, demo: $("demo").checked })
    ));

    cartState.forEach((ci, idx) => {
      const res = searches[idx] || { items: [] };
      const ranked = Engine.rank(ci.query, res.items || []);
      const pool = ranked.match.length ? ranked.match : ranked.verify;
      listingsByKey[ci.id] = pool;
    });

    const opt = CartAssistant.optimizeCart(cartState, listingsByKey);
    slot.replaceChildren();

    const summaryCard = h("div", null, "opt-summary-card");
    summaryCard.append(
      h("div", opt.strategy === "single" ? "Recommended: Single-Store Order" : "Recommended: Split Multi-Store Order", "summary-text"),
      h("div", opt.summary, "panel-sub")
    );

    const grid = h("div", null, "opt-grid");
    if (opt.bestSingleStore) {
      const sCard = h("div", null, "opt-store-card");
      sCard.append(
        h("strong", `Best Single Store: ${opt.bestSingleStore.store}`),
        h("div", `Items Subtotal: ${formatInr(opt.bestSingleStore.subtotal)}`),
        h("div", `Est. Delivery: ${opt.bestSingleStore.deliveryFee === 0 ? "FREE" : formatInr(opt.bestSingleStore.deliveryFee)}`),
        h("div", `Est. Coupon Savings: -${formatInr(opt.bestSingleStore.couponDiscount)}`),
        h("strong", `Net Total: ${formatInr(opt.bestSingleStore.netTotal)}`)
      );
      grid.append(sCard);
    }
    if (opt.splitOrder) {
      const spCard = h("div", null, "opt-store-card");
      spCard.append(
        h("strong", `Split Order (${opt.splitOrder.storeCount} store${opt.splitOrder.storeCount > 1 ? "s" : ""})`),
        h("div", `Items Subtotal: ${formatInr(opt.splitOrder.subtotal)}`),
        h("div", `Est. Combined Delivery: ${opt.splitOrder.deliveryFee === 0 ? "FREE" : formatInr(opt.splitOrder.deliveryFee)}`),
        h("div", `Est. Coupon Savings: -${formatInr(opt.splitOrder.couponDiscount)}`),
        h("strong", `Net Total: ${formatInr(opt.splitOrder.netTotal)}`)
      );
      grid.append(spCard);
    }

    summaryCard.append(grid);
    if (opt.missingItems.length) {
      summaryCard.append(h("div", `No in-stock matches found for: ${opt.missingItems.map(m => m.query).join(", ")}`, "verify-reason"));
    }
    slot.append(summaryCard);
  } catch (err) {
    slot.replaceChildren(h("div", `Optimization failed: ${err.message}`, "alert-banner error"));
  } finally {
    btn.disabled = false;
    btn.textContent = "Optimize Cart";
  }
});

refreshStoredState();
