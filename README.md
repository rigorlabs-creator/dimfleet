# DimFleet

Browser-local multi-SKU dimensional (DIM) weight calculator, 6-axis 3D box-fit visualizer, Packaging Cliff Radar, and optimal 3–5 stock box-fleet solver by **RigorLabs** (Team Alpha).

- **Live URL:** https://dimfleet.rigorlabs.dev
- **Operating Cost:** `$0.00/mo` (static SPA on Cloudflare Pages, 100% browser-local execution, zero backend servers, zero tracking, zero external fonts)
- **License:** MIT

## Quick Start

```bash
npm install
npm test
npm run build
npm run preview
```

## Key Capabilities

- **Multi-SKU & Single-SKU DIM Engine:** UPS Ground, FedEx Ground (`139`, ceil toggle, AHS & Oversize floors), USPS (`166`, `1,728 cu in` cliff, nonstandard surcharges), and Amazon FBA US 5-tier sizing.
- **25-Box Stock Library + Custom Box CRUD:** 6-axis 3D orientation fit with void %.
- **Packaging Cliff Radar:** Ranked annual savings for `-0.25"`, `-0.50"`, and `-1.00"` packaging trims.
- **Optimal 3–5 Box Fleet Solver:** Compares `K = 3`, `4`, and `5` box fleets over total annual carrier + carton spend.
- **Formula-Safe CSV Import/Export:** First-party RFC-4180 parser and formula-neutralized CSV exporters (Shopify DIM-Adjusted Weight CSV + Full Box-Fleet Spec CSV).
- **Legal & Compliance:** Built-in `/terms`, `/privacy`, `/licenses`, and `/health.json`.
