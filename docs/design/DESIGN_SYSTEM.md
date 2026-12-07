# Operator Design System (K1) — shadcn/ui

Scope: the **employee surfaces** — the cockpit (dark) and the POS (light). The customer storefront keeps its existing style; all three share the Farmers Fresh green brand.

Stack: **shadcn/ui + Radix + Tailwind v4** (accessible, headless primitives + copy-in components we own and theme).

---

## Step 1 — Initialise (run on your machine, where the build works)

```bash
# from the repo root
npx shadcn@latest init
#  prompts: style = New York · base color = Neutral (we override below) · CSS variables = Yes

# base components we need
npx shadcn@latest add button card table badge input label select \
  dialog dropdown-menu tabs tooltip sonner separator scroll-area \
  skeleton command avatar switch checkbox
```

Then paste the token blocks below into the operator `globals.css` (`:root` = POS/light, `.dark` = cockpit) and run `npm run build`. Paste any errors and I'll fix.

---

## Step 2 — Theme tokens (Farmers Fresh green, mapped to shadcn roles)

### `:root` — POS / light (bright counter)
```
--background:        #f6faf7;   --foreground:        #14231a;
--card:              #ffffff;   --card-foreground:   #14231a;
--popover:           #ffffff;   --popover-foreground:#14231a;
--primary:           #16a34a;   --primary-foreground:#ffffff;
--secondary:         #eef4f0;   --secondary-foreground:#14231a;
--muted:             #eef4f0;   --muted-foreground:  #5f756a;
--accent:            #f0fdf4;   --accent-foreground: #14532d;
--destructive:       #e05a48;   --destructive-foreground:#ffffff;
--border:            #e0e9e3;   --input:             #e0e9e3;   --ring: #16a34a;
--radius:            0.9rem;
--chart-1:#16a34a; --chart-2:#f5b445; --chart-3:#5aa6ef; --chart-4:#e05a48; --chart-5:#15803d;
```

### `.dark` — Cockpit (focused monitoring)
```
--background:        #0a130d;   --foreground:        #eaf3ec;
--card:              #0f1d15;   --card-foreground:   #eaf3ec;
--popover:           #132619;   --popover-foreground:#eaf3ec;
--primary:           #22c55e;   --primary-foreground:#06220f;
--secondary:         #132619;   --secondary-foreground:#eaf3ec;
--muted:             #132619;   --muted-foreground:  #8fa996;
--accent:            #15301f;   --accent-foreground: #bbf7d0;
--destructive:       #ef6a5a;   --destructive-foreground:#06220f;
--border:            #1e3626;   --input:             #1e3626;   --ring: #22c55e;
--chart-1:#22c55e; --chart-2:#f5b445; --chart-3:#5aa6ef; --chart-4:#ef6a5a; --chart-5:#9af3bd;
```

Fonts stay as the app already sets them: **Hanken Grotesk** (body), **Fraunces** (display/headings), mono for order numbers.

Semantic status colours (shared): new = blue `--chart-3`, packing = amber `--chart-2`, out-for-delivery / paid = green `--primary`, cancelled = `--muted-foreground`, alert/critical = `--destructive`.

---

## Step 3 — Component inventory

**Base (from shadcn `add`):** Button, Card, Table, Badge, Input, Label, Select, Dialog, DropdownMenu, Tabs, Tooltip, Sonner (toast), Separator, ScrollArea, Skeleton, **Command** (powers ⌘K palette), Avatar, Switch, Checkbox.

**Composite operator components (we build on top — `src/components/operator/`):**

| Component | Used by | What it is |
|---|---|---|
| `KpiTile` | Cockpit | label + big value + delta + inline sparkline |
| `Sparkline` | Cockpit | tiny inline SVG line/bar |
| `StatusPill` | Both | maps order/sale status → Badge variant |
| `AlertRow` | Cockpit | coloured severity tag + message + time |
| `ApprovalCard` | Cockpit | agent proposal + Approve / Review (the agent↔cockpit contract) |
| `DataTable` | Both | sortable/filterable table wrapper over shadcn Table |
| `TenderButton` | POS | large cash / UPI / card action |
| `WeighBadge` | POS | "weighed on scale · 1.250 kg" captured indicator |
| `OfflineIndicator` | POS | online / "offline · N queued" pill |
| `QtyStepper` | POS | − n + control |

These composites are the only net-new UI code; everything else is shadcn primitives themed by the tokens above. They're shared by both surfaces, so building them once unblocks cockpit **and** POS in parallel.

---

## Why shadcn here

- **Accessible by default** (Radix primitives) — keyboard nav, focus management, ARIA — which a hand-rolled kit usually gets wrong.
- **We own the code** (copied in, not a dependency black box) — no lock-in, fully themeable to the brand.
- **Fast to extend** — new screens assemble from existing primitives instead of bespoke CSS each time.
- Matches the architecture principle: the UI stays thin and replaceable over the stable backend contract.
