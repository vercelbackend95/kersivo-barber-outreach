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
