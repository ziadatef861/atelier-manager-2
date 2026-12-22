# Hosting research — 18 November 2026

**No paid account, subscription, deployment or customer-data upload was performed.** Free allowances can change. This is a provisional Supabase Free design choice, not a claim that every procurement requirement is verified. Card-free signup and commercial eligibility still require explicit confirmation from current official terms. The current native Node/SQLite API cannot run unchanged in Supabase Edge Functions; a PostgreSQL adapter and independently tested RLS policies remain release blockers.

All linked sources below were accessed on 2026-11-18. UNVERIFIED means no adequate official evidence was captured; it does not mean unlimited or included.

## Comparison

| Provider | Database and files | Network and compute | Projects, inactivity, backup | Billing and decision |
|---|---|---|---|---|
| Supabase Free | 500 MB database/project; 1 GB file storage | 5 GB uncached plus 5 GB cached egress; unlimited API requests subject to resource limits; 50,000 MAU | Two active projects; pause after one week inactivity; automatic backups not included | Free overages can result in restrictions, not automatic conversion to Pro. Best provisional relational fit; explicit card-free/commercial confirmation UNVERIFIED |
| Cloudflare Workers + D1 + R2 | D1 Free 5 GB total; R2 allowance 10 GB-month | Workers Free 100,000 requests/day, 10 ms CPU; D1 5 million rows read/day and 100,000 written/day; R2 1 million Class A/10 million Class B operations/month and no egress fee | D1 Free ten databases; project/inactivity/backup retention details UNVERIFIED | R2 requires a billing subscription and usage can incur charges. Does not satisfy the required hard no-overage arrangement as evaluated |
| Firebase Spark | Firestore free quota is available; full quota table beyond daily operations not independently recorded here | Standard Firestore 50,000 reads, 20,000 writes, 20,000 deletes daily | Free database count, inactivity, free backup and project limits UNVERIFIED | Spark requires no payment method, but Cloud Storage now requires Blaze. Rejected for this photo-based card-free requirement |
| Appwrite Cloud Free | Pricing search capture: 2 GB storage, one database, one bucket; dynamic pricing table should be reconfirmed before signup | Capture: 5 GB bandwidth, 750,000 executions, 75,000 MAU | Capture: two projects, two functions; inactivity pause after seven days of development inactivity, not merely end-user traffic; free automatic backup UNVERIFIED | Free limits disable relevant operations. Card requirement and current commercial eligibility UNVERIFIED. Inactivity policy is a substantial operational risk |

