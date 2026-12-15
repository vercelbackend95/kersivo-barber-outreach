import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { HUB_PLATFORMS } from '@/lib/compare/alternativesHubData';
import {
  ALTERNATIVES_HUB_DESCRIPTION,
  ALTERNATIVES_HUB_LAST_UPDATED_ISO,
  ALTERNATIVES_HUB_PAGE_PATH,
  ALTERNATIVES_HUB_TITLE,
} from './alternativesHubSeo';
import {
  buildAlternativesHubBreadcrumbJsonLd,
  buildAlternativesHubCollectionPageJsonLd,
  buildAlternativesHubItemListJsonLd,
} from './alternativesHubJsonLd';
import { buildMarketingSitemapEntries } from './marketingSitemap';

const repoSrc = join(dirname(fileURLToPath(import.meta.url)), '../..');

describe('Alternatives Hub discovery and search intent', () => {
  it('uses UK barber-booking comparison wording without third-party awards or rankings', () => {
    expect(ALTERNATIVES_HUB_PAGE_PATH).toBe('/compare');
    expect(ALTERNATIVES_HUB_TITLE).toMatch(/^Best barber booking software UK: 11 systems compared$/i);
    expect(ALTERNATIVES_HUB_DESCRIPTION).toMatch(/UK barbershops/i);
    expect(ALTERNATIVES_HUB_DESCRIPTION).toMatch(/Booksy.*Fresha.*Nearcut/);
    expect(ALTERNATIVES_HUB_TITLE).not.toMatch(/#1|award|rated/i);
  });

  it('has a current, explicit sitemap lastmod no older than the visible update', () => {
    const item = buildMarketingSitemapEntries().find((entry) => entry.loc === 'https://kersivo.co.uk/compare');
    // Deposits table and the customer-app FAQ were added without moving the visible "Last updated" date.
    expect(item?.lastmod).toBe('2026-11-26');
    expect((item?.lastmod ?? '') >= ALTERNATIVES_HUB_LAST_UPDATED_ISO).toBe(true);
    const hero = readFileSync(join(repoSrc, 'components/alternativesHub/HubHero.astro'), 'utf8');
    expect(hero).toContain('ALTERNATIVES_HUB_LAST_UPDATED_LABEL');
    expect(hero).toContain('datetime={ALTERNATIVES_HUB_LAST_UPDATED_ISO}');
  });

  it('offers a crawlable contextual /compare link on the indexed homepage', () => {
    const included = readFileSync(join(repoSrc, 'components/homeV2/HomeV2Included.astro'), 'utf8');
    const homepage = readFileSync(join(repoSrc, 'pages/index.astro'), 'utf8');
    expect(homepage).toContain('<HomeV2Included />');
    expect(included).toContain('<a href="/compare">best barber software in the UK compared</a>');
    const price = readFileSync(join(repoSrc, 'components/homeV2/HomeV2Price.astro'), 'utf8');
    expect(price).toMatch(/<a href="\/compare"[^>]*>Fresha, Setora and 8 more: see all 11 UK booking systems compared/);
  });

  it('describes one properly identified editorial hub and all comparison destinations in schema', () => {
    const site = 'https://kersivo.co.uk';
    const page = buildAlternativesHubCollectionPageJsonLd(site);
    const crumbs = buildAlternativesHubBreadcrumbJsonLd(site);
    const list = buildAlternativesHubItemListJsonLd(site);
    expect(page['@type']).toBe('CollectionPage');
    expect(page.url).toBe(site + '/compare');
    expect(page.publisher).toEqual({ '@id': site + '/#organization' });
    expect(crumbs.itemListElement).toHaveLength(2);
    expect(list.numberOfItems).toBe(HUB_PLATFORMS.length);
    const items = list.itemListElement as Array<{ position: number; url: string }>;
    expect(items.map((item) => item.position)).toEqual(HUB_PLATFORMS.map((_, i) => i + 1));
    expect(items.map((item) => item.url)).toEqual(HUB_PLATFORMS.map((p) => site + p.href));
  });
});
