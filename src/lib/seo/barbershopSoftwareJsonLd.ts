import { buildKersivoSoftwareApplicationNode } from '@/lib/seo/barberDemoJsonLd';
import { buildBreadcrumbListJsonLd } from '@/lib/seo/breadcrumbs';
import { getKersivoOrganizationId, getKersivoWebsiteId } from '@/lib/seo/kersivoEntityJsonLd';
import {
  KBS_ANSWER,
  KBS_BREADCRUMB_NAME,
  KBS_DESCRIPTION,
  KBS_FAQS,
  KBS_LAST_UPDATED_ISO,
  KBS_PAGE_PATH,
  KBS_PUBLISHED_ISO,
  KBS_TITLE,
} from '@/lib/seo/barbershopSoftwarePage';
import { getPublicSiteUrl } from '@/lib/setup/siteUrl';

/**
 * /barbershop-software JSON-LD, one @graph:
 * - WebPage about the shared KERSIVO SoftwareApplication node (#software), with the logline as its abstract;
 * - the SoftwareApplication node itself (offers for Full and Starter), so the page joins the product entity;
 * - FAQPage mirroring the visible FAQ word for word.
 * Never add ratings or reviews: KERSIVO has none published.
 */
export function buildBarbershopSoftwareJsonLd(): Record<string, unknown> {
  const siteUrl = getPublicSiteUrl();
  const pageUrl = `${siteUrl}${KBS_PAGE_PATH}`;
  const software = buildKersivoSoftwareApplicationNode(siteUrl);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: KBS_TITLE,
        description: KBS_DESCRIPTION,
        abstract: KBS_ANSWER,
        inLanguage: 'en-GB',
        datePublished: KBS_PUBLISHED_ISO,
        dateModified: KBS_LAST_UPDATED_ISO,
        isPartOf: { '@id': getKersivoWebsiteId(siteUrl) },
        publisher: { '@id': getKersivoOrganizationId(siteUrl) },
        about: { '@id': software['@id'] },
        mainEntity: { '@id': software['@id'] },
        hasPart: [{ '@id': `${pageUrl}#faq` }],
        speakable: {
          '@type': 'SpeakableSpecification',
          cssSelector: ['#kbs-answer-title', '.kbs-answer__text', '.kbs-faq__q h3', '.kbs-faq__a'],
        },
        breadcrumb: buildBreadcrumbListJsonLd([{ name: KBS_BREADCRUMB_NAME, path: KBS_PAGE_PATH }], {
          siteUrl,
          withContext: false,
        }),
      },
      software,
      {
        '@type': 'FAQPage',
        '@id': `${pageUrl}#faq`,
        mainEntity: KBS_FAQS.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: { '@type': 'Answer', text: faq.answer },
        })),
      },
    ],
  };
}
