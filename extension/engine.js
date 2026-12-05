var Engine = (function () {
  const M = typeof CartOptima !== "undefined" ? CartOptima : require("./matcher.js");
  const STOP = ["mg", "mcg", "g", "ml", "tablet", "tablets", "tab", "capsule", "capsules", "syrup", "gel", "cream", "er", "sr", "xr", "ir", "ip"];
  const hasNum = (text, n) => new RegExp("(^|[^0-9.])" + n.replace(".", "\\.") + "([^0-9.]|$)").test(text);

  function parseQuery(q) {
    const toks = M.norm(q).split(" ");
    return {
      strength: M.parseStrength(q),
      form: M.parseForm(q),
      rel: M.parseRelease(q),
      bare: toks.filter(w => /^\d+(\.\d+)?$/.test(w)),
      name: toks.filter(w => w && !/^\d/.test(w) && !STOP.includes(w))
    };
  }

  function classify(q, it) {
    const text = M.norm(it.title + " " + (it.text || ""));
    const words = new Set(text.split(" "));
    const s = M.buildSource(it.title, it.price, it.text || "");
    const why = [];
    const notes = [];
    const ing = s.ingredient ? s.ingredient.split(" ") : [];
    const nameOk = q.name.every(w => words.has(w)) || (ing.length > 0 && q.name.every(w => ing.includes(w)));

    if (!nameOk) {
      const nums = q.strength.map(x => x.split(" ")[0]);
      if (!nums.length || !nums.every(n => hasNum(text, n))) return { status: "rejected", why: ["name not in listing"] };
      why.push("ingredient not stated in listing; open the product page to verify");
    }

    if (q.strength.length) {
      if (s.strength.length) {
        if (s.strength.join("|") !== q.strength.join("|")) return { status: "rejected", why: ["different strength"] };
      } else {
        why.push("strength not stated");
      }
    } else if (q.bare.length) {
      if (!q.bare.every(n => hasNum(text, n))) return { status: "rejected", why: ["different strength"] };
      if (!s.strength.length) notes.push("strength unit not stated in listing");
    }

    if (q.form) {
      if (!s.form) why.push("form not stated");
      else if (s.form !== q.form) return { status: "rejected", why: ["different form"] };
    }

    if (s.release === "extended" && q.rel !== "extended") return { status: "rejected", why: ["extended-release product"] };
    if (q.rel === "extended" && s.release !== "extended") return { status: "rejected", why: ["not extended-release"] };
    if (it.inStock === false || /\[sold out\]/i.test(it.title)) why.push("sold out");

    return { status: why.length ? "verify" : "match", why, notes, s };
  }

  function sortRows(rows, mode = "price") {
    const list = [...rows];
    list.sort((a, b) => {
      const stockDiff = (b.inStock !== false ? 1 : 0) - (a.inStock !== false ? 1 : 0);
      if (stockDiff !== 0) return stockDiff;
      if (mode === "perUnit") {
        const pu = (a.perUnit ?? Infinity) - (b.perUnit ?? Infinity);
        if (pu !== 0) return pu;
        return a.price - b.price;
      }
      const pr = a.price - b.price;
      if (pr !== 0) return pr;
      return (a.perUnit ?? Infinity) - (b.perUnit ?? Infinity);
    });
    return list;
  }

  function rank(qs, items) {
    const q = parseQuery(qs);
    const out = { match: [], verify: [], rejected: 0 };
    const cand = [];

    for (const it of items) {
      const c = classify(q, it);
      if (c.status === "rejected") {
        out.rejected++;
        continue;
      }
      const per = M.unitPrice(it.price, c.s.qty);
      const nk = c.s.strength.length ? c.s.strength.map(x => x.split(" ")[0]).join("+") : (q.bare.find(n => hasNum(M.norm(it.title), n)) || "?");
      const inStock = it.inStock !== undefined ? Boolean(it.inStock) : !/\[sold out\]/i.test(it.title);
      const packSize = it.packSize || (c.s.qty ? `${c.s.qty}${c.s.unit ? " " + c.s.unit : ""}` : null);
      const row = {
        ...it,
        medicineName: it.medicineName || String(it.title || "").replace(/\s*\[sold out\]\s*/gi, "").trim(),
        packSize,
        inStock,
        stockStatus: it.stockStatus || (inStock ? "In Stock" : "Out of Stock"),
        qty: c.s.qty,
        unit: c.s.unit,
        perUnit: per ? +per.toFixed(2) : null,
        release: c.s.release,
        why: [...c.why],
        notes: c.notes || [],
        key: [nk, c.s.form, c.s.unit].join("|")
      };
      if (c.status === "match" && per) cand.push(row);
      else {
        if (c.status === "match") row.why.push("pack size not found");
        out.verify.push(row);
      }
    }

    const cnt = {};
    cand.forEach(r => { cnt[r.key] = (cnt[r.key] || 0) + 1; });
    const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
    cand.forEach(r => {
      if (r.key === top) out.match.push(r);
      else {
        r.why.push("different strength/form/pack unit from most listings; refine your search");
        out.verify.push(r);
      }
    });

    out.match.sort((a, b) => a.perUnit - b.perUnit);
    out.verify.sort((a, b) => a.price - b.price);

    if (out.match.length > 1) {
      const hi = out.match.at(-1).perUnit;
      const lo = out.match[0].perUnit;
      out.spread = +(((hi - lo) / hi) * 100).toFixed(1);
    }

    return out;
  }

  function rankAlternatives(qs, items, options = {}) {
    const q = parseQuery(qs);
    const explicitSalt = options.composition ? M.buildSource("", 1, "Composition: " + options.composition).ingredient : null;
    const queryBuilt = M.buildSource(qs, 1, options.composition ? "Composition: " + options.composition : "");
    let targetSalt = explicitSalt || queryBuilt.ingredient;

    // If salt wasn't in query/options, infer it from listings that match the queried brand name & expose composition
    if (!targetSalt) {
      for (const it of items) {
        const text = M.norm(it.title + " " + (it.text || ""));
        const words = new Set(text.split(" "));
        if (q.name.length && q.name.every(w => words.has(w))) {
          const parsed = M.buildSource(it.title, it.price, it.text || "");
          if (parsed.ingredient && parsed.ingSrc === "page") {
            targetSalt = parsed.ingredient;
            break;
          }
        }
      }
    }

    if (!targetSalt) {
      return { targetSalt: null, match: [], verify: [], rejected: items.length };
    }

    const saltTokens = targetSalt.split("+").map(s => s.trim()).filter(Boolean);
    const out = { targetSalt, match: [], verify: [], rejected: 0 };
    const cand = [];

    for (const it of items) {
      const s = M.buildSource(it.title, it.price, it.text || "");
      const hasSalt = s.ingredient && (
        s.ingredient === targetSalt ||
        saltTokens.every(tok => s.ingredient.includes(tok))
      );
      if (!hasSalt) {
        out.rejected++;
        continue;
      }

      const why = [];
      if (q.strength.length) {
        if (!s.strength.length) why.push("strength not stated");
        else if (s.strength.join("|") !== q.strength.join("|")) {
          out.rejected++;
          continue;
        }
      } else if (q.bare.length) {
        const normText = M.norm(it.title + " " + (it.text || ""));
        if (!q.bare.every(n => hasNum(normText, n))) {
          out.rejected++;
          continue;
        }
      }

      if (q.form) {
        if (!s.form) why.push("form not stated");
        else if (s.form !== q.form) {
          out.rejected++;
          continue;
        }
      }

      if (s.release === "extended" && q.rel !== "extended") {
        out.rejected++;
        continue;
      }
      if (q.rel === "extended" && s.release !== "extended") {
        out.rejected++;
        continue;
      }

      const inStock = it.inStock !== undefined ? Boolean(it.inStock) : !/\[sold out\]/i.test(it.title);
      if (!inStock) why.push("sold out");

      const per = M.unitPrice(it.price, s.qty);
      const nk = s.strength.length ? s.strength.map(x => x.split(" ")[0]).join("+") : (q.bare[0] || "?");
      const packSize = it.packSize || (s.qty ? `${s.qty}${s.unit ? " " + s.unit : ""}` : null);
      const row = {
        ...it,
        medicineName: it.medicineName || String(it.title || "").replace(/\s*\[sold out\]\s*/gi, "").trim(),
        packSize,
        inStock,
        stockStatus: it.stockStatus || (inStock ? "In Stock" : "Out of Stock"),
        qty: s.qty,
        unit: s.unit,
        perUnit: per ? +per.toFixed(2) : null,
        release: s.release,
        matchedSalt: s.ingredient,
        isAlternative: !q.name.every(w => M.norm(it.title).split(" ").includes(w)),
        why,
        notes: [],
        key: [nk, s.form, s.unit].join("|")
      };

      if (!why.length && per) cand.push(row);
      else {
        if (!why.length) row.why.push("pack size not found");
        out.verify.push(row);
      }
    }

    const cnt = {};
    cand.forEach(r => { cnt[r.key] = (cnt[r.key] || 0) + 1; });
    const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
    cand.forEach(r => {
      if (r.key === top) out.match.push(r);
      else {
        r.why.push("different strength/form/pack unit from most listings");
        out.verify.push(r);
      }
    });

    out.match.sort((a, b) => a.price - b.price);
    out.verify.sort((a, b) => a.price - b.price);
    return out;
  }

  const api = { parseQuery, classify, rank, sortRows, rankAlternatives };
  if (typeof module !== "undefined") module.exports = api;
  return api;
})();
