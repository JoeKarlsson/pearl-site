# Domain and hosting

## Domain

Checked by whois on 2026-12-09:

| Domain | Status |
|---|---|
| pearlmonroe.com | **Registered** since 2016-03-21 at Squarespace Domains; expires 2027-03-21. Check whether it's Pearl's on an old Squarespace or Google Domains account before buying anything else |
| pearlmonroe.net | Available |
| pearlmonroe.art | Available |
| ontheshelfstudio.com | Hers; keep it renewed and 301 every old URL to the new site (map in `inventory.md`) |

Register at Cloudflare Registrar, which sells at cost: .com is about $10.46/yr (possibly $11.17 after Verisign's Nov 2026 increase).

## Moving ontheshelfstudio.com off Squarespace

1. Write down every DNS record first, especially email (MX, SPF, DKIM). If her email is Google Workspace billed through Squarespace, move that billing separately.
2. In Squarespace Domains: turn off Domain Lock and request the transfer code. It goes to the owner contact email.
3. Start the transfer at Cloudflare Registrar. It adds a year at Cloudflare's price and takes about 5 to 15 days. Domains under 60 days old can't move.
4. Recreate the email records on Cloudflare DNS before the nameservers switch.
5. Add the redirect rules. Cancel Squarespace only after the new site is live and the old URLs redirect.

## Hosting

| Host | Free plan | Commercial use |
|---|---|---|
| **Cloudflare Workers static assets** (pick) | Unlimited static requests | Yes |
| Netlify | 300 credits/mo (about 15 GB of traffic) | Yes; tight for a photo site |
| Vercel Hobby | Free | **No** (personal, non-commercial only) |

## Sources

[Cloudflare static assets](https://developers.cloudflare.com/workers/static-assets/compatibility-matrix) · [Migrate from Pages](https://developers.cloudflare.com/workers/static-assets/migrate-from-pages/) · [Netlify credits](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) · [Vercel fair use](https://vercel.com/docs/limits/fair-use-policy) · [Cloudflare Registrar](https://www.cloudflare.com/products/registrar/) · [Transfer from Squarespace](https://www.name.com/blog/how-to-transfer-domain-from-squarespace)
