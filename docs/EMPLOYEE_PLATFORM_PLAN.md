# Farmers Fresh — Employee Operations Platform
## Architecture & Phased Development Plan

**Prepared by:** Venky
**Status:** Customer-facing storefront is live. This plan covers the employee-facing operations platform (in-store POS + back-office software) and the AI-agent layer.
**Horizon:** Designed to remain maintainable and extensible for 10+ years.

---

## 1. Executive summary

We have shipped the customer side of Farmers Fresh (storefront, checkout, payments, loyalty, delivery tracking). The next build is the **employee operations platform**: the software our staff use every day to run the store and the business.

It is delivered as **two surfaces on one application and one backend**:

1. **In-store POS (the till)** — a fast, offline-capable sell screen for counter staff.
2. **Operations cockpit (back-office)** — a live command centre for managers and owners: orders, stock, procurement, financials, and AI-agent oversight.

The central design decision is that **business rules live in the database, not the user interface.** Every operation is a permission-checked database function with a full audit trail. This single choice gives us three things at once: longevity (we can rebuild the UI in future years without re-writing the business logic), security (a tampered client cannot cheat the rules), and **AI-agent readiness** (an agent is simply another permission-scoped client of the same functions). Our competitive moat is this operations engine and the agent layer on top of it — not visual styling, which any competitor can copy.

---

## 2. Objectives

- Give every employee a fast, role-appropriate tool for their job.
- Keep the store selling even when the internet drops (offline-first POS).
- Make every money- and stock-moving action secure, permission-checked, and auditable.
- Lay rails so AI agents can safely automate operations (reordering, waste reduction, support) under human approval.
- Keep total cost of ownership low: one codebase, one backend, boring and durable technology.

---

## 3. Guiding architecture — "two surfaces, one brain"

The platform is organised as three layers (rings) around a stable core:

- **The contract (PostgreSQL/Supabase).** Every operation — record a sale, receive a purchase order, adjust stock, mark an order paid — is a database function that (a) checks the caller's capability, (b) validates input, (c) locks rows where concurrency matters, and (d) writes an audit event. This is the stable, slow-changing core.
- **The clients (thin, replaceable).** The POS, the cockpit, a future mobile app, and the AI agents all call the same contract. None of them contain business rules, so none of them can bypass the rules.
- **The agent gateway (new).** A small, permission-scoped service (an MCP server) that lets AI agents drive the contract exactly as a human would — same permissions, same audit.

**Why this lasts 10 years:** user-interface frameworks are replaced every few years; PostgreSQL and SQL are not. By keeping the rules in the database and treating the UI as a disposable skin, the business keeps running through any future UI rewrite. The test for every change: *does the business still run if we delete the frontend?* If yes, we are safe.

---

## 4. The two employee surfaces

| | In-store POS (till) | Operations cockpit (back-office) |
|---|---|---|
| **User** | Counter / cashier staff | Managers, supervisors, owner |
| **Job** | Ring up sales quickly | Run and monitor the business |
| **Key traits** | Full-screen, offline-first, scan/scale, cash drawer, receipt | Live KPIs, alerts, procurement, financials, agent approvals |
| **Must NOT show** | Margins, financials, agents | (role-gated; owner sees all) |
| **Device** | Counter tablet (kiosk mode) | Desktop / tablet |

Both are the **same application and login**; the employee's **role decides which surface they land in**, enforced in the database (a cashier physically cannot reach financials). This is the capability model (`orders.manage`, `procurement.manage`, `financials.read`, etc.) that is already built.

---

## 5. AI-agent strategy

Agents are treated as **permission-scoped employees**, not a separate system:

