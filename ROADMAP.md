# SQNCE roadmap

In priority order. Work goes in planned chats (below); tick items off here when merged.
The same list lives in the claude.ai Project ("SEQNCE / SEQUENCE v1", `claude/sequence-todo.md`), which is the single source of truth. Update both when either changes.

## Planned chats (grouped 26 Nov 2026)

1. ~~Split up `src/App.jsx` + Time Tracking paging/filters~~ (done 29 Nov 2026).
2. ~~**Simpler entry + auto-filled figures** + billing details auto-fill + Quantity fix~~ **Done 30 Nov** (PR #54; `supabase/rates-and-prices.sql` run 30 Nov).
3. ~~**Build clean-up:** install Tailwind properly, Vite upgrade, delete redundant code~~ **Done 2 Dec** (PRs #56, #57, #59; `supabase/remove-claim-invoice-number.sql` run 2 Dec). Clean-up finished by E the same evening.
4. **Test copy + automated tests + hosting move.** ~~Automated tests~~ (2 Dec, PR #58) and ~~hosting moved to Cloudflare~~ (2–3 Dec, PR #61) done. Still to do: the test copy (turns `supabase/` into migrations) + zero-downtime database changes (add first, remove later).
5. **Launch prep:** Supabase Pro + remove keep-alive, check Clerk's session length (no-logout checks), retire Vercel.
6. **Recharts 2 → 3.**
7. **Easier task entry + templates.**
8. **Deadlines overview + receipt attachments.**
9. **Let team members do more** (permissions; full live test).
10. **Client side of money** (money; full live test).

## 1. Before real customers use it

- [x] **Payments, credit notes and refunds** (26 Nov 2026): record payments on an invoice (status Unpaid / Part paid / Paid / Credited); issue credit notes CN-0001… for whole invoices or some lines (full or part amounts), with a PDF; refunds recorded against a credit note, up to what was overpaid. No credit on account; lines credited in full go back to "not yet invoiced"; Amount Spent unchanged; admins only. SQL: `supabase/credit-notes.sql`. Code: `src/InvoiceMoney.jsx`.
- [x] **Organisation Settings screen** (25 Nov 2026): a gear ("Settings") in the header, admins only (members don't see it). Date format (moved here from the invoice preview), business name, address, email, payment details and default VAT rate; the next invoice number is shown, not editable. One Save button; closing with unsaved changes asks first. Desktop: a panel; phone: a full-screen page with a back arrow. No SQL. Code: `src/SettingsDialog.jsx`. Next: refunds and credit notes.
- [ ] **Upgrade Supabase to Pro shortly before launch** (no pausing, daily backups), then delete `.github/workflows/keep-alive.yml`. Until then the workflow keeps the free project awake.
- [x] **Hosting moved to Cloudflare** (3 Dec 2026): Worker `sqnce` (`wrangler.jsonc`), built from GitHub; `sqnce.co.uk` is its custom domain; the three other addresses 308-redirect by Cloudflare redirect rules. Free plan allows commercial use (Vercel's free plan doesn't).
- [ ] **Retire Vercel** about a week after 3 Dec if nothing has gone wrong: E deletes project `project-dashboard-wczx` (also retires `project-dashboard-wczx.vercel.app`), then remove Vercel from `CLAUDE.md`.
- [x] **Automated tests** (2 Dec 2026, PR #58): `npm test` (Vitest) and `supabase/tests/run.sh` (database, throwaway Postgres), run by GitHub with the build on every pull request.
- [x] **Phone app and layout** (done 22 Nov 2026): installable as "SQNCE" (manifest, icons, full screen); below 768px wide the app shows a compact header, bottom tabs Projects / Tasks / Costs / Time, projects as cards (tap for Tasks, Costs, Edit, Invoice, Delete), cost items as stacked rows. Timeline and budget chart are desktop only. Code: `src/PhoneLayout.jsx`.
- [x] **Phone polish** (22 Nov 2026, E's feedback): drag down to refresh on every tab; Invoices in a slide-up panel from a button on Projects; round + button (bottom right) on Projects (new project; 23 Nov), Tasks, Costs (item or category) and Time; tap the project title to switch project (design a1); List | Overview switch on Projects with "Coming up" countdowns and per-project budget bars (design b1). Code: `src/PhoneOverview.jsx`, `AddButton`/`BottomSheet`/`ProjectTitle` in `src/PhoneLayout.jsx`.
- [x] **Feedback** (24 Nov 2026): "Is this section of the app useful?" thumbs strip (blue, matching the + button; reworded and recoloured 24 Nov) at the bottom of each main section, shown once someone has used the app 1+ day (3 until 24 Nov) and opened that section 3+ times (counted on their device); shrinks to a small thumb after voting; thumbs down offers an optional comment. Always-visible "Feedback" link in the header (Bug / Idea / Other). Only E reads it (Supabase; saved queries at the bottom of `supabase/feedback.sql`). Code: `src/Feedback.jsx`.
- [ ] Idea: **more in Settings** (25 Nov, left out for now): organisation name, default currency for new projects, a "VAT ticked by default" switch, and letting admins change the next invoice number.
- [ ] Idea: **Feedback inbox** screen just for E, instead of reading feedback in Supabase.
- [x] **UK date format** (24 Nov 2026): one setting per organisation (UK by default, US as the option; admins change it in Settings; it was under "Your details" in the invoice preview until 25 Nov). Every date in the app, invoices and PDFs follows it (28 Nov 2026, 28/11/2026 in tight columns, 28 November 2026 on PDFs). Date pickers stay the browser's own, with the date echoed underneath in the organisation's format. Code: `src/dates.jsx`; SQL: `supabase/date-format.sql`.
- [ ] **Brand name is SQNCE** (decided 21 Nov 2026): a SEQUENCE word mark exists in classes 9/42 (Sequence HQ Ltd, billing software). The app's visible text, page title and home-screen name now say SQNCE (22 Nov). Search the UK IPO for SQNCE before filing.
- [ ] **Watch for Cloudflare's registrant-check email** for both domains (Nominet shows name and address "awaiting validation"); unvalidated .uk domains can be suspended.
- [x] **Install Tailwind properly** (2 Dec 2026, PR #57): Tailwind 3.4 built by Vite, CDN script removed; no visual change.
- [ ] **A test copy of the app** (chat 4, part 2). Separate Supabase project + development Clerk; a test build (Cloudflare preview builds if they can take their own build variables, else a second Worker from a `test` branch); turn `supabase/` files into Supabase migrations.
- [ ] **Zero downtime and no logouts.** Database changes add first, ship the code, remove old parts later (never rename or drop what the live app uses); Cloudflare rollback (Worker → Deployments) for bad deploys. At launch: Supabase Pro (no pausing), check Clerk's session length, never change the Clerk instance, keys or main domain once there are customers, switch DNS only once a new host is ready. If code is later lazy-loaded or made offline, add a "new version, refresh" prompt.

## 2. Making it easier to keep building

- [x] **Split up `src/App.jsx`** (29 Nov 2026): no visible change. `App.jsx` is now just sign-in and layout choice; data and actions in `src/dashboard/useDashboard.js`; screens in `src/dashboard/` (desktop sections, phone app and Projects tab, project form, time tracking, dialogs).
- [ ] **More automated tests** as features change (screen checks; Settings and date-format rules in the database tests).
- [x] **Delete redundant code** (2 Dec 2026, PR #59): `claim_invoice_number()` dropped; no unused files or libraries found; `bill-logged-time.sql` kept (it also adds `time_entries.cost_item_id`, needed by `billing-v2.sql`); superseded PR #53 closed.
- [x] **Old merged branches deleted** (E, 2 Dec 2026); only `main` remains.
- [x] **Spare Vercel project `project-dashboard` deleted** (E, 2 Dec 2026). The live app is `project-dashboard-wczx`; each pull request now gets one Vercel build.
- [ ] **Library upgrades:** Recharts 2 → 3 (2.x no longer maintained). (Vite 4 → 8 done 2 Dec, PR #56.)
- [ ] Idea: **Tailwind 3 → 4** (changes some default styles; needs a screenshot check).
- [x] **Time Tracking paging and filters** (29 Nov 2026): newest 50 first, "Show more" loads 50 more ("Showing 50 of 120"); filter by project and From/To dates (Clear filters); total hours and entries for everything that matches. Same on the phone (folded "Filter"). No SQL. Code: `src/dashboard/TimeTracking.jsx`.
- [ ] Idea: **page addresses inside the app** (e.g. `/projects/123`), so links can be shared. Today everything lives at `/`; any other path is a 404.

## 3. Useful for planners

- [ ] **Let team members do more** (tick tasks, log/edit their own time); members can only view today.
- [ ] **Easier task entry (E, 22 Nov).** Quick-add box (Enter adds, stays open), paste a list to add many, edit in place, due date and owner on the same line.
- [ ] **Templates: pre-loaded tasks and costs (E, 22 Nov).** A new event starts with standard tasks and cost categories with typical items and costs in, to adjust. Rules to agree (per organisation, several templates, Quoted at £0 or typical prices).
- [ ] **Event date + deadlines overview:** overdue tasks and unpaid costs across all projects.
- [ ] **Client side of money:** markup or client price per item (invoices are at cost today), "billable to client" flag. Later invoice ideas: deposits, credit kept on account for the next invoice.
- [ ] Smaller: attach a receipt/invoice file to a cost item.

## When to consider Cloudflare

Decided 16 Nov 2026: stay on Supabase for the database (row-level security + Clerk link + ready-made API; Cloudflare D1 is SQLite with none of these, so moving means rewriting the database functions and writing and securing our own API).

- **Hosting only (small move):** when the first paying customer is near and we're on Vercel Hobby, or Vercel's bill grows.
- **Database too (big move):** only if Supabase's bill grows well beyond Pro (roughly £100+/month), its prices, terms or reliability get worse, a developer joins who can own a backend API, or many customers are far from the UK.
