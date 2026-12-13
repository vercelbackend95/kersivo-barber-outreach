# /barbershop-software — the KERSIVO story (12 Dec 2026)

Head-term landing page for "barbershop software", told as a film on scroll (GSAP + ScrollTrigger).

## Keyword research (Porter / DataForSEO, UK, en, 12 Dec 2026)
| Keyword | UK volume/mo | KD | Intent |
|---|---|---|---|
| barber booking app | 90 | 13 | transactional |
| barbershop software | 50 | 17 | commercial |
| barber software | 50 | 17 | transactional |
| barber shop software | 50 | 17 | commercial |
| barber shop booking system | 50 | 12 | commercial |
| barbershop booking software / barber booking software / barbershop pos | 20 | – | commercial |

SERP (UK): AI Overview (what the software does, popular options, marketplace vs own brand), then Capterra, Salonbear,
guide articles, SourceForge, SoftwareSuggest. kersivo.co.uk ranked for no "software" keyword before this page.
The FAQ answers the AI Overview's questions (what it is, cost, best for an independent shop, app, commission, switching, free plan).

## What shipped
- `src/pages/barbershop-software/index.astro`, copy in `src/lib/seo/barbershopSoftwarePage.ts`, JSON-LD in
  `barbershopSoftwareJsonLd.ts` (WebPage + shared SoftwareApplication `#software` + FAQPage), motion in
  `src/lib/landing/kbs/story.ts`, styles in `src/styles/components/barbershop-software.css`.
- Opening titles (letterbox, rising H1), logline (direct answer), six pinned acts (DMs → own booking link, website,
  four-tap booking, reminders, diary, numbers), scroll-lit statement, "the cast" feature grid with links to the
  product pages, Full vs Starter, FAQ, closing CTA. A HUD shows act and timecode.
- All copy is in the server HTML in its final state. prefers-reduced-motion: nothing hidden, nothing pins.
  Pins only at ≥900px wide and ≥600px tall; smaller screens play each scene once on enter.
- Sitemap, `pageDates`, route family, Product menu ("Barbershop software", first item), `/llms.txt`, `/llms-full.txt`.

## Open question
The homepage title also targets the term (`KERSIVO: Barbershop Software & Barber Booking System UK`). Watch Search
Console for both URLs on "barbershop software"; if they split impressions, move the homepage title towards the brand
and "barber booking system".

## Polish pass (13 Dec 2026)
- Real product shots of the fictional Heritage Grooming demo replace the wireframe mockups
  (`public/landing/barbershop-software/*.webp`, captured from the local demo with Playwright, ~30–95 KB each).
- Opening shot: product set (website, dashboard, phone) under the title; on wide screens the hero pins and the camera pushes in.
- Act titles reveal word by word; a giant outlined act number drifts behind each scene.
- New Act 07 "Add a barber. Still £39." (no per-barber fees): six barbers join while the price stays put.
- Screens carry "Real KERSIVO screens. Heritage Grooming is a fictional demonstration shop."

## Round 3 (13 Dec 2026): the theatre opening

Visual and motion only. Title, meta description, H1 text, canonical and JSON-LD are unchanged (SEO title freeze).

- **Opening**: black screen with the H1 alone, centred; two angled curtain panels part along a diagonal (red edge line) and reveal the set. The H1 stays plain server HTML; the curtain only renders while the opening plays (`.kbs-hero.is-playing`), never without JS or under reduced motion.
- **The set**: a generic laptop on a cut stump (procedural render, `stump.webp` / `stump-1200.webp`) with a KERSIVO booking phone leaning beside it. The lid opens and the screen powers on. Sizes follow `--lw` so the stump shows above the fold at 1440×900.
- **Laptop film** (rebuild of the `/barbershop-reports` stage idea): real demo screens (`screen-dashboard/team/reports/sales.webp`), cursor clicks the menu, focus ring, tag, slow camera push. Screenshots, no iframe. Runs only while in view; "Pause the screen" button (`aria-pressed`) for WCAG 2.2.2.
- **Act 04**: three loose iPhones (frame from the `/barbershop-online-booking` phone), lock screens on the demo shop photos, notifications land with a spring and each phone buzzes.
- **Act 07**: one gold barbershop card: £39 per month per location, barber counter 1→6 with "+£0 per barber", and the delivery promise (`offer.billing.refund`, wording unchanged). Shine sweeps, tilts towards the pointer on fine pointers.
- **Acts flow**: each act has a scrubbed approach while it scrolls in, then the pinned scene, then a soft exit (dim and step back). Lenis smooth scroll drives ScrollTrigger from the GSAP ticker; skipped under reduced motion.
