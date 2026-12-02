---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: []
---

Scope: whole app shell (login, selector, panel, salón/POS, cocina, caja, boleta, reportes, gestión). Mode: operate.
Audience/job: cevichería staff by role; demo runs the full sale and shows it in reports.
Constraints: blue is a user brand commitment; standard web controls; real API data only.

## Direction contract
THESIS: The sale is a relay: mesa → barra fría → caja → boleta. Refuses the white-card SaaS dashboard with one blue accent; the shell carries committed colour and the kitchen ticket is the hero.
OWN-WORLD: Cartel chicha translated into the brand's blue (named translation: chicha's black ground → deep cobalt/abyss shell; its fluorescent inks kept as state and signal colours: limón (ready/ok), ají (waiting/alert), rosado chicha (late/critical), cian (in progress)). Big Shoulders Display condensed heavy for numerals, order numbers and section titles; Figtree for UI text. Pale sea-salt ground, white work surfaces, 1px cobalt-tinted hairlines, square-ish radius 10px.
STORY: Staff log in, land on their role's job, move an order one step and see it travel; the admin then sees the same sale in reports and opens the boleta.
FIRST VIEWPORT: Left cobalt rail (role-filtered nav, business/local switcher at top, profile + bell at bottom of header). Admin lands on Resumen: a row of four condensed-number KPIs with a 7-day sparkline, then "En curso" — live orders as relay columns (Por confirmar / En cocina / Listos / Por cobrar) — primary action "Nuevo pedido" top-right in limón on cobalt.
FORM: Grounded candidate 5 of 7 (cartel chicha), seed:df1d780219d3e431. Signature move: comanda tickets with a fluorescent header band and the order number set huge in condensed type, readable from the kitchen pass; the same band marks order numbers everywhere.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
