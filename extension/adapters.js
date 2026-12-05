// Unified pharmacy adapters and schema normalization.
// Every adapter returns items conforming to:
// { platformId, store, title, medicineName, packSize, price, mrp, discountPct,
//   inStock, stockStatus, url, text, composition, marketer, synthetic }

function absUrl(u, base) {
  if (!u || typeof u !== "string") return null;
  try {
    return new URL(u, base).href;
  } catch (e) {
    return null;
  }
}

function walk(x, fn, d = 0) {
  if (d > 14 || x == null) return;
  if (Array.isArray(x)) {
    for (let i = 0; i < x.length; i++) walk(x[i], fn, d + 1);
    return;
  }
  if (typeof x === "object") {
    fn(x);
    const vals = Object.values(x);
    for (let i = 0; i < vals.length; i++) walk(vals[i], fn, d + 1);
  }
}

function parseNum(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : NaN;
  if (v == null) return NaN;
  const n = parseFloat(String(v).replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : NaN;
}

function parseDiscountPct(rawDiscount, price, mrp) {
  if (typeof rawDiscount === "number" && Number.isFinite(rawDiscount) && rawDiscount > 0) {
    return Math.round(rawDiscount);
  }
  if (typeof rawDiscount === "string") {
    const m = /(\d+(?:\.\d+)?)\s*%/.exec(rawDiscount);
    if (m) return Math.round(parseFloat(m[1]));
  }
  if (mrp > price && mrp > 0) {
    const pct = Math.round(((mrp - price) / mrp) * 100);
    return pct > 0 ? pct : null;
  }
  return null;
}

function extractPackFromTitle(title) {
  const s = String(title || "");
  let m = /-\s*([^-\[\]]+(?:tablets?|capsules?|ml|sachets?|vials?|drops?|strips?|pack|bottle|tube|box)[^\[\]]*)/i.exec(s);
  if (m) return m[1].replace(/\s+/g, " ").trim();
  m = /((?:strip|pack|bottle|box|packet|vial|tube)\s+of\s+\d+\s*(?:tablets?|capsules?|ml)?|\d+\s*(?:'s|’s)|\d+\s*(?:tablets?|capsules?|ml))\s*$/i.exec(s);
  return m ? m[1].trim() : null;
}

function normalizeItem(raw, defaults = {}) {
  const price = parseNum(raw.price);
  if (!(price > 0)) return null;

  const rawMrp = parseNum(raw.mrp);
  const mrp = rawMrp > price ? +rawMrp.toFixed(2) : null;
  const discountPct = parseDiscountPct(raw.discountPct, price, mrp);

  const rawTitle = String(raw.title || raw.medicineName || "").trim();
  if (!rawTitle) return null;

  const soldOutInTitle = /\[sold out\]/i.test(rawTitle);
  const inStock = raw.inStock !== undefined ? Boolean(raw.inStock) && !soldOutInTitle : !soldOutInTitle;
  const cleanTitle = rawTitle.replace(/\s*\[sold out\]\s*/gi, "").trim();
  const title = inStock ? cleanTitle : `${cleanTitle} [sold out]`;
  const medicineName = String(raw.medicineName || cleanTitle).replace(/\s*\[sold out\]\s*/gi, "").trim();
  const packSize = raw.packSize ? String(raw.packSize).trim() : extractPackFromTitle(cleanTitle);

  const composition = String(raw.composition || "").trim();
  const marketer = String(raw.marketer || "").trim();
  const text = String(raw.text || [composition, marketer].filter(Boolean).join(" ")).trim();

  return {
    platformId: raw.platformId || defaults.platformId || "unknown",
    store: raw.store || defaults.store || "Unknown",
    title,
    medicineName,
    packSize: packSize || null,
    price: +price.toFixed(2),
    mrp,
    discountPct,
    inStock,
    stockStatus: inStock ? "In Stock" : "Out of Stock",
    url: raw.url || null,
    text,
    composition,
    marketer,
    synthetic: Boolean(raw.synthetic || defaults.synthetic)
  };
}

function dedupeItems(items, limit = 30) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    if (!item) continue;
    const key = `${item.platformId}|${item.title.toLowerCase()}|${item.price}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}

// Extract a top-level JSON object starting at the first '{' after marker.
function extractBalancedJson(text, marker) {
  const idx = text.indexOf(marker);
  if (idx < 0) return null;
  const start = text.indexOf("{", idx + marker.length);
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (esc) { esc = false; continue; }
    if (c === "\\" && inStr) { esc = true; continue; }
    if (c === "\"") { inStr = !inStr; continue; }
    if (!inStr) {
      if (c === "{") depth++;
      else if (c === "}" && --depth === 0) {
        try {
          return JSON.parse(text.slice(start, i + 1));
        } catch (e) {
          return null;
        }
      }
    }
  }
  return null;
}

const NAME_KEYS = ["name", "title", "productName", "product_name", "displayName", "skuName"];
const PRICE_KEYS = ["salePriceDecimal", "salePrice", "sellingPrice", "selling_price", "specialPrice", "special_price", "offerPrice", "discountedPrice", "discounted_price", "price"];
const MRP_KEYS = ["mrpDecimal", "mrp", "mrpPrice", "markedPrice", "actualPrice", "originalPrice"];
const URL_KEYS = ["url", "link", "slug", "path", "product_url", "urlKey", "pdpUrl"];
const PACK_KEYS = ["packSize", "pack_size", "packForm", "subtitleText", "unitSize", "label", "measurementUnit"];

const pick = (o, ks) => {
  for (const k of ks) {
    if (o[k] != null && o[k] !== "" && typeof o[k] !== "object") return o[k];
  }
};

function genericParse(base, meta = {}) {
  return (body, q) => {
    const found = [];
    const add = (o, rawPrice) => {
      const title = pick(o, NAME_KEYS);
      const price = parseNum(rawPrice);
      if (!title || !(price > 0)) return;
      const mrp = pick(o, MRP_KEYS);
      const rawUrl = pick(o, URL_KEYS) || "";
      const pack = pick(o, PACK_KEYS) || null;
      const comp = [o.composition, o.salt, o.generic_name, o.genericName].filter(v => typeof v === "string").join(" ");
      const marketer = [o.manufacturer, o.marketer, o.marketerName, o.brand].filter(v => typeof v === "string").join(" ");
      const text = [o.description, comp, marketer].filter(v => typeof v === "string").join(" ");
      const inStock = o.inStock !== false && o.isAvailable !== false && o.available !== false && o.sellable !== false && o.stockStatus !== "OUT_OF_STOCK";
      const normalized = normalizeItem({
        title: String(title),
        medicineName: String(title),
        packSize: pack ? String(pack) : null,
        price,
        mrp,
        discountPct: o.discountPercent ?? o.discountPercentage ?? o.discount,
        inStock,
        url: rawUrl ? absUrl(String(rawUrl), base) : null,
        text,
        composition: comp,
        marketer
      }, meta);
      if (normalized) found.push(normalized);
    };

    for (const m of body.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
      try {
        walk(JSON.parse(m[1]), o => {
          const off = [].concat(o.offers || [])[0];
          if (off) add(o, off.price ?? off.lowPrice);
        });
      } catch (e) {}
    }

    const nx = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i.exec(body);
    if (nx) {
      try {
        walk(JSON.parse(nx[1]), o => {
          const p = pick(o, PRICE_KEYS);
          if (p != null) add(o, p);
        });
      } catch (e) {}
    }

    return dedupeItems(found);
  };
}

// 1. Tata 1mg (JSON v4 search API)
function parse1mg(body, q) {
  let j;
  try { j = JSON.parse(body); } catch (e) { return []; }
  const list = j && j.data && j.data.search_results;
  if (!Array.isArray(list)) return [];
  const meta = { platformId: "1mg", store: "Tata 1mg" };
  return dedupeItems(list.filter(r => r && r.name).map(r => {
    const pr = r.prices || {}, mp = r.mix_panel_data || {};
    const price = parseNum(pr.discounted_price || pr.mrp || mp.mrp);
    const mrp = parseNum(pr.mrp || mp.mrp);
    const comp = Object.entries(r)
      .filter(([k, v]) => typeof v === "string" && /composition|salt|generic|content|ingredient/i.test(k))
      .map(([, v]) => v)
      .join(" ");
    const marketer = r.marketer_name || "";
    const link = r.url || r.slug || r.product_url || r.web_url || "";
    const fullName = r.label ? `${r.name} - ${r.label}` : r.name;
    return normalizeItem({
      title: fullName + (r.available === false ? " [sold out]" : ""),
      medicineName: r.name,
      packSize: r.label || null,
      price,
      mrp,
      discountPct: pr.discount,
      inStock: r.available !== false,
      url: link ? absUrl(link, "https://www.1mg.com") : "https://www.1mg.com/search/all?name=" + encodeURIComponent(q || ""),
      text: `${comp} ${marketer}`.trim(),
      composition: comp,
      marketer
    }, meta);
  }));
}

// 2. Netmeds (SSR HTML with window.__INITIAL_STATE__)
function parseNetmeds(body, q) {
  const meta = { platformId: "netmeds", store: "Netmeds" };
  const state = extractBalancedJson(body, "window.__INITIAL_STATE__");
  const list = state && state.productListingPage && state.productListingPage.productlists && state.productListingPage.productlists.items;

  if (Array.isArray(list) && list.length) {
    return dedupeItems(list.filter(it => it && it.name).map(it => {
      const attrs = it.attributes || {};
      const desc = String(attrs.description || "");
      const genericMatch = /genericName-([^;]+)/i.exec(desc);
      const marketerMatch = /marketerName-([^;]+)/i.exec(desc);
      const composition = genericMatch ? genericMatch[1].trim() : "";
      const marketer = marketerMatch ? marketerMatch[1].trim() : "";

      const priceObj = it.price || {};
      const price = parseNum(priceObj.effective?.min ?? priceObj.effective?.max ?? attrs.min_effective ?? attrs.max_effective);
      const mrp = parseNum(priceObj.marked?.min ?? priceObj.marked?.max ?? attrs.min_marked ?? attrs.max_marked);

      const sz = Array.isArray(attrs.sizes_with_price) && attrs.sizes_with_price[0] ? attrs.sizes_with_price[0].size : null;
      const packUnit = attrs.packsizeunit === "S" ? "tablets" : (attrs.packsizeunit || "");
      const packFromTitle = extractPackFromTitle(it.name);
      const packSize = packFromTitle || (sz ? `${sz}${packUnit ? " " + packUnit : ""}` : null);

      const sellableQty = attrs.sellable_quantity;
      const inStock = it.sellable !== false && (sellableQty == null || sellableQty > 0);
      const slug = it.slug ? `/product/${String(it.slug).replace(/^\/+/, "")}` : "";
      const url = slug ? absUrl(slug, "https://www.netmeds.com") : "https://www.netmeds.com/products?q=" + encodeURIComponent(q || "");
      const textParts = [composition ? `Composition: ${composition}` : "", marketer].filter(Boolean);

      return normalizeItem({
        title: it.name,
        medicineName: it.name,
        packSize,
        price,
        mrp,
        discountPct: it.discount,
        inStock,
        url,
        text: textParts.join(" "),
        composition,
        marketer
      }, meta);
    }));
  }

  return genericParse("https://www.netmeds.com", meta)(body, q);
}

// 3. PharmEasy (JSON API or __NEXT_DATA__.props.pageProps.productList / HTML fallback)
function parsePharmEasy(body, q) {
  const meta = { platformId: "pharmeasy", store: "PharmEasy" };
  const trimmed = String(body || "").trim();
  if (!trimmed) return [];

  const mapPeList = list => dedupeItems(list.filter(p => p && (p.name || p.productName)).map(p => {
    const name = p.name || p.productName;
    const slug = p.slug || p.url || "";
    const prefix = p.productType === 2 ? "/health-care/products/" : "/online-medicine-order/";
    const url = slug
      ? absUrl(slug.startsWith("http") || slug.startsWith("/") ? slug : `${prefix}${slug}`, "https://pharmeasy.in")
      : "https://pharmeasy.in/search/all?name=" + encodeURIComponent(q || "");
    const comp = p.moleculeName || p.composition || p.salt || "";
    const marketer = p.manufacturer || p.companyName || "";
    const availFlags = p.productAvailabilityFlags;
    const inStock = (availFlags ? availFlags.isAvailable !== false : true) &&
      p.isAvailable !== false && p.stockAvailable !== false && p.available !== false;
    const pack = p.subtitleText || p.measurementUnit || null;
    const title = pack && !name.toLowerCase().includes("strip") && !name.toLowerCase().includes("bottle") && !name.toLowerCase().includes("tablet")
      ? `${name} - ${pack}`
      : name;
    return normalizeItem({
      title,
      medicineName: name,
      packSize: pack,
      price: p.salePriceDecimal ?? p.salePrice ?? p.price,
      mrp: p.mrpDecimal ?? p.mrp,
      discountPct: p.discountPercent ?? p.discount,
      inStock,
      url,
      text: [comp ? `Composition: ${comp}` : "", marketer].filter(Boolean).join(" "),
      composition: comp,
      marketer
    }, meta);
  }));

  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const j = JSON.parse(trimmed);
      const list = j?.data?.products || j?.products || j?.productList || (Array.isArray(j) ? j : []);
      if (Array.isArray(list) && list.length) return mapPeList(list);
    } catch (e) {}
  }

  const nx = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i.exec(body);
  if (nx) {
    try {
      const d = JSON.parse(nx[1]);
      const pp = d?.props?.pageProps;
      const list = []
        .concat(Array.isArray(pp?.productList) ? pp.productList : [])
        .concat(Array.isArray(pp?.genericsProductList) ? pp.genericsProductList : []);
      if (list.length) return mapPeList(list);
    } catch (e) {}
  }

  const parsed = genericParse("https://pharmeasy.in", meta)(body, q);
  return parsed.map(it => ({
    ...it,
    url: it.url || "https://pharmeasy.in/search/all?name=" + encodeURIComponent(q || "")
  }));
}

// 4. Apollo Pharmacy (JSON API, Next.js App Router __next_f, or HTML/LD+JSON fallback)
function parseApollo(body, q) {
  const meta = { platformId: "apollo", store: "Apollo Pharmacy" };
  const trimmed = String(body || "").trim();
  if (!trimmed) return [];

  const mapApolloObj = o => {
    const name = o.name || o.productName;
    if (!name || typeof name !== "string") return null;
    const price = parseNum(o.specialPrice ?? o.discountedPrice ?? o.salePrice ?? o.price);
    const mrp = parseNum(o.mrp ?? o.price);
    if (!(price > 0)) return null;
    const key = o.urlKey || o.slug || o.url || "";
    const url = key
      ? absUrl(key.startsWith("http") || key.startsWith("/") ? key : `/otc/${key}`, "https://www.apollopharmacy.in")
      : "https://www.apollopharmacy.in/search-medicines/" + encodeURIComponent(q || "");
    const pack = o.unitSize || o.packSize || null;
    const comp = o.composition || o.saltInfo || o.genericName || "";
    const marketer = o.marketer || o.manufacturer || o.brand || "";
    const inStock = o.isInStock !== false && o.inStock !== false && o.status !== "not-sellOnline" && o.stockStatus !== "OOS";
    return normalizeItem({
      title: pack && !name.toLowerCase().includes(String(pack).toLowerCase()) ? `${name} - ${pack}` : name,
      medicineName: name,
      packSize: pack,
      price,
      mrp,
      discountPct: o.discountPercentage ?? o.discount,
      inStock,
      url,
      text: [comp ? `Composition: ${comp}` : "", marketer].filter(Boolean).join(" "),
      composition: comp,
      marketer
    }, meta);
  };

  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const j = JSON.parse(trimmed);
      const found = [];
      walk(j, o => {
        if (o && (o.sku || o.urlKey) && (o.specialPrice != null || o.price != null)) {
          const item = mapApolloObj(o);
          if (item) found.push(item);
        }
      });
      if (found.length) return dedupeItems(found);
    } catch (e) {}
  }

  // Scan Next.js App Router flight payloads if product objects were streamed inline
  const found = [];
  for (const m of body.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)) {
    const chunk = m[1];
    if (!/(?:specialPrice|urlKey|unitSize)/i.test(chunk)) continue;
    try {
      const unescaped = JSON.parse(`"${chunk.replace(/"/g, '\\"')}"`);
      const jsonMatch = unescaped.match(/\{[\s\S]*"(?:specialPrice|urlKey)"[\s\S]*\}/);
      if (jsonMatch) {
        walk(JSON.parse(jsonMatch[0]), o => {
          if (o && (o.sku || o.urlKey) && (o.specialPrice != null || o.price != null)) {
            const item = mapApolloObj(o);
            if (item) found.push(item);
          }
        });
      }
    } catch (e) {}
  }
  if (found.length) return dedupeItems(found);

  return genericParse("https://www.apollopharmacy.in", meta)(body, q);
}

