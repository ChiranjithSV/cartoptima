# CartOptima — Smart Medicine Price Comparator & Cart Optimizer

**CartOptima** is a Manifest V3 Chrome Extension designed to help users find the lowest medicine prices across major Indian online pharmacies in real time. It combines live multi-store search, an auto-injected BuyHatke-style floating widget, target price-drop alerts, generic salt alternatives, and a multi-medicine cart optimizer in one lightweight extension.

---

## Key Features

- **Multi-Pharmacy Real-Time Price Comparison**
  Fetches and compares live medicine prices, stock availability, and pack sizes across **Tata 1mg**, **PharmEasy**, **Netmeds**, **Apollo Pharmacy**, and **Truemeds** simultaneously while isolating individual store timeouts or failures.
- **Auto-Injected Floating Widget (Shadow DOM)**
  Automatically detects the medicine name and salt composition when you open a product page on supported pharmacy websites. Injects a non-intrusive, collapsible floating pill and comparison drawer (`content.js` / `content.css`) isolated inside a **Shadow DOM** so host website styles never conflict with the extension UI.
- **Price-Drop Alerts & Price History Sparklines**
  Set target prices for any medicine. Uses Chrome's `chrome.alarms` API to periodically check tracked items in the background, logs historical price points in `chrome.storage.local` with inline SVG sparklines, and triggers native `chrome.notifications` desktop alerts when prices reach or drop below your target.
- **Exact Brand vs. Generic Salt Alternatives**
  Normalizes medicine names, dosages, and active salt compositions (`matcher.js` & `engine.js`) so users can switch between exact brand matches and lower-cost generic equivalents with the same active ingredient.
- **Per-Unit Price Normalization**
  Computes per-tablet, per-capsule, or per-ml unit prices so different strip or bottle sizes (e.g., 10-tablet vs. 15-tablet strips) are compared accurately.
- **Multi-Medicine Cart Optimizer**
  Add multiple medicines to an **Optima Cart List** (`assistant.js`) to automatically calculate whether buying the entire basket from a single pharmacy (accounting for free-delivery minimums and coupon thresholds) is cheaper than splitting the order across multiple stores.

---

## Project Architecture

```text
cartoptima-live/
├── extension/
│   ├── manifest.json       # Chrome Manifest V3 configuration, host permissions & service worker
│   ├── background.js       # Background worker handling store queries & price-drop alarms
│   ├── content.js          # Auto-injected Shadow DOM floating pill & comparison drawer
│   ├── content.css         # Scoped stylesheet for the on-page floating assistant
│   ├── engine.js           # Query parser, brand/salt matching, and ranking engine
│   ├── adapters.js         # Live pharmacy search adapters & HTML/JSON parsers
│   ├── matcher.js          # Text normalization, dosage extraction, and composition matching
│   ├── assistant.js        # Price history sparklines, alert evaluation, & cart optimizer
│   ├── popup.html          # Extension toolbar popup interface
│   ├── popup.css           # Toolbar popup styles
│   └── popup.js            # Popup search, alert setup, and cart management logic
├── evaluation/
│   ├── eval.js             # Automated accuracy & ranking benchmark script
│   ├── EVALUATION.md       # Evaluation methodology and benchmark metrics
│   └── labeled_set.json    # Ground-truth medicine query dataset
├── tests/
│   └── test.js             # Unit test suite for matcher, engine, alerts, and cart totals
└── README.md
```

---

## Installation (Chrome Developer Mode)

1. **Clone the repository:**
   ```bash
   git clone https://github.com
   cd CartOptima
   ```
2. **Open Chrome Extensions:**
   Navigate to `chrome://extensions` in Google Chrome.
3. **Enable Developer Mode:**
   Turn on the **Developer mode** toggle in the top-right corner.
4. **Load Unpacked Extension:**
   Click **Load unpacked** and select the `extension/` folder inside the repository.
5. **Start Comparing:**
   - Click the **CartOptima** icon in your Chrome toolbar to search any medicine, track prices, or optimize a multi-medicine cart.
   - Or open any medicine product page on **Tata 1mg**, **PharmEasy**, **Netmeds**, or **Apollo Pharmacy** to see the floating comparison widget automatically pop up on the side of the screen.

---

## Running Tests & Evaluation Benchmarks

Verify syntax, unit tests, and matching accuracy locally using Node.js:

```bash
# Run unit tests (matcher, engine, price alerts, cart optimizer)
node tests/test.js

# Run accuracy and ranking benchmark against the labeled dataset
node evaluation/eval.js
```

---

## Tech Stack

- **Extension Platform:** Chrome Extensions Manifest V3 (`chrome.storage`, `chrome.alarms`, `chrome.notifications`, Shadow DOM)
- **Languages:** Vanilla JavaScript (ES6+), HTML5, CSS3
- **Testing & Benchmarking:** Node.js custom test runner & labeled evaluation suite