- **Scoped identity** — each agent has a role with only the capabilities it needs (e.g., the reorder agent holds `procurement.manage` and nothing else), enforced in the database.
- **Suggest vs. execute** — read-only/advisory actions (forecast demand, flag anomalies) run freely; anything that moves money or stock produces a **proposal a human approves with one tap**.
- **Full audit** — every agent action is logged and reversible, in the same event ledger as human actions.
- **One gateway, any model** — a single MCP server over the contract means we are not locked to one AI vendor; whatever model is best in future years can drive the same safe tool surface.

First agents to build (each is a thin wrapper over functions we largely already have): **Reorder/forecasting**, **Waste-reduction** (expiry/markdown), **Support-triage**, **Cash-reconciliation at close**.

---

## 6. Security posture

No system is "unhackable," but this design makes the platform genuinely hard to breach:

- Rules enforced in the database, so a tampered or stolen client cannot escalate privilege, oversell stock, or forge a payment (already verified).
- Row-level security and least-privilege for every human **and** every agent.
- Append-only audit of every money/stock/order action.
- Human-approval gates on anything irreversible.
- Automated security gates in CI (secret scanning, static analysis, dependency audit, database permission tests).

---

## 7. Phased development roadmap

*Effort estimates are indicative for one developer and will be refined per phase.*

### Phase 0 — Foundations (largely complete)
**Goal:** a trustworthy, reproducible, tested base.
- Database contract with capability-based RBAC, append-only ledgers, audit events. ✅
- Security hardening: permission gates, atomic concurrency-safe operations, payment integrity. ✅
- CI pipeline: lint, type-check, architecture boundaries, unit/database/e2e tests, security scans. ✅ (bringing to green)
- Reproducible database baseline. 🟡 (in progress)
**Deliverable:** a secure, tested, reproducible backend — the spine everything else builds on.
**Estimate:** mostly done; ~1 week to finish CI-green + baseline.

### Phase 1 — Harden & complete the operations contract
**Goal:** every operation an employee or agent performs is a secure, audited database function.
- Audit each operations function for the four properties (permission check, validation, lock, audit event); close any gaps.
- Add idempotency keys to POS and payment writes.
- Document the contract so UI and agents build against a known API.
**Deliverable:** a complete, documented operations API.
**Estimate:** ~2 weeks.

### Phase 2 — Operations cockpit (back-office)
**Goal:** replace the basic dashboard with the live operator cockpit (mockup approved).
- Role-based home: KPIs, live sales, operational alerts (low stock, expiring batches, cold-chain, delivery delays).
- Orders, deliveries, stock, procurement, financials, settings — polished and consistent.
- Command palette and keyboard-first navigation.
**Deliverable:** managers and owners run the business from one screen.
**Estimate:** ~3–4 weeks.

### Phase 3 — In-store POS (offline-first)
**Goal:** a till that never stops selling.
- Offline-first PWA: a local catalogue **and barcode index** cached on the device, queued sales, automatic idempotent sync on reconnect.
- **Barcode scan-to-add (supermarket-style — as at Lidl, Aldi, Penny):** scanning a product's barcode **instantly adds it to the running cart with no extra tap or confirmation**; scanning the same item again **increments its quantity automatically**; continuous rapid scanning is supported, with an audible beep and a visual flash confirming each scan. Because the catalogue is cached locally, the lookup is instant and works even offline. Supports USB/Bluetooth keyboard-wedge scanners and the tablet camera. An unknown barcode raises a quick "not found — look up / add" prompt instead of blocking the lane.
- **Weigh-to-order items:** loose meat and produce are priced by weight. The till reads the weight from an integrated counter scale (or accepts a manual entry), and supports **weight-embedded barcodes / PLU codes** so that scanning a scale-printed label adds the correct weight *and* price in one action — exactly as in European supermarkets.
- Tender (cash + UPI/card), receipt printing, shift open/close, and end-of-shift cash reconciliation.
- Kiosk mode for the counter tablet (locked down to the sell screen).
**Deliverable:** a production POS with fast, supermarket-grade scan-to-sell, resilient to internet outages.
**Estimate:** ~4 weeks (largest net-new build).

