/**
 * Manchester research for /barbershop-websites/manchester. Checked 30 November 2026.
 *
 * Written from scratch for Manchester (not adapted from the London, Birmingham, Leeds or Bournemouth files).
 * Rules (docs/seo/city-pages-playbook.md):
 * - prices are the skin fade list prices shown on the first two pages of Booksy's Manchester skin fade search
 *   (40 of its 50 listings), read on booksy.com on the check date and listed in `MANCHESTER_FADE_SAMPLE`:
 *   23 barbershops with one stand-alone adult skin fade price. Left out: training-school listings held at 10p,
 *   fades bundled with a beard, back-and-sides-only fades with no full fade listed (where both are listed, the
 *   full fade is used), shops listing two or more different adult fade prices (by tier or by barber), listings
 *   with no skin fade among the services shown, kids', student, NHS and blue-light prices, and a second listing
 *   at an address already in the sample. The Barber Board big-city band is shown only as a comparison;
 * - chair rent is TrimCheck's published band for Manchester and the other big regional cities, named as its estimate;
 * - rates are the national England rules from GOV.UK and HM Treasury: Manchester City Council's own pages could
 *   not be read from the session that wrote this file, so the page names the council without quoting it;
 * - the walk-through map places Oldham Street, Piccadilly and Great Ancoats Street from the addresses and
 *   coordinates of the Northern Quarter shops in the same Booksy results (schematic, not to scale);
 * - area notes are set-up advice, not statistics; no invented footfall, rankings or counts;
 * - competitor fees are worked out from the shared *Facts.ts modules, never typed here;
 * - rates and tax notes are general information pointing to the council and HMRC, not advice.
 */
import { KERSIVO_BOOKING_DEPOSIT_GBP, SAAS_MONTHLY_GBP } from '@/lib/seo/defaults';
import { STRIPE_FEES_NOTE } from '@/lib/pricing/claimsPolicy';
import { calculateCityScenario } from '@/lib/cityPages/marketplaceMath';
import {
  STRIPE_FACTS_CHECKED_ISO,
  STRIPE_SOURCE_UK_PRICING,
  STRIPE_UK_STANDARD_CARD_FIXED_GBP,
  STRIPE_UK_STANDARD_CARD_PERCENT,
} from '@/lib/seo/stripeFacts';
import type { CityPage } from './types';

const CHECKED = '2026-11-30';

/**
 * The shops behind the Manchester price band: one stand-alone adult skin fade list price each, as shown in
 * Booksy's Manchester skin fade search (pages 1 and 2). `area` is the postcode district in the listing.
 */
export const MANCHESTER_FADE_SAMPLE: readonly { shop: string; area: string; street: string; price: number }[] = [
  { shop: 'Smokey x Primark Manchester', area: 'M1', street: 'Market Street', price: 30 },
  { shop: 'Piccadilly Barbershop', area: 'M1', street: 'Piccadilly', price: 19 },
  { shop: 'In2skin Barber', area: 'M1', street: 'Oldham Street', price: 18 },
  { shop: 'Il barbiere', area: 'M1', street: 'Oldham Street', price: 30 },
  { shop: 'Fade INN Salon', area: 'M1', street: 'Newton Street', price: 25 },
  { shop: 'KP Fade House', area: 'M2', street: 'John Dalton Street', price: 23 },
  { shop: 'Thebarbers', area: 'M2', street: 'Cross Street', price: 22 },
  { shop: 'Lux Barbers', area: 'M2', street: 'South King Street', price: 22 },
  { shop: 'Urban gent hairdressing', area: 'M3', street: 'Deansgate', price: 32 },
  { shop: 'AJ City Cut', area: 'M3', street: 'Deansgate', price: 22 },
  { shop: 'Barbers Triangle', area: 'M3', street: 'Victoria Street', price: 24 },
  { shop: 'Royal Barber Mcr', area: 'M4', street: 'Oldham Road', price: 25 },
  { shop: 'MB Barbers Mcr', area: 'M4', street: 'Cheetham Hill Road', price: 25 },
  { shop: 'BAAZ CUTS', area: 'M4', street: 'Cheetham Hill Road', price: 18 },
  { shop: 'Urban kutz', area: 'M16', street: 'Darnley Street', price: 17 },
  { shop: 'Joe’s Unisex Salon', area: 'M18', street: 'Cross Lane', price: 17 },
  { shop: 'Barber & Co', area: 'M19', street: 'Stockport Road', price: 29 },
  { shop: 'Snipz Barber', area: 'M20', street: 'Wilmslow Road', price: 20 },
  { shop: 'Barbour Grooming', area: 'M20', street: 'Wilmslow Road', price: 14 },
  { shop: 'Heir Male Grooming', area: 'M20', street: 'Burton Road', price: 24 },
  { shop: 'Willows barber shop', area: 'M21', street: 'Wilbraham Road', price: 18 },
  { shop: 'GOLDEN FADE BARBER MCR', area: 'M21', street: 'Barlow Moor Road', price: 22 },
  { shop: 'Hollyhedgebarber', area: 'M22', street: 'Hollyhedge Road', price: 16 },
];

