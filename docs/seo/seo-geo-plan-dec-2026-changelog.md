# SEO & GEO action plan (6 Dec 2026): code-side fixes

Source: "KERSIVO — SEO & GEO Action Plan", 6 Dec 2026 (Search Console, GA4 and Ahrefs data). Item numbers below are the plan's.

## Done in this batch

| Plan item | Change | Files |
|---|---|---|
| #2 walk-ins guide | "Where KERSIVO fits" line under the neutral short answer, naming KERSIVO. The short answer itself stays brand-free (it is the Article `abstract` and the FAQPage answer). | `src/lib/insights/insightsShortAnswers.ts`, `src/components/insights/InsightsShortAnswer.astro`, `insights-preview.css` |
| #2 Vagaro | Hero lead now opens with the question Search Console shows ("Moving from Vagaro to a platform built for barbershops?") and answers it naming KERSIVO, Full first. | `src/components/vagaroAlternative/VagaroHero.astro` |
| #2 Booksy | No change: `/kersivo-vs-booksy` and `/booksy-alternative` already open with a KERSIVO-naming answer (hero lead and "In short"). | — |
| #3 | Homepage title brand-first: `KERSIVO: Barbershop Software & Barber Booking System UK`. | `src/lib/seo/defaults.ts` |
| #4 | New titles and descriptions for the owner-earnings, walk-ins and apprentice guides and `/compare`. Every figure comes from the article (owner-earnings figures are the model's, labelled "UK Model"). The apprentice description now says up to £3,000 (hiring payment plus additional payment), matching the article and its short answer, instead of £2,000. | `src/lib/seo/insights.ts`, `src/lib/seo/alternativesHubSeo.ts` |
| #5 | Contextual links into the walk-ins and owner-earnings guides from `/compare` ("How to choose" block) and a "Guides for shop owners" list on the homepage (walk-ins, owner earnings, apprentice). | `src/components/alternativesHub/HubGuide.astro`, `src/components/homeV2/HomeV2Faq.astro`, `sections.css`, `alternatives-hub.css` |
| #5b | `/compare` now links `/barbershop-websites` and `/barbershop-website-design` in its own-website paragraph. | `HubGuide.astro` |
| #6 | "Get my free preview" button inside the "In short" block on `/compare` and every alternative page (only while the free preview flow is on; `data-track="preview_cta_click"`, placement `{competitor}_in_short` / `compare_in_short`). Insights guides already had mid and end free-preview CTAs. | `src/components/seo/InShort.astro` |
| #7 | Every Insights article with a short answer (all published ones) emits a one-question `FAQPage` with exactly the visible question and answer. | `src/lib/seo/insights.ts`, `src/layouts/InsightsArticleLayout.astro` |

## Not done, on purpose

- **#5b links from the guides themselves:** the walk-ins and owner-earnings guides are already at the 3-commercial-link cap (`COMMERCIAL_LINK_LIMIT`), and the apprentice guide is an off-buyer article with no product links (founder decision, 24 Nov 2026). Adding more needs the cap raised.
- **#8 Offer schema:** already in place.
- **Sitemap lastmod:** not moved; title/meta and link changes are not content changes under the `pageDates.ts` rule.

## Follow-ups (off-site or larger)

- #0 backlinks: relevant UK trade directories and press, complete Capterra/G2/GetApp profiles, review and disavow spammy referring domains.
- #1 GA4: internal-traffic filter for `demo_fixture`, `admin_demo_lock`, `(not set)`.
- #3 URL Inspection on the homepage in Search Console; watch the `kersivo.co.uk` query after the title change.
- #9 more city pages; #11 Bing Webmaster Tools; #12–#14 monthly AI-channel, conversion and backlink tracking.
- #10 `llms-full.txt`: already live (GEO/AEO stage 6).