Supabase figures: [pricing](https://supabase.com/pricing), [billing FAQ](https://supabase.com/docs/guides/platform/billing-faq), [subscription management](https://supabase.com/docs/guides/platform/manage-your-subscription). Edge Functions have 256 MB memory, 150 seconds Free wall-clock duration and two seconds CPU per request: [function limits](https://supabase.com/docs/guides/functions/limits).

Cloudflare figures: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [R2 pricing](https://developers.cloudflare.com/r2/pricing/), [R2 subscription setup](https://developers.cloudflare.com/r2/get-started/), [billing FAQ](https://developers.cloudflare.com/billing/understand/faq/). Durable Objects Free adds 100,000 requests/day and 13,000 GB-seconds/day; SQLite allowance is 5 GB with the same daily row allowances: [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/). These separate allowances are not a promise of one combined free service without billing exposure.

Firebase: [plan/payment-method rules](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans), [Firestore quota reference](https://firebase.google.com/docs/firestore/quotas), [standard operations](https://firebase.google.com/docs/firestore/standard-edition), [Storage billing change](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024). Blaze is usage-billed; no fixed safe monthly price is asserted.

Appwrite: [pricing](https://appwrite.io/pricing), [Free limit behavior](https://appwrite.io/docs/advanced/billing/free), [inactivity change](https://appwrite.io/changelog/entry/2026-02-20-1). Dynamic pricing values above are explicitly provisional rather than an assured allowance.

## Regions, terms and reliability

| Provider | Region suitability | Terms and privacy | Reliability and suspension |
|---|---|---|---|
| Supabase | Frankfurt is available and a provisional European choice for Egypt. Closest measured latency is UNVERIFIED; compare actual Cairo latency before deployment | [Terms](https://supabase.com/terms), [privacy](https://supabase.com/privacy), [DPA](https://supabase.com/legal/customer-resources/data-processing-addendum). Specific commercial/free-plan entitlement UNVERIFIED | Free SLA UNVERIFIED; inactivity pause means sync may be unavailable until resumed |
| Cloudflare | Global Workers placement; chosen D1/R2 location, jurisdiction and proximity to Egypt UNVERIFIED | [Terms](https://www.cloudflare.com/terms/), [DPA](https://www.cloudflare.com/cloudflare-customer-dpa/). Specific commercial entitlement UNVERIFIED | Free SLA and inactivity retention UNVERIFIED; quotas must be handled as service failure |
| Firebase | Suitable selected Firestore/Storage region and regional quota costs UNVERIFIED | [Terms](https://firebase.google.com/terms), [privacy](https://firebase.google.com/support/privacy). Commercial eligibility under chosen services UNVERIFIED | Free SLA and backup coverage UNVERIFIED; Storage access requires billing-plan change |
| Appwrite | Frankfurt is listed, alongside New York, Sydney, San Francisco, Singapore and Toronto | [Terms](https://appwrite.io/terms), [privacy](https://appwrite.io/privacy); DPA content UNVERIFIED | Free SLA UNVERIFIED; console reactivation may be required after inactivity |

Region evidence: [Supabase regions](https://supabase.com/docs/guides/platform/regions), [Appwrite regions](https://appwrite.io/docs/products/network/regions). Nothing here represents a legal opinion about Egypt's data-protection or cross-border-transfer obligations. Those questions remain unresolved rather than presumed compliant.

## Footprint model and upgrade exposure

Planning assumptions, not measured production usage: 350 items/shop, five photos/item, average compressed photo 200,000 bytes. Main photos alone consume 350 MB/shop. With 20% allowance reserved for thumbnails and overhead, one Supabase 1 GB storage allowance fits **two such shops** (700 MB); three consume 1.05 GB before overhead and exceed it. A second device downloads another copy but does not double cloud storage. Two full device downloads consume approximately 700 MB/shop before changes, retries and thumbnails.

Illustrative database budget: 17.5 MB item/metadata baseline, 1,000 orders/year at 20 KB = 20 MB, and 5,000 immutable changes/year at 3 KB = 15 MB. Total approximately 52.5 MB/shop in year one, excluding indexes, customer growth, audit growth and retention. At 80% of 500 MB this permits at most seven modeled shops by database space; photo storage constrains the combined system first. Actual usage and overhead must be measured; no capacity guarantee follows from this model.

**Paid upgrade is recurring and is not authorized or enabled.** Supabase Pro starts at $25/month; included storage and quotas do not make it a universal spending cap. Its published allowances include 8 GB database, 100 GB files and 250 GB egress; extra database/storage/egress can be billed. See the live pricing and billing links before any upgrade. Cloudflare Workers Paid starts at $5/month plus usage; D1 additional storage is listed at $0.75/GB-month and R2 Standard storage at $0.015/GB-month. Appwrite Pro starts at $25/month, subject to current plan details. Currency conversion, tax and payment-card fees are UNVERIFIED.

The intended app warnings are 70%, 85% and 95% of configured limits, plus a hard upload stop at the provider allowance. This UI and enforcement are **not implemented yet**. Local encrypted records must remain usable when cloud uploads stop. The present desktop exposes local vault bytes and a null cloud usage value; it must not represent that null as zero. The administrator can now choose a photo limit of 1–20 per item, default five; reducing the limit preserves existing photos and prevents additional imports above the new limit.

## Other options and release feed

Self-hosting Supabase or Appwrite is possible in principle but shifts recurring compute, storage, backup and operational costs to the developer; it is not a verified card-free hosting alternative. No better fully verified match was identified. Installer release-feed hosting, its commercial terms, bandwidth allowance and signature distribution remain UNVERIFIED and must be settled before implementing the updater. No automatic paid fallback is permitted.
