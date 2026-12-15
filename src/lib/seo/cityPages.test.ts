import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  PUBLISHED_CITY_PAGES,
  buildCityBreadcrumbJsonLd,
  buildCityFaqJsonLd,
  buildCityPageH1,
  buildCityPageDescription,
  buildCityPageTitle,
  buildCitySoftwareApplicationJsonLd,
  buildCityWebPageJsonLd,
  getCityFaqs,
  getCityPage,
  getCityPagePath,
  getCityPageSources,
  toCitySlug,
} from './cityPages';
import { LONDON_CITY_PAGE as LONDON } from './cityPages/london';
import { BOURNEMOUTH_CITY_PAGE as BOURNEMOUTH } from './cityPages/bournemouth';
import { BIRMINGHAM_CITY_PAGE as BIRMINGHAM } from './cityPages/birmingham';
import { LEEDS_CITY_PAGE as LEEDS, LEEDS_FADE_SAMPLE } from './cityPages/leeds';
import { BRISTOL_CITY_PAGE as BRISTOL, BRISTOL_FADE_SAMPLE, BRISTOL_SOUTH_DISTRICTS } from './cityPages/bristol';
import { STRIPE_FEES_NOTE } from '@/lib/pricing/claimsPolicy';
import { MARKETING_SITEMAP_ENTRIES } from './marketingSitemap';
import { CONTENT_CHANGED_ISO, getStaticPageLastModified } from './pageDates';
import { calculateCityScenario, clampCityInput, describeNewClientFees } from '@/lib/cityPages/marketplaceMath';

const read = (path: string) => readFileSync(path, 'utf8');
const PAGE = read('src/pages/barbershop-websites/[city].astro');
const COMPONENTS = ['CwHero', 'CwCalculator', 'CwRoute', 'CwMarket', 'CwCosts', 'CwFaq', 'CwClose', 'CwCityNav'];
const component = (name: string) => read(`src/components/cityWebsite/${name}.astro`);

const daysBetween = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

describe('city page registry', () => {
  it('publishes London at /barbershop-websites/london', () => {
    expect(PUBLISHED_CITY_PAGES.map((city) => city.slug)).toContain('london');
    expect(getCityPagePath(LONDON)).toBe('/barbershop-websites/london');
    expect(getCityPage('london')).toBe(LONDON);
    expect(getCityPage('LONDON')).toBe(LONDON);
    expect(getCityPage('manchester')).toBeUndefined();
    expect(getCityPage(undefined)).toBeUndefined();
  });

  it.each(PUBLISHED_CITY_PAGES.map((city) => [city.name, city] as const))('%s: slug is the kebab-case city name', (_name, city) => {
    expect(city.slug).toBe(toCitySlug(city.name));
  });

  it('builds kebab-case slugs for multi-word names', () => {
    expect(toCitySlug('Newcastle upon Tyne')).toBe('newcastle-upon-tyne');
    expect(toCitySlug("King's Lynn")).toBe('kings-lynn');
    expect(toCitySlug('St Albans')).toBe('st-albans');
  });

  it('404s unknown cities and renders only registry cities', () => {
    expect(PAGE).toContain('getCityPage(Astro.params.city)');
    expect(PAGE).toContain("new Response(null, { status: 404, statusText: 'Not Found' })");
  });
});

describe('city page metadata', () => {
  it('gives every city its own search title: the query first, then a hook and the flat price, within 60 characters', () => {
    expect(buildCityPageTitle(LONDON)).toBe('Barbershop Website Design London: £39 Flat, 1 Chair or 6');
    for (const city of PUBLISHED_CITY_PAGES) {
      const title = buildCityPageTitle(city);
      expect(title, city.name).toBe(city.seoTitle);
      expect(title.startsWith(`Barbershop Website Design ${city.name}: `), city.name).toBe(true);
      expect(title, city.name).toContain('£39');
      expect(title.length, city.name).toBeLessThanOrEqual(60);
    }
    const titles = PUBLISHED_CITY_PAGES.map((city) => city.seoTitle.replace(city.name, '{city}'));
    expect(new Set(titles).size, 'no two cities share a title pattern').toBe(titles.length);
  });

  it('gives every city its own description within 155 characters, ending on the commission with its Stripe qualifier', () => {
    expect(buildCityPageDescription(LONDON)).toBe(
      'London fades run £20–£42, so a percentage marketplace fee grows with them. Own site and booking: £39/month flat. 0% KERSIVO commission (Stripe fees apply).',
    );
    for (const city of PUBLISHED_CITY_PAGES) {
      const description = buildCityPageDescription(city);
      expect(description, city.name).toBe(city.seoDescription);
      expect(description.length, city.name).toBeGreaterThanOrEqual(120);
      expect(description.length, city.name).toBeLessThanOrEqual(155);
      expect(description, city.name).toMatch(/£39\/month flat\. 0% KERSIVO commission \(Stripe fees apply\)\.$/);
    }
    const hooks = PUBLISHED_CITY_PAGES.map((city) => city.seoDescription.split('. ')[0]);
    expect(new Set(hooks).size).toBe(hooks.length);
  });

  it('only uses figures in a description that the city page itself shows', () => {
    for (const city of PUBLISHED_CITY_PAGES) {
      const pageCopy = [city.heroLead, city.hubSummary, ...city.marketIntro, ...city.prices.map((band) => band.value)].join(' ');
      for (const figure of city.seoDescription.match(/£\d+(?:–£\d+)?/g) ?? []) {
        if (figure === '£39') continue;
        expect(pageCopy, `${city.name}: ${figure}`).toContain(figure);
      }
    }
  });

  it('sets the canonical path and indexes the page', () => {
    expect(PAGE).toContain('canonicalPath={getCityPagePath(city)}');
    expect(PAGE).not.toMatch(/noindex=\{true\}/);
  });
});

