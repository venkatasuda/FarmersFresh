# Parallel build plan — Phases 1–5

Goal: build the operations platform in **parallel workstreams** instead of phase-after-phase. Because every surface is a thin client over one database contract, most work is independent once a small shared **kernel** exists.

---

## Step 0 — The shared kernel (build FIRST, unblocks everything)

These few things are needed by two or more streams. Build them first (small, fast) and the rest parallelizes cleanly.

| # | Kernel item | Needed by | Notes |
|---|---|---|---|
| K1 | **Design system + 2 themes** (buttons, cards, tables, KPI tiles, pills, forms, modals, toasts; dark "cockpit" + light "POS") | Cockpit, POS | Pure UI, no backend. Can start immediately. |
| K2 | **App shell + role-based routing** (login → land on cockpit / POS / cashier by capability) | Cockpit, POS | Builds on existing auth + RBAC. |
| K3 | **`src/server/*` domain modules** (thin wrappers over existing RPCs, per the architecture-boundary rule) | Cockpit, POS, Agents | Wrap functions that already exist. |
| K4 | **Idempotency key on sale/order writes** (client-generated UUID in `record_sale` / order writes) | POS offline sync, Agents | Small backend change; the only thing POS sync waits on. |
| K5 | **Proposals table (`agent_actions`) + approval component contract** | Cockpit (shows approvals), Agents (write proposals) | Shared contract between the cockpit UI and the agent backend. |
| K6 | **Contract documentation** (list every ops RPC: inputs, capability, what it writes) | Everyone | The reference all streams build against. |

---

## Step 1 — Four parallel streams (run side by side after the kernel)

### Stream A — Backend / Contract  *(Phase 1 + backend of 4)*
- Audit every ops RPC for the 4 properties (capability check, validation, lock, audit event); close gaps.
- Add idempotency keys (K4) and finish the contract docs (K6).
- Then: **agent gateway (MCP server) + `agent_actions` table (K5)** — the rails for all agents.
- **Produces for others:** hardened RPCs, idempotency, the agent gateway.

### Stream B — Operations cockpit  *(Phase 2)*
- Uses K1 + K2 + K3. Build tile-by-tile against **mostly-existing read RPCs**: KPIs (`business_overview`), live sales, alerts (low stock / expiring batches / cold-chain / delivery delays), orders, procurement, financials, settings, command palette.
- Includes the **approvals panel** (K5 contract) — the slot agents write into.
- **Mostly independent of A** (read RPCs already exist); only new metrics need A.

### Stream C — In-store POS  *(Phase 3)*
- Uses K1 + K2 + K3. Build the sell screen: product grid, **scan-to-add (auto-add + qty increment)**, weigh-to-order, tender (cash/UPI/card), receipt, shift open/close, cash reconciliation, kiosk mode.
- **Offline engine** (IndexedDB cached catalogue + barcode index, queued sales, sync-on-reconnect) — the sync replay is the **only** part that waits on **K4** from Stream A.
- UI + scan + offline cache can all be built before K4 lands; wiring the replay comes last.

### Stream D — AI agents  *(Phase 4 → 5)*
- **Early (parallel):** the read/analysis half of each agent — reorder forecasting (`reorder_suggestions`, `demand_series`), waste/expiry analysis, support draft — all over **existing** RPCs.
- **Integration (waits on A + B):** the **execute** half plugs into the agent gateway (A) and writes proposals into the approvals panel (B).
- **Fan-out (Phase 5):** once the first agent (reorder) proves the pattern, the others (waste, support, cash-reconciliation) are small and parallel.

---

## Hard sequencing (the only things that truly can't overlap)

1. **POS offline sale replay** → needs **K4** (idempotency key) first. *(Everything else in POS can be built in parallel.)*
2. **Agent "execute" actions** → need the **agent gateway (A)** + the **approval panel (B)** + **K5 table**. *(Agent read/analysis can start earlier.)*
3. **Phase 5 extra agents** → come after the **first agent's pattern** is proven in Phase 4.

Everything not on this list can run concurrently.

---

## Suggested team split (even for a solo dev, this is the order that minimises blocking)

- **Start today, in parallel:** K1 (design system) + K6 (contract docs) + K3/K4 (backend) — none block each other.
- **Then fork into:** Stream B (cockpit) and Stream C (POS) simultaneously; Stream A continues hardening + builds the agent gateway.
- **Last:** Stream D integration, then Phase 5 fan-out.

**Net effect:** instead of 1→2→3→4→5 in series (~15–18 weeks), the cockpit, POS, and agent-reads progress together after a ~1-week kernel, cutting calendar time roughly in half.
