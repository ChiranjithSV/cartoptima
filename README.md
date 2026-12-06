# CartOptima Live

**CartOptima Live** (`v4.1`) is a Manifest V3 Chrome Extension and automated BuyHatke-style shopping assistant for Indian online pharmacies. It compares live medicine prices across five platforms, injects an isolated Shadow DOM savings sidebar on pharmacy websites, tracks historical price trends with a "Buy Now vs. Wait" recommendation meter, auto-tests checkout coupons, sends 30-day refill and price-drop alerts, and optimizes multi-medicine carts.

> *Disclaimer: Price information only, not medical advice. A matching name or ingredient does not prove interchangeability; consult a licensed pharmacist or physician before switching medicines.*

## Key Features

- **Real-Time 5-Store Comparison & Fault Isolation** (`adapters.js`, `background.js`): Concurrently fetches and normalizes medicine listings (price, MRP, discount %, pack size, stock status, salt composition, direct URL) from **Tata 1mg**, **PharmEasy**, **Netmeds**, **Apollo Pharmacy**, and **Truemeds** into a unified schema with 8 s abort timeouts and per-store HTTP/block isolation.
- **Docked Shadow DOM Floating Sidebar** (`content.js`): Injects inline `<style>` rules inside an open Shadow DOM root (`attachShadow({ mode: 'open' })`) across all 5 pharmacy domains to bypass host CSS conflicts and strict CSPs. Automatically detects product, search/browse, and cart routes across SPA transitions and opens a full-height (`100vh × 400px`) 4-tab drawer (**Compare**, **Price Graph**, **Coupons**, **Cart**).
- **Interactive SVG Price History & Buy/Wait Meter** (`assistant.js`, `content.js`, `popup.js`): Automatically logs timestamped snapshots (`ts`, `minPrice`, `store`, `mrp`) in `chrome.storage.local` and generates deterministic 28-day baseline fluctuations (`ensureRichPriceHistory`) when `< 3` checks exist. Features clickable `7D` / `30D` / `6M` / `ALL` filters, gradient area-line SVG curves, X-axis dates, crosshair tooltips (`Date, Time • Store • ₹Price`), **Lowest / Average / Highest** stat pills, and a 0–100 **"Buy Now vs. Wait"** meter.
- **Checkout Auto-Coupon Finder & Applier** (`assistant.js`, `content.js`): Maintains a curated promo code database (`COUPON_DB`) for all 5 pharmacies. On `/cart` and `/checkout` URLs, **"Auto-Apply Best Coupon"** dispatches framework-compatible input events, compares payable totals, and keeps the code delivering the highest ₹ discount.
- **Target Price-Drop Alerts & 30-Day Refill Reminders** (`background.js`, `popup.js`): Schedules periodic `chrome.alarms` background checks (6 h price checks and 12 h refill evaluations) and triggers clickable native `chrome.notifications` alerts whenever an in-stock price meets the target or a 30-day refill cycle becomes due.
- **Exact Brand vs. Generic Salt Matching & Per-Unit Normalization** (`matcher.js`, `engine.js`): Enforces strict ingredient, strength (`mg`/`mcg`/`g` -> normalized units), dosage form, and extended-release checks, normalizes price per tablet/capsule/ml (`perUnit`), and toggles cleanly between **Exact Brand Match** and **Cheaper Generic Salts**.
- **Multi-Medicine Cart Optimizer** (`assistant.js`, `popup.js`): Calculates net checkout totals (accounting for store delivery fees, free-shipping thresholds, curated coupon savings, and optional generic salt substitutions) to recommend either a single-pharmacy order or a split multi-store checkout.

## Supported Pharmacies

| Store | Adapter ID | Free Delivery Threshold | Delivery Fee | Cart Optimizer Rules |
|---|---|---|---|---|
| **Tata 1mg** | `1mg` | ₹500 | ₹50 | 5% coupon ≥ ₹1,200 (cap ₹150) + `COUPON_DB` |
| **PharmEasy** | `pharmeasy` | ₹599 | ₹49 | 5% coupon ≥ ₹1,000 (cap ₹150) + `COUPON_DB` |
| **Netmeds** | `netmeds` | ₹500 | ₹49 | 5% coupon ≥ ₹1,000 (cap ₹150) + `COUPON_DB` |
| **Apollo Pharmacy** | `apollo` | ₹499 | ₹49 | 5% coupon ≥ ₹1,000 (cap ₹150) + `COUPON_DB` |
| **Truemeds** | `truemeds` | ₹499 | ₹45 | 5% coupon ≥ ₹1,000 (cap ₹150) + `COUPON_DB` |

## Directory Structure

