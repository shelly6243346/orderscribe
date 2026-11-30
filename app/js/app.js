/* OrderScribe demo desk. All state stays in localStorage. */
(function (root) {
  var OS = root.OrderScribe;
  var KEY = "orderscribe.demo.v1";
  var UNITS = ["cs", "lb", "kg", "ea", "dz", "bag", "gal", "qt", "jar", "bunch"];
  var UNIT_LABEL = { cs: "case", lb: "lb", kg: "kg", ea: "each", dz: "dozen", bag: "bag", gal: "gal", qt: "quart", jar: "jar", bunch: "bunch" };
  var REASONS = { short: "Short", damaged: "Damaged", wrong: "Wrong item", credit: "Credit" };
  var CHANNEL_NOTE = {
    sms: "Sample SMS. This demo is not connected to a phone.",
    email: "Sample email. This demo is not connected to an inbox.",
    wechat: "Sample WeChat message. This demo is not connected to WeChat.",
    voicemail: "Sample transcript. This demo does not transcribe audio.",
    handwritten: "Sample OCR text. This demo does not read photos.",
    paste: "Typed or pasted in this browser."
  };

  var state = loadState();
  var ui = { query: "", catalogQuery: "", customerQuery: "", filter: "open", toast: "", pasteText: "", pasteCustomer: "", pasteChannel: "sms", pasteOpen: false };
  var toastTimer = 0;

  function loadState() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return OS.seedState();
      var parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 1 || !parsed.catalog || !parsed.messages) return OS.seedState();
      return parsed;
    } catch (err) {
      return OS.seedState();
    }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (err) { ui.toast = "Could not save in this browser."; }
  }

  function customer(id) {
    for (var i = 0; i < state.customers.length; i += 1) {
      if (state.customers[i].id === id) return state.customers[i];
    }
    return null;
  }

  function catalogItem(sku) {
    return OS.findCatalogItem(state.catalog, sku);
  }

  function findMessage(id) {
    for (var i = 0; i < state.messages.length; i += 1) {
      if (state.messages[i].id === id) return state.messages[i];
    }
    return null;
  }

  function parseMessage(message) {
    return OS.parse(message.raw, {
      catalog: state.catalog,
      customers: state.customers,
      customerId: message.customerId,
      receivedAt: message.receivedAt,
      cutoffHour: OS.CUTOFF_HOUR
    });
  }

  function working(message) {
    return message.review || parseMessage(message);
  }

  function ensureReview(message) {
    if (!message.review) message.review = JSON.parse(JSON.stringify(parseMessage(message)));
    return message.review;
  }

  function isPriceFlag(flag) {
    return /^No unit written|^Converted |^Ordered unit /.test(flag);
  }

  function reprice(line) {
    var item = line.sku ? catalogItem(line.sku) : null;
    var money = OS.priceOf(Number(line.qty) || 0, line.unit || null, item);
    line.name = item ? item.name : "";
    line.unitPrice = money.unitPrice;
    line.priceQty = money.priceQty;
    line.pricedUnit = money.pricedUnit;
    line.lineTotal = item ? money.lineTotal : 0;
    line.flags = (line.flags || []).filter(function (flag) { return !isPriceFlag(flag); }).concat(item ? money.flags : []);
  }

  function choiceNeeded(line) {
    return !line.sku || line.status === "ambiguous" || line.status === "unmatched" || !(Number(line.qty) > 0);
  }

  function issuesFor(view) {
    var blocking = [];
    var partial = [];
    (view.lines || []).forEach(function (line) {
      if (choiceNeeded(line)) blocking.push(line);
      else if (line.confidence < 0.85 && (line.flags || []).indexOf("Chosen by rep.") === -1) partial.push(line);
    });
    return { blocking: blocking, partial: partial };
  }

  function needsReview(message) {
    if (message.status === "approved") return false;
    var view = working(message);
    var issues = issuesFor(view);
    return issues.blocking.length > 0 || issues.partial.length > 0 || (view.credits || []).length > 0;
  }

  function passesFilter(message) {
    if (ui.filter === "approved") return message.status === "approved";
    if (ui.filter === "needs-review") return needsReview(message);
    if (ui.filter === "credits") return (working(message).credits || []).length > 0;
    if (ui.filter === "all") return true;
    return message.status !== "approved";
  }

  function matchesQuery(message) {
    var q = OS.normalize(ui.query || "");
    if (!q) return true;
    var person = customer(message.customerId);
    var hay = OS.normalize([message.raw, message.subject, person ? person.name : "", person ? person.buyer : ""].join(" "));
    return hay.indexOf(q) !== -1;
  }

  function visibleMessages() {
    return state.messages.filter(function (message) {
      return passesFilter(message) && matchesQuery(message);
    }).sort(function (a, b) { return a.receivedAt < b.receivedAt ? 1 : -1; });
  }

  function creditKey(messageId, credit) {
    if (credit.source === "sample" && credit.id) return credit.id;
    return [messageId || "seed", credit.reason, credit.qty, credit.sku || credit.query || "", credit.raw || ""].join("|");
  }

  function allCredits() {
    var list = state.seedCredits.map(function (credit) {
      var copy = Object.assign({}, credit, { key: credit.id, source: "sample" });
      copy.queueStatus = state.creditStatus[copy.key] || "open";
      return copy;
    });
    state.messages.forEach(function (message) {
      (working(message).credits || []).forEach(function (credit) {
        var copy = Object.assign({}, credit, {
          customerId: message.customerId,
          messageId: message.id,
          receivedAt: message.receivedAt
        });
        copy.key = creditKey(message.id, credit);
        copy.queueStatus = state.creditStatus[copy.key] || "open";
        list.push(copy);
      });
    });
    return list;
  }

  function openCreditCount() {
    return allCredits().filter(function (credit) { return credit.queueStatus === "open"; }).length;
  }

  function orderFor(messageId) {
    for (var i = 0; i < state.orders.length; i += 1) {
      if (state.orders[i].messageId === messageId) return state.orders[i];
    }
    return null;
  }

  function money(value) {
    return (Number(value) || 0).toLocaleString("en-US", { style: "currency", currency: "USD" });
  }

  function formatWhen(iso) {
    var date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  function sumLines(lines) {
    return (lines || []).reduce(function (total, line) {
      return total + (line.sku ? Number(line.lineTotal) || 0 : 0);
    }, 0);
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    var props = attrs || {};
    Object.keys(props).forEach(function (key) {
      var value = props[key];
      if (value == null || value === false) return;
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = String(value);
      else if (key === "dataset") {
        Object.keys(value).forEach(function (name) { node.dataset[name] = value[name]; });
      } else if (value === true) node.setAttribute(key, "");
      else node.setAttribute(key, String(value));
    });
    (children || []).forEach(function (child) {
      if (child == null || child === false) return;
      node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    });
    return node;
  }

  function logo() {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 32 32");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = '<rect width="32" height="32" rx="8" fill="#F4EFE6"/><path d="M8 10h16M8 15.5h9" stroke="#0F4C4A" stroke-width="1.7" stroke-linecap="round"/><path d="M8.5 21.5l4 4L23.5 13" fill="none" stroke="#9A3B18" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>';
    return svg;
  }

  function badge(channel) {
    return el("span", { class: "badge badge-" + (channel || "paste"), text: (OS.CHANNELS && OS.CHANNELS[channel]) || channel || "Message" });
  }

  function pillFor(line) {
    if (line.status === "ambiguous") return el("span", { class: "pill pill-warn", text: "Choose" });
    if (line.status === "unmatched" || !line.sku) return el("span", { class: "pill pill-bad", text: "No match" });
    if (line.confidence < 0.85 && (line.flags || []).indexOf("Chosen by rep.") === -1) {
      return el("span", { class: "pill pill-warn", text: Math.round(line.confidence * 100) + "% check" });
    }
    return el("span", { class: "pill pill-good", text: Math.round((line.confidence || 1) * 100) + "%" });
  }

  function option(value, text, selected) {
    return el("option", { value: value, text: text, selected: selected ? true : null });
  }

  function unitSelect(message, line, kind, locked) {
    var select = el("select", { "aria-label": "Unit", dataset: { field: "unit", message: message.id, line: line.id, kind: kind } });
    var units = UNITS.slice();
    if (line.unit && units.indexOf(line.unit) === -1) units.unshift(line.unit);
    units.forEach(function (unit) {
      select.appendChild(option(unit, UNIT_LABEL[unit] || unit, unit === line.unit));
    });
    if (locked) select.disabled = true;
    return select;
  }

  function skuSelect(message, line, kind, locked) {
    var select = el("select", { "aria-label": "Catalog item", dataset: { field: "sku", message: message.id, line: line.id, kind: kind } });
    select.appendChild(option("", "Choose an item…", !line.sku));
    if (line.candidates && line.candidates.length) {
      var likely = el("optgroup", { label: "Likely matches" });
      line.candidates.forEach(function (cand) {
        likely.appendChild(option(cand.sku, cand.name + " · " + Math.round(cand.score * 100) + "%", cand.sku === line.sku));
      });
      select.appendChild(likely);
    }
    var grouped = {};
    state.catalog.forEach(function (item) {
      grouped[item.category] = grouped[item.category] || [];
      grouped[item.category].push(item);
    });
    ["Seafood", "Meat", "Produce", "Dairy", "Grocery"].forEach(function (category) {
      if (!grouped[category]) return;
      var group = el("optgroup", { label: category });
      grouped[category].forEach(function (item) {
        group.appendChild(option(item.sku, item.sku + " · " + item.name, item.sku === line.sku));
      });
      select.appendChild(group);
    });
    if (line.sku) select.value = line.sku;
    if (locked) select.disabled = true;
    return select;
  }

  function lineCard(message, line, locked) {
    var classes = "line";
    if (line.source === "history") classes += " is-history";
    if (line.status === "ambiguous") classes += " is-ambiguous";
    else if (line.status === "unmatched" || !line.sku) classes += " is-unmatched";
    else if (line.confidence < 0.85) classes += " is-partial";
    var qty = el("input", {
      type: "number", min: "0", step: "0.01", value: String(line.qty), "aria-label": "Quantity",
      autocomplete: "off", dataset: { field: "qty", message: message.id, line: line.id, kind: "line" }
    });
    if (locked) qty.disabled = true;
    var total = el("span", { class: "line-total", text: line.sku ? money(line.lineTotal) : "—" });
    total.dataset.totalFor = line.id;
    var remove = el("button", { type: "button", class: "btn btn-ghost btn-small", text: "Remove", "aria-label": "Remove line", dataset: { action: "remove-line", message: message.id, line: line.id } });
    if (locked) remove.disabled = true;
    var side = el("div", { class: "line-side" }, [pillFor(line), total, locked ? null : remove]);
    var meta = [];
    if (line.source === "history") meta.push(el("span", { class: "pill pill-gold", text: "From history" }));
    if (line.historyLabel) meta.push(el("span", { class: "tiny", text: line.historyLabel }));
    if (line.sku) meta.push(el("span", { class: "sku", text: line.sku }));
    var flags = (line.flags || []).length
      ? el("ul", { class: "flags" }, line.flags.map(function (flag) { return el("li", { text: flag }); }))
      : null;
    var remember = null;
    if (!locked && line.sku && line.query && line.source !== "history" && !aliasExists(line.sku, line.query)) {
      remember = el("button", {
        type: "button", class: "btn btn-ghost btn-small",
        text: "Remember “" + line.query + "”",
        dataset: { action: "remember", message: message.id, line: line.id }
      });
    }
    return el("article", { class: classes }, [
      el("div", { class: "line-main" }, [qty, unitSelect(message, line, "line", locked), skuSelect(message, line, "line", locked), side]),
      meta.length ? el("div", { class: "msg-meta" }, meta) : null,
      flags,
      remember
    ]);
  }

  function aliasExists(sku, text) {
    var item = catalogItem(sku);
    if (!item) return false;
    var needle = OS.normalize(text);
    return (item.aliases || []).some(function (alias) { return OS.normalize(alias.text) === needle; }) || OS.normalize(item.name) === needle;
  }

  function creditCard(message, credit, locked) {
    var qty = el("input", {
      type: "number", min: "0", step: "0.01", value: String(credit.qty), "aria-label": "Credit quantity",
      dataset: { field: "qty", message: message.id, line: credit.id, kind: "credit" }
    });
    if (locked) qty.disabled = true;
    var reason = el("select", { "aria-label": "Credit reason", dataset: { field: "reason", message: message.id, line: credit.id, kind: "credit" } });
    Object.keys(REASONS).forEach(function (key) { reason.appendChild(option(key, REASONS[key], key === credit.reason)); });
    if (locked) reason.disabled = true;
    var creditTotal = el("span", { class: "line-total", text: credit.sku ? money(credit.lineTotal) : "—" });
    creditTotal.dataset.totalFor = credit.id;
    return el("article", { class: "credit" + (credit.sku ? "" : " is-unmatched") }, [
      el("div", { class: "credit-main" }, [
        qty,
        unitSelect(message, credit, "credit", locked),
        skuSelect(message, credit, "credit", locked),
        el("div", { class: "line-side" }, [reason, creditTotal])
      ]),
      el("p", { class: "tiny", text: credit.raw || "" }),
      (credit.flags || []).length ? el("ul", { class: "flags" }, credit.flags.map(function (flag) { return el("li", { text: flag }); })) : null
    ]);
  }

  function customerSelect(selected, attrs) {
    var select = el("select", attrs || {});
    select.appendChild(option("", "Unassigned", !selected));
    state.customers.forEach(function (person) {
      select.appendChild(option(person.id, person.name, person.id === selected));
    });
    if (selected) select.value = selected;
    return select;
  }

  function route() {
    var hash = (location.hash || "#inbox").replace(/^#/, "");
    var parts = hash.split("/").filter(Boolean);
    return { name: parts[0] || "inbox", rest: parts.slice(1) };
  }

  function syncFilter(current) {
    if (current.name !== "inbox") return;
    if (!current.rest.length) ui.filter = "open";
    else if (current.rest[0] !== "msg") ui.filter = current.rest[0];
  }

  function countOpen() {
    return state.messages.filter(function (message) { return message.status !== "approved"; }).length;
  }

  function sidebar(current) {
    function item(hash, label, count, on) {
      var link = el("a", { href: hash, text: label });
      if (on) link.setAttribute("aria-current", "page");
      if (count != null) link.appendChild(el("span", { class: "count", text: String(count) }));
      return link;
    }
    var name = current.name;
    return el("aside", { class: "sidebar" }, [
      el("a", { class: "brand", href: "#dashboard" }, [
        logo(),
        el("span", {}, [
          el("span", { class: "wordmark" }, ["Order", el("span", { text: "Scribe" })]),
          el("small", { text: "Northline · sample" })
        ])
      ]),
      el("nav", { class: "side-nav", "aria-label": "Demo desk" }, [
        item("#dashboard", "Dashboard", null, name === "dashboard"),
        item("#inbox", "Inbox", countOpen(), name === "inbox"),
        item("#catalog", "Catalog", state.catalog.length, name === "catalog"),
        item("#customers", "Customers", state.customers.length, name === "customers"),
        item("#credits", "Credits", openCreditCount(), name === "credits"),
        item("#orders", "Approved", state.orders.length, name === "orders")
      ]),
      el("div", { class: "side-note" }, [
        el("strong", { text: "Cutoff " + OS.CUTOFF_LABEL }),
        el("p", { text: "Sample setting for this distributor. Messages after 2:00 PM are badged for the next delivery day." }),
        el("button", { type: "button", class: "btn-reset", text: "Reset demo data", dataset: { action: "reset" } }),
        el("div", { class: "side-links" }, [
          el("a", { href: "../index.html", text: "Marketing site" }),
          el("a", { href: "../privacy.html", text: "Privacy" }),
          el("a", { href: "../terms.html", text: "Terms" })
        ])
      ])
    ]);
  }

  function pageHead(kicker, title) {
    return el("header", { class: "topbar" }, [
      el("div", {}, [el("p", { class: "eyebrow", text: kicker }), el("h1", { text: title })]),
      el("p", { class: "honesty", text: "Demo workspace. A built-in matcher and the sample catalog run in this browser. Sample prices, fictional accounts." })
    ]);
  }

  function dashboard() {
    var open = state.messages.filter(function (message) { return message.status !== "approved"; });
    var choices = 0;
    open.forEach(function (message) {
      choices += working(message).lines.filter(choiceNeeded).length;
    });
    var late = state.messages.filter(function (message) { return working(message).afterCutoff && message.status !== "approved"; });
    var channels = {};
    state.messages.forEach(function (message) { channels[message.channel] = (channels[message.channel] || 0) + 1; });
    var max = Math.max.apply(null, Object.keys(channels).map(function (key) { return channels[key]; }).concat([1]));
    var recent = state.messages.slice().sort(function (a, b) { return a.receivedAt < b.receivedAt ? 1 : -1; }).slice(0, 5);
    return [
      pageHead("Sample day · Monday, November 30, 2026", "Order desk"),
      el("div", { class: "main", id: "main", tabindex: "-1" }, [
        el("div", { class: "stack" }, [
          el("p", { class: "tiny", text: "Every count below is computed from the sample messages stored in this browser, plus anything you paste or approve." }),
          el("div", { class: "stats" }, [
            stat("#inbox", String(open.length), "Open messages"),
            stat("#inbox/needs-review", String(choices), "Lines that need a choice"),
            stat("#orders", String(state.orders.length), "Approved orders"),
            stat("#credits", String(openCreditCount()), "Open credits"),
            stat("#inbox", String(late.length), "After the 2:00 PM cutoff")
          ]),
          el("div", { class: "two" }, [
            el("section", { class: "card" }, [
              el("h2", { text: "Channels in the sample inbox" }),
              el("div", { class: "bars" }, Object.keys(channels).map(function (key) {
                return el("div", { class: "bar-row" }, [
                  el("span", { text: OS.CHANNELS[key] || key }),
                  el("span", { class: "bar" }, [el("i", { style: "width:" + Math.round(channels[key] / max * 100) + "%" })]),
                  el("span", { text: String(channels[key]) })
                ]);
              }))
            ]),
            el("section", { class: "card" }, [
              el("h2", { text: "Cutoff reminder" }),
              el("p", { text: late.length
                ? late.length + " open sample message" + (late.length === 1 ? "" : "s") + " arrived after 2:00 PM and " + (late.length === 1 ? "is" : "are") + " marked for the next delivery day in this demo (Tuesday, Dec 1)."
                : "No open message is currently past the sample 2:00 PM cutoff." }),
              el("p", { class: "tiny", text: "The cutoff is a sample setting on Northline Seafood & Provisions, the fictional distributor in this demo." })
            ])
          ]),
          el("section", { class: "card" }, [
            el("h2", { text: "Recent sample messages" }),
            el("div", { class: "table-wrap" }, [
              el("table", {}, [
                el("caption", { class: "sr-only", text: "Recent sample messages" }),
                el("thead", {}, [el("tr", {}, ["Customer", "Channel", "Received", "Status"].map(function (label) { return el("th", { text: label, scope: "col" }); }))]),
                el("tbody", {}, recent.map(function (message) {
                  var person = customer(message.customerId);
                  return el("tr", {}, [
                    el("td", {}, [el("a", { href: "#inbox/msg/" + message.id, text: person ? person.name : "Unassigned" })]),
                    el("td", {}, [badge(message.channel)]),
                    el("td", { text: formatWhen(message.receivedAt) }),
                    el("td", { text: message.status === "approved" ? "Approved" : (needsReview(message) ? "Needs a look" : "Ready") })
                  ]);
                }))
              ])
            ])
          ])
        ])
      ])
    ];
  }

  function stat(href, value, label) {
    return el("a", { class: "stat", href: href }, [
      el("b", { text: value }),
      el("span", { text: label })
    ]);
  }

  function inbox(current) {
    var selectedId = current.rest[0] === "msg" ? current.rest[1] : "";
    var selected = selectedId ? findMessage(selectedId) : null;
    var filters = [
      ["open", "Open"],
      ["needs-review", "Needs a look"],
      ["credits", "Has a credit"],
      ["approved", "Approved"],
      ["all", "All"]
    ];
    return [
      pageHead("Inbox", "Incoming messages"),
      el("div", { class: "main", id: "main", tabindex: "-1" }, [
        el("div", { class: "stack" }, [
          pasteBox(),
          el("div", { class: "between" }, [
            el("div", { class: "filters", role: "navigation", "aria-label": "Filter messages" }, filters.map(function (pair) {
              var link = el("a", { href: "#inbox/" + pair[0], text: pair[1] });
              if (ui.filter === pair[0]) link.setAttribute("aria-current", "page");
              return link;
            })),
            el("input", { id: "inbox-search", class: "search", type: "search", placeholder: "Search sample messages", value: ui.query, "aria-label": "Search messages", dataset: { search: "query" } })
          ]),
          el("div", { class: "split" }, [
            el("div", { class: "msg-list", id: "msg-list" }, messageLinks(selectedId)),
            selected ? review(selected) : el("section", { class: "card empty" }, [
              el("h2", { text: "Select a message" }),
              el("p", { text: "The original text stays on the left of the parsed lines. Ambiguous items, such as a bare “salmon”, wait for a person." })
            ])
          ])
        ])
      ])
    ];
  }

  function messageLinks(selectedId) {
    var list = visibleMessages();
    if (!list.length) return [el("p", { class: "tiny", text: "No messages in this filter." })];
    return list.map(function (message) {
      var person = customer(message.customerId);
      var view = working(message);
      var choices = view.lines.filter(choiceNeeded).length;
      var preview = String(message.raw || "").replace(/\s+/g, " ").slice(0, 88);
      var link = el("a", { class: "msg-link" + (message.id === selectedId ? " is-selected" : ""), href: "#inbox/msg/" + message.id }, [
        el("div", { class: "msg-top" }, [
          el("strong", { text: person ? person.name : "Unassigned" }),
          el("span", { class: "tiny", text: formatWhen(message.receivedAt) })
        ]),
        el("p", { text: preview }),
        el("div", { class: "msg-meta" }, [
          badge(message.channel),
          message.status === "approved" ? el("span", { class: "pill pill-good", text: "Approved" }) : null,
          choices ? el("span", { class: "pill pill-warn", text: choices + " to choose" }) : null,
          view.credits.length ? el("span", { class: "pill pill-gold", text: "Credit" }) : null,
          view.afterCutoff ? el("span", { class: "pill pill-bad", text: "After cutoff" }) : null
        ])
      ]);
      return link;
    });
  }

  function pasteBox() {
    var details = el("details", { class: "card paste", id: "paste-box" });
    if (ui.pasteOpen) details.open = true;
    details.appendChild(el("summary", { text: "Paste a new message" }));
    var form = el("form", { id: "paste-form" }, [
      el("div", { class: "paste-grid" }, [
        el("div", { class: "stack" }, [
          el("div", { class: "row" }, [
            el("div", { class: "field" }, [
              el("label", { for: "paste-customer", text: "Customer" }),
              customerSelect(ui.pasteCustomer, { id: "paste-customer" })
            ]),
            el("div", { class: "field" }, [
              el("label", { for: "paste-channel", text: "Channel" }),
              (function () {
                var select = el("select", { id: "paste-channel" });
                Object.keys(OS.CHANNELS).forEach(function (key) {
                  select.appendChild(option(key, OS.CHANNELS[key], key === (ui.pasteChannel || "sms")));
                });
                return select;
              })()
            ])
          ]),
          el("div", { class: "field" }, [
            el("label", { for: "paste-text", text: "Message" }),
            el("textarea", { id: "paste-text", placeholder: "Try: 10 lb AC, 6 lb salmon, same as last Friday" }, [ui.pasteText])
          ]),
          el("div", { class: "row" }, [
            el("button", { type: "submit", class: "btn", text: "Add to inbox" }),
            el("p", { class: "tiny", text: "The matcher updates as you type. Nothing is uploaded." })
          ])
        ]),
        el("div", {}, [
          el("h2", { text: "Live parse" }),
          el("div", { id: "live-parse" })
        ])
      ])
    ]);
    details.appendChild(form);
    return details;
  }

  function fillPreview() {
    var mount = document.getElementById("live-parse");
    if (!mount) return;
    var text = ui.pasteText || "";
    if (!text.trim()) {
      mount.replaceChildren(el("p", { class: "tiny", text: "Start typing a quantity, a unit, and an item. Shorthand such as AC is in the sample dictionary." }));
      return;
    }
    var parsed = OS.parse(text, {
      catalog: state.catalog,
      customers: state.customers,
      customerId: ui.pasteCustomer || null,
      receivedAt: new Date().toISOString()
    });
    var nodes = [];
    parsed.warnings.forEach(function (warning) { nodes.push(el("p", { class: "tiny", text: warning })); });
    if (!parsed.lines.length && !parsed.credits.length) nodes.push(el("p", { class: "tiny", text: "No order line yet." }));
    parsed.lines.forEach(function (line) {
      nodes.push(el("div", { class: "preview-line" }, [
        el("span", { text: line.qty + " " + (line.unit || "") + " " + (line.name || line.query) }),
        pillFor(line)
      ]));
    });
    parsed.credits.forEach(function (credit) {
      nodes.push(el("div", { class: "preview-line" }, [
        el("span", { text: (REASONS[credit.reason] || "Credit") + " · " + credit.qty + " " + (credit.unit || "") + " " + (credit.name || credit.query) }),
        el("span", { class: "pill pill-gold", text: "Credit" })
      ]));
    });
    mount.replaceChildren.apply(mount, nodes);
  }

  function review(message) {
    var view = working(message);
    var person = customer(message.customerId);
    var locked = message.status === "approved";
    var issues = issuesFor(view);
    var order = orderFor(message.id);
    var hasLines = view.lines.length > 0;
    var hasCredits = view.credits.length > 0;
    var buttonLabel = !hasLines && hasCredits ? "File credits" : "Approve order";
    var approve = el("button", { type: "button", class: "btn", text: locked ? "Approved" : buttonLabel, dataset: { action: "approve", message: message.id } });
    if (locked || issues.blocking.length || (!hasLines && !hasCredits)) approve.disabled = true;
    var note = "";
    if (issues.blocking.length) note = "Choose a catalog item for every flagged line, or remove the line, before approving.";
    else if (issues.partial.length) note = issues.partial.length + " line" + (issues.partial.length === 1 ? " is" : "s are") + " a partial match. Approving accepts " + (issues.partial.length === 1 ? "it" : "them") + ".";
    else if (!hasLines && hasCredits) note = "This message is a credit request. Filing it clears the inbox. Accept the credit on the Credits page.";
    else if (locked && order) note = "Saved as " + order.id + ". The CSV is on Approved orders.";
    else if (locked) note = "Filed. Sample credits stay in the queue until you accept them.";
    var assignId = "assign-" + message.id;
    var assign = customerSelect(message.customerId || "", { id: assignId, "aria-label": "Assign customer", dataset: { field: "customer", message: message.id } });
    if (locked) assign.disabled = true;
    return el("section", { class: "card" }, [
      el("div", { class: "review-head" }, [
        el("div", {}, [
          el("div", { class: "msg-meta" }, [
            badge(message.channel),
            view.afterCutoff ? el("span", { class: "pill pill-bad", text: "After cutoff · next delivery day" }) : null,
            locked ? el("span", { class: "pill pill-good", text: order ? order.id : "Filed" }) : el("span", { class: "pill pill-sea", text: "Sample" })
          ]),
          el("h2", { text: person ? person.name : "Unassigned customer", style: "margin-top:8px" }),
          el("p", { class: "tiny", text: (person ? person.account + " · " + person.buyer + " · " : "") + formatWhen(message.receivedAt) })
        ]),
        el("div", { class: "field" }, [el("label", { for: assignId, text: "Customer" }), assign])
      ]),
      el("div", { class: "review-grid" }, [
        el("div", {}, [
          el("div", { class: "ticket-cap" }, [el("strong", { text: message.subject || "Original message" }), el("span", { class: "tiny", text: "Sample" })]),
          el("pre", { class: "ticket", text: message.raw }),
          el("p", { class: "tiny", text: CHANNEL_NOTE[message.channel] || "" })
        ]),
        el("div", {}, [
          view.warnings.length ? el("div", { class: "warnbox" }, view.warnings.map(function (warning) { return el("p", { text: warning }); })) : null,
          el("div", { class: "lines", style: "margin-top:8px" }, view.lines.map(function (line) { return lineCard(message, line, locked); })),
          hasCredits ? el("h3", { text: "Credit request", style: "margin-top:14px" }) : null,
          hasCredits ? el("div", { class: "lines" }, view.credits.map(function (credit) { return creditCard(message, credit, locked); })) : null,
          locked ? null : el("button", { type: "button", class: "btn btn-ghost btn-small", text: "Add a line", dataset: { action: "add-line", message: message.id }, style: "margin-top:8px" })
        ])
      ]),
      el("div", { class: "review-actions" }, [
        el("div", {}, [
          el("p", { class: "total", text: hasLines ? "Sample total " + money(sumLines(view.lines)) : "No order lines" }),
          note ? el("p", { class: "tiny", text: note }) : null
        ]),
        el("div", { class: "row" }, [
          locked ? el("button", { type: "button", class: "btn btn-ghost", text: "Reopen", dataset: { action: "reopen", message: message.id } }) : el("button", { type: "button", class: "btn btn-ghost", text: "Re-run matcher", dataset: { action: "rerun", message: message.id } }),
          approve
        ])
      ])
    ]);
  }

  function catalog() {
    var q = OS.normalize(ui.catalogQuery || "");
    var items = state.catalog.filter(function (item) {
      if (!q) return true;
      var hay = OS.normalize([item.sku, item.name, item.category].concat((item.aliases || []).map(function (alias) { return alias.text; })).join(" "));
      return hay.indexOf(q) !== -1;
    });
    var aliasRows = [];
    items.forEach(function (item) {
      (item.aliases || []).forEach(function (alias, index) {
        if (q && OS.normalize(alias.text).indexOf(q) === -1 && OS.normalize(item.name).indexOf(q) === -1 && OS.normalize(item.sku).indexOf(q) === -1) return;
        aliasRows.push({ item: item, alias: alias, index: index });
      });
    });
    return [
      pageHead("Sample catalog", "Shorthand and items"),
      el("div", { class: "main", id: "main", tabindex: "-1" }, [
        el("div", { class: "stack" }, [
          el("section", { class: "card" }, [
            el("h2", { text: "Built-in phrases" }),
            el("p", { class: "tiny", text: "These phrases repeat a sample order. Item nicknames, such as AC, live in the alias list and you can add your own." }),
            el("div", { class: "table-wrap" }, [
              el("table", {}, [
                el("caption", { class: "sr-only", text: "Built-in repeat phrases" }),
                el("thead", {}, [el("tr", {}, [el("th", { text: "Phrase", scope: "col" }), el("th", { text: "What the matcher does", scope: "col" })])]),
                el("tbody", {}, OS.PHRASES.map(function (phrase) {
                  return el("tr", {}, [el("td", { text: phrase.label }), el("td", { text: phrase.means })]);
                }))
              ])
            ])
          ]),
          el("section", { class: "card" }, [
            el("h2", { text: "Add an alias" }),
            el("form", { id: "alias-form", class: "row" }, [
              el("div", { class: "field" }, [
                el("label", { for: "alias-sku", text: "Catalog item" }),
                (function () {
                  var select = el("select", { id: "alias-sku", required: true });
                  state.catalog.forEach(function (item) {
                    select.appendChild(option(item.sku, item.sku + " · " + item.name, false));
                  });
                  return select;
                })()
              ]),
              el("div", { class: "field" }, [
                el("label", { for: "alias-text", text: "Shorthand or alias" }),
                el("input", { id: "alias-text", required: true, maxlength: "80", placeholder: "e.g. big shrimp" })
              ]),
              el("button", { type: "submit", class: "btn", text: "Add alias", style: "align-self:end" })
            ])
          ]),
          el("section", { class: "card" }, [
            el("div", { class: "between" }, [
              el("h2", { text: "Alias dictionary" }),
              el("input", { id: "catalog-search", class: "search", type: "search", placeholder: "Search aliases or items", value: ui.catalogQuery, "aria-label": "Search catalog", dataset: { search: "catalogQuery" } })
            ]),
            el("div", { class: "table-wrap" }, [
              el("table", {}, [
                el("caption", { class: "sr-only", text: "Shorthand dictionary" }),
                el("thead", {}, [el("tr", {}, ["Alias", "Item", "SKU", "Source", ""].map(function (label) { return el("th", { text: label, scope: "col" }); }))]),
                el("tbody", {}, aliasRows.map(function (row) {
                  return el("tr", {}, [
                    el("td", { text: row.alias.text }),
                    el("td", { text: row.item.name }),
                    el("td", { class: "sku", text: row.item.sku }),
                    el("td", {}, [el("span", { class: row.alias.source === "user" ? "pill pill-sea" : "pill pill-gold", text: row.alias.source === "user" ? "Added by you" : "Sample" })]),
                    el("td", {}, [el("button", { type: "button", class: "btn btn-ghost btn-small", text: "Remove", dataset: { action: "remove-alias", sku: row.item.sku, alias: row.alias.text } })])
                  ]);
                }))
              ])
            ]),
            el("p", { class: "tiny", text: "Removing a sample alias changes matching in this browser until you reset demo data." })
          ]),
          el("section", { class: "card" }, [
            el("h2", { text: "Sample price list" }),
            el("div", { class: "table-wrap" }, [
              el("table", {}, [
                el("caption", { class: "sr-only", text: "Sample catalog prices" }),
                el("thead", {}, [el("tr", {}, ["SKU", "Item", "Category", "Unit", "Sample price", "Aliases"].map(function (label) { return el("th", { text: label, scope: "col" }); }))]),
                el("tbody", {}, items.map(function (item) {
                  return el("tr", {}, [
                    el("td", { class: "sku", text: item.sku }),
                    el("td", { text: item.name }),
                    el("td", { text: item.category }),
                    el("td", { text: item.unit }),
                    el("td", { class: "num", text: money(item.price) }),
                    el("td", { text: String((item.aliases || []).length) })
                  ]);
                }))
              ])
            ])
          ])
        ])
      ])
    ];
  }

  function customers(current) {
    var selectedId = current.rest[0] || state.customers[0].id;
    var person = customer(selectedId) || state.customers[0];
    var q = OS.normalize(ui.customerQuery || "");
    var people = state.customers.filter(function (row) {
      if (!q) return true;
      return OS.normalize(row.name + " " + row.buyer + " " + row.account).indexOf(q) !== -1;
    });
    return [
      pageHead("Sample customers", "Accounts and history"),
      el("div", { class: "main", id: "main", tabindex: "-1" }, [
        el("div", { class: "two" }, [
          el("div", {}, [
            el("input", { id: "customer-search", class: "search", type: "search", placeholder: "Search accounts", value: ui.customerQuery, "aria-label": "Search customers", dataset: { search: "customerQuery" }, style: "width:100%;margin-bottom:8px" }),
            el("div", {}, people.map(function (row) {
              var link = el("a", { class: "cust-link" + (row.id === person.id ? " is-selected" : ""), href: "#customers/" + row.id }, [
                el("strong", { text: row.name }),
                el("span", { class: "tiny", text: " " + row.account })
              ]);
              return link;
            }))
          ]),
          person ? el("section", { class: "card stack" }, [
            el("div", { class: "msg-meta" }, [badge(person.channel), el("span", { class: "pill pill-gold", text: "Fictional account" })]),
            el("h2", { text: person.name }),
            el("p", { class: "tiny", text: person.buyer + " · " + person.account + " · " + person.phone + " · " + person.email }),
            el("p", { text: person.notes }),
            el("div", { class: "callout" }, [el("p", { text: "“Same as last Friday”, “same as last week”, and “老样子” read this history. The matcher does not invent orders that are not stored here." })]),
            el("h3", { text: "Usual order" }),
            historyTable(person.usual, "Usual order"),
            el("h3", { text: "Order history" }),
            el("div", { class: "stack" }, person.history.map(function (entry) {
              return el("div", {}, [
                el("p", {}, [el("strong", { text: entry.title }), el("span", { class: "tiny", text: " · " + entry.date + ((entry.tags || []).indexOf("last-week") !== -1 ? " · tagged last week" : "") })]),
                historyTable(entry.lines, entry.title)
              ]);
            }))
          ]) : el("p", { text: "No matching account." })
        ])
      ])
    ];
  }

  function historyTable(lines, caption) {
    var priced = (lines || []).some(function (line) { return line.lineTotal != null; });
    var headers = ["Qty", "Unit", "SKU", "Item"].concat(priced ? ["Line total"] : []);
    return el("div", { class: "table-wrap" }, [
      el("table", {}, [
        el("caption", { class: "sr-only", text: caption }),
        el("thead", {}, [el("tr", {}, headers.map(function (label) { return el("th", { text: label, scope: "col" }); }))]),
        el("tbody", {}, (lines || []).map(function (line) {
          var item = catalogItem(line.sku);
          var cells = [
            el("td", { text: String(line.qty) }),
            el("td", { text: line.unit || "" }),
            el("td", { class: "sku", text: line.sku || "" }),
            el("td", { text: line.name || (item ? item.name : "Missing from catalog") })
          ];
          if (priced) cells.push(el("td", { class: "num", text: line.lineTotal != null ? money(line.lineTotal) : "—" }));
          return el("tr", {}, cells);
        }))
      ])
    ]);
  }

  function creditsPage() {
    var rows = allCredits().sort(function (a, b) { return a.receivedAt < b.receivedAt ? 1 : -1; });
    return [
      pageHead("Credits and returns", "Short, damaged, wrong item"),
      el("div", { class: "main", id: "main", tabindex: "-1" }, [
        el("section", { class: "card" }, [
          el("p", { class: "tiny", text: "Amounts use sample prices. Accepting a credit only marks it inside this demo." }),
          rows.length ? el("div", { class: "table-wrap" }, [
            el("table", {}, [
              el("caption", { class: "sr-only", text: "Credit queue" }),
              el("thead", {}, [el("tr", {}, ["When", "Customer", "Reason", "Item", "Qty", "Sample amount", "Status", ""].map(function (label) { return el("th", { text: label, scope: "col" }); }))]),
              el("tbody", {}, rows.map(function (credit) {
                var person = customer(credit.customerId);
                var status = credit.queueStatus;
                return el("tr", {}, [
                  el("td", { text: formatWhen(credit.receivedAt) }),
                  el("td", {}, [credit.messageId ? el("a", { href: "#inbox/msg/" + credit.messageId, text: person ? person.name : "Unassigned" }) : el("span", { text: person ? person.name : "Unassigned" })]),
                  el("td", {}, [el("span", { class: "pill pill-gold", text: REASONS[credit.reason] || credit.reason })]),
                  el("td", { text: credit.name || credit.query || "Needs a choice" }),
                  el("td", { text: String(credit.qty) + " " + (credit.unit || "") }),
                  el("td", { class: "num", text: credit.sku ? money(credit.lineTotal) : "—" }),
                  el("td", { text: status === "accepted" ? "Accepted" : status === "dismissed" ? "Dismissed" : "Open" }),
                  el("td", {}, [el("div", { class: "row" }, status === "open" ? [
                    el("button", { type: "button", class: "btn btn-small", text: "Accept", dataset: { action: "credit-status", key: credit.key, status: "accepted" } }),
                    el("button", { type: "button", class: "btn btn-ghost btn-small", text: "Dismiss", dataset: { action: "credit-status", key: credit.key, status: "dismissed" } })
                  ] : [
                    el("button", { type: "button", class: "btn btn-ghost btn-small", text: "Reopen", dataset: { action: "credit-status", key: credit.key, status: "open" } })
                  ])])
                ]);
              }))
            ])
          ]) : el("p", { text: "No credits in the sample queue." })
        ])
      ])
    ];
  }

  function csvFor(orders) {
    var headers = ["order_id", "approved_at", "customer_name", "customer_account", "channel", "sku", "item_name", "qty", "unit", "unit_price_usd", "line_total_usd", "price_note"];
    var rows = [headers];
    orders.forEach(function (order) {
      var person = customer(order.customerId);
      order.lines.forEach(function (line) {
        rows.push([
          order.id,
          order.approvedAt,
          person ? person.name : "",
          person ? person.account : "",
          order.channel,
          line.sku,
          line.name,
          line.qty,
          line.unit,
          line.unitPrice,
          line.lineTotal,
          "sample price"
        ]);
      });
    });
    return rows.map(function (row) {
      return row.map(function (cell) {
        var text = cell == null ? "" : String(cell);
        return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
      }).join(",");
    }).join("\r\n");
  }

  function ordersPage() {
    var csv = state.orders.length ? csvFor(state.orders) : "";
    return [
      pageHead("Approved orders", "ERP-ready CSV"),
      el("div", { class: "main", id: "main", tabindex: "-1" }, [
        el("div", { class: "stack" }, [
          state.orders.length ? el("section", { class: "card stack" }, [
            el("div", { class: "between" }, [
              el("h2", { text: "Export" }),
              el("div", { class: "row" }, [
                el("button", { type: "button", class: "btn", text: "Download CSV", dataset: { action: "download-csv" } }),
                el("button", { type: "button", class: "btn btn-ghost", text: "Copy CSV", dataset: { action: "copy-csv" } })
              ])
            ]),
            el("p", { class: "tiny", text: "One row per line. Prices are sample prices. The file is built in this browser." }),
            el("label", { class: "sr-only", for: "csv-preview", text: "CSV preview" }),
            el("textarea", { id: "csv-preview", class: "csv", readonly: true }, [csv])
          ]) : el("section", { class: "card empty" }, [
            el("h2", { text: "No approved orders yet" }),
            el("p", { text: "Open a message, resolve any flagged lines, and approve it. The CSV will show up here." }),
            el("a", { class: "btn", href: "#inbox", text: "Go to the inbox" })
          ]),
          el("div", { class: "stack" }, state.orders.map(function (order) {
            var person = customer(order.customerId);
            return el("article", { class: "card" }, [
              el("div", { class: "between" }, [
                el("div", {}, [
                  el("h2", { text: order.id + " · " + (person ? person.name : "Unassigned") }),
                  el("p", { class: "tiny", text: formatWhen(order.approvedAt) + " · " + (OS.CHANNELS[order.channel] || order.channel) + (order.afterCutoff ? " · after cutoff" : "") })
                ]),
                el("strong", { text: money(order.total) })
              ]),
              historyTable(order.lines.map(function (line) { return line; }), order.id)
            ]);
          }))
        ])
      ])
    ];
  }

  function render() {
    var current = route();
    syncFilter(current);
    var active = document.activeElement;
    var restore = null;
    if (active && active.dataset) {
      restore = {
        id: active.id || "",
        field: active.dataset.field || "",
        line: active.dataset.line || "",
        search: active.dataset.search || "",
        start: active.selectionStart,
        end: active.selectionEnd
      };
    }
    var mainScroll = document.querySelector(".main");
    var listScroll = document.getElementById("msg-list");
    var scrollMain = mainScroll ? mainScroll.scrollTop : 0;
    var scrollList = listScroll ? listScroll.scrollTop : 0;
    var view;
    var title = "Order desk";
    if (current.name === "dashboard") { view = dashboard(); title = "Dashboard"; }
    else if (current.name === "catalog") { view = catalog(); title = "Catalog"; }
    else if (current.name === "customers") { view = customers(current); title = "Customers"; }
    else if (current.name === "credits") { view = creditsPage(); title = "Credits"; }
    else if (current.name === "orders") { view = ordersPage(); title = "Approved orders"; }
    else { view = inbox(current); title = "Inbox"; }
    document.title = title + " · OrderScribe";
    var shell = el("div", { class: "app-shell" }, [
      sidebar(current),
      el("div", { class: "workspace" }, view)
    ]);
    var toast = el("div", { id: "toast", class: "toast" + (ui.toast ? " show" : ""), role: "status", text: ui.toast || "" });
    document.getElementById("app").replaceChildren(shell, toast);
    fillPreview();
    var nextMain = document.querySelector(".main");
    var nextList = document.getElementById("msg-list");
    if (nextMain) nextMain.scrollTop = scrollMain;
    if (nextList) nextList.scrollTop = scrollList;
    if (restore && restore.id) {
      var byId = document.getElementById(restore.id);
      if (byId) {
        byId.focus();
        if (restore.start != null && byId.setSelectionRange) {
          try { byId.setSelectionRange(restore.start, restore.end); } catch (err) { /* number inputs */ }
        }
      }
    } else if (restore && restore.field) {
      var selector = '[data-field="' + restore.field + '"][data-line="' + restore.line + '"]';
      var field = document.querySelector(selector);
      if (field) field.focus();
    }
    var selected = document.querySelector(".msg-link.is-selected");
    if (selected && nextList && nextList.scrollHeight > nextList.clientHeight + 8) {
      nextList.scrollTop = Math.max(0, selected.offsetTop - nextList.offsetTop - 8);
    }
  }

  function toast(text) {
    ui.toast = text;
    var node = document.getElementById("toast");
    if (node) {
      node.textContent = text;
      node.classList.add("show");
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      ui.toast = "";
      var live = document.getElementById("toast");
      if (live) {
        live.textContent = "";
        live.classList.remove("show");
      }
    }, 4200);
  }

  function mutateLine(message, kind, lineId, apply) {
    var review = ensureReview(message);
    var list = kind === "credit" ? review.credits : review.lines;
    var line = null;
    for (var i = 0; i < list.length; i += 1) if (list[i].id === lineId) line = list[i];
    if (!line) return;
    apply(line);
    reprice(line);
    save();
  }

  function approve(message) {
    var view = working(message);
    var issues = issuesFor(view);
    if (message.status === "approved" || issues.blocking.length) return;
    if (!view.lines.length && !view.credits.length) return;
    if (view.lines.length) {
      var lines = view.lines.filter(function (line) { return line.sku; }).map(function (line) {
        return {
          sku: line.sku,
          name: line.name,
          qty: line.qty,
          unit: line.unit || line.pricedUnit,
          unitPrice: line.unitPrice,
          lineTotal: line.lineTotal
        };
      });
      var order = {
        id: "OS-" + state.orderSeq,
        messageId: message.id,
        customerId: message.customerId,
        channel: message.channel,
        approvedAt: new Date().toISOString(),
        afterCutoff: !!view.afterCutoff,
        lines: lines,
        total: Math.round(sumLines(view.lines) * 100) / 100
      };
      state.orderSeq += 1;
      state.orders.unshift(order);
      toast(order.id + " approved. Sample prices. The CSV is on Approved orders.");
    } else {
      toast("Credit request filed. Accept it in the credits queue when you are ready.");
    }
    message.status = "approved";
    message.review = JSON.parse(JSON.stringify(view));
    save();
    render();
  }

  function addAlias(sku, text) {
    var cleaned = String(text || "").trim();
    if (!cleaned || !sku) return;
    var item = catalogItem(sku);
    if (!item) return;
    if (aliasExists(sku, cleaned)) {
      toast("That alias is already on " + item.name + ".");
      return;
    }
    var elsewhere = state.catalog.filter(function (other) {
      return other.sku !== sku && aliasExists(other.sku, cleaned);
    });
    item.aliases.push({ text: cleaned, source: "user" });
    save();
    toast(elsewhere.length
      ? "Saved. “" + cleaned + "” is also on " + elsewhere[0].name + ", so the matcher will flag it as ambiguous."
      : "Saved “" + cleaned + "” as shorthand for " + item.name + ".");
    render();
  }

  function downloadCsv() {
    var csv = "\uFEFF" + csvFor(state.orders);
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    var link = el("a", { href: URL.createObjectURL(blob), download: "orderscribe-sample-orders.csv" });
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(link.href); }, 1500);
    toast("Downloaded orderscribe-sample-orders.csv");
  }

  function copyCsv() {
    var area = document.getElementById("csv-preview");
    if (!area) return;
    var text = area.value;
    function fallback() {
      area.focus();
      area.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
      toast(ok ? "CSV copied." : "Select the CSV and copy it.");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast("CSV copied."); }, fallback);
    } else fallback();
  }

  function onClick(event) {
    var node = event.target.closest("[data-action]");
    if (!node) return;
    var action = node.dataset.action;
    var message = node.dataset.message ? findMessage(node.dataset.message) : null;
    if (action === "reset") {
      if (!window.confirm("Reset the demo? This restores sample messages, aliases, and orders in this browser. The waitlist on the marketing page is kept.")) return;
      localStorage.removeItem(KEY);
      state = OS.seedState();
      ui.pasteText = "";
      toast("Demo data restored.");
      render();
      return;
    }
    if (action === "approve" && message) { approve(message); return; }
    if (action === "rerun" && message) {
      message.review = null;
      save();
      toast("Matcher ran again with the current dictionary.");
      render();
      return;
    }
    if (action === "reopen" && message) {
      message.status = "open";
      state.orders = state.orders.filter(function (order) { return order.messageId !== message.id; });
      save();
      toast("Moved back to the inbox. Its approved order was removed.");
      render();
      return;
    }
    if (action === "remove-line" && message) {
      var review = ensureReview(message);
      review.lines = review.lines.filter(function (line) { return line.id !== node.dataset.line; });
      save();
      render();
      return;
    }
    if (action === "add-line" && message) {
      var draft = ensureReview(message);
      draft.lines.push({
        id: "N" + Date.now(),
        raw: "",
        source: "message",
        qty: 1,
        unit: "lb",
        query: "",
        sku: null,
        name: "",
        status: "unmatched",
        confidence: 0,
        candidates: [],
        flags: ["Added by rep."],
        unitPrice: 0,
        priceQty: 1,
        pricedUnit: "lb",
        lineTotal: 0
      });
      save();
      render();
      return;
    }
    if (action === "remember" && message) {
      var current = ensureReview(message);
      var target = null;
      current.lines.forEach(function (line) { if (line.id === node.dataset.line) target = line; });
      if (target && target.sku && target.query) addAlias(target.sku, target.query);
      return;
    }
    if (action === "remove-alias") {
      var item = catalogItem(node.dataset.sku);
      if (!item) return;
      item.aliases = (item.aliases || []).filter(function (alias) { return alias.text !== node.dataset.alias; });
      save();
      toast("Removed “" + node.dataset.alias + "”.");
      render();
      return;
    }
    if (action === "credit-status") {
      state.creditStatus[node.dataset.key] = node.dataset.status;
      save();
      toast(node.dataset.status === "accepted" ? "Credit accepted in this demo." : node.dataset.status === "dismissed" ? "Credit dismissed." : "Credit reopened.");
      render();
      return;
    }
    if (action === "download-csv") { downloadCsv(); return; }
    if (action === "copy-csv") { copyCsv(); }
  }

  function onChange(event) {
    var target = event.target;
    if (target.id === "paste-customer") { ui.pasteCustomer = target.value; fillPreview(); return; }
    if (target.id === "paste-channel") { ui.pasteChannel = target.value; return; }
    if (target.dataset.field === "customer") {
      var message = findMessage(target.dataset.message);
      if (!message) return;
      message.customerId = target.value || null;
      message.review = null;
      save();
      render();
      return;
    }
    if (!target.dataset.field || !target.dataset.message) return;
    var owner = findMessage(target.dataset.message);
    if (!owner || owner.status === "approved") return;
    mutateLine(owner, target.dataset.kind || "line", target.dataset.line, function (line) {
      if (target.dataset.field === "unit") line.unit = target.value;
      if (target.dataset.field === "reason") line.reason = target.value;
      if (target.dataset.field === "sku") {
        line.sku = target.value || null;
        line.status = line.sku ? "matched" : "unmatched";
        line.confidence = line.sku ? 1 : 0;
        line.flags = (line.flags || []).filter(function (flag) {
          return !/^Several catalog|^No catalog|^Partial match|^Chosen by rep/.test(flag);
        });
        if (line.sku) line.flags.unshift("Chosen by rep.");
        var picked = catalogItem(line.sku);
        if (picked && !line.unit) line.unit = picked.unit;
      }
    });
    render();
  }

  function onInput(event) {
    var target = event.target;
    if (target.id === "paste-text") {
      ui.pasteText = target.value;
      fillPreview();
      return;
    }
    if (target.dataset.search) {
      ui[target.dataset.search] = target.value;
      render();
      return;
    }
    if (target.dataset.field === "qty") {
      var message = findMessage(target.dataset.message);
      if (!message || message.status === "approved") return;
      mutateLine(message, target.dataset.kind || "line", target.dataset.line, function (line) {
        line.qty = Number(target.value);
      });
      var total = document.querySelector('[data-total-for="' + target.dataset.line + '"]');
      var review = message.review;
      var line = null;
      var pool = target.dataset.kind === "credit" ? review.credits : review.lines;
      pool.forEach(function (entry) { if (entry.id === target.dataset.line) line = entry; });
      if (total && line) total.textContent = line.sku ? money(line.lineTotal) : "—";
      var totalNode = document.querySelector(".total");
      if (totalNode && message.review) totalNode.textContent = message.review.lines.length ? "Sample total " + money(sumLines(message.review.lines)) : "No order lines";
    }
  }

  function onSubmit(event) {
    if (event.target.id === "paste-form") {
      event.preventDefault();
      var text = (ui.pasteText || "").trim();
      if (!text) { toast("Paste a message first."); return; }
      var customerId = ui.pasteCustomer || OS.detectCustomer(text, state.customers);
      var id = "msg-" + Date.now().toString(36);
      state.messages.unshift({
        id: id,
        channel: ui.pasteChannel || "paste",
        customerId: customerId,
        receivedAt: new Date().toISOString(),
        subject: "Pasted message",
        raw: text,
        status: "open",
        review: null
      });
      ui.pasteText = "";
      ui.pasteOpen = false;
      save();
      toast("Added to the inbox and parsed locally.");
      if (location.hash === "#inbox/msg/" + id) render();
      else location.hash = "#inbox/msg/" + id;
      return;
    }
    if (event.target.id === "alias-form") {
      event.preventDefault();
      var sku = document.getElementById("alias-sku").value;
      var text = document.getElementById("alias-text").value;
      document.getElementById("alias-text").value = "";
      addAlias(sku, text);
    }
  }

  function onToggle(event) {
    if (event.target.id === "paste-box") ui.pasteOpen = event.target.open;
  }

  document.addEventListener("click", onClick);
  document.addEventListener("change", onChange);
  document.addEventListener("input", onInput);
  document.addEventListener("submit", onSubmit);
  document.addEventListener("toggle", onToggle, true);
  window.addEventListener("hashchange", render);
  window.addEventListener("error", function (event) {
    var fatal = document.getElementById("fatal");
    if (!fatal) return;
    fatal.hidden = false;
    fatal.textContent = event.message || "Something in the demo script failed.";
  });

  if (!location.hash) location.hash = "#inbox";
  else render();
})(typeof globalThis !== "undefined" ? globalThis : this);
