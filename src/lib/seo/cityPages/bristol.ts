/**
 * Bristol research for /barbershop-websites/bristol. Checked 30 November 2026.
 *
 * Written from scratch for Bristol (not adapted from the London, Birmingham, Leeds or Bournemouth files). Rules
 * (docs/seo/city-pages-playbook.md):
 * - prices are the skin fade list prices shown on the Booksy “Skin Fade in Bristol” results (both pages, read
 *   directly on booksy.com on 30 November 2026), listed in `BRISTOL_FADE_SAMPLE` below. Left out: services marked
 *   as mobile; kids’, teens’, student and NHS prices; “from” prices (shown with a +); shops whose card shows no
 *   stand-alone adult fade or two different adult skin fade prices; a barber’s own listing at a shop already in
 *   the sample; and one adult price shown below the same shop’s under-16 price, which we could not interpret.
 *   The Barber Board big-city band is shown only as a comparison;
 * - no chair-rent survey covers Bristol: TrimCheck lists Bristol among cities without a page of its own, so the
 *   page shows TrimCheck’s nearest band and says it is not a Bristol figure;
 * - business rates come from the GOV.UK notice and guidance for England (Bristol City Council’s own pages could
 *   not be opened from the session that wrote this file); the Clean Air Zone note comes from GOV.UK;
 * - area notes are set-up advice, not statistics; no invented footfall, rankings or counts;
 * - competitor fees are read from the shared *Facts.ts modules, never typed here.
 */
import { KERSIVO_BOOKING_DEPOSIT_GBP, SAAS_MONTHLY_GBP } from '@/lib/seo/defaults';
import { STRIPE_FEES_NOTE } from '@/lib/pricing/claimsPolicy';
import { estimateBooksyBoostFee } from '@/lib/seo/booksyFacts';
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
 * The shops behind the Bristol price band: stand-alone adult skin fade, list price on the Booksy results card.
 * `area` is the postcode district shown on the card; `student` is the student fade price where the card shows one.
 */
export const BRISTOL_FADE_SAMPLE: readonly { shop: string; area: string; price: number; student?: number }[] = [
  { shop: 'Redland barbers', area: 'BS6', price: 25, student: 20 },
  { shop: 'S&A Barbers', area: 'BS1', price: 20, student: 18 },
  { shop: 'Union Cut', area: 'BS1', price: 22, student: 19.5 },
  { shop: 'Bristol barber', area: 'BS8', price: 24, student: 19 },
  { shop: 'Barber Company', area: 'BS9', price: 25, student: 20 },
  { shop: 'Shotgun Bearpit', area: 'BS1', price: 35 },
  { shop: 'Mugshot Barber', area: 'BS1', price: 25 },
  { shop: 'Zero Barbershop', area: 'BS6', price: 28, student: 22 },
  { shop: 'Shotgun Cotham Clifton', area: 'BS6', price: 35, student: 30 },
  { shop: 'The Spot', area: 'BS6', price: 20 },
  { shop: '66 The Gent’s Barber', area: 'BS1', price: 25 },
  { shop: 'LG barbers', area: 'BS6', price: 25 },
  { shop: 'Wine St Barber Company', area: 'BS1', price: 26, student: 22 },
  { shop: 'Jazz barber', area: 'BS1', price: 23, student: 19 },
  { shop: 'Vanny’s Gentleman’s Barber', area: 'BS13', price: 20 },
  { shop: 'Chopbox Hair Studio', area: 'BS1', price: 27 },
  { shop: 'The Gents Barber Shop', area: 'BS4', price: 16 },
  { shop: 'Chop Shop Barbers', area: 'BS3', price: 28 },
  { shop: 'Alvinbarbers', area: 'BS8', price: 19, student: 17 },
  { shop: 'Spruce Barbershop', area: 'BS5', price: 25 },
  { shop: 'Trim Barbers', area: 'BS3', price: 25, student: 23 },
  { shop: 'Antonio’s Barbershop', area: 'BS7', price: 26 },
  { shop: 'Luigis Barbershop', area: 'BS11', price: 32 },
  { shop: 'Barbers96', area: 'BS4', price: 20 },
  { shop: 'BarberingByLily', area: 'BS5', price: 25 },
  { shop: 'Mugshot Barber UWE', area: 'BS16', price: 22, student: 19 },
  { shop: 'The Barber Club SW', area: 'BS14', price: 27 },
];

