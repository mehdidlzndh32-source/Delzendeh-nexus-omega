# Revenue launch: practical, compliant first-customer plan

## Current truth

The repository is software scaffolding and demonstration UI. This document and the `revenue.html` service page do not create customers, receive money, verify a payment provider, set a legally valid price, or launch a company in any country. No live billing, payment, FX conversion, wallet custody, or checkout exists. Do not describe demo dashboard figures as revenue.

## First offer to validate

Start with a service the current team can actually deliver, rather than a global marketplace or autonomous settlement product:

**Workflow discovery + one bounded automation pilot**

- Buyer: one named SME/organization with a repeatable, low-risk administrative or content workflow.
- Discovery deliverable: process map, data/permission inventory, risks, pilot scope, fixed acceptance criteria and quote.
- Pilot deliverable: one sandbox-tested workflow, documented manual approval, audit trail, operator guide and rollback steps.
- Optional recurring service: maintenance/review hours with an explicit SLA, support window and monthly report.
- Exclude: money movement, investment/financial advice, medical decisions, industrial safety control, aviation/maritime command, unlicensed data collection, and claims of AI-generated staff or accreditation.

The `revenue.html` lead form opens a mail draft only if `window.DELZENDEH_SALES_EMAIL` is configured in a local script; otherwise it downloads a draft file in the user's browser. It never silently transmits lead data. Add a privacy notice and consent language appropriate to the actual operating country before public launch.

## Price and currency policy

Do not invent a universal USD/IRR price. Quote after scope discovery and confirm: currency, country, taxes/VAT, withholding, payment fees, FX source/date, refund milestones, delivery acceptance, and legal entity. If a buyer requests USD or IRR, offer only rails that the seller is legally eligible to use and the buyer's jurisdiction permits. Do not route around sanctions, KYC/AML, capital controls, banking rules, or provider terms. Do not custody customer funds or promise crypto settlement through this prototype.

A quote should itemize:

1. Professional hours and delivery milestones.
2. Hosting/API/model costs and usage assumptions.
3. Support/SLA scope, exclusions and renewal/cancellation terms.
4. Taxes, payment-provider fee and any explicitly agreed FX treatment.
5. Expiry date, payment due date and acceptance/refund terms.

## 14-day validation sprint

**Days 1–2: readiness** — identify seller/legal entity, country, buyer segment, one service, delivery owner, capacity, sample statement of work, privacy notice and a non-production contact channel.

**Days 3–5: discovery** — ask 10 qualified prospects about the exact process, current hours/cost/errors, existing tools, budget authority, procurement and data constraints. Do not claim results or benchmark numbers without evidence. Record consent and only necessary contact details.

**Days 6–7: offer** — prepare one scope and fixed acceptance test per qualified lead. Price from actual labor/cost and a target margin approved by the business owner. State currency and tax assumptions. Use a written proposal, not automated dynamic pricing.

**Days 8–12: paid pilot** — only with signed SOW, permitted data, access owner and agreed payment terms. Start in a sandbox or read-only shadow mode. Collect baseline and outcome evidence. No unattended external side effects.

**Days 13–14: close and decide** — invoice using an existing lawful provider/process, reconcile payment manually against provider records, capture customer acceptance, analyze gross margin and support load, and choose continue/change/stop. A payment API integration is a separate project after legal/provider review.

## Minimum launch metrics

- Qualified conversations → scoped proposals → signed paid pilots (with denominator and time window).
- Delivery gross margin after human time, cloud, model, tax and payment fees.
- Time-to-first-value, accepted deliverables, rework and support hours.
- Renewal intent and customer retention (do not equate visits/leads with revenue).
- Refund/dispute rate and reconciliation exceptions if real payments exist.

Do not forecast from a handful of observations; show cohort size, uncertainty, currency and period.

## Required go-live gates

- Confirm legal entity, founder authority, tax registration/invoicing and target-country eligibility with qualified counsel/accountant.
- Select one licensed/authorized provider available to the entity and buyer country. Read current pricing/terms from that provider directly; no payment credentials belong in this repository.
- Publish terms, privacy/cookie notice, data controller/contact, retention and deletion process, support hours, refund/cancellation, accessibility and complaint channel.
- Establish bookkeeping and reconciliation in the accounting system; separate USD/IRR ledgers and record FX rate source/time when conversion is lawful and necessary.
- Test transactions only in provider sandbox; then execute a tiny authorized customer payment manually and reconcile before scaling.
- Define incident response, access control/MFA, backup and customer-data deletion before storing inquiries centrally.

## Why not launch x402/crypto first

A low network gas fee is not the total cost or proof of a lawful/usable settlement route. Eligibility, fiat on/off-ramp spread, custody, sanctions screening, refunds, tax, counterparty and irreversible-payment risks may dominate. This repository does not implement x402, Airwallex, Stripe, stablecoins, wallets or payment execution. Evaluate any provider only for a named legal entity, product flow and allowed jurisdictions, using official current documentation and sandbox.

## Next inputs for a real launch

The owner must supply (in private operational systems, never commit secrets): target company/legal entity, first target country and customer segment, chosen offer and delivery capacity, business contact email, privacy/legal reviewer, and a currently approved provider/process for collecting payment. Until those exist, the safest genuine launch is customer discovery and a manual scoped service proposal, not pretending software deployment itself produces revenue.