// 5. Truemeds (JSON SearchService payload or __NEXT_DATA__ / LD+JSON fallback)
function parseTruemeds(body, q) {
  const meta = { platformId: "truemeds", store: "Truemeds" };
  const trimmed = String(body || "").trim();
  if (!trimmed) return [];

  const mapTruemedsObj = p => {
    const prod = p.product || p;
    const name = prod.skuName || prod.name || prod.productName;
    if (!name || typeof name !== "string") return null;
    const price = parseNum(prod.sellingPrice ?? prod.finalSellingPrice ?? prod.price ?? prod.mrp);
    const mrp = parseNum(prod.mrp ?? prod.actualMrp);
    if (!(price > 0)) return null;
    const pack = prod.packSize || prod.packForm || null;
    const comp = prod.composition || prod.subsComposition || prod.saltName || "";
    const marketer = prod.companyName || prod.marketerName || prod.manufacturer || "";
    const slug = prod.productUrl || prod.slug || (prod.productCode ? `/otc/${prod.productCode}` : "");
    const url = slug
      ? absUrl(slug, "https://www.truemeds.in")
      : "https://www.truemeds.in/search/" + encodeURIComponent(q || "");
    const inStock = prod.available !== false && prod.inStock !== false && prod.outOfStock !== true;
    return normalizeItem({
      title: pack && !name.toLowerCase().includes(String(pack).toLowerCase()) ? `${name} - ${pack}` : name,
      medicineName: name,
      packSize: pack,
      price,
      mrp,
      discountPct: prod.discount ?? prod.discountPercentage,
      inStock,
      url,
      text: [comp ? `Composition: ${comp}` : "", marketer].filter(Boolean).join(" "),
      composition: comp,
      marketer
    }, meta);
  };

  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const j = JSON.parse(trimmed);
      const list = j?.responseData?.productList || j?.productList || j?.data?.productList || (Array.isArray(j) ? j : []);
      if (Array.isArray(list) && list.length) {
        return dedupeItems(list.map(mapTruemedsObj).filter(Boolean));
      }
    } catch (e) {}
  }

  const nx = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i.exec(body);
  if (nx) {
    try {
      const d = JSON.parse(nx[1]);
      const medList = d?.props?.initialState?.searchMedsDataReducer?.searchMedData;
      if (Array.isArray(medList) && medList.length) {
        const items = dedupeItems(medList.map(mapTruemedsObj).filter(Boolean));
        if (items.length) return items;
      }
    } catch (e) {}
  }

  return genericParse("https://www.truemeds.in", meta)(body, q);
}

