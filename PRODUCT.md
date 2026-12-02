# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + Vite + TypeScript (confirmed by the user), Tailwind CSS, Motion, TanStack Query. Static build; the API is the Spring Boot backend `cevicheria-plataforma` (context path `/api`), deployed at https://cevicherias.spring.informaticapp.com/api.

## Users

Staff of independent Peruvian cevicherías (one or several locales per business). Confirmed roles:
- **Administrador del negocio (dueño)**: does everything — KPIs, reports, configuration, and also operates (takes orders, charges, dispatches delivery).
- **Mozo**: tables and orders only.
- **Cajero**: cash shift, charging, receipts (boletas) only.
- **Cevichero / Cocinero**: kitchen screen (comandas) only.
Operational roles never see management or KPIs. Access comes from the backend's permission codes (PEDIDOS, MESAS, COMANDAS, PREPARACION, COBRAR, FACTURAR, CAJA, AUTORIZAR, CONFIGURAR) per business/branch, with owners and SUPERADMIN passing every check.

Primary evaluation scene: a live university demo (Lenguaje de Programación III, UNSM) where the professor asks the team to log in as a restaurant and run the main business process end to end, then see it reflected in reports. Each team must show as many businesses as it has members (5).

## Product Purpose

Cevichavo is a standardized operations system for independent cevicherías: take an order (mesa, para llevar, delivery), send it to the kitchen, mark preparation, charge with several payment methods, issue a boleta, close the order, and see sales in reports. Success = the full sale process completes without leaving the app and the boleta + reports prove it.

## Positioning

Built for the Peruvian cevichería specifically: barra fría vs cocina caliente areas, Yape/Plin next to cash and POS, boleta/factura series, multi-local businesses, sale by plate. Not a generic restaurant POS.

## Operating Context

Tablets and laptops on the restaurant floor and at the cash counter, bright daytime light (cevicherías mostly open for lunch). Kitchen screen viewed at a distance. Demo on a projector/laptop.

## Capabilities and Constraints

- Every request is scoped by businessId + branchId; the user picks business and local after login.
- The backend has no reports endpoint: reports are computed client-side from orders, items, payments and receipts.
- The backend has no CORS configuration: in development the Vite dev server proxies `/api`; in production the frontend must be served from the same origin or CORS must be added.
- Billing flow enforced by the backend: confirm order → bill → payment → verify → cash movement → application (bill becomes PAGADA) → receipt + items + issuer + customer snapshot → issue → close order (requires all items ENTREGADO).
- Businesses for the 5 team members are not confirmed to exist yet (user: "No / no sé"): the app must let an authorized user create a business and its base setup.

## Brand Commitments

- Name: **Cevichavo** (confirmed earlier by the user).
- User asked for blue tones with marine details, an original modern look, no generic template feel. Login with brand on one side and form on the other was liked.
- Language: Spanish (Peru), soles (S/).

## Evidence on Hand

No logo, no photographs, no real customer data. Product images come from `imageUrl` when the catalog has them. Never invent figures in reports; empty states when there is no data.

## Product Principles

1. The sale process is the spine: every screen is one step of take → prepare → charge → prove.
2. Each role sees only its job; nothing disabled-but-visible for roles without permission.
3. Real data only: every number comes from the API; errors from the backend are shown in plain Spanish.
4. Fast on the floor: big targets, few steps, keyboard and touch.

## Accessibility & Inclusion

WCAG AA contrast, touch targets ≥ 44px on operational screens, reduced-motion respected.

<!-- Inferred (labeled): operating light and device context were inferred from the brief, not confirmed. -->
