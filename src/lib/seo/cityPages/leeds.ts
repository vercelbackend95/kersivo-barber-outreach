/**
 * Leeds research for /barbershop-websites/leeds. Checked 30 November 2026.
 *
 * Written from scratch for Leeds (not adapted from the London, Birmingham or Bournemouth files). Rules
 * (docs/seo/city-pages-playbook.md):
 * - prices are the published skin fade list prices on the Booksy pages of 13 Leeds barbershops (mobile
 *   barbers, kids’ and student prices left out; shops whose pages showed two different fade prices left out),
 *   listed in `LEEDS_FADE_SAMPLE` below; the Barber Board big-city band is shown only as a comparison.
 *   VERIFY BEFORE MERGE: these prices were read through search-engine copies of the Booksy pages, because a
 *   direct read of booksy.com was not available in the session that wrote this file. Re-read each shop page
 *   (or the first page of the Booksy Leeds skin fade search) and update the sample, band and copy together;
 * - chair rent is TrimCheck’s published band for Leeds and the other big regional cities, named as its estimate;
 * - area notes are set-up advice, not statistics; no invented footfall, rankings or counts;
 * - competitor fees are read from the shared *Facts.ts modules, never typed here;
 * - rates and tax notes are general information pointing to Leeds City Council and HMRC, not advice.
 */
import { KERSIVO_BOOKING_DEPOSIT_GBP, SAAS_MONTHLY_GBP } from '@/lib/seo/defaults';
import { STRIPE_FEES_NOTE } from '@/lib/pricing/claimsPolicy';
import { BOOKSY_BOOST_MINIMUM_GBP } from '@/lib/seo/booksyFacts';
import { estimateFreshaMarketplaceNewClientFee } from '@/lib/seo/freshaFacts';
import {
  STRIPE_FACTS_CHECKED_ISO,
  STRIPE_SOURCE_UK_PRICING,
  STRIPE_UK_STANDARD_CARD_FIXED_GBP,
  STRIPE_UK_STANDARD_CARD_PERCENT,
} from '@/lib/seo/stripeFacts';
import type { CityPage } from './types';

const CHECKED = '2026-11-30';

/**
 * The shops behind the Leeds price band: stand-alone adult skin fade, list price on Booksy.
 * `area` is the postcode district where the page shows one.
 */
export const LEEDS_FADE_SAMPLE: readonly { shop: string; area: string; price: number }[] = [
  { shop: 'City Style Barber', area: 'LS1', price: 16 },
  { shop: 'Hairetro Barbers', area: 'LS1', price: 30 },
  { shop: 'ZAZA Cuts', area: 'LS2', price: 18 },
  { shop: 'Best Look Barbers', area: 'LS6', price: 16 },
  { shop: 'Hyde Park Barbers', area: 'LS6', price: 18 },
  { shop: 'Moustache Barbers', area: 'LS6', price: 16 },
  { shop: 'Codex Barbers', area: 'LS8', price: 15 },
  { shop: 'NK Barbers', area: 'LS8', price: 17 },
  { shop: 'Kblackbarbershop', area: 'LS11', price: 30 },
  { shop: 'T Barber', area: 'LS18', price: 17 },
  { shop: 'YK Fades', area: 'Leeds', price: 23 },
  { shop: 'Style Studio', area: 'Leeds', price: 20 },
  { shop: 'Prolific Barbers Inc', area: 'Leeds', price: 20 },
];

const MIDDLE_FADE = 18;
const freshaFeeAtMiddle = estimateFreshaMarketplaceNewClientFee(MIDDLE_FADE);
const stripeRate = `${STRIPE_UK_STANDARD_CARD_PERCENT}% + ${Math.round(STRIPE_UK_STANDARD_CARD_FIXED_GBP * 100)}p`;
/** Stripe's standard UK card fee on an amount, in pence (rounded to the nearest penny). */
const stripePence = (amountGbp: number) =>
  Math.round(amountGbp * STRIPE_UK_STANDARD_CARD_PERCENT + STRIPE_UK_STANDARD_CARD_FIXED_GBP * 100);