describe('city page JSON-LD', () => {
  it('renders the shared SoftwareApplication, WebPage, BreadcrumbList and FAQPage blocks', () => {
    for (const builder of [
      'buildCitySoftwareApplicationJsonLd(city)',
      'buildCityWebPageJsonLd(city)',
      'buildCityBreadcrumbJsonLd(city)',
      'buildCityFaqJsonLd(city)',
    ]) {
      expect(PAGE).toContain(builder);
    }
  });

  it('keeps the shared #software node, url and all, with Starter and Full KERSIVO offers', () => {
    for (const city of PUBLISHED_CITY_PAGES) {
      const app = buildCitySoftwareApplicationJsonLd(city);
      expect(app['@type']).toBe('SoftwareApplication');
      expect(app.applicationCategory).toBe('BusinessApplication');
      expect(app.operatingSystem).toBe('Web');
      expect(app['@id']).toBe('https://kersivo.co.uk/#software');
      expect(app.url).toBe('https://kersivo.co.uk/');
      expect(buildCityWebPageJsonLd(city).about).toEqual({ '@id': 'https://kersivo.co.uk/#software' });
      const offers = app.offers as Array<{ price: string; priceCurrency: string }>;
      expect(offers.map((offer) => [offer.price, offer.priceCurrency]).sort()).toEqual([
        ['0.00', 'GBP'],
        ['39.00', 'GBP'],
      ]);
      expect(JSON.stringify(app)).not.toMatch(/aggregateRating|AggregateRating|ratingValue/);
    }
  });

  it('builds Home > Barbershop Websites > London', () => {
    const crumbs = buildCityBreadcrumbJsonLd(LONDON);
    expect(crumbs['@type']).toBe('BreadcrumbList');
    expect(crumbs['@id']).toBe('https://kersivo.co.uk/barbershop-websites/london#breadcrumb');
    expect((crumbs.itemListElement as Array<Record<string, unknown>>).map((item) => [item.position, item.name, item.item])).toEqual([
      [1, 'Home', 'https://kersivo.co.uk/'],
      [2, 'Barbershop Websites', 'https://kersivo.co.uk/barbershop-websites'],
      [3, 'London', 'https://kersivo.co.uk/barbershop-websites/london'],
    ]);
  });

  it('builds FAQPage word for word from the rendered FAQ', () => {
    const faq = buildCityFaqJsonLd(LONDON);
    const items = faq.mainEntity as Array<{ name: string; acceptedAnswer: { text: string } }>;
    const rendered = getCityFaqs(LONDON);
    expect(items).toHaveLength(rendered.length);
    items.forEach((item, index) => {
      expect(item.name).toBe(rendered[index].question);
      expect(item.acceptedAnswer.text).toBe(rendered[index].answer.join(' '));
    });
    expect(component('CwFaq')).toContain('getCityFaqs(city)');
  });

  it('has 4 or 5 London questions covering switching, deposits, Google and costs', () => {
    const questions = getCityFaqs(LONDON).map((faq) => faq.question);
    expect(questions.length).toBeGreaterThanOrEqual(4);
    expect(questions.length).toBeLessThanOrEqual(5);
    expect(questions.join(' ')).toMatch(/Booksy or Fresha/);
    expect(questions.join(' ')).toMatch(/deposits/);
    expect(questions.join(' ')).toMatch(/Google Maps/);
    expect(questions.join(' ')).toMatch(/business rates/);
    for (const question of questions) expect(question).toContain('London');
  });

  it('publishes no ratings or reviews', () => {
    const all = JSON.stringify([buildCityWebPageJsonLd(LONDON), buildCityFaqJsonLd(LONDON), buildCityBreadcrumbJsonLd(LONDON)]);
    expect(all).not.toMatch(/aggregateRating|AggregateRating|"review"|ratingValue/);
  });
});