const MIDDLE_FADE = 22;
const atMiddle = Object.fromEntries(
  calculateCityScenario({ price: MIDDLE_FADE, barbers: 1, marketplaceClientsPerWeek: 1, noShowsPerWeek: 0, paymentMode: 'deposit' })
    .competitors.map((line) => [line.id, line]),
);
const gbp = (amount: number) => `£${amount.toFixed(2)}`;
const booksyAtMiddle = gbp(atMiddle.booksy.feePerNewClient);
const freshaAtMiddle = gbp(atMiddle.fresha.feePerNewClient);
const treatwellAtMiddle = gbp(atMiddle.treatwell.feePerNewClient);
const treatwellToMatch = atMiddle.treatwell.feesToMatchKersivo;
const stripeRate = `${STRIPE_UK_STANDARD_CARD_PERCENT}% + ${Math.round(STRIPE_UK_STANDARD_CARD_FIXED_GBP * 100)}p`;
/** Stripe's standard UK card fee on an amount, in pence (rounded to the nearest penny). */
const stripePence = (amountGbp: number) =>
  Math.round(amountGbp * STRIPE_UK_STANDARD_CARD_PERCENT + STRIPE_UK_STANDARD_CARD_FIXED_GBP * 100);
const depositFee = stripePence(KERSIVO_BOOKING_DEPOSIT_GBP);
const fullFadeFee = stripePence(MIDDLE_FADE);