### Phase 4 — AI-agent gateway + first agent
**Goal:** prove the safe-automation pattern end to end.
- MCP agent gateway over the contract; `agent_actions` audit table; suggest/execute approval model.
- Ship the **reorder/forecasting agent** (highest ROI) with human approval in the cockpit.
**Deliverable:** one agent safely drafting purchase orders for one-tap approval.
**Estimate:** ~3 weeks.

### Phase 5 — Expand agents & optimise
**Goal:** scale automation on proven rails.
- Waste-reduction, support-triage, and cash-reconciliation agents.
- Analytics, reporting, and performance tuning.
**Deliverable:** a self-optimising operation with human oversight.
**Estimate:** ~3–4 weeks, then ongoing.

---

## 8. Maintainability for 10 years

- Keep the database contract stable and **additive** (new versions beside old, never breaking changes).
- Keep the UI thin and disposable; CI is the safety net for every change.
- Prefer durable, boring technology at every fork (PostgreSQL, a web-based PWA over app-store builds, our own permission-checked functions over third-party backends we do not control).

---

## 9. Risks & mitigations

| Risk | Mitigation |
|---|---|
| POS fails during an internet outage | Offline-first design from day one (Phase 3). |
| An AI agent makes a costly mistake | Suggest/execute model — humans approve money/stock actions; everything audited and reversible. |
| Staff privilege misuse | Database-enforced least-privilege; full audit trail. |
| UI framework becomes obsolete | Business logic lives in the database; UI is replaceable without touching it. |
| Scope creep delays launch | Phased delivery; each phase ships independent, usable value. |

---

## 10. Success metrics

- POS uptime, including through internet outages (target: 100% selling capability offline).
- Time to complete a counter sale.
- Stock-outs and waste/expiry value (target: reduced via the reorder and waste agents).
- Share of routine operational decisions handled by agents under human approval.
- Zero privilege-escalation or payment-integrity incidents (enforced and audited).

---

## 11. Immediate next steps

1. Finish Phase 0: bring CI green and commit the reproducible database baseline.
2. Approve Phase 2 cockpit design (mockup available) and begin building it tile-by-tile against live data.
3. Specify Phase 3 POS requirements (hardware: tablet, printer, scanner/scale) for procurement.

---

## 12. Related customer web-app enhancement (separate scope)

> Noted here for completeness. This is a **customer-facing web-app** feature, not part of the employee platform — it would be scheduled on the storefront roadmap, not these phases. It is recorded here so the overall product vision is visible in one place.