describe('city research sources', () => {
  it.each(PUBLISHED_CITY_PAGES.map((city) => [city.name, city] as const))('%s: every figure points at a listed source', (_name, city) => {
    const ids = new Set(city.sources.map((source) => source.id));
    for (const band of [...city.prices, ...city.chairRent]) expect(ids.has(band.sourceId)).toBe(true);
    for (const cost of city.costs) for (const id of cost.sourceIds) expect(ids.has(id)).toBe(true);
    expect(ids.has(city.calculator.priceSourceId)).toBe(true);
  });

  it.each(PUBLISHED_CITY_PAGES.map((city) => [city.name, city] as const))('%s: sources are https and checked within 90 days of the research date', (_name, city) => {
    for (const source of getCityPageSources(city)) {
      expect(source.url).toMatch(/^https:\/\//);
      expect(daysBetween(source.checkedIso, city.checkedIso)).toBeLessThanOrEqual(90);
    }
  });

  it('lists the sources on the page', () => {
    expect(component('CwFaq')).toContain('getCityPageSources(city)');
  });
});

describe('city calculator', () => {
  it('prices one new London client at the typical skin fade from the verified fact files', () => {
    const r = calculateCityScenario({ ...LONDON.calculator, paymentMode: 'deposit' });
    const byId = Object.fromEntries(r.competitors.map((c) => [c.id, c]));
    expect(LONDON.calculator.price).toBe(26.5);
    expect(byId.booksy.feePerNewClient).toBe(7.95);
    expect(byId.fresha.feePerNewClient).toBe(5.3);
    expect(byId.treatwell.feePerNewClient).toBe(9.28);
    expect(byId.booksy.feesToMatchKersivo).toBe(5);
    expect(byId.fresha.feesToMatchKersivo).toBe(8);
    expect(byId.treatwell.feesToMatchKersivo).toBe(5);
    expect(byId.treatwell.subscription).toBeNull();
    expect(r.kersivoMonthly).toBe(39);
  });

  it('adds published subscriptions for the team size', () => {
    const r = calculateCityScenario({ ...LONDON.calculator, barbers: 3, paymentMode: 'deposit' });
    const byId = Object.fromEntries(r.competitors.map((c) => [c.id, c]));
    expect(byId.booksy.subscription).toBe(50);
    expect(byId.fresha.subscription).toBe(29.85);
  });

  it('keeps the £5 deposit (capped at the price) or the full price from no-shows', () => {
    const deposit = calculateCityScenario({ ...LONDON.calculator, noShowsPerWeek: 3, paymentMode: 'deposit' });
    expect(deposit.noShow.keptPerNoShow).toBe(5);
    expect(deposit.noShow.toCoverKersivo).toBe(8);
    expect(deposit.noShow.keptPerMonth).toBe(65);
    const full = calculateCityScenario({ ...LONDON.calculator, noShowsPerWeek: 3, paymentMode: 'full' });
    expect(full.noShow.keptPerNoShow).toBe(26.5);
    expect(full.noShow.keptPerMonth).toBe(full.noShow.lostPerMonth);
    expect(full.noShow.toCoverKersivo).toBe(2);
  });

  it('clamps inputs to the slider ranges', () => {
    expect(clampCityInput('price', 500)).toBe(80);
    expect(clampCityInput('price', Number.NaN)).toBe(10);
    expect(clampCityInput('barbers', 0)).toBe(1);
    expect(clampCityInput('price', 26.4)).toBe(26.5);
  });

  it('describes the fee rules from the verified facts', () => {
    expect(describeNewClientFees()).toBe('Booksy Boost 30% (min £5), Fresha Marketplace 20% (min £4), Treatwell 35%');
  });

  it('keeps the browser graph free of server code', () => {
    for (const file of ['src/lib/cityPages/marketplaceMath.ts', 'src/lib/cityPages/initCityPage.ts']) {
      const source = read(file);
      expect(source).not.toMatch(/prisma|@\/lib\/db|stripe['"]|node:/);
    }
    expect(PAGE).toContain("import { initCityPage } from '@/lib/cityPages/initCityPage';");
  });
});

describe('city page copy and links', () => {
  const all = COMPONENTS.map(component).join('\n');

  it('leads with Full KERSIVO and keeps Starter secondary', () => {
    const hero = component('CwHero');
    expect(hero).toContain('<FullPlanCta part="primary"');
    expect(hero.indexOf('FullPlanCta part="primary"')).toBeLessThan(hero.indexOf('href="/starter"'));
    expect(hero).toContain('Or start on Starter — £0/month');
  });

  it('closes on the free preview with Starter as the secondary button', () => {
    const close = component('CwClose');
    expect(close).toContain('Ready to put your {city.name} shop on your own domain?');
    expect(close).toContain('See a free working preview built around your barbershop before you pay a penny&nbsp;— or start free on Starter.');
    expect(close.indexOf('<FullPlanCta part="primary"')).toBeLessThan(close.indexOf('href="/starter"'));
    expect(close).toContain('Or start on Starter — £0/month');
    expect(close).toContain('<li>£{SAAS_MONTHLY_GBP}/month per location, not per barber</li>');
    expect(close).toContain('<li>No setup fee</li>');
    expect(close).toContain('<li>0% KERSIVO commission, Stripe fees apply</li>');
    expect(close).toContain('<CwCityNav city={city} />');
  });

  it('links back into the websites cluster and lists other published cities', () => {
    const nav = component('CwCityNav');
    expect(nav).toContain('href="/barbershop-websites"');
    expect(nav).toContain('All UK Barbershop Website Guides');
    expect(nav).toContain('href="/barbershop-website-design"');
    expect(nav).toContain('href="/compare"');
    expect(nav).toContain('PUBLISHED_CITY_PAGES.filter((other) => other.slug !== city.slug)');
    expect(nav).toContain('Other UK Cities');
    expect(component('CwHero')).toContain('getCityBreadcrumbs(city)');
  });

  it('is linked from the /barbershop-websites local guides band', () => {
    expect(read('src/pages/barbershop-websites/index.astro')).toContain('<BwLocalGuides />');
    expect(read('src/components/barbershopWebsite/BwLocalGuides.astro')).toContain('href={getCityPagePath(city)}');
  });

  it('puts "Stripe fees apply" next to every 0% KERSIVO commission claim', () => {
    const texts = [
      ...COMPONENTS.map(component),
      ...PUBLISHED_CITY_PAGES.flatMap((city) => [
        city.heroLead,
        ...getCityFaqs(city).map((faq) => faq.answer.join(' ')),
        ...city.costs.map((cost) => cost.body.join(' ')),
      ]),
    ];
    for (const text of texts) {
      const lines = text.split('\n');
      lines.forEach((line, index) => {
        if (!/0% KERSIVO commission/.test(line)) return;
        const near = lines.slice(Math.max(0, index - 3), index + 4).join(' ');
        expect(near, line).toMatch(/Stripe fees apply|STRIPE_FEES_NOTE|Standard Stripe payment-processing fees apply|Stripe fees/);
      });
    }
  });

  it('never states a fixed setup time or an SMS number', () => {
    const copy = [all, ...PUBLISHED_CITY_PAGES.map((city) => JSON.stringify(city))].join('\n');
    expect(copy).not.toMatch(/\b\d+\s*(?:–|-|to)?\s*\d*\s*(?:working )?days? (?:to|until) (?:go )?live/i);
    expect(copy).not.toMatch(/1–2 weeks|\d+ SMS/i);
    expect(copy).toContain('Typically ready in a few days once we receive all required information');
  });

  it('labels the walkthrough shop as fictional', () => {
    expect(component('CwRoute')).toContain('is a fictional {j.district} shop');
  });
});

describe('city pages in the sitemap', () => {
  it('lists every published city, with lastmod moved past the research date by the 26 Nov 2026 snippets', () => {
    for (const city of PUBLISHED_CITY_PAGES) {
      const path = getCityPagePath(city);
      const lastmod = getStaticPageLastModified(path);
      expect(MARKETING_SITEMAP_ENTRIES.find((entry) => entry.path === path)?.lastmod).toBe(lastmod);
      expect(lastmod).toBe(CONTENT_CHANGED_ISO[path] > city.checkedIso ? CONTENT_CHANGED_ISO[path] : city.checkedIso);
      // The page's visible research date and WebPage dateModified stay on the research check.
      expect(buildCityWebPageJsonLd(city).dateModified).toBe(city.checkedIso);
    }
  });
});

describe('Bournemouth city page', () => {
  it('is published at /barbershop-websites/bournemouth with its own research date', () => {
    expect(getCityPage('bournemouth')).toBe(BOURNEMOUTH);
    expect(getCityPagePath(BOURNEMOUTH)).toBe('/barbershop-websites/bournemouth');
    expect(BOURNEMOUTH.nation).toBe('England');
    expect(BOURNEMOUTH.checkedIso).toBe('2026-11-24');
  });

  it('leads its snippet on students in term and summer visitors, on its own .co.uk', () => {
    expect(buildCityPageTitle(BOURNEMOUTH)).toBe('Barbershop Website Design Bournemouth: Own .co.uk, £39/mo');
    expect(buildCityPageDescription(BOURNEMOUTH)).toBe(
      'Students in term, visitors in summer: let them book your real free slots on your own .co.uk. £39/month flat. 0% KERSIVO commission (Stripe fees apply).',
    );
    expect(BOURNEMOUTH.marketIntro.join(' ')).toContain('A booking page that shows your real free slots');
  });

  it('builds Home > Barbershop Websites > Bournemouth', () => {
    const crumbs = buildCityBreadcrumbJsonLd(BOURNEMOUTH);
    expect((crumbs.itemListElement as Array<Record<string, unknown>>).map((item) => [item.name, item.item])).toEqual([
      ['Home', 'https://kersivo.co.uk/'],
      ['Barbershop Websites', 'https://kersivo.co.uk/barbershop-websites'],
      ['Bournemouth', 'https://kersivo.co.uk/barbershop-websites/bournemouth'],
    ]);
  });

  it('has five Bournemouth questions: switching, deposits, Google Maps, rates and price', () => {
    const faqs = getCityFaqs(BOURNEMOUTH);
    expect(faqs).toHaveLength(5);
    const questions = faqs.map((faq) => faq.question);
    for (const question of questions) expect(question).toContain('Bournemouth');
    const joined = questions.join(' ');
    for (const topic of [/Booksy or Fresha/, /deposits/, /Google Maps/, /business rates/, /KERSIVO/]) expect(joined).toMatch(topic);
    const items = buildCityFaqJsonLd(BOURNEMOUTH).mainEntity as Array<{ name: string; acceptedAnswer: { text: string } }>;
    expect(items).toHaveLength(5);
    items.forEach((item, index) => {
      expect(item.name).toBe(faqs[index].question);
      expect(item.acceptedAnswer.text).toBe(faqs[index].answer.join(' '));
    });
  });

  it('prices one new client at the £20 Bournemouth middle skin fade', () => {
    expect(BOURNEMOUTH.calculator.price).toBe(20);
    const r = calculateCityScenario({ ...BOURNEMOUTH.calculator, paymentMode: 'deposit' });
    const byId = Object.fromEntries(r.competitors.map((c) => [c.id, c]));
    expect(byId.booksy.feePerNewClient).toBe(6);
    expect(byId.fresha.feePerNewClient).toBe(4);
    expect(byId.treatwell.feePerNewClient).toBe(7);
    expect(byId.booksy.feesToMatchKersivo).toBe(7);
    expect(byId.fresha.feesToMatchKersivo).toBe(10);
    expect(byId.treatwell.feesToMatchKersivo).toBe(6);
  });

  it('works out the Stripe fee examples from the verified Stripe facts', () => {
    const cards = BOURNEMOUTH.costs.find((cost) => cost.id === 'cards')!;
    expect(cards.figure).toBe('28p');
    const body = cards.body.join(' ');
    expect(body).toContain('1.5% + 20p');
    expect(body).toContain('50p on a £20 fade');
    expect(body).toContain(STRIPE_FEES_NOTE);
  });

  it('cites BCP Council and the HM Treasury qualifying-use guidance for business rates', () => {
    const rates = BOURNEMOUTH.costs.find((cost) => cost.id === 'rates')!;
    expect(rates.sourceIds).toEqual(expect.arrayContaining(['bcpRates2026', 'hmtRhlGuidance']));
    expect(rates.body.join(' ')).toMatch(/BCP Council/);
    expect(rates.body.join(' ')).toMatch(/38\.2p/);
  });

  it('sets the walkthrough in Winton and names real Bournemouth districts', () => {
    expect(BOURNEMOUTH.journey.district).toBe('Winton');
    const places = BOURNEMOUTH.areas.flatMap((area) => area.places);
    for (const place of ['Boscombe', 'Southbourne', 'Winton', 'Charminster', 'Westbourne']) expect(places).toContain(place);
  });
});

describe('Birmingham city page', () => {
  it('is published at /barbershop-websites/birmingham with its own research date', () => {
    expect(getCityPage('birmingham')).toBe(BIRMINGHAM);
    expect(getCityPagePath(BIRMINGHAM)).toBe('/barbershop-websites/birmingham');
    expect(BIRMINGHAM.nation).toBe('England');
    expect(BIRMINGHAM.checkedIso).toBe('2026-11-24');
  });

  it('leads its snippet on what a marketplace minimum costs on a cheap Birmingham fade', () => {
    expect(buildCityPageTitle(BIRMINGHAM)).toBe('Barbershop Website Design Birmingham: £39 Flat, Own Domain');
    expect(buildCityPageDescription(BIRMINGHAM)).toBe(
      'On a £15 Birmingham fade, Booksy Boost’s £5 minimum takes a third. Own site, booking, deposits: £39/month flat. 0% KERSIVO commission (Stripe fees apply).',
    );
    expect(BIRMINGHAM.marketIntro.join(' ')).toContain('on a £15 fade that minimum takes a third of the ticket');
  });

  it('builds Home > Barbershop Websites > Birmingham', () => {
    const crumbs = buildCityBreadcrumbJsonLd(BIRMINGHAM);
    expect((crumbs.itemListElement as Array<Record<string, unknown>>).map((item) => [item.name, item.item])).toEqual([
      ['Home', 'https://kersivo.co.uk/'],
      ['Barbershop Websites', 'https://kersivo.co.uk/barbershop-websites'],
      ['Birmingham', 'https://kersivo.co.uk/barbershop-websites/birmingham'],
    ]);
  });

  it('has five Birmingham questions: switching, deposits, Google Maps, rates and price', () => {
    const faqs = getCityFaqs(BIRMINGHAM);
    expect(faqs).toHaveLength(5);
    const questions = faqs.map((faq) => faq.question);
    for (const question of questions) expect(question).toContain('Birmingham');
    const joined = questions.join(' ');
    for (const topic of [/Booksy or Fresha/, /deposits/, /Google Maps/, /business rates/, /Making Tax Digital/, /KERSIVO/]) expect(joined).toMatch(topic);
    const items = buildCityFaqJsonLd(BIRMINGHAM).mainEntity as Array<{ name: string; acceptedAnswer: { text: string } }>;
    expect(items).toHaveLength(5);
    items.forEach((item, index) => {
      expect(item.name).toBe(faqs[index].question);
      expect(item.acceptedAnswer.text).toBe(faqs[index].answer.join(' '));
    });
  });

  it('prices one new client at the £25 Birmingham middle skin fade', () => {
    expect(BIRMINGHAM.calculator.price).toBe(25);
    const r = calculateCityScenario({ ...BIRMINGHAM.calculator, paymentMode: 'deposit' });
    const byId = Object.fromEntries(r.competitors.map((c) => [c.id, c]));
    expect(byId.booksy.feePerNewClient).toBe(7.5);
    expect(byId.fresha.feePerNewClient).toBe(5);
    expect(byId.treatwell.feePerNewClient).toBe(8.75);
    expect(byId.booksy.feesToMatchKersivo).toBe(6);
    expect(byId.fresha.feesToMatchKersivo).toBe(8);
    expect(byId.treatwell.feesToMatchKersivo).toBe(5);
  });

  it('works out the Stripe fee examples from the verified Stripe facts', () => {
    const cards = BIRMINGHAM.costs.find((cost) => cost.id === 'cards')!;
    expect(cards.figure).toBe('28p');
    const body = cards.body.join(' ');
    expect(body).toContain('1.5% + 20p');
    expect(body).toContain('£25 fade paid in full about 58p');
    expect(body).toContain(STRIPE_FEES_NOTE);
  });

  it('cites Birmingham City Council for the 2026/27 multipliers and small business relief', () => {
    const rates = BIRMINGHAM.costs.find((cost) => cost.id === 'rates')!;
    expect(rates.sourceIds).toEqual(expect.arrayContaining(['bccMultipliers', 'bccSmallBusiness', 'hmtRhlGuidance']));
    const body = rates.body.join(' ');
    expect(body).toMatch(/Birmingham City Council/);
    expect(body).toMatch(/38\.2p/);
    expect(body).toMatch(/£12,000/);
    expect(body).toMatch(/£14,999/);
    const mtd = BIRMINGHAM.costs.find((cost) => cost.id === 'mtd')!.body.join(' ');
    expect(mtd).toMatch(/6 April 2027/);
    expect(mtd).toMatch(/£30,000/);
  });

  it('sets the walkthrough in Moseley and names the requested districts', () => {
    expect(BIRMINGHAM.journey.district).toBe('Moseley');
    expect(BIRMINGHAM.journey.service).toBe('Skin fade + beard trim');
    expect(BIRMINGHAM.journey.product).toBe('Beard oil');
    expect(BIRMINGHAM.areas.map((area) => area.name)).toEqual([
      'City Centre, Jewellery Quarter and Digbeth',
      'Moseley, Kings Heath and Harborne',
      'Sutton Coldfield, Erdington and the outer suburbs',
    ]);
    for (const place of ['Digbeth', 'Moseley Village', 'Harborne High Street', 'Sutton Coldfield', 'Erdington']) {
      expect(BIRMINGHAM.areas.flatMap((area) => area.places)).toContain(place);
    }
  });

  it('works the target queries into the H1 and copy', () => {
    expect(buildCityPageH1(BIRMINGHAM)).toBe('Barbershop website design for Birmingham shops');
    expect(BIRMINGHAM.targetQueries).toContain('barbershop website design Birmingham');
  });
});

describe('Leeds city page', () => {
  it('is published at /barbershop-websites/leeds with its own research date', () => {
    expect(getCityPage('leeds')).toBe(LEEDS);
    expect(getCityPagePath(LEEDS)).toBe('/barbershop-websites/leeds');
    expect(LEEDS.nation).toBe('England');
    expect(LEEDS.checkedIso).toBe('2026-11-30');
  });

  it('leads its snippet on Fresha’s minimum fee on a cheap Leeds fade', () => {
    expect(buildCityPageTitle(LEEDS)).toBe('Barbershop Website Design Leeds: Own Site + Booking, £39');
    expect(buildCityPageDescription(LEEDS)).toBe(
      'A Leeds fade sits near £18, so Fresha’s £4 minimum outweighs its 20% fee. Own site and booking: £39/month flat. 0% KERSIVO commission (Stripe fees apply).',
    );
    expect(LEEDS.marketIntro.join(' ')).toContain('so its £4 minimum applies instead');
  });

  it('derives the price band, middle price and LS6 band from the listed shop sample', () => {
    const prices = LEEDS_FADE_SAMPLE.map((row) => row.price).sort((a, b) => a - b);
    expect(prices).toHaveLength(13);
    expect(prices[0]).toBe(15);
    expect(prices[prices.length - 1]).toBe(30);
    expect(prices[Math.floor(prices.length / 2)]).toBe(LEEDS.calculator.price);
    expect(prices.filter((price) => price <= 20)).toHaveLength(10);
    const ls6 = LEEDS_FADE_SAMPLE.filter((row) => row.area === 'LS6').map((row) => row.price);
    expect([ls6.length, Math.min(...ls6), Math.max(...ls6)]).toEqual([3, 16, 18]);
    expect(LEEDS.prices.map((band) => band.value)).toEqual(['£15–£30', '£16–£18', '10 of 13', '£16–£30']);
  });

  it('builds Home > Barbershop Websites > Leeds', () => {
    const crumbs = buildCityBreadcrumbJsonLd(LEEDS);
    expect((crumbs.itemListElement as Array<Record<string, unknown>>).map((item) => [item.name, item.item])).toEqual([
      ['Home', 'https://kersivo.co.uk/'],
      ['Barbershop Websites', 'https://kersivo.co.uk/barbershop-websites'],
      ['Leeds', 'https://kersivo.co.uk/barbershop-websites/leeds'],
    ]);
  });

  it('has five Leeds questions: switching, deposits, Google Maps, rates and price', () => {
    const faqs = getCityFaqs(LEEDS);
    expect(faqs).toHaveLength(5);
    const questions = faqs.map((faq) => faq.question);
    for (const question of questions) expect(question).toContain('Leeds');
    const joined = questions.join(' ');
    for (const topic of [/Booksy or Fresha/, /[Dd]eposits/, /Google Maps/, /business rates/, /Making Tax Digital/, /KERSIVO/]) expect(joined).toMatch(topic);
    const items = buildCityFaqJsonLd(LEEDS).mainEntity as Array<{ name: string; acceptedAnswer: { text: string } }>;
    expect(items).toHaveLength(5);
    items.forEach((item, index) => {
      expect(item.name).toBe(faqs[index].question);
      expect(item.acceptedAnswer.text).toBe(faqs[index].answer.join(' '));
    });
  });

  it('prices one new client at the £18 Leeds middle skin fade, where Fresha’s minimum applies', () => {
    expect(LEEDS.calculator.price).toBe(18);
    const r = calculateCityScenario({ ...LEEDS.calculator, paymentMode: 'deposit' });
    const byId = Object.fromEntries(r.competitors.map((c) => [c.id, c]));
    expect(byId.booksy.feePerNewClient).toBe(5.4);
    expect(byId.fresha.feePerNewClient).toBe(4);
    expect(byId.treatwell.feePerNewClient).toBe(6.3);
    expect(byId.booksy.feesToMatchKersivo).toBe(8);
    expect(byId.fresha.feesToMatchKersivo).toBe(10);
    expect(byId.treatwell.feesToMatchKersivo).toBe(7);
    expect(getCityFaqs(LEEDS).find((faq) => faq.id === 'price')!.answer.join(' ')).toContain('Fresha’s new-client fee comes to £4 each');
  });

  it('works out the Stripe fee examples from the verified Stripe facts', () => {
    const cards = LEEDS.costs.find((cost) => cost.id === 'cards')!;
    expect(cards.figure).toBe('28p');
    const body = cards.body.join(' ');
    expect(body).toContain('1.5% + 20p');
    expect(body).toContain('47p on an £18 fade paid in full');
    expect(body).toContain(STRIPE_FEES_NOTE);
  });

  it('cites Leeds City Council and GOV.UK for the 2026/27 multipliers and reliefs', () => {
    const rates = LEEDS.costs.find((cost) => cost.id === 'rates')!;
    expect(rates.sourceIds).toEqual(expect.arrayContaining(['lccChanges2026', 'lccRhl', 'lccRelief', 'govSbrr', 'govSsb']));
    const body = rates.body.join(' ');
    expect(body).toMatch(/Leeds City Council/);
    expect(body).toMatch(/38\.2p/);
    expect(body).toMatch(/hairdressers/);
    expect(body).toMatch(/£12,000/);
    expect(body).toMatch(/36 months/);
    const mtd = LEEDS.costs.find((cost) => cost.id === 'mtd')!.body.join(' ');
    expect(mtd).toMatch(/6 April 2027/);
    expect(mtd).toMatch(/£30,000/);
  });

  it('sets the walkthrough in Chapel Allerton and names real Leeds districts', () => {
    expect(LEEDS.journey.district).toBe('Chapel Allerton');
    expect(LEEDS.areas.map((area) => area.name)).toEqual([
      'City centre, the Headrow and the South Bank',
      'Headingley, Hyde Park and Woodhouse',
      'Chapel Allerton, Roundhay and Horsforth',
    ]);
    const places = LEEDS.areas.flatMap((area) => area.places);
    for (const place of ['Briggate', 'Otley Road', 'Hyde Park Corner', 'Chapel Allerton', 'Horsforth']) expect(places).toContain(place);
  });

  it('works the target queries into the H1', () => {
    expect(buildCityPageH1(LEEDS)).toBe('Barbershop website design for Leeds shops');
    expect(LEEDS.targetQueries).toContain('barbershop website design Leeds');
  });
});

describe('Bristol city page', () => {
  it('is published at /barbershop-websites/bristol with its own research date', () => {
    expect(getCityPage('bristol')).toBe(BRISTOL);
    expect(getCityPagePath(BRISTOL)).toBe('/barbershop-websites/bristol');
    expect(BRISTOL.nation).toBe('England');
    expect(BRISTOL.checkedIso).toBe('2026-11-30');
  });

  it('leads its snippet on the £25 going rate and what Booksy Boost takes of it', () => {
    expect(buildCityPageTitle(BRISTOL)).toBe('Barbershop Website Design Bristol: Book Direct, £39/month');
    expect(buildCityPageDescription(BRISTOL)).toBe(
      '£25 is Bristol’s commonest fade price, and Booksy Boost takes £7.50 of a new client’s. Own site: £39/month flat. 0% KERSIVO commission (Stripe fees apply).',
    );
    const intro = BRISTOL.marketIntro.join(' ');
    expect(intro).toContain('Booksy Boost would charge £7.50 for a new client it found you');
    expect(intro).toContain('so six Boost clients in a month cost more than £39');
  });

  it('derives the price band, middle price, BS1, south-of-the-river and student bands from the listed shop sample', () => {
    const prices = BRISTOL_FADE_SAMPLE.map((row) => row.price).sort((a, b) => a - b);
    expect(prices).toHaveLength(27);
    expect([prices[0], prices[prices.length - 1]]).toEqual([16, 35]);
    expect(prices[Math.floor(prices.length / 2)]).toBe(BRISTOL.calculator.price);
    const mostCommon = Math.max(...prices.map((price) => prices.filter((p) => p === price).length));
    expect(prices.filter((price) => price === 25)).toHaveLength(mostCommon);
    expect(mostCommon).toBe(8);
    const band = (rows: typeof BRISTOL_FADE_SAMPLE) => [rows.length, Math.min(...rows.map((r) => r.price)), Math.max(...rows.map((r) => r.price))];
    expect(band(BRISTOL_FADE_SAMPLE.filter((row) => row.area === 'BS1'))).toEqual([8, 20, 35]);
    const south = BRISTOL_FADE_SAMPLE.filter((row) => BRISTOL_SOUTH_DISTRICTS.includes(row.area));
    expect(band(south)).toEqual([6, 16, 28]);
    expect(south.filter((row) => row.price <= 25)).toHaveLength(4);
    const students = BRISTOL_FADE_SAMPLE.filter((row) => row.student !== undefined);
    expect(students).toHaveLength(12);
    const gaps = students.map((row) => row.price - row.student!);
    expect([Math.min(...gaps), Math.max(...gaps)]).toEqual([2, 6]);
    expect(BRISTOL.prices.map((b) => b.value)).toEqual(['£16–£35', '£20–£35', '£16–£28', '12 of 27']);
  });

  it('says plainly that the chair-rent band is not a Bristol figure', () => {
    expect(BRISTOL.chairRent[0].detail).toContain('not a Bristol figure');
    expect(BRISTOL.marketIntro.join(' ')).toContain('no published survey covers Bristol');
  });

  it('builds Home > Barbershop Websites > Bristol', () => {
    const crumbs = buildCityBreadcrumbJsonLd(BRISTOL);
    expect((crumbs.itemListElement as Array<Record<string, unknown>>).map((item) => [item.name, item.item])).toEqual([
      ['Home', 'https://kersivo.co.uk/'],
      ['Barbershop Websites', 'https://kersivo.co.uk/barbershop-websites'],
      ['Bristol', 'https://kersivo.co.uk/barbershop-websites/bristol'],
    ]);
  });

  it('has five Bristol questions, price first: price, Google Maps, deposits, switching, rates', () => {
    const faqs = getCityFaqs(BRISTOL);
    expect(faqs.map((faq) => faq.id)).toEqual(['price', 'google', 'deposits', 'switch', 'costs']);
    const questions = faqs.map((faq) => faq.question);
    for (const question of questions) expect(question).toContain('Bristol');
    const joined = questions.join(' ');
    for (const topic of [/Booksy or Fresha/, /deposits/, /Google Maps/, /business rates/, /Making Tax Digital/, /KERSIVO/]) expect(joined).toMatch(topic);
    const items = buildCityFaqJsonLd(BRISTOL).mainEntity as Array<{ name: string; acceptedAnswer: { text: string } }>;
    expect(items).toHaveLength(5);
    items.forEach((item, index) => {
      expect(item.name).toBe(faqs[index].question);
      expect(item.acceptedAnswer.text).toBe(faqs[index].answer.join(' '));
    });
  });

  it('prices one new client at the £25 Bristol middle skin fade', () => {
    expect(BRISTOL.calculator.price).toBe(25);
    const r = calculateCityScenario({ ...BRISTOL.calculator, paymentMode: 'deposit' });
    const byId = Object.fromEntries(r.competitors.map((c) => [c.id, c]));
    expect(byId.booksy.feePerNewClient).toBe(7.5);
    expect(byId.fresha.feePerNewClient).toBe(5);
    expect(byId.booksy.feesToMatchKersivo).toBe(6);
    expect(getCityFaqs(BRISTOL).find((faq) => faq.id === 'price')!.answer.join(' ')).toContain('Booksy Boost charges £7.50 on a £25 first visit');
  });

  it('works out the Stripe fee examples from the verified Stripe facts', () => {
    const cards = BRISTOL.costs.find((cost) => cost.id === 'cards')!;
    expect(cards.figure).toBe('28p');
    const body = cards.body.join(' ');
    expect(body).toContain('1.5% + 20p');
    expect(body).toContain('58p when a £25 Bristol fade is paid in full online');
    expect(body).toContain(STRIPE_FEES_NOTE);
  });

  it('cites GOV.UK for the 2026/27 multipliers, qualifying use and reliefs, and names Bristol City Council as the billing council', () => {
    const rates = BRISTOL.costs.find((cost) => cost.id === 'rates')!;
    expect(rates.sourceIds).toEqual(['govMultipliers', 'hmtRhlGuidance', 'govSbrr', 'govSsb']);
    const body = rates.body.join(' ');
    for (const text of ['Bristol City Council', '38.2p', '43.2p', '50.8p', 'hairdressers', '£12,000', '£15,000', '5% of last year’s bill']) expect(body).toContain(text);
    const mtd = BRISTOL.costs.find((cost) => cost.id === 'mtd')!.body.join(' ');
    expect(mtd).toMatch(/6 April 2027/);
    expect(mtd).toMatch(/£30,000/);
    expect(mtd).toMatch(/£20,000 from April 2028/);
  });

  it('notes the Class D Clean Air Zone with its GOV.UK source', () => {
    expect(BRISTOL.sources.map((source) => source.id)).toContain('govCaz');
    const centre = BRISTOL.areas.find((area) => area.id === 'centre')!;
    expect(centre.setup.join(' ')).toContain('Class D Clean Air Zone');
    expect(centre.setup.join(' ')).toContain('Euro 4 petrol or Euro 6 diesel');
  });

  it('sets the walkthrough on Gloucester Road in Bishopston, by the Arches and Montpelier station', () => {
    expect(BRISTOL.journey.district).toBe('Bishopston');
    expect(BRISTOL.journey.near).toBe('Gloucester Road');
    expect(BRISTOL.journey.map.rail?.station).toBe('Montpelier');
    expect(BRISTOL.journey.map.streets.map((street) => street.name)).toEqual(['Gloucester Road', 'Cheltenham Road', 'Zetland Road', 'Elton Road']);
    expect(BRISTOL.areas.map((area) => area.name)).toEqual([
      'Old City, Broadmead and the Harbourside',
      'Clifton, Cotham, Redland and Gloucester Road',
      'Bedminster, Knowle, Brislington and the east',
    ]);
    const places = BRISTOL.areas.flatMap((area) => area.places);
    for (const place of ['Broadmead', 'Wapping Wharf', 'Clifton', 'Gloucester Road', 'North Street', 'Wells Road']) expect(places).toContain(place);
  });

  it('works the target queries into the H1', () => {
    expect(buildCityPageH1(BRISTOL)).toBe('Barbershop website design for Bristol shops');
    expect(BRISTOL.targetQueries).toContain('barbershop website design Bristol');
  });
});

describe('city pages are written separately, not name-swapped', () => {
  const splitSentences = (text: string) => text.split(/(?<=[.!?])\s+/).map((sentence) => sentence.trim());
  /** Approved policy wording every city may share; everything else must be the city's own. */
  const SHARED = new Set([
    ...splitSentences(STRIPE_FEES_NOTE),
    'We can help move eligible information exported from your current provider.',
    'Some history may not transfer.',
  ]);
  const sentences = (city: typeof LONDON) =>
    [
      city.heroLead,
      city.hubSummary,
      ...city.marketIntro,
      ...city.areas.flatMap((area) => [area.pattern, ...area.setup]),
      ...city.costs.flatMap((cost) => cost.body),
      ...city.faqs.flatMap((faq) => [faq.question, ...faq.answer]),
      city.journey.lead,
      ...Object.values(city.journey.scenes),
    ]
      .flatMap(splitSentences)
      .filter((sentence) => sentence.length > 25 && !SHARED.has(sentence));

  it('shares no sentence of city copy between any two published cities', () => {
    const cities = PUBLISHED_CITY_PAGES;
    for (let a = 0; a < cities.length; a += 1) {
      const own = new Set(sentences(cities[a]));
      for (let b = a + 1; b < cities.length; b += 1) {
        const shared = sentences(cities[b]).filter((sentence) => own.has(sentence));
        expect(shared, `${cities[a].name} / ${cities[b].name}`).toEqual([]);
      }
    }
  });

  it('gives every city its own walk-through: district, street, query and slot, map streets and scene captions', () => {
    const keys = PUBLISHED_CITY_PAGES.map((city) => `${city.journey.district}|${city.journey.near}|${city.journey.slot}`);
    expect(new Set(keys).size).toBe(keys.length);
    const slots = PUBLISHED_CITY_PAGES.map((city) => city.journey.slot);
    expect(new Set(slots).size, 'no two cities book the same day and time').toBe(slots.length);
    const streets = PUBLISHED_CITY_PAGES.flatMap((city) => city.journey.map.streets.map((street) => street.name));
    expect(new Set(streets).size, 'no street appears on two cities’ maps').toBe(streets.length);
    const clocks = PUBLISHED_CITY_PAGES.map((city) => city.journey.clock);
    expect(new Set(clocks).size).toBe(clocks.length);
  });

  it('gives every city its own calculator default, walkthrough district and price source', () => {
    const keys = PUBLISHED_CITY_PAGES.map((city) => `${city.calculator.price}|${city.journey.district}|${city.calculator.priceSourceId}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