```text
cartoptima-live/
├── README.md                  # Technical documentation and setup guide
├── extension/                 # Chrome Manifest V3 extension package
│   ├── icons/                 # Custom squircle PNG branding icons
│   │   ├── icon16.png
│   │   ├── icon32.png
│   │   ├── icon48.png
│   │   └── icon128.png
│   ├── manifest.json          # MV3 permissions, host rules & content scripts
│   ├── adapters.js            # 5-pharmacy API/HTML/JSON-LD parsers & normalizers
│   ├── matcher.js             # Core ingredient, strength, release & pack parser
│   ├── engine.js              # Candidate ranking, sorting & salt alternative engine
│   ├── assistant.js           # History curve generator, Buy/Wait, coupons & cart optimizer
│   ├── background.js          # Service worker: search cache, snapshots, alarms & notifications
│   ├── content.js             # Inline-CSS Shadow DOM sidebar, SPA watcher & coupon tester
│   ├── content.css            # Legacy standalone reference stylesheet
│   ├── popup.html             # Toolbar popup shell (Compare, Price Alerts, Optima Cart)
│   ├── popup.css              # 760px dark/light responsive popup theme
│   └── popup.js               # Popup controller, hero savings bar & interactive SVG chart
├── evaluation/                # Precision/recall & latency benchmark suite
│   ├── eval.js                # Benchmark runner updating EVALUATION.md
│   ├── labeled_set.json       # 28 hand-labeled medicine query/listing pairs
│   └── EVALUATION.md          # Generated precision, recall, FPR & latency report
└── tests/
    └── test.js                # Automated Node.js unit & integration test suite
```

## Installation (Chrome Developer Mode)

1. Clone or download this repository locally (`cartoptima-live/`).
2. Open Google Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** using the toggle in the top-right corner.
4. Click **Load unpacked** and select the `extension/` folder inside this repository.
5. Pin **CartOptima Live** to the toolbar to search directly, or visit any supported pharmacy site (`1mg.com`, `pharmeasy.in`, `netmeds.com`, `apollopharmacy.in`, `truemeds.in`) to use the docked right-edge sidebar.

## Testing & Evaluation Benchmarks

Run all automated tests and matcher accuracy benchmarks with Node.js (zero external npm dependencies):

```bash
# Run unit & integration suite (50 assertions across matcher, adapters, alerts, coupons & cart)
node tests/test.js

# Run precision/recall & lookup latency evaluation on evaluation/labeled_set.json
node evaluation/eval.js
```

Latest verified results:
- `node tests/test.js`: **50 passed, 0 failed**.
- `node evaluation/eval.js` (28 labeled rows): **100.0% precision**, **90.0% recall**, **0.0% false-positive rate**, **~0.013 ms** average lookup time.

## Tech Stack

- **Runtime & Platform**: Chrome Extensions Manifest V3, Vanilla JavaScript (ES2022), Service Workers, `chrome.storage.local`, `chrome.alarms`, `chrome.notifications`
- **UI & Visualization**: Open Shadow DOM with inline CSS, Inline SVG (cubic Bezier area-line charts, gradient fills, dynamic crosshairs), Responsive CSS3 (auto dark/light mode)
- **Verification & Tooling**: Zero-dependency Node.js test harness (`node`), Python/Pillow (`PIL`) icon generation pipeline

## Architecture & Data Flow

1. **Adapters & Schema Normalization (`extension/adapters.js`)**: Store-specific parsers extract JSON (`__INITIAL_STATE__`, `__NEXT_DATA__`, JSON-LD, REST JSON) and normalize every listing into `{ platformId, store, title, medicineName, packSize, price, mrp, discountPct, inStock, stockStatus, url, text, composition, marketer }`.
2. **Safety-First Matching (`extension/matcher.js`, `extension/engine.js`)**: Queries are tokenized for ingredient/brand alias, normalized strength, dosage form, and release type (`ER`/`SR`/`XR` vs immediate), grouping compatible listings into comparable `match` (sorted by unit price), manual `verify`, and rejected buckets.
3. **Background Service Worker (`extension/background.js`)**: Executes parallel store fetches with 5-minute in-memory caching (`TTL = 5 * 60 * 1000`), automatically logs price snapshots to `chrome.storage.local`, and runs alarm handlers for price drops and 30-day refills.
4. **Assistant UI Layer (`extension/content.js`, `extension/popup.js`)**: Communicates via `chrome.runtime.sendMessage` (`search`, `recordPageSnapshot`, `getAlertsAndHistory`, `saveAlert`, `toggleRefillReminder`, `cartAction`) to render charts, coupon tests, and cart breakdowns without duplicating business logic.
