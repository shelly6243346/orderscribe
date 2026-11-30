# OrderScribe

OrderScribe is a static demo of an order desk for independent food distributors. Restaurant orders arrive as texts, emails, WeChat messages, voicemail transcripts, and handwritten notes. A rep still retypes them into the ERP. This demo reads those messages in the browser, matches each line to a sample catalog, flags anything unclear, and leaves an order the rep can approve.

The matcher is deterministic JavaScript. It does not call a model. Northline Seafood & Provisions, the restaurants, and the prices are sample data. The prices on the marketing page are hypothetical.

![Harbor & Rye sample order, with the original text beside catalog lines](docs/screenshot.png)

## Pain point

A restaurant does not send a clean purchase order. It sends a text, an email, a WeChat note, a voicemail, or a photo of a handwritten list. The wording is shorthand, it may not be in English, and it often refers to the last order rather than to a SKU. Someone at the distributor reads it and types it into the ERP line by line. The same thread also carries the credit for a short, a damaged case, or the wrong fish. Cutoff still decides whether the line makes the truck.

## Target users

Independent food distributors, and the sales reps and order-desk staff who take those messages and enter them. The sample desk is a seafood and provisions house. The same shape of work shows up wherever a rep retypes a restaurant’s words into a catalog.

## Why it's fundable now

These figures are from other companies’ public pages. They are not OrderScribe results, and OrderScribe is not affiliated with them.

**Asakana, Y Combinator Fall 2026.** Restaurants send orders by email, text, and WeChat, and someone at the distributor retypes them into the ERP. Asakana’s company page says the US has more than 27,000 food distributors and their 100,000 sales reps and back-office staff, and that reps at one customer spend about 30% of their day on this. Source: [Asakana on Y Combinator](https://www.ycombinator.com/companies/asakana).

**Anchr, $5.8 million seed, March 10, 2026.** The GlobeNewswire release says the round was backed by a16z Speedrun and other investors. It reports that one early customer reclaimed roughly 40 percent of daily working time across a team of eight sales representatives by automating order intake from texts and emails. Source: [GlobeNewswire, March 10, 2026](https://www.globenewswire.com/news-release/2026/03/10/3252874/0/en/anchr-raises-5-8m-to-bring-ai-native-automation-to-america-s-food-supply-chain.html).

**Pepper, $50 million Series C.** The Business Wire release says the round was led by Lead Edge Capital, that Pepper serves more than 500 distributors, and that the funding expands its platform, including the Order Agent module. Source: [Business Wire](https://www.businesswire.com/news/home/20260220742173/en/Pepper-Secures-%2450-Million-Series-C-to-Expand-End-to-End-Technology-Platform-for-Independent-Food-Distributors).

## How to run

No install and no build. Open `index.html` in a browser. That works from disk (`file://`) and from GitHub Pages.

GitHub Pages: [https://shelly6243346.github.io/orderscribe/](https://shelly6243346.github.io/orderscribe/)

The marketing page links to the desk at `app/index.html`. The waitlist and the desk both save to `localStorage` in that browser. Reset demo data, inside the desk, restores the sample messages, aliases, and orders. It leaves the waitlist alone.

Try this path:

1. Open the inbox and select Harbor & Rye. `AC` matches albacore. `salmon` stays open until you choose. “Same as last Friday” repeats that account’s sample Friday order.
2. Paste a line such as `4 lb king salmon fillet` and add it to the inbox.
3. Approve an order with no open choices, then download the CSV from Approved orders.
4. On Catalog, add an alias and re-run the matcher.

## Project structure

```
index.html          Marketing page
privacy.html        Privacy placeholder
terms.html          Terms placeholder
css/site.css        Marketing and legal pages
js/waitlist.js      Waitlist, stored locally
favicon.svg
app/index.html      The desk
app/css/app.css
app/js/data.js      Sample catalog, customers, messages
app/js/parser.js    Quantity, unit, item matcher
app/js/app.js       Screens and localStorage
docs/screenshot.png Inbox review
```

Paths are relative, so the site can live at a domain root or under `/orderscribe/` on GitHub Pages.

## Next steps

A production desk would keep the human check and replace the sample pieces:

- Post approved lines into the distributor’s ERP, instead of a CSV.
- Read live SMS, email, and WeChat, and transcribe voicemail and photos with a real speech and OCR service.
- Use a model for the lines the dictionary cannot resolve, still with a person on anything ambiguous.
- Learn aliases from the choices reps confirm, per distributor, and keep them in that distributor’s account rather than in the browser.
- Honor each house’s real cutoff, routes, and catch weights.

The demo is the workflow and the review screen. It is not those integrations.
