# Roadmap

## Security follow-up (2026-12-29)
- [ ] Deploy the hardened CNX PRO alert Worker from `cnx-pro/telegram-worker/worker.js`; parser tests pass, but this separate Worker has no project deployment config and still needs an owner-side Cloudflare release.
- [ ] Confirm whether the public AI tradeline advisor should require Member Access; its endpoint remains public until the owner approves that user-facing restriction.

- [x] Create three pre-made authorized-user tradeline bundles from existing listings, linked from the shop; three automated checks and desktop/mobile guest cart selection passed without changing product approval.

- [x] Add admin-only purchase deadline selection, preview, bulk extensions and audit history; synchronize inventory views; seven date/inventory tests and simulated preview/cancel checks passed.
- [x] Save and read back all 2,500 deadlines; verified shop/detail views and live non-admin update rejection (403), with no product data changes.
- [ ] Revisit expired purchase deadlines after supplier-verified listings are available and an administrator can confirm the audited preview — currently 1,414 expired deadline rows have no matching supplier-verified records, and the signed-in account is not an administrator; no live dates were changed.

- [x] Connect Buyers to new paid-order Telegram chats and editable follow-up drafts; four regression tests and simulated browser flow passed without changing payment records.
- [ ] Verify buyer follow-up with an actual confirmed payment as an administrator — blocked: current requesting account lacks admin access; no real payment executed.

- [x] Restore checkout payment/tutorial tabs, owner-supplied BTC instructions, and private Cash App/Zelle/Venmo contact options without bypassing verified crypto checkout or product eligibility.
- [x] Verify signed-out tradeline browsing, cart, and checkout access.

- [x] Add public Cash App/Venmo YouTube tutorial and shop private-payment note linking to @Cpn_creditboost; preserve payment verification.

- [x] Implement and deploy Cash App Telegram shop choice, validated Cashtag links, buyer review request and owner-only confirmation; 23 unit/regression tests passed and unsigned deployed webhook rejected with 401.
- [ ] Activate and test Cash App purchase in Telegram — blocked: owner declined business $Cashtag form; no real cash payment tested.
- [ ] Run rollback-only manual-payment database regression — blocked: available connection lacks required privileges (42501); migration deployed, not transaction-tested.

- [x] Fix returning Telegram sign-in beyond the first account page; deployed and passed four pagination/error regression tests.
- [x] Reset signup captcha after failed submissions; three mocked browser flows retained values and retried successfully without refresh.

- [x] Handle unavailable checkout items before invoice creation; deployed preflight, live product-to-cart Telegram fallback verified, 18 tests passed; product approval restrictions preserved.

- [x] Redesign homepage and tradelines for readable mobile browsing.
- [x] Add lawful credit-education pricing inquiries and verify saved leads.
- [ ] Display monthly rates — blocked until owner supplies actual rates.
- [x] Send pricing and education inquiries to the owner's Telegram chat and store incoming replies (two real form alerts delivered; synthetic reply storage verified).

- [x] Redesign the Tradelines inventory as a responsive, compact striped table based on the supplied reference.
- [x] Preserve search, sorting, filtering, product details, availability, pagination, and cart actions.
- [x] Verify desktop and mobile scrolling and navigation behavior.
- [x] Audit and fix broken links (sitemap cleaned of nonexistent pages).
- [x] Side-by-side tradeline comparison view.
- [x] AI tradeline advisor that recommends inventory matches.
- [x] Show the brand as "CpnCreditBoost" (no ".com") everywhere it is displayed; keep real cpncreditboost.com URLs.
- [x] Create the site logo and place the emblem in the header; tab icon derived from it.
- [x] Fix the sign-in form so the "Remember me" checkbox no longer blocks submission.
- [x] Crypto checkout foundation (NOWPayments adapter, orders, verified webhooks, Telegram alerts); removed manual payment instructions.
- [ ] Turn on crypto checkout — blocked on merchant coin availability and owner approval of products for sale (credentials saved).
- [x] Verify deployed NOWPayments IPN reachability and strengthen signature, provider reconciliation, and atomic duplicate handling (13 tests passed; unsigned live requests rejected).
- [ ] Verify actual dashboard IPN format, signed sandbox payment, database duplicate retries and Telegram payment alert — blocked on merchant coin availability and an approved test product.
- [ ] Set payout wallet and enable USDT/BTC in NOWPayments — blocked: requires owner's NOWPayments dashboard access (not API-settable with current key).
- [ ] Run one real crypto purchase end to end — blocked: requires sending real crypto to a live invoice.
- [ ] Wire Zelle/Venmo fiat checkout with owner-confirmed payment — blocked on owner's real Zelle/Venmo handles (user skipped providing them).
- [x] Telegram bot orders dashboard: /orders command replies with recent orders (status, amount, buyer); verified live.
- [x] Secure admin panel at /admin listing orders, inquiries and Telegram messages with status actions; admin-only via server check.
- [x] Fulfillment page at /admin/orders/:id: mark paid, save delivery note, mark fulfilled, pre-filled Telegram message to buyer.

## New tasks (19:16)
- [ ] Signup with captcha + Telegram signup option
- [ ] Buyer dashboard tab in admin panel (Telegram buyers + purchase history)
- [ ] Product photos in /shop and channel post (/setphoto command)
- [ ] Fiat Zelle/Venmo payment buttons in bot (needs ZELLE_HANDLE / VENMO_HANDLE secrets)