/** Postcode districts south of the river in the sample (North Street, Wells Road, Wick Road, Highridge Road, Ridgeway Lane). */
export const BRISTOL_SOUTH_DISTRICTS: readonly string[] = ['BS3', 'BS4', 'BS13', 'BS14'];

const MIDDLE_FADE = 25;
const gbp = (amount: number) => (Number.isInteger(amount) ? `£${amount}` : `£${amount.toFixed(2)}`);
const boostAtMiddle = gbp(estimateBooksyBoostFee(MIDDLE_FADE));
/** Boost fees in a month that add up to more than the flat price, written as a word for the copy. */
const boostClientsToMatch = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][
  Math.floor(SAAS_MONTHLY_GBP / estimateBooksyBoostFee(MIDDLE_FADE))
];
const freshaAtMiddle = gbp(estimateFreshaMarketplaceNewClientFee(MIDDLE_FADE));
const stripeRate = `${STRIPE_UK_STANDARD_CARD_PERCENT}% + ${Math.round(STRIPE_UK_STANDARD_CARD_FIXED_GBP * 100)}p`;
/** Stripe's standard UK card fee on an amount, in pence (rounded to the nearest penny). */
const stripePence = (amountGbp: number) =>
  Math.round(amountGbp * STRIPE_UK_STANDARD_CARD_PERCENT + STRIPE_UK_STANDARD_CARD_FIXED_GBP * 100);
const depositFee = stripePence(KERSIVO_BOOKING_DEPOSIT_GBP);
const fullFadeFee = stripePence(MIDDLE_FADE);