function classifyHttpResponse(adapter, status, body) {
  const len = (body || "").trim().length;
  if (status === 401 || status === 403 || status === 429) {
    return { kind: "blocked", reason: `Access blocked (HTTP ${status})` };
  }
  if (status >= 400) {
    return { kind: "error", reason: `HTTP ${status}` };
  }
  if (len === 0 || /cloudfront|cf-browser-verification|access denied|attention required|captcha/i.test(body)) {
    return { kind: "blocked", reason: "Blocked by site protection / empty response" };
  }
  if (adapter.id === "apollo" && /self\.__next_f\.push/i.test(body)) {
    return { kind: "dynamic", reason: "Requires live client-side search session" };
  }
  if (adapter.id === "truemeds" && /"searchMedData":\[\]/i.test(body)) {
    return { kind: "dynamic", reason: "Client-side search results not preloaded" };
  }
  return { kind: "empty", reason: "0 listings parsed" };
}

var ADAPTERS = [
  {
    id: "1mg",
    name: "Tata 1mg",
    color: "#ff6f61",
    searchUrl: q => "https://www.1mg.com/pwa-dweb-api/api/v4/search/all?q=" + encodeURIComponent(q) + "&city=Gurgaon&filter=&page_number=0&per_page=15&types=sku,allopathy&sort=relevance&fetch_eta=true&is_city_serviceable=true",
    parse: parse1mg
  },
  {
    id: "netmeds",
    name: "Netmeds",
    color: "#24aeb1",
    searchUrl: q => "https://www.netmeds.com/products?q=" + encodeURIComponent(q),
    parse: parseNetmeds
  },
  {
    id: "pharmeasy",
    name: "PharmEasy",
    color: "#10847e",
    searchUrl: q => "https://pharmeasy.in/search/all?name=" + encodeURIComponent(q),
    parse: parsePharmEasy
  },
  {
    id: "apollo",
    name: "Apollo Pharmacy",
    color: "#00738a",
    searchUrl: q => "https://www.apollopharmacy.in/search-medicines/" + encodeURIComponent(q),
    parse: parseApollo
  },
  {
    id: "truemeds",
    name: "Truemeds",
    color: "#1a66ff",
    searchUrl: q => "https://www.truemeds.in/search/" + encodeURIComponent(q),
    parse: parseTruemeds
  }
];

