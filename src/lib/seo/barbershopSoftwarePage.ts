/**
 * Copy for /barbershop-software, the cinematic scroll story about KERSIVO for the head term
 * "barbershop software" (UK, Porter/DataForSEO, Dec 2026: barbershop software ~50/mo, barber software ~50,
 * barber shop software ~50, barber booking app ~90, barber shop booking system ~50; KD 12–17, commercial intent).
 * The SERP is list pages (Capterra, SourceForge, SoftwareSuggest) and vendor pages with an AI Overview
 * that asks what the software does, what it costs and marketplace vs own brand: the FAQ answers those.
 *
 * Every product statement comes from the approved scope:
 * - plan scope and wording: src/lib/pricing/claimsPolicy.ts, src/content/offer.ts
 * - booking payment options: src/lib/nav/marketingNavigation.ts (online booking item), /barbershop-online-booking
 * - Starter limits: src/lib/seo/defaults.ts (KERSIVO_BOOKING_DEPOSIT_GBP)
 * No invented statistics: the figures in the story's dashboard scene are labelled as the fictional demo shop.
 */
import { offer } from '@/content/offer';
import { KERSIVO_BOOKING_DEPOSIT_GBP, SAAS_MONTHLY_GBP } from '@/lib/seo/defaults';

export const KBS_PAGE_PATH = '/barbershop-software';

/**
 * Off until the founder approves the polished page (decision 15 Dec 2026). While false the page
 * renders `noindex, follow` and stays out of the sitemap (and so IndexNow), the navigation and llms.txt.
 */
export const KBS_PAGE_INDEXABLE = false;
/** Date the page content last changed (sitemap lastmod and JSON-LD dateModified). */
export const KBS_LAST_UPDATED_ISO = '2026-12-12';
export const KBS_PUBLISHED_ISO = '2026-12-12';

const PRICE = `£${SAAS_MONTHLY_GBP}`;

/** Head term first, then the hook and the price. Within 60 characters. */
export const KBS_TITLE = `Barbershop Software UK: Your Own Site & Booking | ${PRICE}/mo`;
export const KBS_DESCRIPTION = `Barbershop software for UK shops: your own website, online booking, reminders and reports. ${PRICE}/month per location. Stripe fees apply. Free preview.`;
export const KBS_BREADCRUMB_NAME = 'Barbershop software';

/* ---------- Hero ---------- */

export const KBS_HERO = {
  eyebrow: 'KERSIVO presents',
  titleLines: ['Barbershop software', 'starring your shop.'],
  lead: 'Your own website, online booking and the owner dashboard. One flat price per location.',
  chips: [`${PRICE}/month per location`, 'No per-barber fees', 'No app for clients to download'],
  primary: offer.cta.primary,
  secondary: 'Watch the story',
} as const;

/* ---------- Logline: the direct answer for search and AI assistants ---------- */

export const KBS_ANSWER_TITLE = 'What barbershop software does, and where KERSIVO fits';
export const KBS_ANSWER =
  'Barbershop software runs the bookings, the team, the clients and the payments of a barbershop in one place. KERSIVO is barbershop software built for independent UK shops: Full KERSIVO gives you a branded website on your own domain, online booking, email and SMS reminders, client records, reports and retail pickup, all on your name rather than inside a marketplace app.';

export type KbsFact = { term: string; value: string };

export const KBS_FACTS: readonly KbsFact[] = [
  { term: 'Price', value: `${PRICE}/month per location` },
  { term: 'Per-barber fees', value: 'None' },
  { term: 'Commission', value: `${offer.fees.commission}. Stripe fees apply.` },
  { term: 'Setup fee', value: 'None' },
];

/* ---------- The story: six acts, each one pinned scene ---------- */

export type KbsAct = {
  id: 'direct' | 'website' | 'booking' | 'reminders' | 'diary' | 'numbers' | 'price';
  index: string;
  label: string;
  title: string;
  body: string;
  link?: { href: string; label: string };
};