**Rich food product pages — "Amazon-style specs, but for food."** When a customer taps a product, open a full detail page (the same pattern as a phone's spec page on Amazon/Flipkart, adapted to groceries and fresh meat):

- **Provenance — "from our own farm."** Which farm and batch produced it, and when it was cut/harvested. *This reuses the farm-traceability data we already have (batches + farms), so it is largely built.*
- **Nutrition label (macros + micros).** A proper nutrition panel: energy (kcal), carbohydrates (incl. sugars), protein, fats (incl. saturated), fibre, sodium, and key vitamins & minerals — shown per 100 g and per serving.
- **Details & specs.** Storage and shelf life, dietary tags (veg / non-veg / vegan / organic / gluten-free), ingredients and allergens (for packed goods), pack size/unit, and origin.
- **Trust signals.** Honest price breakdown and real customer reviews (both already in the storefront).

*Data note:* provenance reuses existing traceability; nutrition and spec fields are a small addition to the product catalogue (new columns / a nutrition table) plus a form in the catalogue admin so staff can fill them in. No change to the core architecture — it is one more client view over the same contract.

---

## 13. Distribution strategy — web / PWA / native (one codebase)

A deliberate channel roadmap so we never maintain parallel products:

- **The customer storefront is already one thing that serves three roles at once:** a **website** (opens in any browser, found on Google, no install), a **web app**, and a **PWA** (installable to the home screen, works offline, can send push). There is no separate "website vs. app" to maintain — it is a single codebase.
- **Now — web / PWA first.** For a new, local, delivery grocery brand this is the capital-efficient, higher-converting choice: customers arrive from a WhatsApp link, Instagram, or Google search and land straight in checkout with no "download our app" barrier (an install step loses a large share of first-time buyers), and the website is what earns free search discovery. Investment here: a polished "Add to Home Screen" prompt and web-push.
- **Later — native, as a wrapper of the *same* app (post product-market fit).** When retention justifies an app-store presence, we do **not** rewrite. We package the existing web app as a native shell — **Capacitor** (iOS + Android) or an Android **Trusted Web Activity** — giving a store listing, native icon, and push, while reusing 100% of the frontend and backend. Result: **one codebase delivered on two channels (web + app stores)**, not two products.
- **What we deliberately avoid:** running a separate website and a separate native app as two codebases — the double-maintenance trap that drains small teams. The thin-client-over-a-stable-contract architecture exists precisely so the native step is a packaging exercise, not a second build.

**Summary:** web/PWA today → native wrapper when traction justifies it → always one codebase.

---

## 14. Scalability & infrastructure evolution

We deliberately run a lean, managed stack now and adopt heavyweight infrastructure only when a real metric demands it — the opposite of premature scaling, which is a common cause of startup failure.

**Current capacity.** The stack (Next.js on Vercel serverless, which auto-scales horizontally; Supabase/Postgres with pooling, read replicas and caching available) comfortably serves far beyond a single store — into the tens of thousands of daily users — before any architectural change. A lightweight queue already exists: the `notifications` outbox + `pg_cron`.

**Adopt-when triggers** (so scale is planned, not cargo-culted):

| Technology | What it's for | We adopt it when |
|---|---|---|
| Read replicas + caching | Relieve database read load | DB CPU is a sustained bottleneck |
| Real queue (Kafka / Redpanda / SQS) | High-volume async event streams | one stream outgrows the Postgres outbox (sustained high throughput / strict ordering at scale) |
| Flink / stream processing | Real-time analytics over massive event streams | we need second-by-second analytics on millions of events |
| Microservices | Independent deploys across teams; a component with very different scaling needs | we have multiple teams, or one component must scale separately |
| Kubernetes | Orchestrating a large container fleet | we outgrow managed serverless or need complex orchestration |
| Terraform / IaC | Reproducible cloud infrastructure | we run multiple environments / several cloud resources beyond managed services |
| GitOps / ArgoCD | Declarative deploys to Kubernetes | once we are on Kubernetes |

The architecture (thin clients over a stable database contract) is designed so each of these can be added **incrementally and surgically**, with no rewrite.

## 15. Production-readiness

**Already in place (the rigor that makes this production-grade, not a prototype):** database-enforced RBAC + row-level security; atomic, concurrency-safe money/stock operations; append-only audit trail; payment-gateway integrity and reconciliation; CI/CD with lint, type-check, architecture-boundary checks, unit/database/e2e tests, and dependency/secret/static-security scanning; a reproducible database baseline.

**Next steps to close for full production confidence (cheap, high-value — these matter far more than heavyweight infra):**

- **Error monitoring & alerting** (e.g., Sentry) plus uptime checks.
- **Verified backups & disaster recovery** (Supabase point-in-time recovery) with a tested restore drill.
- **API rate-limiting / abuse protection** on public endpoints.
- **Load & performance testing** (a k6 smoke test is already in CI; extend it before peak sale events).
- **Basic SLOs and an incident runbook** so outages are handled calmly and consistently.

---

*This plan intentionally separates the durable core (the database contract and security model — our real competitive advantage) from the replaceable surfaces (POS and cockpit UIs). That separation is what lets us move fast now and still be maintainable, secure, and AI-ready a decade from now.*
