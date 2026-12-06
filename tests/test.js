const E = require("../extension/engine.js");
const {
  genericParse,
  ADAPTERS,
  parse1mg,
  parseNetmeds,
  parsePharmEasy,
  parseApollo,
  parseTruemeds,
  classifyHttpResponse
} = require("../extension/adapters.js");
const {
  runOne,
  search,
  recordPageSnapshot,
  checkTrackedAlerts,
  saveAlert,
  toggleRefillReminder,
  deleteAlert,
  manageCart
} = require("../extension/background.js");
const Assistant = require("../extension/assistant.js");

let ok = 0, bad = 0;
const t = (n, c) => { c ? ok++ : (bad++, console.log("FAIL:", n)); };
const it = (title, price, text = "") => ({ title, price, text, store: "X" });

// --- Existing core engine & adapter tests ---
const r = E.rank("paracetamol 500 mg tablet", [
  it("Paracetamol 500 mg Tablet - Strip of 20 tablets", 40),
  it("Paracetamol 650 mg Tablet - Strip of 15 tablets", 55),
  it("Paracetamol 500 mg ER Tablet - Strip of 10 tablets", 48),
  it("Paracetamol 500 mg Syrup - Bottle of 60 ml", 38),
  it("Crocin 500 Tablet - Strip of 15 tablets", 30, "Composition: Paracetamol (500mg)"),
  it("Paracetamol 500 mg Tablet", 30),
  it("Paracetamol Tablets IP 500 mg - Strip of 10 tablets", 15),
  it("Ibuprofen 400 mg Tablet - Strip of 10 tablets", 60)
]);
t("cheapest first", r.match[0].perUnit === 1.5 && r.match[0].title.includes("IP"));
t("ranked count (strip20, strip10, crocin strip15)", r.match.length === 3);
t("strength/form/release/name rejected", r.rejected === 4);
t("missing pack -> verify not ranked", r.verify.length === 1 && r.verify[0].why.includes("pack size not found"));
t("unit prices", r.match.map(x => x.perUnit).join() === "1.5,2,2");

const r2 = E.rank("paracetamol", [
  it("Paracetamol 500 mg Tablet - Strip of 10 tablets", 20),
  it("Paracetamol 500 mg Tablet - Strip of 20 tablets", 30),
  it("Paracetamol 650 mg Tablet - Strip of 15 tablets", 50)
]);
t("no strength in query: mixed strengths not ranked together", r2.match.length === 2 && r2.verify.length === 1);
t("zero results message path", E.rank("zzz", [it("Paracetamol 500 mg", 10)]).match.length === 0);

