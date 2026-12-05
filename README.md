# CartOptima Live: medicine price comparison (PST_DA_007)

Chrome extension that searches a medicine on supported pharmacy sites and ranks comparable listings by price per unit.
**Price information only, not medical advice.** A matching name or ingredient does not prove two medicines are interchangeable. Ask a pharmacist or doctor before switching.

Team: [fill in names] | Mentor: [fill in] | Date: [fill in]

## Supported sites
| Site | Status | Evidence |
|---|---|---|
| Tata 1mg | Supported (live search through the site's own search data) | 32, 33 and 32 listings parsed in 3 of 3 live runs (27-Nov-2026) |
| PharmEasy, Apollo Pharmacy | Not supported yet (0 listings parsed) | Adapter starting points only |
| Netmeds | Not supported (search URL returns HTTP 404) | Needs the correct URL |

The extension reads only the data a normal browser request to the site returns. It does not log in, bypass CAPTCHAs, or crawl. Check each site's terms before use.

## Install and run
1. Unzip, then in `chrome://extensions` turn on Developer mode and click **Load unpacked**.
2. Select the `extension` folder. The popup footer shows the build number.
3. Search for example `paracetamol 500mg` and click **Compare**.
4. Untick "Include synthetic demo data" to see real listings only.

## How matching works
1. Normalize case, spacing and units (0.5 g becomes 500 mg).
2. Names are matched as whole words (searching `dolo` does not match `Dolopar`). Reject a different name, strength, dosage form or extended-release type. Combination products and injections are rejected.
3. A listing is ranked only when ingredient, strength, form and pack size are all known. Otherwise it goes to "Needs manual verification" with the reason and a link.
4. Ranked listings share one dominant strength, form and pack unit, then are sorted by price per unit.
5. A small reviewed brand alias list (for example Crocin and paracetamol) is used for ingredient lookup.

## Data sources
- Live listings: Tata 1mg search results, fetched at search time. Prices and availability are those shown at the fetch time, in Gurgaon.
- `extension/catalog.js`: **synthetic** demo catalog for the alternative-medicine feature (7 records, source "SYNTHETIC-DEMO"). Prices are made up. It is not a real price catalog.
- Demo listings in `extension/adapters.js` are synthetic and labelled in the interface.

## Data dictionary (listing record)
| Field | Meaning |
|---|---|
| store, title, url | Store name, product title with pack label, link to the product |
| price | Displayed discounted price in INR (number) |
| text | Extra text such as composition or marketer, when the site provides it |
| qty, unit | Pack quantity and unit parsed from the title |
| strength, form, release | Parsed strength list, dosage form, immediate or extended release |
| perUnit | price divided by qty (only when both are valid) |
| status | match (ranked), verify (not ranked, with reasons), or rejected |

## Cleaning and normalization log
| Issue | Action |
|---|---|
| Case and extra spaces or punctuation | Lowercased and standardized before comparison |
| Strength written as 0.5 g or 500mg | Converted to a common form (500 mg) |
| Pack written as "strip of 10", "10's", "- 10 tablets", "bottle of 100" | Parsed to quantity and unit |
| Strength without a unit (for example "Dolo 500") | Not guessed; sent to manual verification |
| Missing ingredient | Not inferred, except through the reviewed alias list |
| Invalid or zero price | Not ranked |
| Sold-out listings | Marked and not ranked |

## Evaluation
See `evaluation/EVALUATION.md` (28 labeled rows, including deliberate strength, form, release, combination and missing-data mismatches). Re-run with `node evaluation/eval.js`.
Unit tests: `node tests/test.js`.

## Limitations
- Only one real site is supported. Other adapters are unfinished.
- 1mg search results do not state the ingredient for many brand names, so those listings need manual verification.
- The catalog is synthetic, so alternative-medicine savings are not real. Replace it with a sourced dataset (for example official Jan Aushadhi data, subject to its terms).
- The labeled set is small and hand-labeled; the metrics apply to that set only.
- Site layouts and APIs can change without notice and break an adapter.
