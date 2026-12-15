# SEO reset and 8-week freeze (15 December 2026)

Founder approval: 15 Dec 2026, on the plan "Kersivo: audyt Ubersuggest i plan naprawy SEO + AI".
Rule: every change is backed by tool evidence (GSC through Porter, Ubersuggest, DataForSEO SERPs, git history).

## Why

- GSC same-query drops from the week of 15 Nov 2026 line up with our own title changes and rebuilds
  (13–14 Nov, 24 Nov and 26 Nov). Insights articles we did not touch held their positions through the
  November 2026 core update.
- Same query, positions 2–8 Nov → 7–13 Dec: booksy alternative 3.7 → 9.5, vagaro alternative 5.3 → 15.9,
  phorest alternative 4.0 → 13.8, fresha alternative 12.1 → 21.1, barber software uk (/compare) 7.5 → 35.
- Ubersuggest site audit (15 Dec): health 81, no real errors. The 13 "blocked" URLs are intentional noindex
  (admin, demo, calculator URLs with query parameters). The drop is not technical.

## Changes

### Titles back to the last version that ranked (before 13 Nov, without "0% Fees")

| Page | Before (current) | After (restored) |
|---|---|---|
| `/compare` | Best Barber Booking Software UK: 11 Systems, Prices & Fees | Best Barber Booking Software UK: 11 Systems Compared |
| `/barber-software-cost-calculator` | Barber Booking Software Cost UK: Free Calculator \| KERSIVO | Barber Software Cost Calculator UK \| KERSIVO |
| `/booksy-alternative` | Booksy Alternative UK: £39 Flat, No Per-Barber Fees | Booksy Alternative UK: No Per-Barber Fees \| KERSIVO |
| `/fresha-alternative` | Fresha Alternative UK: £39 Flat, No 20% New-Client Fee | Fresha Alternative UK: Own Website & Flat Price \| KERSIVO |
| `/vagaro-alternative` | Vagaro Alternative UK: £39 Flat, Website Included | Vagaro Alternative UK \| Pricing, Fees & Barbers \| KERSIVO |
| `/phorest-alternative` | Phorest Alternative UK: £39 Flat, No Quote Needed | Phorest Alternative UK for Barbershops \| KERSIVO |

Meta descriptions, H1s, URLs, canonicals and JSON-LD are unchanged.

Not changed on purpose:
- Treatwell, Timely, Nearcut, Squire, Square and Setora alternatives: no documented drop (Treatwell improved 24.8 → 9.8).
- `/barbershop-website-design`: the pre-14-Nov title ("Branding & Layout") described a different page (the
  CUTSTATE design guide). Restoring it would mismatch the current page, so the title stays.
- `/booksy-alternative` content: it already has the short answer, the "Booksy may suit your shop if…" fit
  section and sources, so no content change was needed.
- Homepage title: changed on 8 Dec; left alone to avoid more churn. It owns "barbershop software" while
  `/barbershop-software` is unpublished.

### `/barbershop-software` hidden until it is polished

`KBS_PAGE_INDEXABLE = false` (`src/lib/seo/barbershopSoftwarePage.ts`): the page renders `noindex, follow`
and is left out of the sitemap (and so the daily IndexNow ping), the Product menu, `llms.txt` and
`llms-full.txt`. The URL still works for review. Switch the flag on when the founder approves the page.

### Off-site (not in this PR)

- New disavow file: `/mnt/project-files/seo/disavow-kersivo-2026-12-15.txt` (955 spam domains, Ubersuggest
  + the 8 Dec list). Upload for the URL-prefix property `https://kersivo.co.uk/`.
- Capterra, GetApp and G2 profiles are already in `Organization.sameAs` (`KERSIVO_OFF_SITE_PROFILES`, since 26 Nov).

## 8-week freeze (from the deploy of this PR)

Not allowed on indexed pages: titles, meta descriptions, H1s, URLs, section order, JSON-LD, new pages for the
same queries, publishing `/barbershop-software`.
Allowed: bug fixes that do not touch those, new Insights articles on new topics, off-site work.
Weekly measurement on a fixed non-branded query set: GSC, Ubersuggest Rank Tracker (from 22 Dec), Ubersuggest AISV.