export const MANCHESTER_CITY_PAGE: CityPage = {
  slug: 'manchester',
  name: 'Manchester',
  nation: 'England',
  checkedIso: CHECKED,
  checkedDate: '30 November 2026',
  h1Lead: 'Barbershop website design',
  h1Mark: 'for Manchester shops',
  heroLead:
    `For a shop up a mill-building staircase in Ancoats, a Northern Quarter unit off Oldham Street or a parade on Wilmslow Road: your own website on your own domain, a booking page that can take a deposit, and a pickup shelf for pomade and hair tonic. One flat £${SAAS_MONTHLY_GBP}/month per location and 0% KERSIVO commission (Stripe fees apply), so a lunch-break fade booked from Piccadilly Gardens carries no booking fee from us.`,
  hubSummary:
    'A £22 middle fade that matches the big-city norm, a £14 to £32 spread across the M postcodes, and set-ups for the Northern Quarter, the Wilmslow Road corridor and Cheetham Hill to Levenshulme.',
  seoTitle: `Barbershop Website Design Manchester: Book Direct, £${SAAS_MONTHLY_GBP} Flat`,
  seoDescription:
    `On a £22 Manchester fade, Treatwell’s 35% on a new client is ${treatwellAtMiddle}. Site, booking, deposits: £${SAAS_MONTHLY_GBP}/month flat. 0% KERSIVO commission (Stripe fees apply).`,
  targetQueries: [
    'barbershop website design Manchester',
    'barber website Manchester',
    'barbershop booking system Manchester',
    'barber website with online booking Manchester',
  ],
  calculator: {
    price: MIDDLE_FADE,
    priceNote: 'Middle adult skin fade price across 23 Manchester barbershops in Booksy’s search',
    priceSourceId: 'booksyManchesterFade',
    barbers: 4,
    marketplaceClientsPerWeek: 6,
    noShowsPerWeek: 3,
  },
  prices: [
    { label: 'Skin fade, Manchester barbershops on Booksy', value: '£14–£32', detail: `middle price £${MIDDLE_FADE}, 23 shops`, sourceId: 'booksyManchesterFade' },
    { label: 'Skin fade, city centre (M1 to M3)', value: '£18–£32', detail: 'middle price £23, 11 of the 23 shops', sourceId: 'booksyManchesterFade' },
    { label: 'Skin fade, Withington, West Didsbury and Chorlton (M20, M21)', value: '£14–£24', detail: 'middle price £20, 5 of the 23 shops', sourceId: 'booksyManchesterFade' },
    { label: 'Skin fade, UK big cities (for comparison)', value: '£16–£30', detail: 'typical £22, the same as the Manchester middle', sourceId: 'barberBoardPrices' },
  ],
  chairRent: [
    { label: 'Full-time chair, Manchester and other big regional cities', value: '£90–£150', detail: 'a week, or £20–£35 a day; TrimCheck’s estimate', sourceId: 'trimcheckChairRent' },
    { label: 'Commission split instead of rent', value: '60/40', detail: 'to the barber, TrimCheck’s estimate', sourceId: 'trimcheckChairRent' },
  ],
  marketIntro: [
    `Manchester’s middle fade lands exactly on the national big-city figure. On 30 November 2026 Booksy’s Manchester skin fade search listed 50 businesses; we read the 40 on its first two pages and kept the 23 barbershops showing one stand-alone adult skin fade price. Those prices ran from £14 to £32 with £${MIDDLE_FADE} in the middle, the same as the Barber Board’s typical UK big-city fade. Inside the M1 to M3 city-centre postcodes, 11 shops asked £18 to £32; along Wilmslow Road, Burton Road and Barlow Moor Road in Withington, West Didsbury and Chorlton, five asked £14 to £24. One street can hold most of that spread: two fades on Oldham Street, a short walk apart, were listed at £18 and £30.`,
    `At £${MIDDLE_FADE}, the marketplace fees are percentages rather than minimums. On a new client’s first fade, Booksy Boost’s 30% comes to ${booksyAtMiddle}, Fresha’s 20% to ${freshaAtMiddle}, and Treatwell’s 35% on an eligible new marketplace client to ${treatwellAtMiddle}; ${treatwellToMatch} Treatwell fees add up to more than a month of Full KERSIVO. On chair rent, TrimCheck names Manchester in its regional-city band: £90 to £150 a week for a full-time chair, £20 to £35 a day, or 60/40 in the barber’s favour. It says a Manchester listings page opens only once three shops in the city have listed, so for now those figures are its estimate from adverts sampled on 23 September 2026, not a Manchester survey.`,
    'A Manchester postcode does not always mean Manchester City Council. Greater Manchester is ten boroughs, and M postcodes also cover parts of Salford and Trafford, so a shop on Chapel Street in Salford or in Stretford pays business rates to a different council from one on Deansgate across the river. The 2026/27 multipliers and reliefs below are national rules for England that each of those councils applies, but the council that bills you decides whether your shop qualifies.',
  ],
  areas: [
    {
      id: 'centre',
      name: 'City centre, Northern Quarter and Ancoats',
      places: ['Oldham Street', 'Piccadilly', 'Ancoats', 'Deansgate', 'Spinningfields'],
      pattern:
        'The centre’s trade splits two ways: people working in the offices around Spinningfields and Piccadilly fit a fade into a lunch break, while people living in the flats of Ancoats and the Northern Quarter book evenings and weekends from their phones.',
      setup: [
        'Set the lunchtime fade at the length you really need, such as 30 minutes, so someone with an hour off can see that it fits before they book.',
        'Name the nearest Metrolink stop on your contact page, whether that is Piccadilly Gardens, Market Street or Shudehill.',
        'If your chairs are up a staircase or inside a converted mill, say so beside the map pin, with the entrance and the floor to look for.',
      ],
    },
    {
      id: 'south',
      name: 'Fallowfield, Withington, Didsbury and Chorlton',
      places: ['Wilmslow Road', 'Fallowfield', 'Withington', 'West Didsbury', 'Chorlton'],
      pattern:
        'Along Wilmslow Road the clients change every mile or so: student houses in Fallowfield and Withington, then families and long-standing regulars in West Didsbury and Chorlton, so one diary can hold a discounted student fade at noon and a father with two sons on Saturday.',
      setup: [
        'If students, NHS staff or the emergency services get a lower price, make it its own service and say which card you will ask to see at the chair.',
        'List kids’ cuts with an age limit and their own length, so a parent can book their own cut and the children’s straight after it.',
        'Give the closest tram stop on the Didsbury line, such as Withington, Burton Road or Chorlton, alongside the bus routes that stop outside.',
      ],
    },
    {
      id: 'north-east',
      name: 'Cheetham Hill, Levenshulme and east Manchester',
      places: ['Cheetham Hill Road', 'Crumpsall', 'Levenshulme', 'Gorton', 'the Etihad Campus'],
      pattern:
        'These are long main roads lined with independent shops, where walk-ins still count for a lot and the same families come back across generations, often several of them in one visit.',
      setup: [
        'Hold some chairs back for walk-ins and put only the rest online, so a regular at the door is never turned away by a stranger’s booking.',
        'Put a photo of each cut next to its name on the service list, so a client can point to the fade they want before they arrive.',
        'If you trade near the Etihad Campus, close online slots around a home kick-off on days when the roads outside fill up.',
      ],
    },
  ],
  costs: [
    {
      id: 'rates',
      title: 'Business rates 2026/27',
      figure: '38.2p',
      figureLabel: 'small business multiplier for retail, hospitality and leisure (RHL) property',
      body: [
        'The 2026/27 multipliers are the same across England: 38.2p for a qualifying retail, hospitality or leisure property below £51,000 rateable value and 43.2p for any other property below that line, then 43.0p and 48.0p up to £499,999, and 50.8p from £500,000. HM Treasury’s guidance lists hair and beauty salons, hairdressers included, among the qualifying uses, and says that needing an appointment does not stop a property counting as open to visiting members of the public. Manchester City Council, or Salford, Trafford or Stockport if that is where your shop sits, applies the multiplier and decides whether you qualify.',
        'Small business rate relief clears the bill on a single property at £12,000 rateable value or less and tapers to nothing at £15,000. Take on a second shop on or after 27 November 2025 and GOV.UK says relief on the first runs on for 36 months; after that you keep it only if each other property is at £2,899 rateable value or less and the total stays under £20,000. If the revaluation took away relief you had, supporting small business relief holds the 2026/27 rise to £800 or 5% for a property up to £20,000, whichever is greater.',
      ],
      sourceIds: ['govMultipliers', 'hmtRhlGuidance', 'govSbrr', 'govSsb'],
    },
    {
      id: 'mtd',
      title: 'Making Tax Digital',
      figure: '£30,000',
      figureLabel: 'gross self-employment and property income, from 6 April 2027',
      body: [
        'From 6 April 2027, a barber whose gross self-employment and property income is over £30,000, counted before expenses and allowances, must keep digital records and send HMRC quarterly updates through recognised software. HMRC describes those updates as short summaries, not extra tax returns, and to sign up you need to be registered for Self Assessment.',
        'Whether you rent a chair in the Northern Quarter or run a shop in Levenshulme, check where your income sits now: the threshold falls to £20,000 in April 2028. KERSIVO keeps a record of your bookings and sales but sends nothing to HMRC. Treat this as general information and ask HMRC or an accountant about your own position.',
      ],
      sourceIds: ['govMtd'],
    },
    {
      id: 'cards',
      title: 'Card fees on deposits',
      figure: `${depositFee}p`,
      figureLabel: `what Stripe’s standard rate takes from a £${KERSIVO_BOOKING_DEPOSIT_GBP} deposit`,
      body: [
        `Stripe pays deposits and online payments into an account in your own name. At its standard UK card rate of ${stripeRate}, a £${KERSIVO_BOOKING_DEPOSIT_GBP} deposit costs about ${depositFee}p and a £${MIDDLE_FADE} fade paid in full about ${fullFadeFee}p, with premium and non-UK cards costing more. KERSIVO adds no commission of its own on top. ${STRIPE_FEES_NOTE}`,
        'If you also take cards at the chair, the terminal and its fees come from whichever provider you pick, separately from KERSIVO.',
      ],
      sourceIds: ['stripeUk'],
    },
  ],
  journey: {
    district: 'Northern Quarter',
    districtArticle: 'the',
    near: 'Oldham Street',
    query: 'skin fade near me',
    shopName: 'Heritage Grooming',
    shopDomain: 'heritagegrooming.co.uk',
    service: 'Skin fade',
    serviceMinutes: 30,
    slot: 'Wed 13:00',
    barber: 'rafi',
    clock: '12:38',
    closes: '19:00',
    product: 'Oil pomade',
    productPrice: 13,
    productImage: 'harrow-oil-pomade',
    shelf: [
      { name: 'Hair tonic', price: 11, image: 'saltmarsh-hair-tonic' },
      { name: 'Thickening shampoo', price: 12, image: 'ashdown-thickening-shampoo' },
    ],
    lead: 'A Wednesday lunch-break booking in the Northern Quarter, from a search at the top of Oldham Street to a skin fade done and paid for before the hour is up.',
    scenes: {
      search:
        'Twenty-two minutes to one on a Wednesday: an office worker on their lunch break crosses from Piccadilly to Oldham Street and searches “skin fade near me”.',
      profile:
        'The profile shows the shop is a two-minute walk away and open until seven, and its booking button leads straight to your own site, not to a list of every barber in M1.',
      book: 'Rafi has a 30-minute gap at 13:00, so they take the skin fade with him and leave the deposit while they wait to cross.',
      pickup: 'A tin of oil pomade goes on the order for collection, so the fade still looks sharp at the three o’clock meeting.',
    },
    map: {
      streets: [
        { name: 'Oldham Street', d: 'M34 318 C52 262 112 196 184 136', kind: 'main', labelAt: 14 },
        { name: 'Piccadilly', d: 'M-10 326 C60 318 150 322 250 344', kind: 'main', labelAt: 62 },
        { name: 'Great Ancoats Street', d: 'M-10 96 C50 112 130 128 184 136 S226 176 250 204', kind: 'side', labelAt: 12 },
      ],
      minor: [
        'M184 136 C204 112 226 86 250 62',
        'M88 330 C108 280 150 222 208 166',
        'M136 336 C156 300 190 256 250 220',
        'M-10 214 C20 210 46 208 66 212',
        'M-10 150 C30 160 60 172 90 182',
      ],
      green: ['M-6 336 C24 330 62 332 86 340 L84 396 L-6 396 Z'],
      shop: { x: 55, y: 45.5 },
      you: { x: 17, y: 79 },
    },
  },
  faqs: [
    {
      id: 'price',
      question: 'How does KERSIVO’s monthly price compare with marketplace fees for a Manchester barbershop?',
      answer: [
        `Full KERSIVO is £${SAAS_MONTHLY_GBP}/month per location, whether you have one chair in Chorlton or six on Deansgate, with no setup fee and no VAT added. It covers the website on your own domain, online booking with an optional deposit, a pickup shelf for products and booking reminders.`,
        `There is 0% KERSIVO commission on bookings or products. ${STRIPE_FEES_NOTE} Marketplace fees work per new client instead: on the £${MIDDLE_FADE} Manchester middle fade, Booksy Boost takes ${booksyAtMiddle} and Fresha ${freshaAtMiddle}, and the calculator on this page shows how quickly those reach £${SAAS_MONTHLY_GBP}. If online booking is all you need for now, KERSIVO Starter is £0/month for up to 4 barbers.`,
      ],
    },
    {
      id: 'google',
      question: 'Will my Manchester barbershop show up on Google Maps in the Northern Quarter or Didsbury?',
      answer: [
        'Google ranks local results on relevance, distance and prominence, and you cannot pay to move up. Distance matters in a city this size: someone searching on Oldham Street will mostly see Northern Quarter shops, and a shop in Didsbury Village will rarely show for them, whatever its website looks like.',
        'What you can do is make your shop easy for Google to read: district, street and postcode on your site, each service listed with its price, opening hours kept right on your Business Profile, and one domain for both your website and your booking link. Reviews from happy clients on the profile help too. No one can guarantee a place in the map results.',
      ],
    },
    {
      id: 'switch',
      question: 'How do I move my Manchester barbershop off Booksy or Fresha without losing regulars?',
      answer: [
        'Overlap the two. Keep the marketplace listing running while your site is built, then swap the booking link on your Google Business Profile, Instagram and WhatsApp Business on the same day, and tell clients in the chair for a few weeks after. Regulars who walk in carry on walking in; it is the online bookings that move.',
        'Fresha lets you export your client list yourself, while Booksy asks you to request it from Booksy Support. We can help move eligible information exported from your current provider. Some history may not transfer. If your book leans on students from Fallowfield or Withington, switch before term starts so the new link is the one they save.',
      ],
    },
    {
      id: 'costs',
      question: 'Which council sets the business rates for my Manchester barbershop, and what changes with Making Tax Digital?',
      answer: [
        'The council for the address bills you: Manchester City Council for most of the city, but Salford or Trafford for shops on their side of the boundary, M postcode or not. Each applies the national 2026/27 multipliers, 38.2p for a qualifying retail, hospitality or leisure property below £51,000 rateable value and 43.2p for a small property that does not qualify, and a single shop at £12,000 or less pays nothing with small business rate relief.',
        'For income tax, sole traders over £30,000 move to Making Tax Digital on 6 April 2027. This is general information, not advice; your council can confirm your rates and HMRC or an accountant your tax.',
      ],
    },
    {
      id: 'deposits',
      question: 'Should a Manchester barbershop take deposits for lunchtime and Saturday bookings?',
      answer: [
        `A short lunchtime slot that goes empty cannot be resold, so a deposit helps most where the gaps are hardest to fill. Full KERSIVO uses one payment setting for every online booking in the shop: Pay at shop, a £${KERSIVO_BOOKING_DEPOSIT_GBP} deposit (never more than the service price), or full payment online. It cannot be turned on for lunchtimes or Saturdays only.`,
        `A £${KERSIVO_BOOKING_DEPOSIT_GBP} deposit is close to a quarter of the £${MIDDLE_FADE} Manchester middle fade, and you keep it if the client neither turns up nor cancels. To take deposits or online payments, you connect a Stripe account of your own. ${STRIPE_FEES_NOTE}`,
      ],
    },
  ],
  sources: [
    {
      id: 'booksyManchesterFade',
      label: 'Booksy: Skin Fade in Manchester, England (pages 1 and 2)',
      url: 'https://booksy.com/en-gb/s/skin-fade/628476_manchester',
      supports:
        'the Manchester skin fade range, middle price and the city-centre and M20/M21 bands: one stand-alone adult skin fade list price for each of 23 barbershops among the first 40 of 50 listings; training-school listings, bundled, back-and-sides-only and tiered fades, kids’, student, NHS and blue-light prices and a repeated address were left out',
      checkedIso: CHECKED,
    },
    {
      id: 'barberBoardPrices',
      label: 'The Barber Board: How much should a haircut cost in the UK?',
      url: 'https://thebarberboard.com/guides/how-much-should-a-haircut-cost-uk/',
      supports: 'the UK big-city skin fade range and typical £22 price used for comparison',
      checkedIso: '2026-11-24',
      pageDate: 'updated 1 November 2026',
    },
    {
      id: 'trimcheckChairRent',
      label: 'TrimCheck: Rent a chair in a barbershop (UK)',
      url: 'https://trimcheck.com/chair-rental/',
      supports:
        'the weekly, daily and split chair-rent band for Manchester, Birmingham, Leeds and Glasgow from public adverts sampled on 23 September 2026, and that its Manchester listings page opens once three shops have listed',
      checkedIso: CHECKED,
    },
    {
      id: 'govMultipliers',
      label: 'GOV.UK: Confirmation of Budget package and the Non-Domestic Rating Multipliers for 2026/2027',
      url: 'https://www.gov.uk/government/publications/52025-confirmation-of-budget-package-and-the-non-domestic-rating-multipliers-for-20262027/52025-confirmation-of-budget-package-and-the-non-domestic-rating-multipliers-for-20262027',
      supports: 'the five 2026/27 multipliers for England, the £51,000 small business threshold and the £500,000 high-value line',
      checkedIso: CHECKED,
      pageDate: 'published 26 November 2025',
    },
    {
      id: 'hmtRhlGuidance',
      label: 'GOV.UK: Business Rates Multipliers: Qualifying Retail, Hospitality or Leisure',
      url: 'https://www.gov.uk/guidance/business-rates-multipliers-qualifying-retail-hospitality-or-leisure',
      supports: 'hair and beauty salons, including hairdressers, as a qualifying use, and appointment-only premises still counting as open to visiting members of the public',
      checkedIso: CHECKED,
      pageDate: 'updated 30 March 2026',
    },
    {
      id: 'govSbrr',
      label: 'GOV.UK: Business rates relief: Small business rate relief',
      url: 'https://www.gov.uk/apply-for-business-rate-relief/small-business-rate-relief',
      supports:
        'the £12,000 and £12,001–£15,000 relief bands, 36 months of relief on the first property after taking a second on or after 27 November 2025, and the £2,899 and £20,000 limits after that',
      checkedIso: CHECKED,
    },
    {
      id: 'govSsb',
      label: 'GOV.UK: Business rates relief: Supporting small business relief',
      url: 'https://www.gov.uk/apply-for-business-rate-relief/supporting-small-business-relief',
      supports: 'the 2026/27 cap of £800 or 5% for properties up to £20,000 rateable value, whichever is greater',
      checkedIso: CHECKED,
    },
    {
      id: 'govMtd',
      label: 'GOV.UK: Sole traders and landlords earning more than £30,000 urged to act now',
      url: 'https://www.gov.uk/government/news/sole-traders-and-landlords-earning-more-than-30000-urged-to-act-now',
      supports:
        'Making Tax Digital for Income Tax from 6 April 2027 at £30,000 of gross income, quarterly updates as short summaries, signing up through Self Assessment, and the £20,000 threshold from April 2028',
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