// Synthetic data so the full comparison flow can be demoed offline. Not real prices.
var DEMO = [
  { platformId: "demo", store: "Demo Store A", title: "Paracetamol 500 mg Tablet - Strip of 20 tablets", price: 40, mrp: 48, inStock: true, synthetic: true },
  { platformId: "demo", store: "Demo Store A", title: "Paracetamol 650 mg Tablet - Strip of 15 tablets", price: 55, mrp: 62, inStock: true, synthetic: true },
  { platformId: "demo", store: "Demo Store B", title: "Paracetamol Tablets IP 500 mg - Strip of 10 tablets", price: 15, mrp: 20, inStock: true, synthetic: true },
  { platformId: "demo", store: "Demo Store B", title: "Paracetamol 500 mg ER Tablet - Strip of 10 tablets", price: 48, mrp: 52, inStock: true, synthetic: true },
  { platformId: "demo", store: "Demo Store C", title: "Paracetamol 500 mg Tablet - Strip of 15 tablets", price: 33, mrp: 38, inStock: true, synthetic: true },
  { platformId: "demo", store: "Demo Store C", title: "Paracetamol 250 mg Syrup - Bottle of 60 ml", price: 38, mrp: 45, inStock: true, synthetic: true },
  { platformId: "demo", store: "Demo Store C", title: "Paracetamol 500 mg Tablet", price: 30, mrp: 35, inStock: true, synthetic: true },
  { platformId: "demo", store: "Demo Store A", title: "Ibuprofen 400 mg Tablet - Strip of 10 tablets", price: 60, mrp: 68, inStock: true, synthetic: true },
  { platformId: "demo", store: "Demo Store B", title: "Ibuprofen 400 mg Tablet - Strip of 15 tablets", price: 62, mrp: 75, inStock: true, synthetic: true }
];

if (typeof module !== "undefined") {
  module.exports = {
    ADAPTERS,
    DEMO,
    normalizeItem,
    genericParse,
    parse1mg,
    parseNetmeds,
    parsePharmEasy,
    parseApollo,
    parseTruemeds,
    classifyHttpResponse,
    extractBalancedJson
  };
}
