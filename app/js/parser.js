/* Deterministic order matcher for the OrderScribe demo.
   Quantity + unit + item, scored against the catalog, shorthand, and history.
   No network calls. Same text always produces the same lines. */
(function (root) {
  var OS = root.OrderScribe = root.OrderScribe || {};

  var UNIT_CANON = {
    cs: "cs", case: "cs", cases: "cs", caja: "cs", cajas: "cs", "箱": "cs", "盒": "cs",
    lb: "lb", lbs: "lb", pound: "lb", pounds: "lb", "#": "lb", "磅": "lb", libra: "lb", libras: "lb",
    kg: "kg", kilo: "kg", kilos: "kg", "公斤": "kg", "千克": "kg",
    ea: "ea", each: "ea", pc: "ea", pcs: "ea", piece: "ea", pieces: "ea", pieza: "ea", piezas: "ea",
    "个": "ea", "条": "ea", "只": "ea", "尾": "ea",
    dz: "dz", dozen: "dz", doz: "dz", docena: "dz", docenas: "dz", "打": "dz",
    bag: "bag", bags: "bag", bolsa: "bag", bolsas: "bag", "袋": "bag",
    gal: "gal", gallon: "gal", gallons: "gal", "galón": "gal", galon: "gal", "加仑": "gal",
    qt: "qt", quart: "qt", quarts: "qt",
    jar: "jar", jars: "jar",
    bunch: "bunch", bunches: "bunch"
  };

  var WORD_QTY = {
    a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5,
    six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12
  };

  var CN_DIGIT = { "零": 0, "一": 1, "二": 2, "两": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9 };

  var STOP = {
    de: 1, del: 1, of: 1, the: 1, a: 1, an: 1, para: 1, por: 1, el: 1, la: 1, los: 1, las: 1,
    con: 1, and: 1, y: 1, for: 1, please: 1, fresh: 1, extra: 1
  };

  function foldWidth(value) {
    return String(value || "").replace(/[\uFF10-\uFF19]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0xFF10 + 0x30);
    });
  }

  function normalize(value) {
    return foldWidth(value)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[’']/g, "")
      .replace(/\bu\s*[- ]?\s*15\b/g, "u-15")
      .replace(/[^a-z0-9\u4e00-\u9fff/+.-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function tokenize(value) {
    return normalize(value).split(" ").filter(function (token) {
      return token && !STOP[token];
    });
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function unique(list) {
    var seen = {};
    var out = [];
    list.forEach(function (item) {
      if (!seen[item]) {
        seen[item] = true;
        out.push(item);
      }
    });
    return out;
  }

  function round2(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    var row = [];
    var i;
    var j;
    for (j = 0; j <= b.length; j += 1) row[j] = j;
    for (i = 1; i <= a.length; i += 1) {
      var prev = i - 1;
      row[0] = i;
      for (j = 1; j <= b.length; j += 1) {
        var tmp = row[j];
        var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + cost);
        prev = tmp;
      }
    }
    return row[b.length];
  }

  function aliasList(item) {
    var list = [item.name];
    (item.aliases || []).forEach(function (alias) {
      var text = typeof alias === "string" ? alias : alias.text;
      if (text) list.push(text);
    });
    return list;
  }

  function buildIndex(catalog) {
    var entries = [];
    (catalog || []).forEach(function (item) {
      aliasList(item).forEach(function (alias) {
        entries.push({
          sku: item.sku,
          name: item.name,
          alias: alias,
          norm: normalize(alias),
          tokens: tokenize(alias)
        });
      });
    });
    return entries;
  }

  function scoreEntry(query, entry) {
    var q = normalize(query);
    var a = entry.norm;
    if (!q || !a) return 0;
    if (q === a) return 1;

    var qTokens = tokenize(query);
    var aTokens = entry.tokens;
    var shortAlias = a.length <= 3 || (aTokens.length === 1 && aTokens[0].length <= 3);
    if (shortAlias) {
      if (q === a || qTokens.indexOf(a) !== -1) return 0.99;
      return 0;
    }

    if (q.indexOf(a) !== -1 || a.indexOf(q) !== -1) {
      if (aTokens.length && aTokens.every(function (token) { return qTokens.indexOf(token) !== -1; })) {
        var coverage = aTokens.length / Math.max(qTokens.length, aTokens.length);
        return Math.min(0.98, 0.78 + 0.2 * coverage);
      }
      var ratio = Math.min(q.length, a.length) / Math.max(q.length, a.length);
      return 0.62 + 0.25 * ratio;
    }

    if (!qTokens.length || !aTokens.length) return 0;
    var shared = qTokens.filter(function (token) { return aTokens.indexOf(token) !== -1; });
    if (shared.length) {
      var recall = shared.length / aTokens.length;
      var precision = shared.length / qTokens.length;
      var score = 0.55 * recall + 0.35 * precision;
      if (shared.some(function (token) { return token.length >= 5; })) score += 0.08;
      return Math.min(score, 0.9);
    }

    var fuzzy = 0;
    qTokens.forEach(function (qt) {
      if (qt.length < 4) return;
      aTokens.forEach(function (at) {
        if (at.length < 4) return;
        var sim = 1 - levenshtein(qt, at) / Math.max(qt.length, at.length);
        if (sim > fuzzy) fuzzy = sim;
      });
    });
    if (fuzzy >= 0.82) return 0.72 * fuzzy;
    return 0;
  }

  function rankItems(query, index) {
    var bestBySku = {};
    index.forEach(function (entry) {
      var score = scoreEntry(query, entry);
      if (!bestBySku[entry.sku] || score > bestBySku[entry.sku].score) {
        bestBySku[entry.sku] = { sku: entry.sku, name: entry.name, score: round2(score), alias: entry.alias };
      }
    });
    return Object.keys(bestBySku).map(function (sku) { return bestBySku[sku]; })
      .filter(function (row) { return row.score > 0; })
      .sort(function (a, b) { return b.score - a.score; });
  }

  function decide(ranked) {
    var viable = ranked.filter(function (row) { return row.score >= 0.58; });
    if (!viable.length) {
      return {
        status: "unmatched",
        sku: null,
        name: "",
        confidence: ranked.length ? ranked[0].score : 0,
        candidates: ranked.slice(0, 4)
      };
    }
    var best = viable[0];
    var second = viable[1];
    var close = viable.filter(function (row) { return best.score - row.score < 0.075; });
    if (second && best.score - second.score < 0.075) {
      return {
        status: "ambiguous",
        sku: null,
        name: "",
        confidence: best.score,
        candidates: close.slice(0, 5)
      };
    }
    return {
      status: "matched",
      sku: best.sku,
      name: best.name,
      confidence: best.score,
      candidates: viable.slice(0, 3)
    };
  }

  function unitAlternation() {
    return Object.keys(UNIT_CANON).sort(function (a, b) { return b.length - a.length; })
      .map(escapeRegExp)
      .join("|");
  }

  var UNIT_RE = unitAlternation();
  var WORD_RE = Object.keys(WORD_QTY).sort(function (a, b) { return b.length - a.length; }).join("|");

  function canonUnit(raw) {
    if (!raw) return null;
    var key = String(raw).toLowerCase();
    return UNIT_CANON[key] || UNIT_CANON[normalize(raw)] || null;
  }

  function parseCnNumber(raw) {
    if (!raw) return null;
    if (raw === "十") return 10;
    if (raw.indexOf("十") !== -1) {
      var parts = raw.split("十");
      var tens = parts[0] ? CN_DIGIT[parts[0]] : 1;
      var ones = parts[1] ? CN_DIGIT[parts[1]] : 0;
      if (tens == null || ones == null) return null;
      return tens * 10 + ones;
    }
    if (raw.length === 1 && CN_DIGIT[raw] != null) return CN_DIGIT[raw];
    return null;
  }

  function wordQty(raw) {
    if (raw == null) return null;
    var text = String(raw).toLowerCase();
    if (WORD_QTY[text] != null) return WORD_QTY[text];
    var cn = parseCnNumber(text);
    if (cn != null) return cn;
    var num = Number(text);
    return Number.isFinite(num) ? num : null;
  }

  function findCatalogItem(catalog, sku) {
    for (var i = 0; i < catalog.length; i += 1) {
      if (catalog[i].sku === sku) return catalog[i];
    }
    return null;
  }

  function priceOf(qty, unit, item) {
    var flags = [];
    if (!item) {
      return { unitPrice: 0, priceQty: qty || 0, pricedUnit: unit || "", lineTotal: 0, flags: flags };
    }
    var priceQty = qty;
    var pricedUnit = unit || item.unit;
    if (!unit) {
      pricedUnit = item.unit;
      flags.push("No unit written. Sample price uses the catalog unit (" + item.unit + ").");
    } else if (unit === "kg" && item.unit === "lb") {
      priceQty = round2(qty * 2.20462);
      pricedUnit = "lb";
      flags.push("Converted " + qty + " kg to " + priceQty + " lb for the sample price.");
    } else if (unit === "lb" && item.unit === "kg") {
      priceQty = round2(qty * 0.453592);
      pricedUnit = "kg";
      flags.push("Converted " + qty + " lb to " + priceQty + " kg for the sample price.");
    } else if (unit !== item.unit) {
      flags.push("Ordered unit " + unit + " does not match catalog unit " + item.unit + ". Sample price multiplies the quantity as entered.");
    }
    return {
      unitPrice: item.price,
      priceQty: priceQty,
      pricedUnit: pricedUnit,
      lineTotal: round2(priceQty * item.price),
      flags: flags
    };
  }

  function makeLine(partial, catalog) {
    var decision = partial.decision;
    var item = decision && decision.sku ? findCatalogItem(catalog, decision.sku) : null;
    var money = priceOf(partial.qty, partial.unit, item);
    var flags = (partial.flags || []).concat(money.flags);
    if (decision && decision.status === "ambiguous") {
      var names = decision.candidates.map(function (row) { return row.name; }).join(", ");
      flags.unshift("Several catalog items fit “" + partial.query + "”: " + names + ".");
    } else if (decision && decision.status === "unmatched") {
      flags.unshift("No catalog item fits “" + partial.query + "”.");
    } else if (decision && decision.status === "matched" && decision.confidence < 0.85) {
      flags.push("Partial match (" + Math.round(decision.confidence * 100) + "%). Worth a glance.");
    }
    return {
      id: partial.id || "",
      raw: partial.raw,
      source: partial.source || "message",
      qty: partial.qty,
      unit: partial.unit || (item ? item.unit : ""),
      query: partial.query || "",
      sku: decision ? decision.sku : partial.sku || null,
      name: item ? item.name : (partial.name || ""),
      status: decision ? decision.status : (partial.status || "unmatched"),
      confidence: decision ? decision.confidence : (partial.confidence || 0),
      candidates: decision ? decision.candidates : (partial.candidates || []),
      flags: flags,
      unitPrice: money.unitPrice,
      priceQty: money.priceQty,
      pricedUnit: money.pricedUnit,
      lineTotal: money.lineTotal,
      historyLabel: partial.historyLabel || ""
    };
  }

  function stripLead(value) {
    return String(value || "")
      .replace(/^[-*•]\s*/, "")
      .replace(/^[,，;；\s]+/, "")
      .replace(/^(and|plus|then|also)\b\s*/i, "")
      .replace(/^(再加|另外|还有)\s*/, "")
      .replace(/^(can you put us down for|please (?:send|add|enter|put)|we need|need|put us down for)\s+/i, "")
      .replace(/[?？。!！]+$/g, "")
      .trim();
  }

  function fragmentsOf(orderText) {
    var out = [];
    String(orderText || "").split(/\n/).forEach(function (line) {
      line.split(/\s+and\s+(?=(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d)\b)/i)
        .forEach(function (piece) {
          piece.split(/[,，;；•|]/).forEach(function (part) {
            var cleaned = stripLead(part);
            if (cleaned) out.push(cleaned);
          });
        });
    });
    return out;
  }

  function parseFragment(line) {
    var source = stripLead(line);
    if (!source) return null;
    if (/^\d{1,2}:\d{2}/.test(source)) return null;

    var patterns = [
      new RegExp("^(\\d+(?:\\.\\d+)?)\\s*(" + UNIT_RE + ")(?![a-zA-Z])\\.?\\s*(?:of\\s+|de\\s+|del\\s+)?(.+)$", "i"),
      new RegExp("^(" + WORD_RE + ")\\s+(" + UNIT_RE + ")(?![a-zA-Z])\\.?\\s*(?:of\\s+|de\\s+|del\\s+)?(.+)$", "i"),
      new RegExp("^(.+?)\\s+(\\d+(?:\\.\\d+)?)\\s*(" + UNIT_RE + ")(?![a-zA-Z])\\.?$", "i"),
      new RegExp("^([零一二两三四五六七八九十]+)\\s*(" + UNIT_RE + ")(?![a-zA-Z])\\s*(.+)$"),
      new RegExp("^(.+?)\\s+([零一二两三四五六七八九十]+)\\s*(" + UNIT_RE + ")(?![a-zA-Z])$")
    ];

    var qty;
    var unit;
    var query;
    var match = source.match(patterns[0]);
    if (match) {
      qty = Number(match[1]);
      unit = canonUnit(match[2]);
      query = match[3];
    } else if ((match = source.match(patterns[1]))) {
      qty = wordQty(match[1]);
      unit = canonUnit(match[2]);
      query = match[3];
    } else if ((match = source.match(patterns[2]))) {
      query = match[1];
      qty = Number(match[2]);
      unit = canonUnit(match[3]);
    } else if ((match = source.match(patterns[3]))) {
      qty = parseCnNumber(match[1]);
      unit = canonUnit(match[2]);
      query = match[3];
    } else if ((match = source.match(patterns[4]))) {
      query = match[1];
      qty = parseCnNumber(match[2]);
      unit = canonUnit(match[3]);
    } else if ((match = source.match(new RegExp("^(\\d+(?:\\.\\d+)?|" + WORD_RE + ")\\s+(.+)$", "i")))) {
      qty = wordQty(match[1]);
      unit = null;
      query = match[2];
    } else {
      return null;
    }

    query = String(query || "").replace(/^(of|de|del)\s+/i, "").replace(/\s+/g, " ").trim();
    query = query.replace(/[—–].*$/, "").replace(/[。！？!?].*$/, "").replace(/[，,].*$/, "").trim();
    if (!query || qty == null || qty <= 0) return null;
    if (!/[a-z\u4e00-\u9fff]/i.test(query)) return null;
    return { raw: source, qty: qty, unit: unit, query: query };
  }

  function isCreditText(value) {
    return /credit|shorted|shorts?\b|damaged|damage|wrong item|wrong\b|spoiled|missing|refund|cr[eé]dito|devoluci|dañad|faltante|falt[oó]|少了|少发|坏了|损坏|破损|错了|错发|退货|退换|退回/i.test(value);
  }

  function creditReason(value) {
    if (/damaged|damage|dañad|坏了|损坏|破损/i.test(value)) return "damaged";
    if (/wrong|错了|错发/i.test(value)) return "wrong";
    if (/short|missing|falt|少了|少发/i.test(value)) return "short";
    return "credit";
  }

  function cleanCreditItem(value) {
    return String(value || "")
      .replace(/[’']/g, "")
      .replace(/\b(the|on|yesterdays|yesterday|delivery|was|were|we|also|of|order|this|is|its|at|for|a|an|to|and|our|your|both|those|them|from|that|with|you|can|put|us|down|please|tuesdays|tuesday|wednesdays|wednesday)\b/gi, " ")
      .replace(/[^a-z0-9\u4e00-\u9fff\s/+.-]+/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function parseCreditClause(clause, index, catalog) {
    var reason = creditReason(clause);
    var working = String(clause)
      .replace(/[—–].*$/, "")
      .replace(/\b(please|can you|could you|kindly).*$/i, "")
      .trim();
    if (!working) return null;

    var cn = working.match(/(.+?)(少了|少发|坏了|损坏|破损|错了|错发|退货|退换)\s*(\d+(?:\.\d+)?|[零一二两三四五六七八九十]+)?\s*([^\s]+)?/);
    if (cn && /[\u4e00-\u9fff]/.test(working)) {
      var qtyCn = cn[3] ? wordQty(cn[3]) : null;
      var unitCn = cn[4] ? canonUnit(cn[4]) : null;
      var queryCn = cleanCreditItem(cn[1]);
      if (queryCn && qtyCn) {
        return finishCredit(working, reason, qtyCn, unitCn, queryCn, index, catalog);
      }
    }

    var shortMatch = working.match(new RegExp("\\bshort(?:ed)?\\s+(\\d+(?:\\.\\d+)?|[a-z]+)\\s*(" + UNIT_RE + ")?(?![a-zA-Z])", "i"));
    if (shortMatch) {
      var qty = wordQty(shortMatch[1]);
      var unit = shortMatch[2] ? canonUnit(shortMatch[2]) : null;
      var before = cleanCreditItem(working.slice(0, shortMatch.index));
      var after = cleanCreditItem(working.slice(shortMatch.index + shortMatch[0].length).replace(/\b(on|from|for)\b.*$/i, ""));
      var query = before || after;
      if (qty && query) return finishCredit(working, reason, qty, unit, query, index, catalog);
    }

    var stripped = working.replace(/\b(arrived|was|were|is|got)\b.*$/i, "").trim();
    var fragment = parseFragment(stripped) || parseFragment(working);
    if (!fragment) return null;
    return finishCredit(working, reason, fragment.qty, fragment.unit, fragment.query, index, catalog);
  }

  function finishCredit(raw, reason, qty, unit, query, index, catalog) {
    var decision = decide(rankItems(query, buildIndex(catalog)));
    var line = makeLine({
      id: "C" + (index + 1),
      raw: raw,
      qty: qty,
      unit: unit,
      query: query,
      decision: decision,
      source: "credit"
    }, catalog);
    line.reason = reason;
    return line;
  }

  function partition(text) {
    var orders = [];
    var credits = [];
    String(text || "").split(/\n/).forEach(function (chunk) {
      chunk.split(/(?<=[.!?。！？])\s*/).forEach(function (sentence) {
        var trimmed = sentence.trim();
        if (!trimmed) return;
        if (isCreditText(trimmed)) credits.push(trimmed);
        else orders.push(trimmed);
      });
    });
    return { orderText: orders.join("\n"), creditSentences: credits };
  }

  function phraseRules() {
    return (OS.PHRASES || []).map(function (phrase) {
      return {
        mode: phrase.mode,
        label: phrase.label,
        regex: new RegExp(phrase.patterns.map(escapeRegExp).join("|"), "ig")
      };
    });
  }

  function findModes(text) {
    var modes = [];
    phraseRules().forEach(function (rule) {
      rule.regex.lastIndex = 0;
      if (rule.regex.test(text)) modes.push(rule.mode);
    });
    return unique(modes);
  }

  function stripPhrases(text) {
    var next = text;
    phraseRules().forEach(function (rule) {
      rule.regex.lastIndex = 0;
      next = next.replace(rule.regex, "\n");
    });
    return next;
  }

  function resolveHistory(customer, mode) {
    if (!customer) return { applied: false, reason: "Pick a customer so the matcher can read order history." };
    var history = customer.history || [];
    if (mode === "usual") {
      if (customer.usual && customer.usual.length) {
        return { applied: true, title: "Usual order", date: "", lines: customer.usual, ref: "usual" };
      }
      if (history[0]) return { applied: true, title: history[0].title, date: history[0].date, lines: history[0].lines, ref: history[0].id };
      return { applied: false, reason: "This sample customer has no usual order." };
    }
    if (mode === "last-friday") {
      var friday = null;
      history.forEach(function (entry) {
        if (entry.weekday === 5 && (!friday || entry.date > friday.date)) friday = entry;
      });
      if (!friday) return { applied: false, reason: "No Friday order is stored for this sample customer." };
      return { applied: true, title: friday.title, date: friday.date, lines: friday.lines, ref: friday.id };
    }
    if (mode === "last-week") {
      var tagged = null;
      history.forEach(function (entry) {
        var isTagged = (entry.tags || []).indexOf("last-week") !== -1;
        if (isTagged && (!tagged || entry.date > tagged.date)) tagged = entry;
      });
      if (!tagged) {
        history.forEach(function (entry) {
          if (entry.date >= "2026-11-23" && entry.date <= "2026-11-29" && (!tagged || entry.date > tagged.date)) tagged = entry;
        });
      }
      if (!tagged) return { applied: false, reason: "No last-week order is stored for this sample customer." };
      return { applied: true, title: tagged.title, date: tagged.date, lines: tagged.lines, ref: tagged.id };
    }
    return { applied: false, reason: "That repeat phrase is not in the sample dictionary." };
  }

  function historyLines(resolved, catalog, index) {
    if (!resolved.applied) return [];
    var label = resolved.title + (resolved.date ? " (" + resolved.date + ")" : "");
    return resolved.lines.map(function (entry, i) {
      var item = findCatalogItem(catalog, entry.sku);
      var decision = item
        ? { status: "matched", sku: item.sku, name: item.name, confidence: 0.97, candidates: [{ sku: item.sku, name: item.name, score: 0.97 }] }
        : { status: "unmatched", sku: null, name: "", confidence: 0, candidates: [] };
      return makeLine({
        id: "H" + (i + 1),
        raw: (entry.qty + " " + entry.unit + " " + (item ? item.name : entry.sku)),
        qty: entry.qty,
        unit: entry.unit,
        query: item ? item.name : entry.sku,
        decision: decision,
        source: "history",
        historyLabel: label,
        flags: ["Repeated from " + label + "."]
      }, catalog);
    });
  }

  function detectCustomer(text, customers) {
    var haystack = normalize(text);
    var best = null;
    (customers || []).forEach(function (customer) {
      (customer.matchPhrases || [customer.name]).forEach(function (phrase) {
        var needle = normalize(phrase);
        var longEnough = /[\u4e00-\u9fff]/.test(needle) ? needle.length >= 2 : needle.length >= 4;
        if (longEnough && haystack.indexOf(needle) !== -1) {
          if (!best || needle.length > best.length) best = { id: customer.id, length: needle.length };
        }
      });
    });
    return best ? best.id : null;
  }

  function afterCutoff(receivedAt, cutoffHour) {
    if (!receivedAt) return false;
    var date = new Date(receivedAt);
    if (Number.isNaN(date.getTime())) return false;
    return date.getHours() > cutoffHour || (date.getHours() === cutoffHour && date.getMinutes() > 0);
  }

  function parse(text, options) {
    var opts = options || {};
    var catalog = opts.catalog || OS.CATALOG || [];
    var customers = opts.customers || OS.CUSTOMERS || [];
    var index = buildIndex(catalog);
    var detectedId = opts.customerId || detectCustomer(text, customers);
    var customer = null;
    customers.forEach(function (row) {
      if (row.id === detectedId) customer = row;
    });

    var warnings = [];
    var modes = findModes(text || "");
    var repeats = modes.map(function (mode) {
      var resolved = resolveHistory(customer, mode);
      resolved.mode = mode;
      if (!resolved.applied) warnings.push(resolved.reason);
      else warnings.push("Repeat phrase matched the sample " + (mode === "usual" ? "usual order" : resolved.title) + ".");
      return resolved;
    });

    var stripped = stripPhrases(text || "");
    var parts = partition(stripped);
    var lines = [];
    repeats.forEach(function (resolved) {
      historyLines(resolved, catalog, index).forEach(function (line) { lines.push(line); });
    });

    fragmentsOf(parts.orderText).forEach(function (fragment) {
      var parsed = parseFragment(fragment);
      if (!parsed) return;
      var decision = decide(rankItems(parsed.query, index));
      lines.push(makeLine({
        raw: parsed.raw,
        qty: parsed.qty,
        unit: parsed.unit,
        query: parsed.query,
        decision: decision,
        source: "message"
      }, catalog));
    });

    var seenSku = {};
    lines.forEach(function (line) {
      if (line.source === "history" && line.sku) seenSku[line.sku] = true;
    });
    lines.forEach(function (line) {
      if (line.source === "message" && line.sku && seenSku[line.sku]) {
        line.flags.push("This item is also on the repeated order.");
      }
    });

    var credits = [];
    parts.creditSentences.forEach(function (sentence) {
      sentence.split(/\s+and\s+|\s+y\s+|和/).forEach(function (clause) {
        var credit = parseCreditClause(clause, credits.length, catalog);
        if (credit) credits.push(credit);
      });
    });
    if (parts.creditSentences.length && !credits.length) {
      warnings.push("Credit language was found, but no quantity and item were detected.");
    }

    lines.forEach(function (line, i) { line.id = line.source === "history" ? line.id : "L" + (i + 1); });
    var cutoffHour = opts.cutoffHour == null ? (OS.CUTOFF_HOUR || 14) : opts.cutoffHour;
    var late = afterCutoff(opts.receivedAt, cutoffHour);
    if (late) warnings.push("Received after the sample cutoff (" + (OS.CUTOFF_LABEL || "2:00 PM") + "). Mark it for the next delivery day.");

    return {
      customerId: detectedId || null,
      lines: lines,
      credits: credits,
      repeats: repeats,
      warnings: warnings,
      afterCutoff: late
    };
  }

  OS.normalize = normalize;
  OS.parse = parse;
  OS.detectCustomer = detectCustomer;
  OS.rankItems = rankItems;
  OS.buildIndex = buildIndex;
  OS.findCatalogItem = findCatalogItem;
  OS.priceOf = priceOf;
  OS.afterCutoff = afterCutoff;
})(typeof globalThis !== "undefined" ? globalThis : this);