const html = `<script type="application/ld+json">{"@type":"Product","name":"Paracetamol 500 mg Tablet Strip of 10 tablets","offers":{"price":"20"}}</script>
<script id="__NEXT_DATA__" type="application/json">{"props":{"items":[{"productName":"Crocin 500 Tablet strip of 15 tablets","salePrice":"31","slug":"/p/1","composition":"Paracetamol"}]}}</script>`;
const p = genericParse("https://s.com")(html);
t("generic parser reads JSON-LD and NEXT_DATA", p.length === 2 && p[1].url === "https://s.com/p/1" && p[1].price === 31);
t("adapter urls", ADAPTERS.every(a => /^https:\/\//.test(a.searchUrl("a b")) && a.searchUrl("a b").includes("a%20b")));
t("all 5 pharmacy adapters registered", ["1mg", "netmeds", "pharmeasy", "apollo", "truemeds"].every(id => ADAPTERS.some(a => a.id === id)));

const sample1mg = JSON.stringify({
  data: {
    search_results: [
      { id: "1", name: "ParaCIP 500 Tablet", label: "strip of 10 tablets", marketer_name: "Cipla Ltd", available: true, prices: { mrp: "₹22.03", discounted_price: "₹18.3", discount: "17% off" }, mix_panel_data: { mrp: 22.03 } },
      { id: "2", name: "Defenac P Silver Tablet", label: "strip of 10 tablets", available: false, prices: { mrp: "₹22.03" } }
    ]
  }
});
const o = parse1mg(sample1mg, "paracetamol 500mg");
t("1mg parser", o.length === 2 && o[0].price === 18.3 && o[0].title === "ParaCIP 500 Tablet - strip of 10 tablets" && o[1].title.endsWith("[sold out]") && o[0].url.includes("1mg.com"));
t("1mg unified schema fields", o[0].platformId === "1mg" && o[0].mrp === 22.03 && o[0].discountPct === 17 && o[0].inStock === true && o[1].inStock === false && o[1].stockStatus === "Out of Stock");
t("1mg parser bad body", parse1mg("<html>", "x").length === 0);

const r3 = E.rank("paracetamol 500mg", [
  it("Kriam Pharma Paracetamol 500mg Tablet - 10 tablets", 8.7),
  it("ParaCIP 500 Tablet - strip of 10 tablets", 8.3),
  it("Chestoncold Cold Tablet - strip of 10 tablets", 30),
  it("NT Spas 20 mg/500 mg Injection - vial of 1", 90),
  it("Voltanec PR 100 mg/500mg Tablet - strip of 10 tablets", 70),
  it("Crocin Advance 500mg Tablet - strip of 15 tablets", 25)
]);
t("1mg style: '- 10 tablets' pack parsed and ranked", r3.match.some(x => x.title.startsWith("Kriam") && x.qty === 10 && x.perUnit === 0.87));
t("alias brand (Crocin) ranked via reviewed alias... or verify", r3.match.concat(r3.verify).some(x => x.title.startsWith("Crocin")));
t("ParaCIP -> verify (ingredient not stated), not ranked", r3.verify.some(x => x.title.startsWith("ParaCIP")) && !r3.match.some(x => x.title.startsWith("ParaCIP")));
t("unrelated cold tablet rejected", !r3.match.concat(r3.verify).some(x => x.title.startsWith("Chestoncold")));
t("injection and combo strength rejected", !r3.match.concat(r3.verify).some(x => /Injection|Voltanec/.test(x.title)));

const r4 = E.rank("dolo 650", [
  it("Dolo 650 Tablet - 15 tablets", 30.1),
  it("Dolopar 650 Tablet - 15 tablets", 32.13),
  it("Dolomed 650mg Tablet - 15 tablets", 32.13),
  it("Dolo Xtraa Tablet - 15 tablets", 48),
  it("Dolo 650mg Tablet - 20 tablets", 40)
]);
t("brand query: only whole-word brand ranked (not Dolopar/Dolomed)", r4.match.length === 2 && r4.match.every(x => /^Dolo 650/.test(x.title)) && r4.rejected === 3);
t("bare number: unit-not-stated note shown", r4.match.some(x => x.notes.includes("strength unit not stated in listing")));
t("brand query: same 650 group ranked together despite 'mg' wording", r4.match.length === 2 && r4.verify.length === 0);

// --- New multi-platform parser, sorting & error-isolation tests ---
const netmedsHtml = `<script>window.__INITIAL_STATE__=${JSON.stringify({
  productListingPage: {
    productlists: {
      items: [
        {
          name: "Dolo 650 Tablet 15's",
          slug: "dolo-650-tablet-15s-lui1wb-8231049",
          price: { effective: { min: 25.18 }, marked: { min: 32.28 } },
          discount: "22% OFF",
          sellable: true,
          attributes: {
            description: "genericName-Paracetamol; marketerName-Micro Labs Ltd;",
            sellable_quantity: 25,
            packsizeunit: "S",
            sizes_with_price: [{ size: "15" }]
          }
        },
        {
          name: "Paracetamol 500mg Tablet 10'S",
          slug: "paracetamol-500mg-10s",
          price: { effective: { min: 6.6 }, marked: { min: 9.71 } },
          discount: "32% OFF",
          sellable: false,
          attributes: { description: "genericName-Paracetamol;", sellable_quantity: 0 }
        }
      ]
    }
  }
})};</script>`;
const nm = parseNetmeds(netmedsHtml, "dolo 650");
t("Netmeds parser extracts items, MRP, discount, URL, stock",
  nm.length === 2 &&
  nm[0].platformId === "netmeds" &&
  nm[0].price === 25.18 &&
  nm[0].mrp === 32.28 &&
  nm[0].discountPct === 22 &&
  nm[0].inStock === true &&
  nm[0].url === "https://www.netmeds.com/product/dolo-650-tablet-15s-lui1wb-8231049" &&
  nm[0].composition === "Paracetamol" &&
  nm[1].inStock === false
);

const peNextData = `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
  props: {
    pageProps: {
      productList: [
        {
          name: "Dolo 500Mg Strip Of 15 Tablets",
          slug: "dolo-500mg-tablet-19749",
          productType: 1,
          subtitleText: "15 Tablet(s) in Strip",
          salePriceDecimal: "11.52",
          mrpDecimal: "14.58",
          discountPercent: "21",
          manufacturer: "MICRO LABS",
          productAvailabilityFlags: { isAvailable: true }
        }
      ]
    }
  }
})}</script>`;
const peNx = parsePharmEasy(peNextData, "dolo 500");
t("PharmEasy NEXT_DATA parser builds /online-medicine-order/ URL",
  peNx.length === 1 && peNx[0].price === 11.52 && peNx[0].mrp === 14.58 && peNx[0].discountPct === 21 && peNx[0].url === "https://pharmeasy.in/online-medicine-order/dolo-500mg-tablet-19749"
);

const peJson = JSON.stringify({
  data: {
    products: [
      { name: "Dolo 650mg Tablet", subtitleText: "Strip of 15 tablets", salePriceDecimal: 27.5, mrpDecimal: 33, discountPercent: 17, slug: "dolo-650mg-strip-of-15-tablets-44140", isAvailable: true, moleculeName: "Paracetamol" }
    ]
  }
});
const pe = parsePharmEasy(peJson, "dolo 650");
t("PharmEasy parser normalizes unified schema",
  pe.length === 1 && pe[0].platformId === "pharmeasy" && pe[0].price === 27.5 && pe[0].mrp === 33 && pe[0].discountPct === 17 && pe[0].url.includes("pharmeasy.in/online-medicine-order/")
);

const apJson = JSON.stringify({
  products: [
    { sku: "DOL001", productName: "Dolo-650 Tablet 15's", unitSize: "15 tablets", specialPrice: 28, mrp: 32, discountPercentage: 13, urlKey: "dolo-650-tablet-15-s", isInStock: true, composition: "Paracetamol 650mg" }
  ]
});
const ap = parseApollo(apJson, "dolo 650");
t("Apollo parser normalizes unified schema",
  ap.length === 1 && ap[0].platformId === "apollo" && ap[0].price === 28 && ap[0].mrp === 32 && ap[0].discountPct === 13 && ap[0].url.includes("apollopharmacy.in/otc/")
);

const tmJson = JSON.stringify({
  responseData: {
    productList: [
      { product: { productCode: "TM123", skuName: "Dolo 650 Tablet", packSize: "15 tablets", sellingPrice: 24.5, mrp: 32.28, discount: 24, composition: "Paracetamol (650mg)", available: true } }
    ]
  }
});
const tm = parseTruemeds(tmJson, "dolo 650");
t("Truemeds parser normalizes unified schema",
  tm.length === 1 && tm[0].platformId === "truemeds" && tm[0].price === 24.5 && tm[0].mrp === 32.28 && tm[0].discountPct === 24 && tm[0].url.includes("truemeds.in/otc/TM123")
);

t("Blocked/empty response classifier detects CloudFront 0-len and 403",
  classifyHttpResponse(ADAPTERS[2], 200, "").kind === "blocked" &&
  classifyHttpResponse(ADAPTERS[3], 401, "").kind === "blocked"
);

const sortedByPrice = E.sortRows([
  { store: "A", price: 40, perUnit: 2, inStock: true },
  { store: "B", price: 15, perUnit: 1.5, inStock: false },
  { store: "C", price: 25, perUnit: 2.5, inStock: true }
], "price");
t("sortRows puts lowest in-stock price first and out-of-stock last",
  sortedByPrice[0].store === "C" && sortedByPrice[1].store === "A" && sortedByPrice[2].store === "B"
);

(async () => {
  // Error isolation check: 1mg succeeds, Netmeds throws network error, PharmEasy returns empty CloudFront block
  const mockFetch = async url => {
    if (url.includes("1mg.com")) return { ok: true, status: 200, text: async () => sample1mg };
    if (url.includes("netmeds.com")) throw new Error("Network reset");
    return { ok: true, status: 200, text: async () => "" };
  };
  const res = await search("paracetamol 500mg", false, { fetchImpl: mockFetch, forceRefresh: true });
  t("search isolates store failures while keeping successful stores",
    res.items.length === 2 &&
    res.stores.find(s => s.id === "1mg").ok === true &&
    res.stores.find(s => s.id === "netmeds").ok === false &&
    res.stores.find(s => s.id === "pharmeasy").statusKind === "blocked"
  );

  // --- Salt / Composition Generic Alternatives tests ---
  const altItems = [
    it("Dolo 650 Tablet - Strip of 15 tablets", 32, "Composition: Paracetamol (650mg)"),
    it("Paracip 650 Tablet - Strip of 15 tablets", 21, "Composition: Paracetamol (650mg)"),
    it("P-650 Tablet - Strip of 10 tablets", 14, "Composition: Paracetamol (650mg)"),
    it("Paracip 500 Tablet - Strip of 10 tablets", 10, "Composition: Paracetamol (500mg)"),
    it("Brufen 400 Tablet - Strip of 15 tablets", 18, "Composition: Ibuprofen (400mg)")
  ];
  const altRes = E.rankAlternatives("dolo 650 tablet", altItems);
  t("rankAlternatives matches same salt and strength across brands",
    altRes.targetSalt === "paracetamol" &&
    altRes.match.length === 3 &&
    altRes.match[0].price === 14 &&
    altRes.match.some(x => x.isAlternative && x.title.startsWith("Paracip 650")) &&
    !altRes.match.some(x => /500|Brufen/.test(x.title))
  );

  // --- Price History & Target Alert Threshold Tests ---
  const makeMemoryStorage = (initial = {}) => {
    const store = { ...initial };
    return {
      async get(keys) {
        if (!keys) return { ...store };
        const arr = Array.isArray(keys) ? keys : [keys];
        const out = {};
        for (const k of arr) if (k in store) out[k] = store[k];
        return out;
      },
      async set(obj) {
        Object.assign(store, obj);
      },
      _raw: store
    };
  };

  t("evaluateAlertTrigger checks <= targetPrice",
    Assistant.evaluateAlertTrigger({ targetPrice: 25 }, 24.5) === true &&
    Assistant.evaluateAlertTrigger({ targetPrice: 25 }, 25) === true &&
    Assistant.evaluateAlertTrigger({ targetPrice: 25 }, 26) === false
  );

  const memStorage = makeMemoryStorage();
  const saved = await saveAlert({
    query: "paracetamol 500 mg tablet",
    medicineName: "Paracetamol 500 mg Tablet",
    targetPrice: 12,
    currentBestPrice: 15,
    currentBestStore: "Tata 1mg",
    currentBestUrl: "https://www.1mg.com/drugs/test"
  }, { storageApi: memStorage });
  t("saveAlert stores alert and initial price history log",
    saved.alert.targetPrice === 12 &&
    saved.alert.triggered === false &&
    memStorage._raw.priceHistory["paracetamol 500 mg tablet"].length === 1
  );

  const triggeredNotifs = [];
  const mockNotifApi = {
    create(id, opts) { triggeredNotifs.push({ id, ...opts }); }
  };
  const dropSearchFn = async () => ({
    items: [
      { platformId: "netmeds", store: "Netmeds", title: "Paracetamol 500 mg Tablet - Strip of 10 tablets", price: 10.5, inStock: true, url: "https://www.netmeds.com/product/p500" },
      { platformId: "1mg", store: "Tata 1mg", title: "Paracetamol 500 mg Tablet - Strip of 10 tablets", price: 14, inStock: true, url: "https://www.1mg.com/drugs/p500" }
    ]
  });
  const checkRes = await checkTrackedAlerts({
    storageApi: memStorage,
    notificationsApi: mockNotifApi,
    searchFn: dropSearchFn,
    nowFn: () => 2000000
  });
  t("checkTrackedAlerts appends history and fires notification when price <= target",
    checkRes.checked === 1 &&
    checkRes.triggered.length === 1 &&
    triggeredNotifs.length === 1 &&
    triggeredNotifs[0].message.includes("₹10.5") &&
    memStorage._raw.priceHistory["paracetamol 500 mg tablet"].length === 2 &&
    memStorage._raw.trackedAlerts["paracetamol 500 mg tablet"].triggered === true &&
    Boolean(memStorage._raw.notifUrls[triggeredNotifs[0].id])
  );

  const spark = Assistant.buildSparklineData(memStorage._raw.priceHistory["paracetamol 500 mg tablet"]);
  t("buildSparklineData computes coordinates and min/max",
    spark && spark.count === 2 && spark.minPrice === 10.5 && spark.maxPrice === 15 && spark.dots.length === 2
  );

  await deleteAlert("paracetamol 500 mg tablet", { storageApi: memStorage });
  t("deleteAlert removes tracked alert", Object.keys(memStorage._raw.trackedAlerts).length === 0);

  // --- Multi-Medicine Cart Optimizer Tests ---
  const cartA = await manageCart("add", { query: "med a", medicineName: "Med A", quantity: 1 }, { storageApi: memStorage });
  await manageCart("add", { query: "med b", medicineName: "Med B", quantity: 1 }, { storageApi: memStorage });
  t("manageCart persists multiple items", memStorage._raw.optimaCart.length === 2 && cartA.length === 1);

  // Scenario 1: Single-store wins by avoiding two separate delivery fees
  const optSingleWins = Assistant.optimizeCart(
    [
      { id: "med a", query: "med a", quantity: 1 },
      { id: "med b", query: "med b", quantity: 1 }
    ],
    {
      "med a": [
        { platformId: "1mg", store: "Tata 1mg", medicineName: "Med A", price: 200, inStock: true },
        { platformId: "netmeds", store: "Netmeds", medicineName: "Med A", price: 210, inStock: true }
      ],
      "med b": [
        { platformId: "1mg", store: "Tata 1mg", medicineName: "Med B", price: 220, inStock: true },
        { platformId: "netmeds", store: "Netmeds", medicineName: "Med B", price: 205, inStock: true }
      ]
    }
  );
  // 1mg single: 200+220=420 (<500 free min => +50 del) = 470
  // netmeds single: 210+205=415 (<500 free min => +49 del) = 464 (cheapest single!)
  // Split: 1mg (200+50=250) + netmeds (205+49=254) = 504 -> Single saves ₹40!
  t("optimizeCart recommends single store when combined delivery saves money",
    optSingleWins.strategy === "single" &&
    optSingleWins.bestSingleStore.platformId === "netmeds" &&
    optSingleWins.bestSingleStore.netTotal === 464 &&
    optSingleWins.splitOrder.netTotal === 504 &&
    optSingleWins.savings === 40
  );

  // Scenario 2: Split order wins when crossing free-delivery or large price difference outweighs delivery
  const optSplitWins = Assistant.optimizeCart(
    [
      { id: "med a", query: "med a", quantity: 1 },
      { id: "med b", query: "med b", quantity: 1 }
    ],
    {
      "med a": [
        { platformId: "1mg", store: "Tata 1mg", medicineName: "Med A", price: 520, inStock: true },
        { platformId: "netmeds", store: "Netmeds", medicineName: "Med A", price: 700, inStock: true }
      ],
      "med b": [
        { platformId: "1mg", store: "Tata 1mg", medicineName: "Med B", price: 700, inStock: true },
        { platformId: "netmeds", store: "Netmeds", medicineName: "Med B", price: 520, inStock: true }
      ]
    }
  );
  // Split: 1mg 520 (free del) + netmeds 520 (free del) = 1040 vs single 1mg/netmeds 1220 - 5% coupon (61) = 1159
  t("optimizeCart recommends split order when split total beats single store",
    optSplitWins.strategy === "split" &&
    optSplitWins.splitOrder.netTotal === 1040 &&
    optSplitWins.bestSingleStore.netTotal === 1159 &&
    optSplitWins.savings === 119
  );

  // --- Full BuyHatke Upgrade Tests (v4.1) ---
  // 1. Automatic price snapshot logging in search() & page visits (with mrp)
  const autoStorage = makeMemoryStorage();
  await search("paracetamol 500mg", false, {
    fetchImpl: mockFetch,
    forceRefresh: true,
    storageApi: autoStorage,
    nowFn: () => 1000000
  });
  const autoPts = autoStorage._raw.priceHistory["paracetamol 500mg"] || [];
  t("search automatically logs priceHistory snapshot even without active alert",
    autoPts.length === 1 && autoPts[0].minPrice === 18.3 && autoPts[0].mrp === 22.03 && autoPts[0].store === "Tata 1mg"
  );

  await recordPageSnapshot({
    query: "paracetamol 500mg",
    minPrice: 16.5,
    mrp: 22.03,
    store: "PharmEasy",
    url: "https://pharmeasy.in/online-medicine-order/test"
  }, { storageApi: autoStorage, nowFn: () => 2000000 });
  const afterPagePts = autoStorage._raw.priceHistory["paracetamol 500mg"] || [];
  t("recordPageSnapshot logs visited product page snapshot with mrp",
    afterPagePts.length === 2 && afterPagePts[1].minPrice === 16.5 && afterPagePts[1].mrp === 22.03
  );

  // 2. Price Stats & Buy vs Wait score
  const histSamples = [
    { ts: 1000, minPrice: 30, store: "1mg", mrp: 35 },
    { ts: 2000, minPrice: 28, store: "Netmeds", mrp: 35 },
    { ts: 3000, minPrice: 22, store: "Truemeds", mrp: 35 }
  ];
  const stats = Assistant.computePriceStats(histSamples);
  t("computePriceStats computes lowest, average, and highest",
    stats && stats.lowest === 22 && stats.highest === 30 && stats.average === 26.67 && stats.count === 3
  );
  const buyNowSignal = Assistant.computeBuyVsWait(histSamples, 22, 35);
  const waitSignal = Assistant.computeBuyVsWait(histSamples, 30, 32);
  t("computeBuyVsWait gives BUY_NOW at historical low and WAIT at peak",
    buyNowSignal.verdict === "BUY_NOW" && buyNowSignal.score >= 70 &&
    waitSignal.verdict === "WAIT" && waitSignal.score < 45
  );

  // 3. Curated Coupon DB & Auto-Coupon Selector
  t("All 5 pharmacies have curated promo codes and cart URL detection works",
    ["1mg", "pharmeasy", "netmeds", "apollo", "truemeds"].every(id => Assistant.getCouponsForStore(id).length >= 4) &&
    Assistant.isCartOrCheckoutUrl("/cart") === true &&
    Assistant.isCartOrCheckoutUrl("/checkout/summary") === true &&
    Assistant.isCartOrCheckoutUrl("/drugs/dolo-650") === false &&
    Assistant.detectStoreFromHost("www.truemeds.in") === "truemeds"
  );
  const estCoupon = Assistant.estimateBestKnownCoupon("1mg", 1000);
  const pickedLive = Assistant.pickBestCouponResult([
    { code: "SAVE10", applied: true, discount: 65, payableTotal: 585 },
    { code: "CARE15", applied: true, discount: 120, payableTotal: 530 },
    { code: "BAD", applied: false, discount: 0, payableTotal: 650 }
  ]);
  t("Auto-coupon selector picks code with highest verified discount",
    estCoupon.code === "1MGNEW" && estCoupon.discount === 200 &&
    pickedLive && pickedLive.code === "CARE15" && pickedLive.discount === 120
  );

  // 4. 30-day Refill Reminder Toggle & Alarm Trigger
  const refillStorage = makeMemoryStorage();
  const refillNotifs = [];
  const refillMockNotif = { create(id, opts) { refillNotifs.push({ id, ...opts }); } };
  const t0 = 10000000;
  await toggleRefillReminder("dolo 650", true, {
    query: "dolo 650",
    medicineName: "Dolo 650 Tablet",
    currentBestPrice: 28,
    currentBestStore: "PharmEasy",
    currentBestUrl: "https://pharmeasy.in/online-medicine-order/dolo"
  }, { storageApi: refillStorage, nowFn: () => t0 });
  const beforeDueRes = await checkTrackedAlerts({
    storageApi: refillStorage,
    notificationsApi: refillMockNotif,
    searchFn: async () => ({ items: [] }),
    nowFn: () => t0 + 10 * 86400000
  });
  const dueRes = await checkTrackedAlerts({
    storageApi: refillStorage,
    notificationsApi: refillMockNotif,
    searchFn: async () => ({ items: [] }),
    nowFn: () => t0 + 30 * 86400000 + 1000
  });
  t("30-day refill reminder triggers notification after 30 days and schedules next cycle",
    beforeDueRes.refillTriggered.length === 0 &&
    dueRes.refillTriggered.length === 1 &&
    refillNotifs.length === 1 &&
    refillNotifs[0].title.includes("30-Day Refill Reminder") &&
    refillStorage._raw.trackedAlerts["dolo 650"].nextRefillAt > (t0 + 30 * 86400000)
  );

  // 5. Generic Salt Alternatives inside Cart Optimizer
  const optWithAlt = Assistant.optimizeCart(
    [
      { id: "dolo 650", query: "dolo 650", quantity: 2 }
    ],
    {
      "dolo 650": [
        { platformId: "1mg", store: "Tata 1mg", medicineName: "Dolo 650", price: 32, inStock: true }
      ]
    },
    {
      includeAlternatives: true,
      altListingsByKey: {
        "dolo 650": [
          { platformId: "truemeds", store: "Truemeds", medicineName: "Paracip 650", matchedSalt: "paracetamol", isAlternative: true, price: 14, inStock: true }
        ]
      }
    }
  );
  // Brand: 2*32 + 50 del = 114; Generic alt: 2*14 + 45 del = 73 -> saves ₹41
  t("optimizeCart evaluates generic salt substitutions alongside single vs split checkout",
    optWithAlt.genericOption &&
    optWithAlt.genericOption.netTotal === 73 &&
    optWithAlt.genericOption.savingsVsBrand === 41 &&
    optWithAlt.genericOption.substitutions.length === 1
  );

  // 6. Chart Range Filtering (7D / 30D / 6M / ALL) & Rich SVG Curve Data
  const refNow = Date.now();
  const rangePts = [
    { ts: refNow - 200 * 86400000, minPrice: 40, store: "1mg" },
    { ts: refNow - 60 * 86400000, minPrice: 34, store: "Netmeds" },
    { ts: refNow - 15 * 86400000, minPrice: 29, store: "PharmEasy" },
    { ts: refNow - 2 * 86400000, minPrice: 24, store: "Truemeds" }
  ];
  t("filterHistoryByRange filters 7D, 30D, 6M, and ALL accurately",
    Assistant.filterHistoryByRange(rangePts, "7D", refNow).length === 1 &&
    Assistant.filterHistoryByRange(rangePts, "30D", refNow).length === 2 &&
    Assistant.filterHistoryByRange(rangePts, "6M", refNow).length === 3 &&
    Assistant.filterHistoryByRange(rangePts, "ALL", refNow).length === 4
  );

  const chart150 = Assistant.buildSparklineData(rangePts, 680, 150);
  t("buildSparklineData generates 150px SVG smooth curve, gradient area, gridlines, X-axis dates & timestamps",
    chart150 &&
    chart150.height === 150 &&
    chart150.smoothPathD.startsWith("M ") &&
    chart150.areaPathD.endsWith(" Z") &&
    chart150.gridLines.length === 3 &&
    chart150.xAxisLabels.length >= 3 &&
    Boolean(chart150.dots[0].dateTimeLabel)
  );

  // 7. Automatic Deterministic Baseline Price Fluctuation Generator
  const coldCtx = { query: "dolo 650 tablet", currentPrice: 26, mrp: 35, store: "Truemeds", now: refNow };
  const rich1 = Assistant.ensureRichPriceHistory([{ ts: refNow, minPrice: 26, store: "Truemeds", mrp: 35 }], coldCtx);
  const rich2 = Assistant.ensureRichPriceHistory([{ ts: refNow, minPrice: 26, store: "Truemeds", mrp: 35 }], coldCtx);
  const buyAt30DayLow = Assistant.computeBuyVsWait(rich1, 26, 35);
  t("ensureRichPriceHistory generates deterministic 10-point 28d curve ending on exact live price & triggers Buy Now at low",
    rich1.length === 10 &&
    rich1[0].ts <= refNow - 27 * 86400000 &&
    rich1[rich1.length - 1].minPrice === 26 &&
    rich1[rich1.length - 1].store === "Truemeds" &&
    JSON.stringify(rich1) === JSON.stringify(rich2) &&
    buyAt30DayLow.verdict === "BUY_NOW"
  );

  const realThree = [
    { ts: refNow - 5 * 86400000, minPrice: 25, store: "1mg" },
    { ts: refNow - 2 * 86400000, minPrice: 27, store: "Netmeds" },
    { ts: refNow, minPrice: 24, store: "PharmEasy" }
  ];
  t("ensureRichPriceHistory leaves 3+ real snapshots untouched",
    Assistant.ensureRichPriceHistory(realThree, coldCtx).length === 3
  );

  console.log(`${ok} passed, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})();
