import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  KBS_ACTS,
  KBS_ANSWER,
  KBS_CLOSE_NOTE,
  KBS_DESCRIPTION,
  KBS_FAQS,
  KBS_HERO,
  KBS_PAGE_INDEXABLE,
  KBS_PAGE_PATH,
  KBS_PLANS,
  KBS_TITLE,
} from './barbershopSoftwarePage';
import { buildBarbershopSoftwareJsonLd } from './barbershopSoftwareJsonLd';
import { MARKETING_SITEMAP_ENTRIES } from './marketingSitemap';
import { MARKETING_NAV_ITEMS } from '@/lib/nav/marketingNavigation';
import { buildLlmsTxt } from '@/pages/llms.txt';

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
const page = read('../../pages/barbershop-software/index.astro');
const story = read('../landing/kbs/story.ts');

type Graph = { '@graph': Array<Record<string, unknown>> };
const graph = () => (buildBarbershopSoftwareJsonLd() as Graph)['@graph'];
const node = (type: string) => graph().find((n) => n['@type'] === type)!;

describe('/barbershop-software (the KERSIVO story)', () => {
  it('stays noindex and out of the sitemap, the Product menu and llms.txt until it is published', () => {
    // Founder decision 15 Dec 2026: the page is not published or indexed until it is polished.
    expect(KBS_PAGE_PATH).toBe('/barbershop-software');
    expect(KBS_PAGE_INDEXABLE).toBe(false);
    expect(page).toContain('noindex={!KBS_PAGE_INDEXABLE}');
    expect(page).toContain('robotsFollow');
    expect(page).toContain('canonicalPath={KBS_PAGE_PATH}');
    expect(MARKETING_SITEMAP_ENTRIES.some((entry) => entry.path === KBS_PAGE_PATH)).toBe(false);
    expect(MARKETING_NAV_ITEMS.find((item) => item.id === 'product-software')).toMatchObject({
      href: KBS_PAGE_PATH,
      group: 'product',
      visible: false,
    });
    expect(buildLlmsTxt('https://kersivo.co.uk')).not.toContain(KBS_PAGE_PATH);
  });

  it('targets the head term in the title, H1 and logline, within snippet lengths', () => {
    expect(KBS_TITLE).toMatch(/^Barbershop Software UK/);
    expect(KBS_TITLE.length).toBeLessThanOrEqual(60);
    expect(KBS_DESCRIPTION.length).toBeLessThanOrEqual(160);
    expect(KBS_DESCRIPTION).toContain('£39/month per location');
    expect(KBS_DESCRIPTION).toContain('Stripe fees apply');
    expect(KBS_HERO.titleLines[0]).toBe('Barbershop software');
    expect(KBS_ANSWER).toMatch(/^Barbershop software /);
    expect(page.match(/<h1\b/g)).toHaveLength(1);
  });

  it('leads with the free preview of Full KERSIVO; Starter stays secondary', () => {
    expect(KBS_HERO.primary).toBe('Get my free preview');
    expect(page).toContain('href={FREE_PREVIEW_CTA_HREF} data-track="build_preview_click"');
    expect(page.indexOf('build_preview_click')).toBeLessThan(page.indexOf('starter_plan_explore_click'));
    expect(KBS_PLANS.full.price).toBe('£39');
    expect(KBS_PLANS.starter.price).toBe('£0');
  });

  it('pairs 0% KERSIVO commission with Stripe fees and keeps SMS and setup wording approved', () => {
    expect(KBS_CLOSE_NOTE).toMatch(/0% KERSIVO commission/);
    expect(KBS_CLOSE_NOTE).toMatch(/Stripe/);
    expect(KBS_PLANS.full.fees).toContain('Stripe fees apply');
    const all = JSON.stringify({ KBS_ACTS, KBS_FAQS, KBS_ANSWER });
    expect(all).toMatch(/SMS reminders within a monthly allowance/);
    expect(all).toMatch(/typically ready in a few days once we receive all required information/);
    expect(all).not.toMatch(/\b\d+\s*(?:–|-|to)\s*\d+\s*(?:days|weeks)\b/i);
    expect(all).not.toMatch(/unlimited/i);
  });

  it('tells the story in seven acts, each with its own H2', () => {
    expect(KBS_ACTS.map((a) => a.id)).toEqual(['direct', 'website', 'booking', 'reminders', 'diary', 'numbers', 'price']);
    expect(page).toContain('<h2 id={`kbs-act-${a.id}`}');
    // Real product shots exist on disk.
    for (const f of ['site-desktop', 'site-desktop-960', 'site-mobile', 'book-mobile', 'admin-dashboard', 'admin-reports', 'admin-team', 'screen-dashboard', 'screen-team', 'screen-reports', 'screen-sales', 'stump', 'stump-1200']) {
      expect(() => read(`../../../public/landing/barbershop-software/${f}.webp`)).not.toThrow();
    }
  });

  it('mirrors the visible FAQ in FAQPage JSON-LD and joins the shared software entity', () => {
    const faq = node('FAQPage') as { mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }> };
    expect(faq.mainEntity.map((q) => q.name)).toEqual(KBS_FAQS.map((f) => f.question));
    expect(faq.mainEntity.map((q) => q.acceptedAnswer.text)).toEqual(KBS_FAQS.map((f) => f.answer));
    const software = node('SoftwareApplication');
    expect(software['@id']).toMatch(/#software$/);
    expect(node('WebPage')).toMatchObject({ abstract: KBS_ANSWER, inLanguage: 'en-GB' });
    expect(JSON.stringify(graph())).not.toMatch(/aggregateRating|"review"/);
  });

  it('respects prefers-reduced-motion and keeps the content in the server HTML', () => {
    expect(story).toContain("matchMedia('(prefers-reduced-motion: reduce)')");
    expect(page).toContain("prefers-reduced-motion: reduce");
    expect(page).toContain('{KBS_ANSWER}');
    expect(page).toContain('{faq.answer}');
  });

  it('keeps the moving laptop screen pausable and smooth scroll off under reduced motion', () => {
    // WCAG 2.2.2: the looping screen has a real button that stops it.
    expect(page).toContain('data-kbs-film-pause');
    expect(page).toContain('aria-pressed="false"');
    expect(story).toContain("pauseBtn.setAttribute('aria-pressed'");
    // Lenis starts only after the reduced-motion early return.
    expect(story.indexOf('new Lenis(')).toBeGreaterThan(story.indexOf("if (reduced) {"));
    expect(story).toContain('lenis.destroy()');
    // The H1 is plain server HTML: the curtain only shows while the opening plays.
    expect(page).toContain('<h1 id="kbs-hero-title"');
  });
});