export const KBS_ACTS: readonly KbsAct[] = [
  {
    id: 'direct',
    index: '01',
    label: 'The cut',
    title: 'No more booking by DM.',
    body: 'Clients choose the service, the barber and the time themselves. Your phone stays in your pocket.',
  },
  {
    id: 'website',
    index: '02',
    label: 'Your website',
    title: 'Your name on the door. And online.',
    body: 'A branded website on your own domain, built for you and booked from the first visit.',
    link: { href: '/barbershop-websites', label: 'Barbershop websites' },
  },
  {
    id: 'booking',
    index: '03',
    label: 'Online booking',
    title: 'Booked in four taps.',
    body: 'Service, barber, time, done. In the browser, with no app to download. Take a deposit when you want one.',
    link: { href: '/barbershop-online-booking', label: 'How online booking works' },
  },
  {
    id: 'reminders',
    index: '04',
    label: 'Reminders',
    title: 'Reminders go out on their own.',
    body: 'Email confirmations and reminders, plus SMS reminders within a monthly allowance.',
  },
  {
    id: 'diary',
    index: '05',
    label: 'The diary',
    title: 'The whole shop on one screen.',
    body: 'Today’s bookings, every barber’s hours, client records and retail orders in one dashboard.',
    link: { href: '/barbershop-retail-pickup', label: 'Retail pickup' },
  },
  {
    id: 'numbers',
    index: '06',
    label: 'The numbers',
    title: 'Know how the week went.',
    body: 'Booking value, utilisation and no-shows, each against the period before. Every barber on the same chart.',
    link: { href: '/barbershop-reports', label: 'Barbershop reports' },
  },
  {
    id: 'price',
    index: '07',
    label: 'The price',
    title: `Add a barber. Still ${PRICE}.`,
    body: 'One flat price per location, with no per-barber fees and no setup fee.',
    link: { href: '/pricing#plan', label: 'See Full KERSIVO pricing' },
  },
];

/** Act 07 card: the approved refund wording, word for word (src/content/offer.ts). */
export const KBS_GUARANTEE_TITLE = 'Our delivery promise';
export const KBS_GUARANTEE = offer.billing.refund;

/** The laptop film in the opening shot: real dashboard screens of the demo shop, one per sidebar section. */
export type KbsScreen = {
  id: 'bookings' | 'team' | 'reports' | 'sales';
  img: string;
  tag: string;
  /** Sidebar item the cursor clicks, in % of the screen. */
  cursor: { x: number; y: number };
  /** Area the camera eases towards, in % of the screen (x, y, w, h). */
  focus: { x: number; y: number; w: number; h: number };
};

export const KBS_SCREENS: readonly KbsScreen[] = [
  { id: 'bookings', img: 'screen-dashboard', tag: 'Bookings · today, live', cursor: { x: 6, y: 18 }, focus: { x: 21, y: 28, w: 78, h: 10 } },
  { id: 'team', img: 'screen-team', tag: 'Team · who is on shift', cursor: { x: 5.5, y: 22 }, focus: { x: 39, y: 46, w: 61, h: 50 } },
  { id: 'reports', img: 'screen-reports', tag: 'Reports · against last period', cursor: { x: 6, y: 26 }, focus: { x: 22, y: 26, w: 77, h: 64 } },
  { id: 'sales', img: 'screen-sales', tag: 'Sales · retail orders', cursor: { x: 5.5, y: 52.5 }, focus: { x: 20, y: 12, w: 79, h: 82 } },
];

/** Captions under the real product shots: every screen is the fictional demo shop. */
export const KBS_DEMO_NOTE = `Real KERSIVO screens. ${offer.demo.fictional}`;

/** Shown under the numbers scene: the figures are the demo shop’s, not a customer’s. */
export const KBS_NUMBERS_NOTE = `Figures from the demo dashboard. ${offer.demo.fictional}`;

/* ---------- Statement ---------- */

export const KBS_STATEMENT = 'One flat price. Your name on the door. Your clients in your own diary.';

/* ---------- The cast: everything in Full KERSIVO ---------- */

export type KbsCastItem = { title: string; body: string; href?: string };

export const KBS_CAST_TITLE = 'Everything in Full KERSIVO';
export const KBS_CAST: readonly KbsCastItem[] = [
  { title: 'Branded website', body: 'Your own domain included, hosting and SSL.', href: '/barbershop-websites' },
  { title: 'Online booking', body: 'Pay at the shop, a deposit or full payment.', href: '/barbershop-online-booking' },
  { title: 'Reminders', body: 'Email, plus SMS within a monthly allowance.' },
  { title: 'Client records', body: 'Visits, notes, tags and reliability.' },
  { title: 'Team and hours', body: 'Barbers, services and working hours.' },
  { title: 'Reports', body: 'Bookings, utilisation, no-shows, per barber.', href: '/barbershop-reports' },
  { title: 'Retail pickup', body: 'Sell products online, collect in the shop.', href: '/barbershop-retail-pickup' },
  { title: 'Setup and support', body: 'Migration help and website updates.' },
];

