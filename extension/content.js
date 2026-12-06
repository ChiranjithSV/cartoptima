(function () {
  if (window.__cartOptimaInitialized) return;
  window.__cartOptimaInitialized = true;

  const h = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };

  function makeSvgIcon(pathDs, size = 15) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    pathDs.forEach(d => {
      const p = document.createElementNS(ns, "path");
      p.setAttribute("d", d);
      svg.appendChild(p);
    });
    return svg;
  }

  function makeBrandLogoSvg(size = 30, uid = "main") {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("viewBox", "0 0 64 64");

    const defs = document.createElementNS(ns, "defs");
    const grad = document.createElementNS(ns, "linearGradient");
    const gradId = `coBrandGrad-${uid}`;
    grad.setAttribute("id", gradId);
    grad.setAttribute("x1", "0%");
    grad.setAttribute("y1", "0%");
    grad.setAttribute("x2", "100%");
    grad.setAttribute("y2", "100%");
    const s1 = document.createElementNS(ns, "stop");
    s1.setAttribute("offset", "0%");
    s1.setAttribute("stop-color", "#0b7a8c");
    const s2 = document.createElementNS(ns, "stop");
    s2.setAttribute("offset", "100%");
    s2.setAttribute("stop-color", "#19945d");
    grad.append(s1, s2);
    defs.append(grad);
    svg.append(defs);

    const mkRect = (x, y, w, ht, rx, fill) => {
      const r = document.createElementNS(ns, "rect");
      r.setAttribute("x", String(x));
      r.setAttribute("y", String(y));
      r.setAttribute("width", String(w));
      r.setAttribute("height", String(ht));
      r.setAttribute("rx", String(rx));
      r.setAttribute("fill", fill);
      return r;
    };

    const bg = mkRect(0, 0, 64, 64, 15, `url(#${gradId})`);
    bg.setAttribute("stroke", "rgba(255,255,255,0.45)");
    bg.setAttribute("stroke-width", "1.5");

    const crossV = mkRect(20.5, 10.5, 10, 30, 2.8, "#ffffff");
    const crossH = mkRect(10.5, 20.5, 30, 10, 2.8, "#ffffff");

    const badge = document.createElementNS(ns, "circle");
    badge.setAttribute("cx", "44.5");
    badge.setAttribute("cy", "44.5");
    badge.setAttribute("r", "13.5");
    badge.setAttribute("fill", "#0b5f56");
    badge.setAttribute("stroke", "#ffffff");
    badge.setAttribute("stroke-width", "2.4");

    const arrowStem = mkRect(42.2, 35.8, 4.6, 10.7, 1.6, "#bbf7d0");
    const arrowHead = document.createElementNS(ns, "polygon");
    arrowHead.setAttribute("points", "36.8,44.2 52.2,44.2 44.5,53.2");
    arrowHead.setAttribute("fill", "#bbf7d0");

    svg.append(bg, crossV, crossH, badge, arrowStem, arrowHead);
    return svg;
  }

  const SHADOW_CSS = `
:host {
  all: initial;
  font-family: "Inter", "Segoe UI", system-ui, -apple-system, sans-serif;
  color: #0f172a;
}
* { box-sizing: border-box; }

/* Docked Vertical Middle-Right BuyHatke Tab */
.co-vtab {
  position: fixed;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  z-index: 2147483647;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  background: linear-gradient(160deg, #0b7a8c 0%, #095866 100%);
  color: #ffffff;
  border: 1.5px solid rgba(255, 255, 255, 0.25);
  border-right: none;
  border-radius: 14px 0 0 14px;
  padding: 12px 9px;
  cursor: pointer;
  box-shadow: -4px 8px 26px rgba(15, 23, 42, 0.28);
  transition: padding 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
  user-select: none;
}
.co-vtab:hover {
  padding-right: 15px;
  padding-left: 12px;
  box-shadow: -8px 12px 32px rgba(11, 122, 140, 0.36);
}
.co-vtab.has-savings {
  background: linear-gradient(160deg, #059669 0%, #047857 100%);
}
.co-vtab.has-coupon {
  background: linear-gradient(160deg, #0284c7 0%, #0369a1 100%);
}
.co-vtab-icon {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: transparent;
  display: grid;
  place-items: center;
  position: relative;
}
.co-vtab-dot {
  position: absolute;
  top: -2px;
  right: -2px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #4ade80;
  border: 1.5px solid #095866;
}
.co-vtab.loading .co-vtab-dot {
  background: #fbbf24;
  animation: co-pulse 1s infinite;
}
@keyframes co-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}
.co-vtab-badge {
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.02em;
  background: rgba(255, 255, 255, 0.18);
  padding: 3px 6px;
  border-radius: 6px;
  text-align: center;
  line-height: 1.15;
  max-width: 72px;
  word-break: break-word;
}
.co-vtab-hover-hint {
  font-size: 9.5px;
  font-weight: 600;
  opacity: 0;
  max-height: 0;
  overflow: hidden;
  transition: opacity 0.2s ease, max-height 0.2s ease;
  white-space: nowrap;
}
.co-vtab:hover .co-vtab-hover-hint {
  opacity: 0.95;
  max-height: 16px;
}
.co-vtab-close {
  position: absolute;
  top: -8px;
  left: -8px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #475569;
  font-size: 12px;
  line-height: 1;
  display: grid;
  place-items: center;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.16s ease;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.18);
}
.co-vtab:hover .co-vtab-close {
  opacity: 1;
}
.co-vtab-close:hover {
  background: #fee2e2;
  color: #b91c1c;
}

/* Full-Height 400px Right-Docked Modern Drawer */
.co-sidebar {
  position: fixed;
  top: 0;
  right: 0;
  width: 400px;
  max-width: 100vw;
  height: 100vh;
  z-index: 2147483647;
  background: #f8fafc;
  color: #0f172a;
  border-left: 1px solid #dbe4ec;
  box-shadow: -12px 0 40px rgba(15, 23, 42, 0.22);
  display: flex;
  flex-direction: column;
  transform: translateX(100%);
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
  font-size: 12.5px;
  line-height: 1.45;
}
.co-sidebar.open {
  transform: translateX(0);
}

/* Sticky Top Header + Compact Summary Banner + 4 Icon Tabs */
.co-sticky-top {
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
}
.co-head {
  background: linear-gradient(135deg, #0b7a8c 0%, #0f525e 100%);
  color: #ffffff;
  padding: 12px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.co-brand {
  display: flex;
  align-items: center;
  gap: 9px;
}
.co-brand-mark {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  background: transparent;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.co-brand-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.co-ver-pill {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.2);
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: #ffffff;
}
.co-brand-text strong {
  display: block;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: -0.01em;
}
.co-brand-text span {
  display: block;
  font-size: 10.5px;
  opacity: 0.88;
}
.co-head-btns {
  display: flex;
  gap: 5px;
}
.co-icon-btn {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  background: rgba(255, 255, 255, 0.14);
  color: #ffffff;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  display: grid;
  place-items: center;
}
.co-icon-btn:hover { background: rgba(255, 255, 255, 0.28); }

.co-search-wrap {
  padding: 9px 12px 6px;
  display: flex;
  gap: 6px;
}
.co-search-input {
  flex: 1;
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #0f172a;
  font: inherit;
  font-size: 12px;
}
.co-search-input:focus {
  outline: none;
  border-color: #0b7a8c;
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(11, 122, 140, 0.14);
}
.co-search-btn {
  border: none;
  border-radius: 8px;
  background: #0b7a8c;
  color: #ffffff;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  padding: 0 12px;
  cursor: pointer;
}
.co-search-btn:hover { background: #096372; }

.co-summary-banner {
  margin: 2px 12px 8px;
  padding: 8px 10px;
  border-radius: 9px;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.co-summary-banner.savings {
  background: #ecfdf5;
  border-color: #a7f3d0;
}
.co-sum-left {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.co-sum-title {
  font-size: 12px;
  font-weight: 700;
  color: #0f172a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.co-sum-salt {
  font-size: 10.5px;
  color: #0b7a8c;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.co-sum-pill {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 999px;
  background: #059669;
  color: #ffffff;
}

.co-nav-4 {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 3px;
  padding: 0 10px 8px;
}
.co-nav-btn {
  border: none;
  background: #f1f5f9;
  color: #475569;
  font: inherit;
  font-size: 10.5px;
  font-weight: 600;
  padding: 6px 4px;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  transition: background 0.14s, color 0.14s;
}
.co-nav-btn:hover { background: #e2e8f0; color: #0f172a; }
.co-nav-btn.active {
  background: #e6f4f6;
  color: #0b7a8c;
  box-shadow: inset 0 0 0 1px #99d5df;
}

/* Scrollable Main Area */
.co-body {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* Sub-toggle inside Compare */
.co-subtabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  background: #e2e8f0;
  padding: 3px;
  border-radius: 8px;
}
.co-subtab {
  border: none;
  background: transparent;
  color: #475569;
  font: inherit;
  font-size: 11.5px;
  font-weight: 600;
  padding: 5px 8px;
  border-radius: 6px;
  cursor: pointer;
}
.co-subtab.active {
  background: #ffffff;
  color: #0b7a8c;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
}

/* Interactive BuyHatke Price History Chart */
.co-chart-card {
  background: #ffffff;
  border: 1px solid #dbe4ec;
  border-radius: 12px;
  padding: 12px;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05);
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.co-chart-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
.co-chart-title {
  font-size: 12.5px;
  font-weight: 700;
  color: #0f172a;
}
.co-range-pills {
  display: inline-flex;
  gap: 3px;
  background: #f1f5f9;
  padding: 2px;
  border-radius: 7px;
  border: 1px solid #e2e8f0;
}
.co-range-pill {
  border: none;
  background: transparent;
  color: #64748b;
  font: inherit;
  font-size: 10.5px;
  font-weight: 700;
  padding: 3px 7px;
  border-radius: 5px;
  cursor: pointer;
}
.co-range-pill.active {
  background: #0b7a8c;
  color: #ffffff;
}

.co-svg-box {
  position: relative;
  width: 100%;
  height: 150px;
}
.co-svg-box svg {
  display: block;
  width: 100%;
  height: 150px;
}
.co-chart-tooltip {
  position: absolute;
  top: 4px;
  background: #0f172a;
  color: #ffffff;
  font-size: 10.5px;
  font-weight: 600;
  padding: 5px 8px;
  border-radius: 7px;
  pointer-events: none;
  white-space: nowrap;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.35);
  z-index: 3;
}

.co-stats-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.co-stat-pill {
  border-radius: 8px;
  padding: 6px 8px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
}
.co-stat-pill.low { background: #ecfdf5; border-color: #a7f3d0; }
.co-stat-pill.high { background: #fff7ed; border-color: #fed7aa; }
.co-stat-pill span { font-size: 9.5px; font-weight: 700; color: #64748b; text-transform: uppercase; }
.co-stat-pill strong { font-size: 13px; font-weight: 800; color: #0f172a; }
.co-stat-pill.low strong { color: #047857; }
.co-stat-pill.high strong { color: #c2410c; }

/* Buy Now vs Wait Price Meter */
.co-meter-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 9px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.co-meter-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.co-meter-bar {
  position: relative;
  height: 8px;
  border-radius: 999px;
  background: linear-gradient(90deg, #f59e0b 0%, #38bdf8 50%, #10b981 100%);
}
.co-meter-thumb {
  position: absolute;
  top: 50%;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #0f172a;
  border: 2.5px solid #ffffff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
  transform: translate(-50%, -50%);
}
.co-meter-labels {
  display: flex;
  justify-content: space-between;
  font-size: 9.5px;
  font-weight: 700;
  color: #64748b;
}

.co-verdict-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
}
.co-verdict-badge.buy { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
.co-verdict-badge.fair { background: #e0f2fe; color: #075985; border: 1px solid #7dd3fc; }
.co-verdict-badge.wait { background: #fef3c7; color: #92400e; border: 1px solid #fcd34d; }
.co-muted { font-size: 11px; color: #475569; }

/* Store Comparison Cards */
.co-card {
  background: #ffffff;
  border: 1px solid #dbe4ec;
  border-radius: 11px;
  padding: 10px 11px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.04);
}
.co-card.best {
  background: #ecfdf5;
  border: 1.5px solid #10b981;
}
.co-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.co-badges {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}
.co-store-badge {
  font-size: 10.5px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #0f172a;
  border: 1px solid #dbe4ec;
}
.co-best-badge {
  font-size: 9.5px;
  font-weight: 800;
  padding: 2px 6px;
  border-radius: 999px;
  background: #059669;
  color: #ffffff;
  text-transform: uppercase;
}
.co-stock {
  font-size: 9.5px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 999px;
}
.co-stock.in { background: #dcfce7; color: #166534; }
.co-stock.out { background: #fee2e2; color: #991b1b; }
.co-price-line { display: flex; align-items: baseline; gap: 5px; }
.co-price { font-size: 16px; font-weight: 800; color: #0f172a; }
.co-card.best .co-price { color: #047857; }
.co-mrp { font-size: 11px; color: #64748b; text-decoration: line-through; }
.co-disc {
  font-size: 10px;
  font-weight: 700;
  color: #166534;
  background: #dcfce7;
  padding: 1px 5px;
  border-radius: 4px;
}
.co-med-name { font-size: 12.5px; font-weight: 650; color: #0f172a; }
.co-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11px;
  color: #475569;
}
.co-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 2px;
}
.co-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 9px;
  border-radius: 7px;
  font: inherit;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: none;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #0f172a;
}
.co-btn:hover { border-color: #0b7a8c; color: #0b7a8c; }
.co-btn.primary {
  background: #0b7a8c;
  border-color: #0b7a8c;
  color: #ffffff;
  margin-left: auto;
}
.co-btn.primary:hover { background: #096372; color: #ffffff; }
.co-btn.full { width: 100%; justify-content: center; margin-left: 0; padding: 8px 10px; font-size: 12px; }
.co-btn:disabled { opacity: 0.6; cursor: not-allowed; }

.co-alert-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 7px 8px;
  border-radius: 7px;
  background: #f8fafc;
  border: 1px solid #dbe4ec;
}
.co-alert-row { display: flex; align-items: center; gap: 6px; }
.co-alert-box input[type="number"] {
  width: 80px;
  padding: 4px 6px;
  border: 1px solid #cbd5e1;
  border-radius: 5px;
  font-size: 11.5px;
}
.co-refill-check {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: #334155;
  cursor: pointer;
}

/* Coupons & Cart */
.co-coupon-hero {
  background: #e6f4f6;
  border: 1px solid #99d5df;
  border-radius: 10px;
  padding: 11px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.co-coupon-card {
  background: #ffffff;
  border: 1px solid #dbe4ec;
  border-radius: 9px;
  padding: 9px 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.co-coupon-code {
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 12px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 5px;
  background: #f1f5f9;
  border: 1px dashed #0b7a8c;
  color: #0b7a8c;
}
.co-qty-row { display: inline-flex; align-items: center; gap: 5px; }
.co-qty-btn {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  font-weight: 700;
  cursor: pointer;
}
.co-opt-box {
  background: #ecfdf5;
  border: 1.5px solid #10b981;
  border-radius: 10px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.co-empty {
  text-align: center;
  padding: 18px 12px;
  color: #475569;
  background: #ffffff;
  border: 1px dashed #cbd5e1;
  border-radius: 10px;
}
.co-foot {
  padding: 8px 12px;
  border-top: 1px solid #e2e8f0;
  background: #ffffff;
  font-size: 10.5px;
  color: #64748b;
  flex-shrink: 0;
}
[hidden] { display: none !important; }
`;

  function cleanTitle(raw) {
    return String(raw || "")
      .replace(/\|.*$/g, "")
      .replace(/\b(?:Buy|Order)\b/gi, "")
      .replace(/\b(?:Online|Price|Uses|Side Effects|Composition|Substitutes).*$/i, "")
      .replace(/-\s*(?:PharmEasy|Tata 1mg|1mg|Netmeds|Apollo Pharmacy|Truemeds).*$/i, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function extractSearchParamFromLocation() {
    try {
      const sp = new URLSearchParams(location.search);
      for (const k of ["q", "name", "search", "query", "term", "keyword"]) {
        const v = sp.get(k);
        if (v && v.trim().length >= 2) return v.trim();
      }
      const m = /\/search\/([^/?#]+)/i.exec(location.pathname);
      if (m) return decodeURIComponent(m[1]).replace(/[-+]+/g, " ").trim();
    } catch (e) {}
    return "";
  }

  function detectPageContext() {
    const host = location.hostname;
    const path = location.pathname.toLowerCase();
    const storeId = CartAssistant.detectStoreFromHost(host);
    const storeNames = {
      "1mg": "Tata 1mg",
      pharmeasy: "PharmEasy",
      netmeds: "Netmeds",
      apollo: "Apollo Pharmacy",
      truemeds: "Truemeds"
    };
    const currentSite = storeNames[storeId] || "this pharmacy";

    if (CartAssistant.isCartOrCheckoutUrl(path)) {
      return { pageType: "cart", storeId, currentSite, medicineName: "", searchQuery: "", composition: "", pagePrice: null, pageMrp: null };
    }

    const isProductUrl = /\/(?:drugs|otc|online-medicine-order|health-care\/products|product|prescriptions|medicine|medicines)\/[^/]+/i.test(path);
    const isSearchOrHomeUrl = path === "/" || path === "" || /\/search\b|\/categories\b|\/all-medicines\b/i.test(path);

    const productSelectors = [
      'h1[class*="DrugHeader__title"]',
      'h1[class*="ProductTitle"]',
      'h1[class*="MedicineOverviewSection"]',
      'h1[class*="ProductCard"]',
      ".product-detail h1"
    ];
    let rawTitle = "";
    let matchedSpecificHeading = false;

    for (const sel of productSelectors) {
      const el = document.querySelector(sel);
      if (el && el.textContent && el.textContent.trim().length > 2) {
        rawTitle = el.textContent.trim();
        matchedSpecificHeading = true;
        break;
      }
    }

    if (!rawTitle && isProductUrl) {
      const h1 = document.querySelector("main h1, h1");
      if (h1 && h1.textContent && h1.textContent.trim().length > 2) {
        rawTitle = h1.textContent.trim();
      } else {
        const og = document.querySelector('meta[property="og:title"]');
        rawTitle = (og && og.content) || document.title || "";
      }
    }

    const medicineName = cleanTitle(rawTitle);
    const isGenericHeading = /^(?:home|search|medicines|online pharmacy|my cart|cart|checkout|categories)$/i.test(medicineName);

    if ((!isProductUrl && !matchedSpecificHeading) || isSearchOrHomeUrl || !medicineName || medicineName.length < 3 || isGenericHeading) {
      return {
        pageType: "browse",
        storeId,
        currentSite,
        medicineName: "",
        searchQuery: extractSearchParamFromLocation(),
        composition: "",
        pagePrice: null,
        pageMrp: null
      };
    }

    const saltEl = document.querySelector(
      '[class*="salt" i], [class*="composition" i], [class*="generic" i], [data-testid*="salt" i]'
    );
    let composition = saltEl ? saltEl.textContent.replace(/^(?:salt|composition)\s*[:\-]?\s*/i, "").trim() : "";
    if (!composition) {
      const metaDesc = document.querySelector('meta[name="description"]')?.content || "";
      const m = /(?:salt|composition|contains)\s*[:\-]?\s*([^.;]{3,80})/i.exec(metaDesc);
      if (m) composition = m[1].trim();
    }

    let pagePrice = null;
    let pageMrp = null;
    const priceEls = document.querySelectorAll('[class*="price" i], [class*="Price" i], [data-testid*="price" i]');
    for (const pel of priceEls) {
      const txt = pel.textContent || "";
      const m = /₹\s*(\d+(?:\.\d{1,2})?)/.exec(txt);
      if (m) {
        const val = parseFloat(m[1]);
        if (val > 0 && val < 50000) {
          if (/mrp/i.test(txt) && !pageMrp) pageMrp = val;
          else if (!pagePrice) pagePrice = val;
        }
      }
    }

    const searchQuery = medicineName.replace(/strip of \d+.*$/i, "").replace(/\d+\s*'s$/i, "").trim() || medicineName;
    return {
      pageType: "product",
      storeId,
      currentSite,
      medicineName,
      searchQuery,
      composition,
      pagePrice,
      pageMrp
    };
  }

  let gradCounter = 0;

  function buildInteractiveChart(rawPoints, currentPrice, currentMrp, activeRange = "ALL", onRangeChange, chartContext = {}) {
    const richPts = CartAssistant.ensureRichPriceHistory(rawPoints, {
      ...chartContext,
      currentPrice,
      mrp: currentMrp
    });
    const filteredPts = CartAssistant.filterHistoryByRange(richPts, activeRange);
    const buySignal = CartAssistant.computeBuyVsWait(richPts, currentPrice, currentMrp);
    const data = CartAssistant.buildSparklineData(filteredPts, 360, 150);

    const card = h("div", null, "co-chart-card");
    const top = h("div", null, "co-chart-top");
    top.append(h("span", "Price History & Trend", "co-chart-title"));

    const rangeWrap = h("div", null, "co-range-pills");
    ["7D", "30D", "6M", "ALL"].forEach(r => {
      const btn = h("button", r, "co-range-pill" + (activeRange === r ? " active" : ""));
      btn.type = "button";
      btn.addEventListener("click", () => {
        if (typeof onRangeChange === "function") onRangeChange(r);
      });
      rangeWrap.append(btn);
    });
    top.append(rangeWrap);
    card.append(top);

    if (data && data.count > 0) {
      const gradId = `co-grad-${++gradCounter}`;
      const svgBox = h("div", null, "co-svg-box");
      const ns = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(ns, "svg");
      svg.setAttribute("viewBox", `0 0 ${data.width} ${data.height}`);
      svg.setAttribute("preserveAspectRatio", "none");

      const defs = document.createElementNS(ns, "defs");
      const grad = document.createElementNS(ns, "linearGradient");
      grad.setAttribute("id", gradId);
      grad.setAttribute("x1", "0");
      grad.setAttribute("y1", "0");
      grad.setAttribute("x2", "0");
      grad.setAttribute("y2", "1");
      const s1 = document.createElementNS(ns, "stop");
      s1.setAttribute("offset", "0%");
      s1.setAttribute("stop-color", "#0b7a8c");
      s1.setAttribute("stop-opacity", "0.32");
      const s2 = document.createElementNS(ns, "stop");
      s2.setAttribute("offset", "100%");
      s2.setAttribute("stop-color", "#0b7a8c");
      s2.setAttribute("stop-opacity", "0.02");
      grad.append(s1, s2);
      defs.append(grad);
      svg.append(defs);

      // Dashed horizontal price gridlines + labels
      (data.gridLines || []).forEach(g => {
        const line = document.createElementNS(ns, "line");
        line.setAttribute("x1", String(data.padLeft));
        line.setAttribute("x2", String(data.width - data.padRight));
        line.setAttribute("y1", String(g.y));
        line.setAttribute("y2", String(g.y));
        line.setAttribute("stroke", "#e2e8f0");
        line.setAttribute("stroke-dasharray", "4 3");
        svg.append(line);

        const lbl = document.createElementNS(ns, "text");
        lbl.setAttribute("x", String(data.padLeft - 4));
        lbl.setAttribute("y", String(g.y + 3));
        lbl.setAttribute("text-anchor", "end");
        lbl.setAttribute("font-size", "9.5");
        lbl.setAttribute("fill", "#64748b");
        lbl.textContent = `₹${Math.round(g.price)}`;
        svg.append(lbl);
      });

      if (data.areaPathD) {
        const area = document.createElementNS(ns, "path");
        area.setAttribute("d", data.areaPathD);
        area.setAttribute("fill", `url(#${gradId})`);
        svg.append(area);
      } else if (data.dots.length === 1) {
        const refLine = document.createElementNS(ns, "line");
        refLine.setAttribute("x1", String(data.padLeft));
        refLine.setAttribute("x2", String(data.width - data.padRight));
        refLine.setAttribute("y1", String(data.dots[0].y));
        refLine.setAttribute("y2", String(data.dots[0].y));
        refLine.setAttribute("stroke", "#0b7a8c");
        refLine.setAttribute("stroke-width", "2");
        refLine.setAttribute("stroke-dasharray", "5 4");
        svg.append(refLine);
      }

      if (data.smoothPathD && data.dots.length > 1) {
        const path = document.createElementNS(ns, "path");
        path.setAttribute("d", data.smoothPathD);
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", "#0b7a8c");
        path.setAttribute("stroke-width", "2.5");
        path.setAttribute("stroke-linecap", "round");
        svg.append(path);
      }

      data.dots.forEach((pt, idx) => {
        const dot = document.createElementNS(ns, "circle");
        dot.setAttribute("cx", String(pt.x));
        dot.setAttribute("cy", String(pt.y));
        dot.setAttribute("r", idx === data.dots.length - 1 ? "4" : "2.8");
        dot.setAttribute("fill", pt.price <= data.minPrice ? "#059669" : "#0b7a8c");
        dot.setAttribute("stroke", "#ffffff");
        dot.setAttribute("stroke-width", "1.4");
        svg.append(dot);
      });

      // X-axis date labels (e.g. Nov 12, Nov 24, Dec 07)
      (data.xAxisLabels || []).forEach(xl => {
        const txt = document.createElementNS(ns, "text");
        txt.setAttribute("x", String(xl.x));
        txt.setAttribute("y", String(data.height - 5));
        txt.setAttribute("text-anchor", xl.anchor || "middle");
        txt.setAttribute("font-size", "9.5");
        txt.setAttribute("font-weight", "600");
        txt.setAttribute("fill", "#64748b");
        txt.textContent = xl.label;
        svg.append(txt);
      });

      const crosshair = document.createElementNS(ns, "line");
      crosshair.setAttribute("y1", String(data.padY - 4));
      crosshair.setAttribute("y2", String(data.baselineY + 2));
      crosshair.setAttribute("stroke", "#0f172a");
      crosshair.setAttribute("stroke-width", "1.2");
      crosshair.setAttribute("stroke-dasharray", "3 2");
      crosshair.setAttribute("visibility", "hidden");

      const activeRing = document.createElementNS(ns, "circle");
      activeRing.setAttribute("r", "6");
      activeRing.setAttribute("fill", "#0b7a8c");
      activeRing.setAttribute("stroke", "#ffffff");
      activeRing.setAttribute("stroke-width", "2");
      activeRing.setAttribute("visibility", "hidden");

      const tooltip = h("div", null, "co-chart-tooltip");
      tooltip.hidden = true;

      const overlay = document.createElementNS(ns, "rect");
      overlay.setAttribute("x", "0");
      overlay.setAttribute("y", "0");
      overlay.setAttribute("width", String(data.width));
      overlay.setAttribute("height", String(data.height));
      overlay.setAttribute("fill", "transparent");
      overlay.style.cursor = "crosshair";

      overlay.addEventListener("mousemove", e => {
        const rect = svg.getBoundingClientRect();
        if (!rect.width) return;
        const svgX = ((e.clientX - rect.left) / rect.width) * data.width;
        let nearest = data.dots[0];
        let bestDist = Infinity;
        for (const pt of data.dots) {
          const dist = Math.abs(pt.x - svgX);
          if (dist < bestDist) {
            bestDist = dist;
            nearest = pt;
          }
        }
        crosshair.setAttribute("x1", String(nearest.x));
        crosshair.setAttribute("x2", String(nearest.x));
        crosshair.setAttribute("visibility", "visible");
        activeRing.setAttribute("cx", String(nearest.x));
        activeRing.setAttribute("cy", String(nearest.y));
        activeRing.setAttribute("visibility", "visible");

        tooltip.textContent = `${nearest.dateTimeLabel || nearest.dateLabel} • ${nearest.store} • ₹${nearest.price}`;
        tooltip.hidden = false;
        const pct = (nearest.x / data.width) * 100;
        tooltip.style.left = pct > 55 ? "auto" : `${Math.max(4, pct - 8)}%`;
        tooltip.style.right = pct > 55 ? `${Math.max(4, 100 - pct - 4)}%` : "auto";
      });

      overlay.addEventListener("mouseleave", () => {
        crosshair.setAttribute("visibility", "hidden");
        activeRing.setAttribute("visibility", "hidden");
        tooltip.hidden = true;
      });

      svg.append(crosshair, activeRing, overlay);
      svgBox.append(svg, tooltip);
      card.append(svgBox);

      const statsRow = h("div", null, "co-stats-row");
      const mkStat = (lbl, val, cls) => {
        const s = h("div", null, `co-stat-pill ${cls || ""}`);
        s.append(h("span", lbl), h("strong", `₹${val}`));
        return s;
      };
      statsRow.append(
        mkStat("Lowest", data.minPrice, "low"),
        mkStat("Average", data.avgPrice, ""),
        mkStat("Highest", data.maxPrice, "high")
      );
      card.append(statsRow);
    } else {
      card.append(h("div", `No snapshots recorded in the ${activeRange} window yet. Try switching to ALL.`, "co-empty"));
    }

    // Buy Now vs Wait Price Meter bar
    const meterBox = h("div", null, "co-meter-box");
    const meterHead = h("div", null, "co-meter-head");
    meterHead.append(
      h("strong", "Buy Now vs. Wait Meter", "co-muted"),
      h("span", `${buySignal.label} • ${buySignal.score}/100`, `co-verdict-badge ${buySignal.tone}`)
    );
    const bar = h("div", null, "co-meter-bar");
    const thumb = h("div", null, "co-meter-thumb");
    thumb.style.left = `${Math.max(4, Math.min(96, buySignal.score))}%`;
    bar.append(thumb);
    const labels = h("div", null, "co-meter-labels");
    labels.append(h("span", "Wait"), h("span", "Fair Price"), h("span", "Buy Now"));
    meterBox.append(meterHead, bar, labels, h("div", buySignal.reason, "co-muted"));
    card.append(meterBox);

    return card;
  }

  // --- Mount Universal Shadow DOM Host with Inline <style> ---
  const host = document.createElement("div");
  host.id = "cartoptima-floating-root";
  const shadow = host.attachShadow({ mode: "open" });

  const styleEl = document.createElement("style");
  styleEl.textContent = SHADOW_CSS;
  shadow.appendChild(styleEl);

  // Middle-Right Docked Vertical BuyHatke Tab
  const vtab = h("div", null, "co-vtab");
  vtab.setAttribute("role", "button");
  vtab.tabIndex = 0;

  const vtabIcon = h("div", null, "co-vtab-icon");
  vtabIcon.append(
    makeBrandLogoSvg(28, "vtab"),
    h("span", null, "co-vtab-dot")
  );
  const vtabBadge = h("span", "CartOptima", "co-vtab-badge");
  const vtabHint = h("span", "Open →", "co-vtab-hover-hint");
  const vtabClose = h("button", "×", "co-vtab-close");
  vtabClose.title = "Hide widget on this page";
  vtab.append(vtabClose, vtabIcon, vtabBadge, vtabHint);

  // Full-Height 400px Modern Right Sidebar
  const sidebar = h("aside", null, "co-sidebar");
  const stickyTop = h("div", null, "co-sticky-top");

  const head = h("div", null, "co-head");
  const brand = h("div", null, "co-brand");
  const brandMark = h("div", null, "co-brand-mark");
  brandMark.append(makeBrandLogoSvg(32, "head"));
  const brandText = h("div", null, "co-brand-text");
  const brandRow = h("div", null, "co-brand-row");
  brandRow.append(h("strong", "CartOptima"), h("span", "v4.1", "co-ver-pill"));
  brandText.append(brandRow, h("span", "Medicine price & savings assistant"));
  brand.append(brandMark, brandText);

  const headBtns = h("div", null, "co-head-btns");
  const collapseBtn = h("button", "›", "co-icon-btn");
  collapseBtn.title = "Collapse to edge tab";
  const closeBtn = h("button", "×", "co-icon-btn");
  closeBtn.title = "Close for this page";
  headBtns.append(collapseBtn, closeBtn);
  head.append(brand, headBtns);

  const searchForm = h("form", null, "co-search-wrap");
  const searchInput = document.createElement("input");
  searchInput.type = "text";
  searchInput.className = "co-search-input";
  searchInput.placeholder = "Search medicine, salt or strength…";
  const searchBtn = h("button", "Compare", "co-search-btn");
  searchBtn.type = "submit";
  searchForm.append(searchInput, searchBtn);

  const summaryBanner = h("div", null, "co-summary-banner");

  // 4 Icon + Label Tabs: Compare, Price Graph, Coupons, Cart
  const nav4 = h("nav", null, "co-nav-4");
  const mkNavBtn = (id, label, paths) => {
    const b = h("button", null, "co-nav-btn" + (id === "compare" ? " active" : ""));
    b.type = "button";
    b.dataset.tab = id;
    b.append(makeSvgIcon(paths, 15), h("span", label));
    return b;
  };
  const tabCompare = mkNavBtn("compare", "Compare", ["M3 6h18", "M3 12h18", "M3 18h18"]);
  const tabGraph = mkNavBtn("graph", "Price Graph", ["M3 3v18h18", "m19 9-5 5-4-4-3 3"]);
  const tabCoupons = mkNavBtn("coupons", "Coupons", ["M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z", "M7 7h.01"]);
  const tabCart = mkNavBtn("cart", "Cart", ["M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z", "M3 6h18", "M16 10a4 4 0 0 1-8 0"]);
  nav4.append(tabCompare, tabGraph, tabCoupons, tabCart);

  stickyTop.append(head, searchForm, summaryBanner, nav4);

  const body = h("div", null, "co-body");
  const foot = h("div", "Price info only, not medical advice. Verify composition & pack size before buying.", "co-foot");

  sidebar.append(stickyTop, body, foot);
  shadow.append(vtab, sidebar);
  document.documentElement.appendChild(host);

  let state = {
    context: detectPageContext(),
    activeQuery: "",
    activeTab: "compare", // "compare" | "graph" | "coupons" | "cart"
    matchSubMode: "exact", // "exact" | "alt"
    chartRange: "ALL",
    lastSearchRes: null,
    historyMap: {},
    cartItems: [],
    couponTesting: false,
    couponAbort: false,
    couponStatus: "",
    couponResults: [],
    lastHref: location.href,
    dismissedForUrl: null,
    isOpen: false
  };

  function openSidebar(tabOverride) {
    state.isOpen = true;
    sidebar.classList.add("open");
    vtab.hidden = true;
    if (tabOverride) setActiveTab(tabOverride);
    else renderBody();
  }

  function closeSidebarToTab() {
    state.isOpen = false;
    sidebar.classList.remove("open");
    if (state.dismissedForUrl !== location.href) vtab.hidden = false;
  }

  function dismissForPage(e) {
    if (e) e.stopPropagation();
    state.dismissedForUrl = location.href;
    state.isOpen = false;
    sidebar.classList.remove("open");
    vtab.hidden = true;
  }

  vtab.addEventListener("click", e => {
    if (e.target === vtabClose) return;
    if (state.context.pageType === "cart") openSidebar("coupons");
    else openSidebar();
  });
  vtabClose.addEventListener("click", dismissForPage);
  collapseBtn.addEventListener("click", closeSidebarToTab);
  closeBtn.addEventListener("click", dismissForPage);

  function setActiveTab(tabName) {
    state.activeTab = tabName;
    [tabCompare, tabGraph, tabCoupons, tabCart].forEach(b => {
      b.classList.toggle("active", b.dataset.tab === tabName);
    });
    renderBody();
  }

  [tabCompare, tabGraph, tabCoupons, tabCart].forEach(b => {
    b.addEventListener("click", () => setActiveTab(b.dataset.tab));
  });

  function updateSummaryBanner(best) {
    summaryBanner.replaceChildren();
    summaryBanner.classList.remove("savings");
    const left = h("div", null, "co-sum-left");

    if (state.context.pageType === "cart" && state.activeTab === "coupons") {
      left.append(h("div", `${state.context.currentSite} Cart & Checkout`, "co-sum-title"));
      const coupons = CartAssistant.getCouponsForStore(state.context.storeId);
      left.append(h("div", `${coupons.length} curated promo code(s) ready to test`, "co-sum-salt"));
      summaryBanner.append(left);
      return;
    }

    const titleText = state.context.medicineName || state.activeQuery || `Browsing ${state.context.currentSite}`;
    left.append(h("div", titleText, "co-sum-title"));
    if (state.context.composition) left.append(h("div", state.context.composition, "co-sum-salt"));
    else if (best) left.append(h("div", `Best seen: ₹${best.price} on ${best.store}`, "co-sum-salt"));
    summaryBanner.append(left);

    if (best && state.context.pagePrice && state.context.pagePrice > best.price) {
      const diff = +(state.context.pagePrice - best.price).toFixed(2);
      if (diff >= 1) {
        summaryBanner.classList.add("savings");
        summaryBanner.append(h("span", `Save ₹${diff}`, "co-sum-pill"));
      }
    } else if (best) {
      summaryBanner.append(h("span", `₹${best.price}`, "co-sum-pill"));
    }
  }

  async function refreshCartFromBg() {
    try {
      const res = await chrome.runtime.sendMessage({ type: "cartAction", action: "get" });
      if (res && Array.isArray(res.cart)) state.cartItems = res.cart;
    } catch (e) {}
  }

  async function runMedicineSearch(query) {
    const cleanQ = String(query || "").trim();
    if (!cleanQ) return;
    state.activeQuery = cleanQ;
    searchInput.value = cleanQ;
    vtab.classList.add("loading");
    vtab.classList.remove("has-savings", "has-coupon");

    if (state.activeTab === "coupons") setActiveTab("compare");
    else renderBody();

    try {
      const [searchRes, alertState, cartRes] = await Promise.all([
        chrome.runtime.sendMessage({ type: "search", query: cleanQ, demo: false }),
        chrome.runtime.sendMessage({ type: "getAlertsAndHistory" }),
        chrome.runtime.sendMessage({ type: "cartAction", action: "get" })
      ]);
      state.lastSearchRes = searchRes;
      state.historyMap = (alertState && alertState.priceHistory) || {};
      if (cartRes && Array.isArray(cartRes.cart)) state.cartItems = cartRes.cart;
      vtab.classList.remove("loading");

      const ranked = Engine.rank(cleanQ, (searchRes && searchRes.items) || []);
      const pool = Engine.sortRows((ranked.match.length ? ranked.match : ranked.verify).filter(r => r.inStock !== false), "price");
      const best = pool[0] || null;

      if (best) {
        const diff = state.context.pagePrice && state.context.pagePrice > best.price
          ? +(state.context.pagePrice - best.price).toFixed(2)
          : null;
        if (diff && diff >= 1) {
          vtab.classList.add("has-savings");
          vtabBadge.textContent = `Save ₹${diff}`;
          vtabHint.textContent = `On ${best.store} →`;
        } else {
          vtabBadge.textContent = `Best ₹${best.price}`;
          vtabHint.textContent = `${best.store} →`;
        }
      } else {
        vtabBadge.textContent = "Compare";
        vtabHint.textContent = "Open →";
      }

      updateSummaryBanner(best);
      renderBody();
    } catch (e) {
      vtab.classList.remove("loading");
      body.replaceChildren(h("div", "Could not fetch comparison prices right now.", "co-empty"));
    }
  }

  searchForm.addEventListener("submit", e => {
    e.preventDefault();
    const val = searchInput.value.trim();
    if (!val) return;
    if (!state.isOpen) openSidebar("compare");
    runMedicineSearch(val);
  });

  // --- Automated DOM Coupon Finder & Tester ---
  function setNativeInputValue(input, value) {
    const proto = input.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) setter.call(input, value);
    else input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function findCouponInputAndButton() {
    const inputSelectors = [
      'input[placeholder*="coupon" i]',
      'input[placeholder*="promo" i]',
      'input[placeholder*="voucher" i]',
      'input[name*="coupon" i]',
      'input[id*="coupon" i]',
      'input[data-testid*="coupon" i]'
    ];
    for (const sel of inputSelectors) {
      const candidates = Array.from(document.querySelectorAll(sel));
      for (const inp of candidates) {
        if (inp.offsetParent === null) continue;
        const container = inp.closest("form, div, section") || inp.parentElement;
        const btns = container ? Array.from(container.querySelectorAll("button, [role='button']")) : [];
        const applyBtn = btns.find(b => /apply|submit|redeem|check/i.test(b.textContent || "")) || btns[0] || null;
        return { input: inp, applyBtn, container };
      }
    }
    return null;
  }

  function tryRevealCouponInput() {
    const triggers = Array.from(document.querySelectorAll("button, a, div[role='button'], span[role='button']"));
    const match = triggers.find(el => {
      if (el.offsetParent === null) return false;
      const t = (el.textContent || "").trim();
      return /^(?:apply\s+coupon|have\s+a\s+promo|enter\s+coupon|view\s+coupons|apply\s+promo)/i.test(t);
    });
    if (match) match.click();
  }

  function findRemoveCouponButton() {
    const btns = Array.from(document.querySelectorAll("button, a, [role='button']"));
    return btns.find(b => {
      if (b.offsetParent === null) return false;
      const t = (b.textContent || "").trim();
      const cls = (b.className || "").toString().toLowerCase();
      return (/^remove$/i.test(t) || /remove\s*coupon/i.test(t)) && (cls.includes("coupon") || cls.includes("promo") || b.closest('[class*="coupon" i], [class*="promo" i]'));
    }) || null;
  }

  function readPayableAndSavedFromDom() {
    let payableTotal = null;
    let couponDiscount = 0;

    const totalEls = document.querySelectorAll('[class*="total" i], [class*="payable" i], [class*="amount" i], [data-testid*="total" i]');
    for (const el of totalEls) {
      const txt = (el.textContent || "").replace(/,/g, "");
      if (!/to\s*pay|payable|total\s*amount|grand\s*total|order\s*total/i.test(txt)) continue;
      const matches = [...txt.matchAll(/₹\s*(\d+(?:\.\d{1,2})?)/g)];
      if (matches.length) {
        const val = parseFloat(matches[matches.length - 1][1]);
        if (val > 0 && val < 200000) {
          payableTotal = val;
          break;
        }
      }
    }

    const discEls = document.querySelectorAll('[class*="coupon" i], [class*="discount" i], [class*="saving" i]');
    for (const el of discEls) {
      const txt = (el.textContent || "").replace(/,/g, "");
      const m = /(?:saved|discount|off|coupon)\s*[:-]?\s*-?\s*₹\s*(\d+(?:\.\d{1,2})?)/i.exec(txt) ||
        /-₹\s*(\d+(?:\.\d{1,2})?)/.exec(txt);
      if (m) {
        const d = parseFloat(m[1]);
        if (d > couponDiscount && d < 50000) couponDiscount = d;
      }
    }
    return { payableTotal, couponDiscount };
  }

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  async function runAutoCouponTest() {
    const storeId = state.context.storeId;
    const coupons = CartAssistant.getCouponsForStore(storeId);
    if (!coupons.length || state.couponTesting) return;

    state.couponTesting = true;
    state.couponAbort = false;
    state.couponResults = [];
    state.couponStatus = `Looking for coupon input on ${state.context.currentSite}…`;
    renderBody();

    let found = findCouponInputAndButton();
    if (!found) {
      tryRevealCouponInput();
      await sleep(450);
      found = findCouponInputAndButton();
    }

    if (!found || !found.input || !found.applyBtn) {
      state.couponTesting = false;
      state.couponStatus = `Could not auto-locate an open coupon field on this checkout view. Click "Copy" on any code below to apply manually.`;
      renderBody();
      return;
    }

    const baseline = readPayableAndSavedFromDom();
    const results = [];

    for (let i = 0; i < coupons.length; i++) {
      if (state.couponAbort) break;
      const c = coupons[i];
      state.couponStatus = `Testing ${c.code} (${i + 1}/${coupons.length})…`;
      renderBody();

      const existingRm = findRemoveCouponButton();
      if (existingRm) {
        existingRm.click();
        await sleep(500);
      }

      found = findCouponInputAndButton();
      if (!found || !found.input) break;

      found.input.focus();
      setNativeInputValue(found.input, c.code);
      if (found.applyBtn) found.applyBtn.click();
      else if (found.input.form) found.input.form.requestSubmit();

      await sleep(950);
      const after = readPayableAndSavedFromDom();
      const computedDrop = (baseline.payableTotal && after.payableTotal && baseline.payableTotal > after.payableTotal)
        ? +(baseline.payableTotal - after.payableTotal).toFixed(2)
        : 0;
      const discount = Math.max(computedDrop, after.couponDiscount || 0);
      const applied = discount > 0 || Boolean(findRemoveCouponButton());

      results.push({ code: c.code, applied, discount, payableTotal: after.payableTotal });
      state.couponResults = [...results];
      renderBody();
    }

    const winner = CartAssistant.pickBestCouponResult(results);
    if (winner && winner.applied) {
      const rmBtn = findRemoveCouponButton();
      if (rmBtn) {
        rmBtn.click();
        await sleep(450);
      }
      const refound = findCouponInputAndButton();
      if (refound && refound.input) {
        setNativeInputValue(refound.input, winner.code);
        if (refound.applyBtn) refound.applyBtn.click();
      }
      state.couponStatus = `Applied best coupon ${winner.code}${winner.discount > 0 ? ` (Saved ₹${winner.discount})` : ""}!`;
    } else {
      state.couponStatus = `Tested ${results.length} code(s) — none yielded an additional instant discount.`;
    }

    state.couponTesting = false;
    renderBody();
  }

  function renderCompareTab() {
    const subtabs = h("div", null, "co-subtabs");
    const exactB = h("button", "Exact Brand Match", "co-subtab" + (state.matchSubMode === "exact" ? " active" : ""));
    const altB = h("button", "Cheaper Generic Salts", "co-subtab" + (state.matchSubMode === "alt" ? " active" : ""));
    exactB.type = "button";
    altB.type = "button";
    exactB.addEventListener("click", () => { state.matchSubMode = "exact"; renderBody(); });
    altB.addEventListener("click", () => { state.matchSubMode = "alt"; renderBody(); });
    subtabs.append(exactB, altB);
    body.append(subtabs);

    const query = state.activeQuery || state.context.searchQuery;
    if (!query) {
      body.append(h("div", "Search any medicine above (e.g. Dolo 650, Paracetamol 500 mg) to compare live pharmacy prices.", "co-empty"));
      return;
    }

    if (!state.lastSearchRes) {
      body.append(h("div", `Checking live prices across 5 pharmacies for "${query}"…`, "co-empty"));
      return;
    }

    const items = state.lastSearchRes.items || [];
    const ranked = state.matchSubMode === "alt"
      ? Engine.rankAlternatives(query, items, { composition: state.context.composition })
      : Engine.rank(query, items);

    const pool = ranked.match.length ? ranked.match : ranked.verify;
    const rows = Engine.sortRows(pool, "price");

    if (!rows.length) {
      const msg = state.matchSubMode === "alt"
        ? "No cheaper generic alternatives with matching salt/strength were found."
        : "No comparable listings found across pharmacies for this query.";
      body.append(h("div", msg, "co-empty"));
      return;
    }

    const trackKey = CartAssistant.buildTrackKey(query);
    const rawPts = state.historyMap[trackKey] || [];
    const bestRow = rows.find(r => r.inStock !== false) || rows[0];
    const pts = CartAssistant.ensureRichPriceHistory(rawPts, {
      query,
      medicineName: state.context.medicineName,
      currentPrice: bestRow ? bestRow.price : null,
      mrp: bestRow ? bestRow.mrp : null,
      store: bestRow ? bestRow.store : state.context.currentSite
    });

    let bestAssigned = false;
    rows.slice(0, 12).forEach(row => {
      const isBest = !bestAssigned && row.inStock !== false;
      if (isBest) bestAssigned = true;

      const buyWait = CartAssistant.computeBuyVsWait(pts, row.price, row.mrp);
      const card = h("article", null, "co-card" + (isBest ? " best" : ""));
      const top = h("div", null, "co-card-top");
      const badges = h("div", null, "co-badges");
      badges.append(h("span", row.store, "co-store-badge"));
      if (isBest) badges.append(h("span", "Best Price", "co-best-badge"));
      badges.append(h("span", row.inStock !== false ? "In Stock" : "Out of Stock", "co-stock " + (row.inStock !== false ? "in" : "out")));
      badges.append(h("span", `${buyWait.label} ${buyWait.score}`, `co-verdict-badge ${buyWait.tone}`));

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
      const alertRow = h("div", null, "co-alert-row");
      const targetInput = document.createElement("input");
      targetInput.type = "number";
      targetInput.step = "0.5";
      targetInput.min = "1";
      targetInput.value = String(Math.max(1, Math.floor(row.price * 0.9)));
      const saveAlertBtn = h("button", "Save Alert", "co-btn primary");
      alertRow.append(h("span", "Target ₹"), targetInput, saveAlertBtn);

      const refillLabel = h("label", null, "co-refill-check");
      const refillCheck = document.createElement("input");
      refillCheck.type = "checkbox";
      refillCheck.checked = true;
      refillLabel.append(refillCheck, h("span", "30-day monthly refill reminder"));
      alertBox.append(alertRow, refillLabel);
      card.append(alertBox);

      alertBtn.addEventListener("click", () => { alertBox.hidden = !alertBox.hidden; });
      saveAlertBtn.addEventListener("click", async () => {
        const val = parseFloat(targetInput.value);
        if (!(val > 0) && !refillCheck.checked) return;
        saveAlertBtn.textContent = "Saving…";
        const resp = await chrome.runtime.sendMessage({
          type: "saveAlert",
          payload: {
            query,
            medicineName: row.medicineName || state.context.medicineName || query,
            targetPrice: val > 0 ? val : null,
            currentBestPrice: row.price,
            currentBestMrp: row.mrp || null,
            currentBestStore: row.store,
            currentBestUrl: row.url,
            refillReminder: refillCheck.checked
          }
        });
        if (resp && resp.priceHistory) state.historyMap = resp.priceHistory;
        saveAlertBtn.textContent = "Saved!";
        setTimeout(() => { alertBox.hidden = true; saveAlertBtn.textContent = "Save Alert"; }, 1100);
      });

      cartBtn.addEventListener("click", async () => {
        cartBtn.textContent = "Adding…";
        const resp = await chrome.runtime.sendMessage({
          type: "cartAction",
          action: "add",
          payload: {
            query,
            medicineName: row.medicineName || state.context.medicineName || query,
            composition: row.composition || state.context.composition || "",
            quantity: 1
          }
        });
        if (resp && Array.isArray(resp.cart)) state.cartItems = resp.cart;
        cartBtn.textContent = "Added ✓";
        setTimeout(() => { cartBtn.textContent = "+ Cart"; }, 1200);
      });

      body.append(card);
    });
  }

  function renderGraphTab() {
    const query = state.activeQuery || state.context.searchQuery;
    if (!query) {
      body.append(h("div", "Search or open a medicine page to view its interactive price history and Buy vs. Wait meter.", "co-empty"));
      return;
    }

    const key = CartAssistant.buildTrackKey(query);
    const pts = state.historyMap[key] || [];
    let bestPrice = state.context.pagePrice || null;
    let bestMrp = state.context.pageMrp || null;
    let bestStore = state.context.currentSite || "Tata 1mg";

    if (state.lastSearchRes) {
      const ranked = Engine.rank(query, state.lastSearchRes.items || []);
      const pool = Engine.sortRows((ranked.match.length ? ranked.match : ranked.verify).filter(r => r.inStock !== false), "price");
      if (pool[0]) {
        bestPrice = pool[0].price;
        bestMrp = pool[0].mrp || bestMrp;
        bestStore = pool[0].store || bestStore;
      }
    }

    if (!pts.length && !bestPrice) {
      body.append(h("div", `No price snapshots recorded yet for "${query}".`, "co-empty"));
      return;
    }

    const chart = buildInteractiveChart(pts, bestPrice, bestMrp, state.chartRange, nextRange => {
      state.chartRange = nextRange;
      renderBody();
    }, { query, medicineName: state.context.medicineName, store: bestStore });
    body.append(chart);
  }

  function renderCouponsTab() {
    const storeId = state.context.storeId;
    const coupons = CartAssistant.getCouponsForStore(storeId);

    const hero = h("div", null, "co-coupon-hero");
    hero.append(h("div", `${state.context.currentSite} Auto-Coupon Finder`, "co-chart-title"));
    hero.append(h("div", state.couponStatus || (coupons.length
      ? `${coupons.length} curated promo codes available. Auto-test them on checkout to keep the best savings.`
      : "Visit any supported pharmacy cart/checkout page to run auto-coupon tests."), "co-muted"));

    if (coupons.length) {
      const btnRow = h("div", null, "co-actions");
      const autoBtn = h("button", state.couponTesting ? "Testing Promo Codes…" : "Auto-Apply Best Coupon", "co-btn primary full");
      autoBtn.disabled = state.couponTesting;
      autoBtn.addEventListener("click", runAutoCouponTest);
      btnRow.append(autoBtn);
      if (state.couponTesting) {
        const stopBtn = h("button", "Stop", "co-btn");
        stopBtn.addEventListener("click", () => { state.couponAbort = true; });
        btnRow.append(stopBtn);
      }
      hero.append(btnRow);
    }
    body.append(hero);

    if (state.couponResults.length) {
      const winner = CartAssistant.pickBestCouponResult(state.couponResults);
      state.couponResults.forEach(r => {
        const row = h("div", null, "co-coupon-card");
        const left = h("div");
        left.append(
          h("span", r.code, "co-coupon-code"),
          h("span", r.applied
            ? ` • ${r.discount > 0 ? `Saved ₹${r.discount}` : "Applied"}${winner && winner.code === r.code ? " ★ Best" : ""}`
            : " • Not applicable", "co-muted")
        );
        row.append(left);
        body.append(row);
      });
    }

    coupons.forEach(c => {
      const row = h("div", null, "co-coupon-card");
      const info = h("div");
      const top = h("div", null, "co-badges");
      top.append(h("span", c.code, "co-coupon-code"), h("strong", c.title));
      info.append(top, h("div", c.description, "co-muted"));
      const copyBtn = h("button", "Copy", "co-btn");
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(c.code);
          copyBtn.textContent = "Copied ✓";
          setTimeout(() => { copyBtn.textContent = "Copy"; }, 1200);
        } catch (e) {}
      });
      row.append(info, copyBtn);
      body.append(row);
    });
  }

  async function renderCartTab() {
    if (!state.cartItems.length) await refreshCartFromBg();

    const addBar = h("form", null, "co-search-wrap");
    addBar.style.padding = "0";
    const addInp = document.createElement("input");
    addInp.type = "text";
    addInp.className = "co-search-input";
    addInp.placeholder = "Add medicine to Optima Cart…";
    const addBtn = h("button", "+ Add", "co-search-btn");
    addBtn.type = "submit";
    addBar.append(addInp, addBtn);
    addBar.addEventListener("submit", async e => {
      e.preventDefault();
      const val = addInp.value.trim();
      if (!val) return;
      const resp = await chrome.runtime.sendMessage({
        type: "cartAction",
        action: "add",
        payload: { query: val, medicineName: val, quantity: 1 }
      });
      if (resp && Array.isArray(resp.cart)) state.cartItems = resp.cart;
      renderBody();
    });
    body.append(addBar);

    if (!state.cartItems.length) {
      body.append(h("div", "Your Optima Cart is empty. Add 2+ medicines from Compare cards or above to optimize single-store vs split-cart totals.", "co-empty"));
      return;
    }

    state.cartItems.forEach(item => {
      const card = h("div", null, "co-card");
      const top = h("div", null, "co-card-top");
      const left = h("div");
      left.append(h("div", item.medicineName || item.query, "co-med-name"), h("div", `Query: ${item.query}`, "co-muted"));

      const qtyRow = h("div", null, "co-qty-row");
      const minus = h("button", "−", "co-qty-btn");
      const qtyTxt = h("span", String(item.quantity || 1));
      const plus = h("button", "+", "co-qty-btn");
      const rm = h("button", "×", "co-btn");

      minus.addEventListener("click", async () => {
        const res = await chrome.runtime.sendMessage({ type: "cartAction", action: "setQty", payload: { id: item.id, quantity: (item.quantity || 1) - 1 } });
        if (res && res.cart) { state.cartItems = res.cart; renderBody(); }
      });
      plus.addEventListener("click", async () => {
        const res = await chrome.runtime.sendMessage({ type: "cartAction", action: "setQty", payload: { id: item.id, quantity: (item.quantity || 1) + 1 } });
        if (res && res.cart) { state.cartItems = res.cart; renderBody(); }
      });
      rm.addEventListener("click", async () => {
        const res = await chrome.runtime.sendMessage({ type: "cartAction", action: "remove", payload: { id: item.id } });
        if (res && res.cart) { state.cartItems = res.cart; renderBody(); }
      });
      qtyRow.append(minus, qtyTxt, plus, rm);
      top.append(left, qtyRow);
      card.append(top);
      body.append(card);
    });

    const optSlot = h("div");
    const optBtn = h("button", "Optimize Cart (Single vs Split & Generics)", "co-btn primary full");
    optBtn.addEventListener("click", async () => {
      optBtn.disabled = true;
      optBtn.textContent = "Optimizing…";
      optSlot.replaceChildren(h("div", "Fetching live pharmacy prices…", "co-empty"));
      try {
        const listingsByKey = {};
        const altListingsByKey = {};
        const searches = await Promise.all(state.cartItems.map(ci =>
          chrome.runtime.sendMessage({ type: "search", query: ci.query, demo: false })
        ));
        state.cartItems.forEach((ci, i) => {
          const res = searches[i] || { items: [] };
          const r = Engine.rank(ci.query, res.items || []);
          listingsByKey[ci.id] = r.match.length ? r.match : r.verify;
          const ar = Engine.rankAlternatives(ci.query, res.items || [], { composition: ci.composition });
          altListingsByKey[ci.id] = ar.match.length ? ar.match : ar.verify;
        });
        const opt = CartAssistant.optimizeCart(state.cartItems, listingsByKey, {
          includeAlternatives: true,
          altListingsByKey
        });
        optSlot.replaceChildren();
        const box = h("div", null, "co-opt-box");
        box.append(h("strong", opt.strategy === "single" ? "Recommended: Single-Store Order" : "Recommended: Split Order"));
        box.append(h("div", opt.summary, "co-muted"));
        if (opt.bestSingleStore) box.append(h("div", `Single (${opt.bestSingleStore.store}): Net ₹${opt.bestSingleStore.netTotal}`));
        if (opt.splitOrder) box.append(h("div", `Split (${opt.splitOrder.storeCount} stores): Net ₹${opt.splitOrder.netTotal}`));
        if (opt.genericOption) box.append(h("strong", `Generic Salt Alt Total: ₹${opt.genericOption.netTotal} (saves ₹${opt.genericOption.savingsVsBrand})`));
        optSlot.append(box);
      } catch (e) {
        optSlot.replaceChildren(h("div", "Optimization failed.", "co-empty"));
      } finally {
        optBtn.disabled = false;
        optBtn.textContent = "Optimize Cart (Single vs Split & Generics)";
      }
    });
    body.append(optBtn, optSlot);
  }

  function renderBody() {
    body.replaceChildren();
    if (state.activeTab === "compare") renderCompareTab();
    else if (state.activeTab === "graph") renderGraphTab();
    else if (state.activeTab === "coupons") renderCouponsTab();
    else if (state.activeTab === "cart") renderCartTab();
  }

  function applyPageContext(ctx) {
    state.context = ctx;
    if (state.dismissedForUrl && state.dismissedForUrl !== location.href) {
      state.dismissedForUrl = null;
      if (!state.isOpen) vtab.hidden = false;
    }

    vtab.classList.remove("has-savings", "has-coupon", "loading");

    if (ctx.pageType === "cart") {
      const coupons = CartAssistant.getCouponsForStore(ctx.storeId);
      vtab.classList.add("has-coupon");
      vtabBadge.textContent = coupons.length ? `${coupons.length} Coupons` : "Coupons";
      vtabHint.textContent = "Auto-Apply →";
      updateSummaryBanner(null);
      setActiveTab("coupons");
      return;
    }

    if (ctx.pageType === "product" && ctx.searchQuery) {
      vtab.classList.add("loading");
      vtabBadge.textContent = "Checking…";
      vtabHint.textContent = "Compare →";
      state.activeQuery = ctx.searchQuery;
      searchInput.value = ctx.searchQuery;
      updateSummaryBanner(null);

      if (ctx.pagePrice > 0) {
        chrome.runtime.sendMessage({
          type: "recordPageSnapshot",
          payload: {
            query: ctx.searchQuery,
            medicineName: ctx.medicineName,
            minPrice: ctx.pagePrice,
            mrp: ctx.pageMrp || null,
            store: ctx.currentSite,
            url: location.href
          }
        }).catch(() => {});
      }

      runMedicineSearch(ctx.searchQuery);
      return;
    }

    // Homepage / search / browse page
    vtabBadge.textContent = "Search";
    vtabHint.textContent = "Compare →";
    updateSummaryBanner(null);
    if (ctx.searchQuery && ctx.searchQuery !== state.activeQuery) {
      searchInput.value = ctx.searchQuery;
      runMedicineSearch(ctx.searchQuery);
    } else {
      renderBody();
    }
  }

  // SPA Route Change Watcher
  let routeTimer = null;
  const scheduleRouteRecheck = (delayMs = 350) => {
    clearTimeout(routeTimer);
    routeTimer = setTimeout(() => {
      const nextCtx = detectPageContext();
      const changed =
        location.href !== state.lastHref ||
        nextCtx.pageType !== state.context.pageType ||
        nextCtx.searchQuery !== state.context.searchQuery;
      if (changed) {
        state.lastHref = location.href;
        applyPageContext(nextCtx);
      }
    }, delayMs);
  };

  window.addEventListener("popstate", () => scheduleRouteRecheck(200));
  window.addEventListener("hashchange", () => scheduleRouteRecheck(200));

  const domObserver = new MutationObserver(() => {
    if (location.href !== state.lastHref) scheduleRouteRecheck(250);
  });
  if (document.body) {
    domObserver.observe(document.body, { childList: true, subtree: true });
  }
  setInterval(() => {
    if (location.href !== state.lastHref) scheduleRouteRecheck(150);
  }, 900);

  refreshCartFromBg();
  applyPageContext(state.context);
})();