const depositFee = stripePence(KERSIVO_BOOKING_DEPOSIT_GBP);
const fullFadeFee = stripePence(MIDDLE_FADE);

export const LEEDS_CITY_PAGE: CityPage = {
  slug: 'leeds',
  name: 'Leeds',
  nation: 'England',
  checkedIso: CHECKED,
  checkedDate: '30 November 2026',
  h1Lead: 'Barbershop website design',
  h1Mark: 'for Leeds shops',
  heroLead:
    `Whether your chairs face Briggate, Otley Road in Headingley or Harrogate Road in Chapel Allerton, you get a website designed around your shop on its own domain, online booking with an optional deposit, and a shelf of clay and beard balm clients can reserve for pickup. It costs £${SAAS_MONTHLY_GBP}/month flat per location, with 0% KERSIVO commission (Stripe fees apply), so a first-year student and a twenty-year regular both book with you directly.`,
  hubSummary:
    'An £18 middle fade, four universities and a conservatoire refilling the diary each autumn, and set-ups for the city centre, Headingley to Hyde Park, and Chapel Allerton out to Horsforth.',
  seoTitle: `Barbershop Website Design Leeds: Own Site + Booking, £${SAAS_MONTHLY_GBP}`,
  seoDescription:
    `A Leeds fade sits near £18, so Fresha’s £4 minimum outweighs its 20% fee. Own site and booking: £${SAAS_MONTHLY_GBP}/month flat. 0% KERSIVO commission (Stripe fees apply).`,
  targetQueries: [
    'barbershop website design Leeds',
    'barber website Leeds',
    'barbershop booking system Leeds',
    'barber website with online booking Leeds',
  ],
  calculator: {
    price: MIDDLE_FADE,
    priceNote: 'Middle adult skin fade price across 13 Leeds barbershops on Booksy',
    priceSourceId: 'booksyLeedsFade',
    barbers: 2,
    marketplaceClientsPerWeek: 5,
    noShowsPerWeek: 2,
  },
  prices: [
    { label: 'Skin fade, Leeds barbershops on Booksy', value: '£15–£30', detail: `middle price £${MIDDLE_FADE}, 13 shops`, sourceId: 'booksyLeedsFade' },
    { label: 'Skin fade, Headingley, Hyde Park and Meanwood (LS6)', value: '£16–£18', detail: '3 of the 13 shops', sourceId: 'booksyLeedsFade' },
    { label: 'Skin fade at £20 or less', value: '10 of 13', detail: 'two shops ask £30', sourceId: 'booksyLeedsFade' },
    { label: 'Skin fade, UK big cities (for comparison)', value: '£16–£30', detail: 'typical £22', sourceId: 'barberBoardPrices' },
  ],
  chairRent: [
    { label: 'Full-time chair, Leeds and other regional cities', value: '£90–£150', detail: 'a week, or £20–£35 a day; TrimCheck’s estimate', sourceId: 'trimcheckChairRent' },
    { label: 'Split instead of rent', value: '60/40', detail: 'in the barber’s favour, TrimCheck’s estimate', sourceId: 'trimcheckChairRent' },
  ],
  marketIntro: [
    `Leeds fades come in under the big-city norm. We read the Booksy pages of 13 Leeds barbershops with a stand-alone adult skin fade on 30 November 2026: their list prices ran from £15 to £30, the middle price was £${MIDDLE_FADE}, and ten of the thirteen asked £20 or less. That puts the middle Leeds fade below the Barber Board’s typical UK big-city fade of £22. The two shops at £30 were on the Headrow and Dewsbury Road; the three in LS6, around Headingley, Hyde Park and Meanwood, asked £16 to £18.`,
    `A cheap cut changes which marketplace fee bites. On an £${MIDDLE_FADE} fade, Fresha’s 20% new-client fee would come to £3.60, so its £4 minimum applies instead, and Booksy Boost’s £${BOOKSY_BOOST_MINIMUM_GBP} minimum is close to its 30% either way. For chair rent, TrimCheck’s UK guide groups Leeds with Manchester, Birmingham and Glasgow: £90 to £150 a week for a full-time chair, £20 to £35 a day, or a 60/40 split. That is its estimate from adverts sampled in September 2026, not a Leeds survey; what you agree with the shop owner is what counts.`,
    'Autumn brings a wave of heads that have never been cut in Leeds before. The University of Leeds, Leeds Beckett, Leeds Trinity in Horsforth, Leeds Arts University and Leeds Conservatoire all start their year in September, and most of their students have never been to your shop. A link on your own site lets them book without a first-visit marketplace fee, and a booking page that shows term-time and holiday hours honestly saves you the empty chairs of late June and Christmas.',
  ],
  areas: [
    {
      id: 'centre',
      name: 'City centre, the Headrow and the South Bank',
      places: ['Briggate', 'the Headrow', 'Call Lane', 'Kirkgate Market', 'Granary Wharf'],
      pattern:
        'Shoppers on Briggate, staff from the offices around Park Square and people heading out on Call Lane all pass the same doors, so weekday lunchtimes and the hours before a Friday or Saturday night out fill first.',
      setup: [
        'Open your latest online slots on Fridays and Saturdays for the clients who want a clean-up before going out, and close them early on quiet weekdays.',
        'Add a quick shape-up as its own short service, so someone on a lunch break can see that it fits.',
        'Say how far you are from Leeds station and, if you trade in or beside an arcade, which entrance to use.',
      ],
    },
    {
      id: 'students',
      name: 'Headingley, Hyde Park and Woodhouse',
      places: ['Otley Road', 'Headingley Lane', 'Hyde Park Corner', 'Woodhouse Lane', 'Kirkstall Road'],
      pattern:
        'Many clients here are students or young renters on a budget who book from a phone, often late at night, and the calendar follows the academic year: busy from September, thinner over exams, and quiet once term ends.',
      setup: [
        'If you offer a student price, list it as its own service that says you will ask for a student card, so the main fade price stays clear.',
        'Keep booking open until late in the evening and send email and SMS reminders, with SMS within a monthly allowance, since a lecture timetable changes week to week.',
        `Turn on the £${KERSIVO_BOOKING_DEPOSIT_GBP} deposit before Freshers’ week if first-time bookings start going missing.`,
      ],
    },
    {
      id: 'north',
      name: 'Chapel Allerton, Roundhay and Horsforth',
      places: ['Chapel Allerton', 'Harrogate Road', 'Street Lane', 'Oakwood', 'Horsforth'],
      pattern:
        'These are village-style centres where clients live a few streets away, come back to the same barber for years and often bring their children, and where Saturday morning books out before the rest of the week.',
      setup: [
        'Show each barber with their own page and diary, because regulars here book a person, not a slot.',
        'List kids’ cuts with an age limit and a shorter time, and put the nearest parking on the contact page.',
        'Keep beard balm, clay and shampoo on the pickup shelf, so a regular can add a refill to the next booking.',
      ],
    },
  ],
  costs: [
    {
      id: 'rates',
      title: 'Business rates 2026/27',
      figure: '38.2p',
      figureLabel: 'small business retail, hospitality and leisure (RHL) multiplier',
      body: [
        'Leeds City Council’s table for 1 April 2026 lists 38.2p for small business RHL properties and 43.2p for other small business properties, both below £51,000 rateable value, then 43.0p and 48.0p for the standard bands and 50.8p from £500,000. Its RHL guidance says properties that need an appointment, such as hairdressers, still count as open to the public, and that online bookings do not disqualify a property; the council decides whether yours qualifies.',
        'Small business rate relief removes the bill on a single shop at £12,000 rateable value or below and tapers between £12,001 and £15,000. Leeds asks you to apply online. If you open a second shop, GOV.UK says relief on your first carries on for 36 months when the second was taken on or after 27 November 2025. If the 2026 revaluation cut your relief, supporting small business relief limits the 2026/27 rise to £800 or a set percentage, whichever is greater.',
      ],
      sourceIds: ['lccChanges2026', 'lccRhl', 'lccRelief', 'govSbrr', 'govSsb'],
    },
    {
      id: 'mtd',
      title: 'Making Tax Digital',
      figure: '£30,000',
      figureLabel: 'qualifying income from 6 April 2027',
      body: [
        'If you work as a sole trader, renting a chair in Hyde Park or running your own shop in Horsforth, Making Tax Digital for Income Tax reaches you on 6 April 2027 once your gross self-employment and property income is over £30,000. HMRC then expects digital records and a quarterly update sent through recognised software.',
        'In April 2028 the threshold drops to £20,000. KERSIVO keeps a record of your bookings and sales, but it does not file anything with HMRC. This is general information, not tax advice; check with HMRC or an accountant.',
      ],
      sourceIds: ['govMtd'],
    },
    {
      id: 'cards',
      title: 'Card fees on deposits',
      figure: `${depositFee}p`,
      figureLabel: `Stripe’s standard fee on a £${KERSIVO_BOOKING_DEPOSIT_GBP} deposit, rounded`,
      body: [
        `Deposits and online payments are paid into your own Stripe account. Stripe’s standard UK card rate is ${stripeRate}: roughly ${depositFee}p on a £${KERSIVO_BOOKING_DEPOSIT_GBP} deposit and ${fullFadeFee}p on an £${MIDDLE_FADE} fade paid in full, more on premium or overseas cards. On top of that, KERSIVO itself charges 0% commission. ${STRIPE_FEES_NOTE}`,
        'A card reader at the chair is a separate arrangement with whichever terminal provider you choose.',
      ],
      sourceIds: ['stripeUk'],
    },
  ],
  journey: {
    district: 'Chapel Allerton',
    near: 'Harrogate Road',
    query: 'barbers open now',
    shopName: 'Heritage Grooming',
    shopDomain: 'heritagegrooming.co.uk',
    service: 'Taper fade + beard shape',
    servicePrice: 26,
    serviceMinutes: 50,
    slot: 'Sat 09:30',
    barber: 'arthur',
    clock: '08:47',
    closes: '17:00',
    product: 'Styling clay',
    productPrice: 12,
    productImage: 'blackthorn-styling-cream',
    shelf: [
      { name: 'Beard balm', price: 13, image: 'ashgrove-beard-balm' },
      { name: 'Texture powder', price: 10, image: 'hollowmere-texture-powder' },
    ],
    lead: 'One Saturday-morning booking in Chapel Allerton, from a search on Harrogate Road to a deposit taken on the shop’s own site.',
    scenes: {
      search:
        'A quarter to nine on Saturday: someone with a wedding that afternoon, still in a café on Harrogate Road, searches “barbers open now”.',
      profile:
        'They want to know two things, whether you are open and how to book, and your profile answers both with a link to your own booking page.',
      book: 'Arthur has 09:30 free, so they take the taper fade with a beard shape and leave the deposit before their coffee is finished.',
      pickup: 'A tub of styling clay is added for collection, so the wedding hair holds until the speeches.',
    },
    map: {
      streets: [
        { name: 'Harrogate Road', d: 'M150 -10 C146 90 136 180 124 260 S108 360 104 410', kind: 'main', labelAt: 62 },
        { name: 'Town Street', d: 'M-10 96 C50 108 100 124 143 136', kind: 'side', labelAt: 20 },
        { name: 'Stainbeck Lane', d: 'M-10 262 C40 254 90 244 130 230', kind: 'side', labelAt: 16 },
      ],
      minor: ['M143 136 C180 128 210 122 250 118', 'M128 238 C170 246 210 252 250 256', 'M60 -10 C62 100 66 200 70 410', 'M200 -10 C204 120 206 260 208 410'],
      green: ['M8 300 C30 290 60 292 74 300 L76 380 L4 380 Z'],
      shop: { x: 57, y: 45 },
      you: { x: 72, y: 60 },
    },
  },
  faqs: [
    {
      id: 'deposits',
      question: 'Do deposits make sense for a Leeds barbershop with student clients?',
      answer: [
        `They help most with first-time bookings, which is where students who forget or double-book tend to go missing. Full KERSIVO applies one payment setting to every online booking in the shop: Pay at shop, a £${KERSIVO_BOOKING_DEPOSIT_GBP} deposit (never more than the service price), or full payment online. It cannot be switched on only for students or only for weekends.`,
        `On the £${MIDDLE_FADE} middle Leeds fade, a £${KERSIVO_BOOKING_DEPOSIT_GBP} deposit is more than a quarter of the price, enough that most people turn up or cancel properly; if they do neither, you keep it. Deposits and online payments need your own Stripe account connected. ${STRIPE_FEES_NOTE}`,
      ],
    },
    {
      id: 'switch',
      question: 'My Leeds barbershop is on Booksy or Fresha. How do I move clients to my own booking site?',
      answer: [
        'Do it in stages. Leave your listing running while your site is built, then change the booking button on your Google Business Profile, Instagram and WhatsApp Business on the same day, and tell people at the chair for the next few weeks.',
        'You can export a client list from Fresha yourself; on Booksy, you ask Booksy Support for it. We can help move eligible information exported from your current provider. Some history may not transfer. In a student area, aim to switch over the summer, so the new link is the one returning students find in September.',
      ],
    },
    {
      id: 'google',
      question: 'How do Leeds barbershops show up on Google Maps in Headingley, the city centre or Chapel Allerton?',
      answer: [
        'Google weighs relevance, distance and prominence for local results, and there is no paid way to rank higher. Because distance counts, a search made on Otley Road will mostly show Headingley shops, and a city-centre shop will rarely appear for someone searching in Roundhay.',
        'You can make your shop easy for Google to understand: your district, street and postcode on the website, every service with a price, accurate opening hours on your Business Profile, and the same domain for your site and booking link. Asking happy regulars to leave a review on the profile helps as well. Nobody can guarantee a position in the map results.',
      ],
    },
    {
      id: 'price',
      question: 'What does KERSIVO cost a Leeds barbershop next to marketplace fees?',
      answer: [
        `Full KERSIVO is £${SAAS_MONTHLY_GBP}/month per location, the same whether you have one chair in Horsforth or five off Briggate, with no setup fee and no VAT added. That covers the website on your own domain, online booking with optional deposits, the retail pickup shelf and booking reminders.`,
        `There is 0% KERSIVO commission on bookings or on products sold for pickup. ${STRIPE_FEES_NOTE} On an £${MIDDLE_FADE} fade, Fresha’s new-client fee comes to £${freshaFeeAtMiddle} each, and the calculator on this page shows how many of those add up to £${SAAS_MONTHLY_GBP}. KERSIVO Starter, at £0/month for up to 4 barbers, covers online booking on its own if that is all you need today.`,
      ],
    },
    {
      id: 'costs',
      question: 'What do the 2026/27 business rates and Making Tax Digital changes mean for my Leeds shop?',
      answer: [
        'Leeds City Council multiplies your rateable value by the right multiplier, then takes off any reliefs. A barbershop that counts as retail, hospitality or leisure and is below £51,000 rateable value uses 38.2p; a small property that does not qualify uses 43.2p. On one shop at £12,000 or less, small business rate relief takes the bill to nothing.',
        'For income tax, sole traders above £30,000 join Making Tax Digital on 6 April 2027. This is general information, not advice; Leeds City Council can confirm your rates and HMRC or an accountant your tax.',
      ],
    },
  ],
  sources: [
    {
      id: 'booksyLeedsFade',
      label: 'Booksy: Skin Fade in Leeds, England, and the Booksy pages of the 13 shops',
      url: 'https://booksy.com/en-gb/s/skin-fade/1471373_leeds',
      supports:
        'the Leeds skin fade range, middle price and LS6 band: the list price of a stand-alone adult skin fade on the Booksy pages of 13 Leeds barbershops; mobile barbers, kids’ and student prices, and shops showing two different fade prices were left out',
      checkedIso: CHECKED,
    },
    {
      id: 'barberBoardPrices',
      label: 'The Barber Board: How much should a haircut cost in the UK?',
      url: 'https://thebarberboard.com/guides/how-much-should-a-haircut-cost-uk/',
      supports: 'the UK big-city skin fade range and typical price used for comparison',
      checkedIso: '2026-11-24',
      pageDate: 'updated 1 November 2026',
    },
    {
      id: 'trimcheckChairRent',
      label: 'TrimCheck: Rent a chair in a barbershop (UK)',
      url: 'https://trimcheck.com/chair-rental/',
      supports: 'the weekly, daily and split chair-rent band given for Manchester, Birmingham, Leeds and Glasgow, from public adverts sampled on 23 September 2026',
      checkedIso: '2026-11-24',
    },
    {
      id: 'lccChanges2026',
      label: 'Leeds City Council: Changes to business rates from 2026',
      url: 'https://www.leeds.gov.uk/business-rates/changes-to-business-rates-from-2026',
      supports: 'the five 2026/27 multipliers and their rateable value bands, transitional relief and the Supporting Small Business scheme',
      checkedIso: CHECKED,
    },
    {
      id: 'lccRhl',
      label: 'Leeds City Council: Business rates multipliers: Retail, Hospitality and Leisure (RHL)',
      url: 'https://www.leeds.gov.uk/business-rates/business-rates-multipliers-rhl',
      supports: 'who qualifies for the RHL multipliers, including appointment-only premises such as hairdressers and properties that take online bookings',
      checkedIso: CHECKED,
    },
    {
      id: 'lccRelief',
      label: 'Leeds City Council: Relief from business rates',
      url: 'https://www.leeds.gov.uk/business-rates/relief-from-business-rates',
      supports: 'small business rate relief eligibility in Leeds and applying online',
      checkedIso: CHECKED,
    },
    {
      id: 'govSbrr',
      label: 'GOV.UK: Business rates relief: Small business rate relief',
      url: 'https://www.gov.uk/apply-for-business-rate-relief/small-business-rate-relief',
      supports: 'the £12,000 and £12,001–£15,000 relief bands and keeping relief for 36 months after taking a second property on or after 27 November 2025',
      checkedIso: CHECKED,
    },
    {
      id: 'govSsb',
      label: 'GOV.UK: Business rates relief: Supporting small business relief',
      url: 'https://www.gov.uk/apply-for-business-rate-relief/supporting-small-business-relief',
      supports: 'the 2026/27 cap of £800 or a percentage of the previous bill, whichever is greater',
      checkedIso: CHECKED,
    },
    {
      id: 'govMtd',
      label: 'GOV.UK: Sole traders and landlords earning more than £30,000 urged to act now',
      url: 'https://www.gov.uk/government/news/sole-traders-and-landlords-earning-more-than-30000-urged-to-act-now',
      supports: 'Making Tax Digital for Income Tax from 6 April 2027 at £30,000 and the April 2028 threshold',
      checkedIso: CHECKED,
      pageDate: 'published 5 October 2026',
    },
    {
      id: 'googleLocalRanking',
      label: 'Google Business Profile Help: Tips to improve your local ranking on Google',
      url: 'https://support.google.com/business/answer/7091?hl=en-GB',
      supports: 'relevance, distance and prominence, and that local ranking cannot be paid for',
      checkedIso: '2026-11-24',
    },
    {
      id: 'googleBusinessLinks',
      label: 'Google Business Profile Help: Manage your local business links',
      url: 'https://support.google.com/business/answer/6218037?hl=en-GB',
      supports: 'adding your own booking link to a Business Profile',
      checkedIso: '2026-11-24',
    },
    {
      id: 'stripeUk',
      label: 'Stripe UK pricing',
      url: STRIPE_SOURCE_UK_PRICING,
      supports: 'the standard UK card rate',
      checkedIso: STRIPE_FACTS_CHECKED_ISO,
    },
  ],
};
