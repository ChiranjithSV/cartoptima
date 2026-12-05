(function () {
  if (document.getElementById("cartoptima-floating-root")) return;

  const h = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };

  function cleanTitle(raw) {
    return String(raw || "")
      .replace(/\|.*$/g, "")
      .replace(/\b(?:Buy|Order)\b/gi, "")
      .replace(/\b(?:Online|Price|Uses|Side Effects|Composition|Substitutes).*$/i, "")
      .replace(/-\s*(?:PharmEasy|Tata 1mg|1mg|Netmeds|Apollo Pharmacy).*$/i, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function detectProductFromDom() {
    const host = location.hostname;
    const selectors = [
      'h1[class*="DrugHeader__title"]',
      'h1[class*="ProductTitle"]',
      'h1[class*="MedicineOverviewSection"]',
      'h1[class*="ProductCard"]',
      ".product-detail h1",
      "main h1",
      "h1"
    ];
    let rawTitle = "";
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && el.textContent && el.textContent.trim().length > 2) {
        rawTitle = el.textContent.trim();
        break;
      }
    }
    if (!rawTitle) {
      const og = document.querySelector('meta[property="og:title"]');
      rawTitle = (og && og.content) || document.title || "";
    }

    const medicineName = cleanTitle(rawTitle);
    const saltEl = document.querySelector(
      '[class*="salt" i], [class*="composition" i], [class*="generic" i], [data-testid*="salt" i]'
    );
    let composition = saltEl ? saltEl.textContent.replace(/^(?:salt|composition)\s*[:\-]?\s*/i, "").trim() : "";
    if (!composition) {
      const metaDesc = document.querySelector('meta[name="description"]')?.content || "";
      const m = /(?:salt|composition|contains)\s*[:\-]?\s*([^.;]{3,80})/i.exec(metaDesc);
      if (m) composition = m[1].trim();
    }

    // Detect current displayed selling price if visible on the page
    let pagePrice = null;
    const priceEls = document.querySelectorAll(
      '[class*="price" i], [class*="Price" i], [data-testid*="price" i]'
    );
    for (const pel of priceEls) {
      const txt = pel.textContent || "";
      const m = /₹\s*(\d+(?:\.\d{1,2})?)/.exec(txt);
      if (m) {
        const val = parseFloat(m[1]);
        if (val > 0 && val < 50000) {
          pagePrice = val;
          break;
        }
      }
    }

    let currentSite = "this site";
    if (host.includes("1mg")) currentSite = "Tata 1mg";
    else if (host.includes("pharmeasy")) currentSite = "PharmEasy";
    else if (host.includes("netmeds")) currentSite = "Netmeds";
    else if (host.includes("apollo")) currentSite = "Apollo Pharmacy";

    // Build concise search query (first ~5 tokens + strength)
    const searchQuery = medicineName.replace(/strip of \d+.*$/i, "").replace(/\d+\s*'s$/i, "").trim() || medicineName;
    return { medicineName, searchQuery, composition, pagePrice, currentSite };
  }

  function createSparklineSvg(points) {
    const data = CartAssistant.buildSparklineData(points, 150, 30);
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

  const detected = detectProductFromDom();
  if (!detected.searchQuery || detected.searchQuery.length < 3) return;

  const host = document.createElement("div");
  host.id = "cartoptima-floating-root";
  const shadow = host.attachShadow({ mode: "open" });

  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = chrome.runtime.getURL("content.css");
  shadow.appendChild(link);

  // Floating pill
  const pillWrap = h("div", null, "co-pill-wrap");
  const pillBtn = h("button", null, "co-pill loading");
  const pillDot = h("span", null, "co-pill-dot");
  const pillText = h("span", "CartOptima • Checking prices…");
  pillBtn.append(pillDot, pillText);

  const pillClose = h("button", "×", "co-pill-close");
  pillClose.title = "Dismiss CartOptima widget";
  pillWrap.append(pillBtn, pillClose);

  // Expandable drawer
  const drawer = h("section", null, "co-drawer");
  drawer.hidden = true;

  const head = h("div", null, "co-drawer-head");
  const headTitle = h("div", null, "co-drawer-title");
  headTitle.append(h("strong", "CartOptima Price Assistant"), h("span", "Drag to move • Live multi-pharmacy check"));
  const headActions = h("div", null, "co-head-actions");
  const minBtn = h("button", "–", "co-icon-btn");
  minBtn.title = "Minimize to pill";
  const closeBtn = h("button", "×", "co-icon-btn");
  closeBtn.title = "Close widget";
  headActions.append(minBtn, closeBtn);
  head.append(headTitle, headActions);

  const sub = h("div", null, "co-drawer-sub");
  const detectedLine = h("div", null, "co-detected-line");
  detectedLine.append(h("span", detected.medicineName, "co-med-pill"));
  if (detected.composition) detectedLine.append(h("span", detected.composition, "co-salt-chip"));
  sub.append(detectedLine);

  const tabs = h("div", null, "co-tabs");
  const exactTab = h("button", "Exact Brand Match", "co-tab active");
  const altTab = h("button", "Cheaper Generic Alternatives", "co-tab");
  tabs.append(exactTab, altTab);
  sub.append(tabs);

  const sparkSlot = h("div");
  sub.append(sparkSlot);

  const body = h("div", null, "co-body");
  const foot = h("div", "Price info only, not medical advice. Verify composition & pack size before buying.", "co-foot");

  drawer.append(head, sub, body, foot);
  shadow.append(pillWrap, drawer);
  document.documentElement.appendChild(host);

  let activeMode = "exact";
  let lastSearchRes = null;
  let historyMap = {};

  function enableDragging(handleEl, boxEl) {
    let dragging = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;
    handleEl.addEventListener("pointerdown", e => {
      if (e.target.closest("button")) return;
      dragging = true;
      const rect = boxEl.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      origLeft = rect.left;
      origTop = rect.top;
      handleEl.setPointerCapture(e.pointerId);
    });
    handleEl.addEventListener("pointermove", e => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const nextLeft = Math.min(Math.max(8, origLeft + dx), window.innerWidth - boxEl.offsetWidth - 8);
      const nextTop = Math.min(Math.max(8, origTop + dy), window.innerHeight - boxEl.offsetHeight - 8);
      boxEl.style.left = nextLeft + "px";
      boxEl.style.top = nextTop + "px";
      boxEl.style.right = "auto";
    });
    handleEl.addEventListener("pointerup", () => { dragging = false; });
  }
  enableDragging(head, drawer);

  pillBtn.addEventListener("click", () => {
    drawer.hidden = false;
    pillWrap.hidden = true;
  });
  minBtn.addEventListener("click", () => {
    drawer.hidden = true;
    pillWrap.hidden = false;
  });
  const dismissAll = () => host.remove();
  pillClose.addEventListener("click", dismissAll);
  closeBtn.addEventListener("click", dismissAll);

  exactTab.addEventListener("click", () => {
    activeMode = "exact";
    exactTab.classList.add("active");
    altTab.classList.remove("active");
    renderDrawerBody();
  });
  altTab.addEventListener("click", () => {
    activeMode = "alt";
    altTab.classList.add("active");
    exactTab.classList.remove("active");
    renderDrawerBody();
  });

  function renderSparkline() {
    sparkSlot.replaceChildren();
    const key = CartAssistant.buildTrackKey(detected.searchQuery);
    const pts = historyMap[key] || [];
    const built = createSparklineSvg(pts);
    if (!built) return;
    const box = h("div", null, "co-spark-box");
    const txt = h("span", `History (${built.data.count} checks): Min ₹${built.data.minPrice} • Max ₹${built.data.maxPrice}`);
    box.append(txt, built.svg);
    sparkSlot.append(box);
  }

  function renderDrawerBody() {
    body.replaceChildren();
    if (!lastSearchRes) {
      body.append(h("div", "Fetching live prices across pharmacies…", "co-empty"));
      return;
    }

    const items = lastSearchRes.items || [];
    const ranked = activeMode === "alt"
      ? Engine.rankAlternatives(detected.searchQuery, items, { composition: detected.composition })
      : Engine.rank(detected.searchQuery, items);

    const pool = ranked.match.length ? ranked.match : ranked.verify;
    const rows = Engine.sortRows(pool, "price");

    if (!rows.length) {
      const msg = activeMode === "alt"
        ? "No cheaper generic alternatives with matching salt/strength were found for this listing."
        : "No comparable listings found across pharmacies for this medicine.";
      body.append(h("div", msg, "co-empty"));
      return;
    }

    let bestAssigned = false;
    rows.slice(0, 12).forEach(row => {
      const isBest = !bestAssigned && row.inStock !== false;
      if (isBest) bestAssigned = true;

      const card = h("article", null, "co-card" + (isBest ? " best" : ""));
      const top = h("div", null, "co-card-top");
      const badges = h("div", null, "co-badges");
      badges.append(h("span", row.store, "co-store-badge"));
      if (isBest) badges.append(h("span", "Best Price", "co-best-badge"));
      badges.append(h("span", row.inStock !== false ? "In Stock" : "Out of Stock", "co-stock " + (row.inStock !== false ? "in" : "out")));

      const priceLine = h("div", null, "co-price-line");
      priceLine.append(h("span", "₹" + row.price, "co-price"));
      if (row.mrp && row.mrp > row.price) priceLine.append(h("span", "₹" + row.mrp, "co-mrp"));
      if (row.discountPct > 0) priceLine.append(h("span", `${row.discountPct}% OFF`, "co-disc"));

      top.append(badges, priceLine);
      card.append(top);
      card.append(h("div", row.medicineName || row.title, "co-med-name"));

      const meta = h("div", null, "co-meta");
      const packText = row.packSize || (row.qty ? `${row.qty} ${row.unit || ""}`.trim() : "Pack N/A");
      meta.append(h("span", packText), h("span", row.perUnit ? `₹${row.perUnit} / ${row.unit || "unit"}` : ""));
      card.append(meta);

      const actions = h("div", null, "co-actions");
      const alertBtn = h("button", "🔔 Alert", "co-btn");
      const cartBtn = h("button", "+ Cart", "co-btn");
      const buyLink = h("a", "Buy / View ↗", "co-btn primary");
      if (row.url && /^https?:\/\//i.test(row.url)) {
        buyLink.href = row.url;
        buyLink.target = "_blank";
        buyLink.rel = "noopener noreferrer";
      }
      actions.append(alertBtn, cartBtn, buyLink);
      card.append(actions);

      const alertBox = h("div", null, "co-alert-box");
      alertBox.hidden = true;
      const targetInput = document.createElement("input");
      targetInput.type = "number";
      targetInput.step = "0.5";
      targetInput.min = "1";
      targetInput.value = String(Math.max(1, Math.floor(row.price * 0.9)));
      const saveAlertBtn = h("button", "Save Alert", "co-btn primary");
      alertBox.append(h("span", "Target ₹"), targetInput, saveAlertBtn);
      card.append(alertBox);

      alertBtn.addEventListener("click", () => { alertBox.hidden = !alertBox.hidden; });
      saveAlertBtn.addEventListener("click", async () => {
        const val = parseFloat(targetInput.value);
        if (!(val > 0)) return;
        saveAlertBtn.textContent = "Saving…";
        const resp = await chrome.runtime.sendMessage({
          type: "saveAlert",
          payload: {
            query: detected.searchQuery,
            medicineName: row.medicineName || detected.medicineName,
            targetPrice: val,
            currentBestPrice: row.price,
            currentBestStore: row.store,
            currentBestUrl: row.url
          }
        });
        if (resp && resp.priceHistory) historyMap = resp.priceHistory;
        renderSparkline();
        saveAlertBtn.textContent = "Saved!";
        setTimeout(() => { alertBox.hidden = true; saveAlertBtn.textContent = "Save Alert"; }, 1200);
      });

      cartBtn.addEventListener("click", async () => {
        cartBtn.textContent = "Adding…";
        await chrome.runtime.sendMessage({
          type: "cartAction",
          action: "add",
          payload: {
            query: detected.searchQuery,
            medicineName: row.medicineName || detected.medicineName,
            composition: row.composition || detected.composition,
            quantity: 1
          }
        });
        cartBtn.textContent = "Added ✓";
        setTimeout(() => { cartBtn.textContent = "+ Cart"; }, 1400);
      });

      body.append(card);
    });
  }

  (async () => {
    try {
      const [searchRes, alertState] = await Promise.all([
        chrome.runtime.sendMessage({ type: "search", query: detected.searchQuery, demo: false }),
        chrome.runtime.sendMessage({ type: "getAlertsAndHistory" })
      ]);
      lastSearchRes = searchRes;
      historyMap = (alertState && alertState.priceHistory) || {};
      pillBtn.classList.remove("loading");

      const ranked = Engine.rank(detected.searchQuery, (searchRes && searchRes.items) || []);
      const pool = Engine.sortRows((ranked.match.length ? ranked.match : ranked.verify).filter(r => r.inStock !== false), "price");
      const best = pool[0];

      if (best) {
        const diff = detected.pagePrice && detected.pagePrice > best.price
          ? +(detected.pagePrice - best.price).toFixed(2)
          : null;
        if (diff && diff >= 1) {
          pillBtn.classList.add("has-savings");
          pillText.textContent = `Save ₹${diff} on ${best.store} →`;
        } else {
          pillText.textContent = `Best: ₹${best.price} on ${best.store} →`;
        }
      } else {
        pillText.textContent = "CartOptima • Compare prices →";
      }

      renderSparkline();
      renderDrawerBody();
    } catch (e) {
      pillBtn.classList.remove("loading");
      pillText.textContent = "CartOptima • Open comparison →";
    }
  })();
})();