export const BRISTOL_CITY_PAGE: CityPage = {
  slug: 'bristol',
  name: 'Bristol',
  nation: 'England',
  checkedIso: CHECKED,
  checkedDate: '30 November 2026',
  h1Lead: 'Barbershop website design',
  h1Mark: 'for Bristol shops',
  heroLead:
    `From a chair in the Old City to a shop on Gloucester Road or North Street in Bedminster, you get a website built around your barbershop on its own domain, online booking with an optional deposit, a separate student price if you offer one, and products clients can reserve for pickup. It is £${SAAS_MONTHLY_GBP}/month flat per location, with 0% KERSIVO commission (Stripe fees apply), so on a £25 Bristol fade the whole price stays with you, first visits included.`,
  hubSummary:
    'A £25 fade at 8 of 27 shops on Booksy, a student price on 12 of them, a Clean Air Zone in the centre, and set-ups for the Old City, Clifton to Gloucester Road, and south of the river.',
  seoTitle: `Barbershop Website Design Bristol: Book Direct, £${SAAS_MONTHLY_GBP}/month`,
  seoDescription:
    `£25 is Bristol’s commonest fade price, and Booksy Boost takes £7.50 of a new client’s. Own site: £${SAAS_MONTHLY_GBP}/month flat. 0% KERSIVO commission (Stripe fees apply).`,
  targetQueries: [
    'barbershop website design Bristol',
    'barber website Bristol',
    'barbershop booking system Bristol',
    'barber website with online booking Bristol',
  ],
  calculator: {
    price: MIDDLE_FADE,
    priceNote: 'Middle adult skin fade price across 27 Bristol barbershops on Booksy',
    priceSourceId: 'booksyBristolFade',
    barbers: 3,
    marketplaceClientsPerWeek: 4,
    noShowsPerWeek: 2,
  },
  prices: [
    { label: 'Skin fade, Bristol barbershops on Booksy', value: '£16–£35', detail: `middle price £${MIDDLE_FADE}, 27 shops`, sourceId: 'booksyBristolFade' },
    { label: 'Skin fade, Old City and Broadmead (BS1)', value: '£20–£35', detail: '8 of the 27 shops, middle £25', sourceId: 'booksyBristolFade' },
    { label: 'Skin fade, south of the river (BS3, BS4, BS13, BS14)', value: '£16–£28', detail: '6 of the 27 shops', sourceId: 'booksyBristolFade' },
    { label: 'Shops showing a student fade price', value: '12 of 27', detail: '£2 to £6 under the adult price', sourceId: 'booksyBristolFade' },
  ],
  chairRent: [
    { label: 'Full-time chair, nearest published band', value: '£90–£150', detail: 'a week; TrimCheck’s band for Manchester, Birmingham, Leeds and Glasgow, not a Bristol figure', sourceId: 'trimcheckChairRent' },
    { label: 'Split instead of rent, same band', value: '60/40', detail: 'TrimCheck’s estimate for the big regional cities', sourceId: 'trimcheckChairRent' },
  ],
  marketIntro: [
    `In Bristol the fade has a going rate, and it is £${MIDDLE_FADE}. On 30 November 2026 we read both pages of Booksy’s “Skin Fade in Bristol” results and kept the 27 barbershops showing one adult skin fade at one list price. They ran from £16 on Wells Road to £35 at both Shotgun shops, the middle price was £${MIDDLE_FADE}, and 8 of the 27 asked exactly £${MIDDLE_FADE}. That is £3 above the Barber Board’s typical UK big-city fade of £22. The eight Old City and Broadmead shops (BS1) asked £20 to £35; the six south of the river, from North Street and Wells Road out to BS13 and BS14 on the southern edge of the city, asked £16 to £28.`,
    `At that price a marketplace fee is easy to underestimate. On a £${MIDDLE_FADE} first visit, Booksy Boost would charge ${boostAtMiddle} for a new client it found you and Fresha’s marketplace ${freshaAtMiddle}, so ${boostClientsToMatch} Boost clients in a month cost more than £${SAAS_MONTHLY_GBP}. Chair rent is harder to pin down: no published survey covers Bristol, and TrimCheck’s UK guide lists the city among those still waiting for a page of their own. Its nearest band, for Manchester, Birmingham, Leeds and Glasgow, is £90 to £150 a week or a 60/40 split, from adverts sampled in September 2026. Use it to start the conversation with a shop owner, not as the Bristol rate.`,
    'Students show up in the price lists, not just on the street. Twelve of the 27 shops put a student fade among the first three services on their Booksy card, £2 to £6 under the adult price, and one Mugshot branch trades on UWE’s Frenchay campus. One Old City shop gives its student price only Monday to Thursday, 9 to 6, which fills quiet weekday chairs without discounting a Saturday. If you do the same, make it a separate service whose name says when it applies, and keep the full price first on the list.',
  ],
  areas: [
    {
      id: 'centre',
      name: 'Old City, Broadmead and the Harbourside',
      places: ['Broadmead', 'Old City', 'Park Street', 'Wapping Wharf', 'Temple Meads'],
      pattern:
        'Office staff around Temple Meads and Victoria Street, shoppers between Broadmead and Cabot Circus and students walking down Park Street pass the same few streets, and plenty of them arrive on foot, by bus or by train instead of by car.',
      setup: [
        'Publish weekday lunchtime slots as their own block, with a beard tidy or line-up short enough to fit inside a break.',
        'Bristol runs a Class D Clean Air Zone, where private cars below Euro 4 petrol or Euro 6 diesel pay a daily charge, so say on your contact page whether your street is inside it and link drivers to the GOV.UK vehicle checker.',
        'Give walking directions from Temple Meads or the nearest bus stop, and which door to use if you trade from a yard, a market or an upper floor.',
      ],
    },
    {
      id: 'north',
      name: 'Clifton, Cotham, Redland and Gloucester Road',
      places: ['Clifton', 'Whiteladies Road', 'Cotham', 'Cheltenham Road', 'Gloucester Road', 'Bishopston'],
      pattern:
        'Between the University of Bristol buildings around Clifton and Cotham and the independent shops along Cheltenham Road and Gloucester Road, the chair sees students, young renters and long-standing locals, and many of them check prices on a phone before they walk in.',
      setup: [
        'List the student fade as a separate service that names the ID you will ask to see, with the adult price shown first.',
        'Keep email and SMS reminders switched on, with SMS within a monthly allowance, because lecture and shift timetables move from week to week.',
        'Give each barber their own profile and diary, so a client who has found the right barber can book that person again.',
      ],
    },
    {
      id: 'south',
      name: 'Bedminster, Knowle, Brislington and the east',
      places: ['Bedminster', 'North Street', 'Wells Road', 'Brislington', 'Redfield', 'Easton'],
      pattern:
        'Shops on North Street, along Wells Road and out towards Brislington and Bishopsworth mostly cut people who live within a few streets, often whole families, and four of the six south-of-the-river shops in our sample priced at or below the £25 city middle.',
      setup: [
        'Put junior and kids’ fades on the list as shorter services with an age limit, so a parent can book their child straight after their own cut.',
        'At least one Bristol shop lists a cheaper weekly fade for regulars; on your own site that is simply another service, so a regular sees their price and a newcomer sees the standard one.',
        'Show where to park, or which bus stops outside, on the contact page next to your opening hours.',
      ],
    },
  ],
  costs: [
    {
      id: 'rates',
      title: 'Business rates 2026/27',
      figure: '38.2p',
      figureLabel: 'small business RHL multiplier, England, below £51,000 rateable value',
      body: [
        'Bristol City Council sends the bill, using the multipliers set for all of England. The notice of 10 February 2026 gives 38.2p for small business retail, hospitality and leisure (RHL) properties and 43.2p for other small business properties, 43.0p and 48.0p at the standard rates, and 50.8p for the high-value multiplier. HM Treasury’s guidance names hair and beauty salons, hairdressers included, as qualifying, and says a property where people need an appointment still counts as open to the public; the council decides whether your shop qualifies.',
        'Small business rate relief takes a single shop at £12,000 rateable value or less to a nil bill, tapering away by £15,000; at £13,500, GOV.UK’s worked example gives half off. If the 2026 revaluation cost you relief, supporting small business relief holds the 2026/27 rise to £800 or, up to £20,000 rateable value, 5% of last year’s bill, whichever is greater, and the council adjusts the bill for you.',
      ],
      sourceIds: ['govMultipliers', 'hmtRhlGuidance', 'govSbrr', 'govSsb'],
    },
    {
      id: 'mtd',
      title: 'Making Tax Digital',
      figure: '6 April 2027',
      figureLabel: 'start date for sole traders over £30,000',
      body: [
        'A self-employed barber in Bristol, whether renting a chair in Clifton or running a shop in Bedminster, comes into Making Tax Digital for Income Tax on 6 April 2027 if gross self-employment and property income is above £30,000. From then on HMRC expects digital records and quarterly updates from compatible software.',
        'The threshold falls to £20,000 from April 2028. Your booking and sales history sits in KERSIVO, but KERSIVO does not file with HMRC. This is general information, not tax advice: HMRC or an accountant can tell you where you stand.',
      ],
      sourceIds: ['govMtd'],
    },
    {
      id: 'cards',
      title: 'Card fees on deposits',
      figure: `${depositFee}p`,
      figureLabel: `Stripe’s standard fee on a £${KERSIVO_BOOKING_DEPOSIT_GBP} deposit, rounded`,
      body: [
        `Every deposit and online payment lands in your own Stripe account. Stripe’s standard UK card rate is ${stripeRate}, which works out at around ${depositFee}p on a £${KERSIVO_BOOKING_DEPOSIT_GBP} deposit and ${fullFadeFee}p when a £${MIDDLE_FADE} Bristol fade is paid in full online; premium and overseas cards cost more. Whatever the card, KERSIVO itself charges 0% commission on that payment. ${STRIPE_FEES_NOTE}`,
        'Taking cards at the chair is a separate contract with the terminal provider you pick.',
      ],
      sourceIds: ['stripeUk'],
    },
  ],
  journey: {
    district: 'Bishopston',
    near: 'Gloucester Road',
    query: 'skin fade near me',
    shopName: 'Heritage Grooming',
    shopDomain: 'heritagegrooming.co.uk',
    service: 'Skin fade',
    serviceMinutes: 45,
    slot: 'Tue 18:15',
    barber: 'rafi',
    clock: '17:38',
    closes: '19:30',
    product: 'Sea salt spray',
    productPrice: 11,
    productImage: 'halden-sea-salt-spray',
    shelf: [
      { name: 'Fibre paste', price: 13, image: 'corvid-fibre-paste' },
      { name: 'Hair tonic', price: 12, image: 'saltmarsh-hair-tonic' },
    ],
    lead: 'A Tuesday after-work booking in Bishopston, from a search under the Arches to a chair on Gloucester Road that evening.',
    scenes: {
      search:
        'Twenty to six on a Tuesday: off the train at Montpelier and walking up past the Arches, someone who has put off a haircut for a fortnight searches “skin fade near me” at the bottom of Gloucester Road.',
      profile:
        'Your profile shows the shop is open until half seven and the £25 price, and its booking link opens your own site, not a list of every barber from Stokes Croft to Horfield.',
      book: 'Rafi can take them at 18:15, so the skin fade goes in his diary and the deposit is paid before they reach the door.',
      pickup: 'Sea salt spray goes in the basket too, and it is on the counter with their name on it when they sit down.',
    },
    map: {
      streets: [
        { name: 'Gloucester Road', d: 'M134 -10 C132 75 130 155 127 230', kind: 'main', labelAt: 62 },
        { name: 'Cheltenham Road', d: 'M127 230 C125 290 121 355 116 410', kind: 'main', labelAt: 30 },
        { name: 'Zetland Road', d: 'M-10 208 C40 214 90 224 127 230', kind: 'side', labelAt: 22 },
        { name: 'Elton Road', d: 'M127 230 C160 222 200 212 250 204', kind: 'side', labelAt: 40 },
      ],
      minor: ['M58 -10 C60 100 64 220 68 410', 'M204 -10 C202 60 200 140 198 216', 'M120 360 C160 362 210 366 250 368'],
      green: ['M156 40 C184 34 220 38 236 46 L236 110 L158 112 Z'],
      rail: { d: 'M-10 283 C60 277 160 269 250 261', station: 'Montpelier', at: { x: 90, y: 66 } },
      shop: { x: 55, y: 30 },
      you: { x: 52.5, y: 62.5 },
    },
  },
  faqs: [
    {
      id: 'price',
      question: 'What does KERSIVO cost a Bristol barbershop, and how does it compare with marketplace fees?',
      answer: [
        `Full KERSIVO is £${SAAS_MONTHLY_GBP}/month per location, whether you have one chair on North Street or six in the Old City. There is no setup fee and no VAT on top, and it covers your website on your own domain, online booking with optional deposits, booking reminders and products reserved for pickup.`,
        `You pay 0% KERSIVO commission on bookings and on pickup products. ${STRIPE_FEES_NOTE} By comparison, Booksy Boost charges ${boostAtMiddle} on a £${MIDDLE_FADE} first visit from a new client it brings, and the calculator on this page shows how many of those make £${SAAS_MONTHLY_GBP}. If online booking alone is enough for now, KERSIVO Starter is £0/month for up to 4 barbers.`,
      ],
    },
    {
      id: 'google',
      question: 'How do Bristol barbershops get found on Google Maps, from Clifton to Bedminster?',
      answer: [
        'Google ranks local results on relevance, distance and prominence, and you cannot pay to move up. Distance is why someone searching on Whiteladies Road mostly sees Clifton and Redland shops, and why a Bedminster shop rarely shows for a search in Bishopston.',
        'What you can do is make the shop easy to read: your area, street and postcode on your website, every service priced, the right hours on your Business Profile, and your own booking link added to it. Reviews from regulars help too. No one can promise a place in the map results.',
      ],
    },
    {
      id: 'deposits',
      question: 'Should a Bristol barbershop with a student price take deposits?',
      answer: [
        `A deposit is one setting for the whole shop, not for one service: Full KERSIVO takes every online booking as Pay at shop, a £${KERSIVO_BOOKING_DEPOSIT_GBP} deposit (never more than the service price), or full payment online. You cannot ask only student bookings for a deposit.`,
        `On the £${MIDDLE_FADE} Bristol middle fade, £${KERSIVO_BOOKING_DEPOSIT_GBP} is a fifth of the price, so it will not pay for a lost slot, but a client who has paid something is more likely to turn up or cancel in time, and you keep it if they do neither. You need your own Stripe account connected to take deposits or full payment. ${STRIPE_FEES_NOTE}`,
      ],
    },
    {
      id: 'switch',
      question: 'My Bristol barbershop takes bookings through Booksy or Fresha. How do I move clients to my own site?',
      answer: [
        'Keep the marketplace running while your site is built, then switch the booking link on your Google Business Profile, Instagram and WhatsApp Business on one day and mention the new link at the chair for a few weeks.',
        'Fresha lets you export your client list yourself; on Booksy you request it from Booksy Support. We can help move eligible information exported from your current provider. Some history may not transfer. If students are a big part of your book, make the change before the new academic year starts in September.',
      ],
    },
    {
      id: 'costs',
      question: 'What do 2026/27 business rates and Making Tax Digital mean for a Bristol barbershop?',
      answer: [
        'Your rates bill is your rateable value times the multiplier, less any relief. A barbershop that qualifies as retail, hospitality or leisure and sits below £51,000 rateable value uses 38.2p; one shop at £12,000 or less pays nothing after small business rate relief.',
        'Sole traders with income above £30,000 move to Making Tax Digital for Income Tax on 6 April 2027. All of this is general information, not advice: Bristol City Council can confirm your rates, and HMRC or an accountant your tax.',
      ],
    },
  ],
  sources: [
    {
      id: 'booksyBristolFade',
      label: 'Booksy: Skin Fade in Bristol, England (both results pages)',
      url: 'https://booksy.com/en-gb/s/skin-fade/1033813_bristol',
      supports:
        'the Bristol skin fade range, middle price, BS1 and south-of-the-river bands and student prices: the adult skin fade list price on the results cards of 27 Bristol barbershops; mobile services, kids’, teens’, student and NHS prices, “from” prices and shops showing two adult fade prices left out',
      checkedIso: CHECKED,
    },
    {
      id: 'barberBoardPrices',
      label: 'The Barber Board: How much should a haircut cost in the UK?',
      url: 'https://thebarberboard.com/guides/how-much-should-a-haircut-cost-uk/',
      supports: 'the UK big-city skin fade range and typical £22 price used for comparison',
      checkedIso: CHECKED,
      pageDate: 'updated 1 November 2026',
    },
    {
      id: 'trimcheckChairRent',
      label: 'TrimCheck: Rent a chair in a barbershop (UK)',
      url: 'https://trimcheck.com/chair-rental/',
      supports: 'the Manchester, Birmingham, Leeds and Glasgow chair-rent band (adverts sampled 23 September 2026), and Bristol listed among cities without a page of their own',
      checkedIso: CHECKED,
    },
    {
      id: 'govMultipliers',
      label: 'GOV.UK: Notification of non-domestic rating multipliers for 2026/27',
      url: 'https://www.gov.uk/government/publications/22026-notification-of-non-domestic-rating-multipliers-for-202627/22026-notification-of-non-domestic-rating-multipliers-for-202627',
      supports: 'the five 2026/27 multipliers for England',
      checkedIso: CHECKED,
      pageDate: 'published 10 February 2026',
    },
    {
      id: 'hmtRhlGuidance',
      label: 'GOV.UK: Business Rates Multipliers: Qualifying Retail, Hospitality or Leisure',
      url: 'https://www.gov.uk/guidance/business-rates-multipliers-qualifying-retail-hospitality-or-leisure',
      supports: 'hair and beauty salons, hairdressers included, as qualifying, and appointment-only premises counting as open to the public',
      checkedIso: CHECKED,
      pageDate: 'updated 30 March 2026',
    },
    {
      id: 'govSbrr',
      label: 'GOV.UK: Business rates relief: Small business rate relief',
      url: 'https://www.gov.uk/apply-for-business-rate-relief/small-business-rate-relief',
      supports: 'the £12,000 and £12,001–£15,000 relief bands and the £13,500 example',
      checkedIso: CHECKED,
    },
    {
      id: 'govSsb',
      label: 'GOV.UK: Business rates relief: Supporting small business relief',
      url: 'https://www.gov.uk/apply-for-business-rate-relief/supporting-small-business-relief',
      supports: 'the 2026/27 cap of £800 or 5% up to £20,000 rateable value, whichever is greater, applied by the council',
      checkedIso: CHECKED,
    },
    {
      id: 'govCaz',
      label: 'GOV.UK: Driving in a Clean Air Zone',
      url: 'https://www.gov.uk/guidance/driving-in-a-clean-air-zone',
      supports: 'Bristol’s Class D zone, which includes cars, and the Euro 4 petrol and Euro 6 diesel minimum standard',
      checkedIso: CHECKED,
      pageDate: 'updated 12 February 2026',
    },
    {
      id: 'govMtd',
      label: 'GOV.UK: Sole traders and landlords earning more than £30,000 urged to act now',
      url: 'https://www.gov.uk/government/news/sole-traders-and-landlords-earning-more-than-30000-urged-to-act-now',
      supports: 'Making Tax Digital for Income Tax from 6 April 2027 at £30,000 and £20,000 from April 2028',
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