/* ---------- Plans ---------- */

export const KBS_PLANS_TITLE = 'Two ways in';
export const KBS_PLANS = {
  full: {
    name: offer.plans.full,
    badge: 'Most shops',
    price: PRICE,
    unit: 'per month, per location',
    pitch: 'Your website, online booking and the full owner dashboard.',
    fees: [offer.fees.commission, 'Stripe fees apply', offer.fees.setup],
    pricingLink: 'See Full KERSIVO pricing',
  },
  starter: {
    name: offer.plans.starter,
    price: '£0',
    unit: 'per month, up to 4 barbers',
    pitch: `Online booking only. Each public booking takes a £${KERSIVO_BOOKING_DEPOSIT_GBP} deposit or full payment through your Stripe account.`,
    link: 'How Starter works',
  },
} as const;

/* ---------- FAQ (visible and mirrored word for word in FAQPage JSON-LD) ---------- */

export type KbsFaq = { question: string; answer: string };

export const KBS_FAQ_TITLE = 'Barbershop software questions';

export const KBS_FAQS: readonly KbsFaq[] = [
  {
    question: 'What is barbershop software?',
    answer:
      'Barbershop software is the system a barbershop runs on: online booking, the diary for each barber, working hours, client records, reminders, payments and reports. Some tools also include the shop’s website and a way to sell products. KERSIVO puts all of that behind your own branded website.',
  },
  {
    question: 'How much does barbershop software cost in the UK?',
    answer: `Prices vary from free plans to per-barber monthly fees, and marketplaces may also charge for new clients they bring. Full KERSIVO is ${PRICE}/month per location, with no per-barber fees and no setup fee. ${offer.fees.commission}; ${offer.fees.stripe} ${offer.fees.vat}`,
  },
  {
    question: 'What is the best barbershop software for an independent shop?',
    answer:
      'It depends on where your new clients come from. If a marketplace brings you most of them, Booksy, Fresha or Treatwell may suit you. If you want clients to book on your own website and domain for one flat price per location, that is what Full KERSIVO is built for. Our comparison page sets the main UK systems side by side with dated prices.',
  },
  {
    question: 'Do my clients need to download an app?',
    answer:
      'No. KERSIVO has no customer app: clients book in the browser on your website, on a phone or a computer.',
  },
  {
    question: 'Does KERSIVO take a commission on bookings?',
    answer: `No. ${offer.fees.commission}. ${offer.fees.stripe} Card payments go to your own Stripe account.`,
  },
  {
    question: 'Can I switch from Booksy, Fresha or another system?',
    answer:
      'Yes. Migration help is included in Full KERSIVO. Setup is typically ready in a few days once we receive all required information, and where technically possible your existing website stays live until you approve the new one.',
  },
  {
    question: 'Is there a free version?',
    answer: `Yes. KERSIVO Starter is £0/month for up to 4 barbers. Every public booking takes a £${KERSIVO_BOOKING_DEPOSIT_GBP} deposit or full payment through your own Stripe account, and Stripe fees apply. The branded website, reports and retail come with Full KERSIVO.`,
  },
  {
    question: 'Can I see it before I pay?',
    answer:
      'Yes. We build a free private preview of your website and booking page with your shop’s details. Nothing goes public until you approve it. You can also open the live demo of Heritage Grooming, a fictional demonstration shop.',
  },
];

/* ---------- Close ---------- */

export const KBS_CLOSE_TITLE = 'Your shop. On screen.';
export const KBS_CLOSE_LEAD = 'We build a free preview of your website and booking. Nothing goes public until you approve it.';
export const KBS_CLOSE_STARTER = 'Or start with KERSIVO Starter, £0/month';
export const KBS_CLOSE_NOTE = `${offer.fees.commission}. ${offer.fees.stripe} ${offer.fees.setup}. ${offer.fees.vat}`;

/** One line for /llms.txt. */
export const KBS_LLMS_SUMMARY = `what barbershop software does and what Full KERSIVO includes for independent UK shops: a branded website on the shop's own domain, online booking without a customer app, email and SMS reminders, client records, reports and retail pickup, for ${PRICE}/month per location with no per-barber fees (Stripe fees apply)`;
