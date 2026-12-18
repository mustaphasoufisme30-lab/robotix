import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PUBLIC_SEO_ROUTES,
  buildPathForRouteAndLang,
  buildStructuredDataJsonLd,
  generateRobotsTxt,
  generateSitemapXml,
  injectSeoIntoHtml,
  parsePublicRoute,
} from './seoConfig';

test('PUBLIC_SEO_ROUTES cover all 8 required public pages with unique titles & descriptions', () => {
  const expectedIds = [
    'home',
    'formation_scratch',
    'cours_scratch',
    'exercices_scratch',
    'robotique_thymio',
    'cours_thymio',
    'concours',
    'contact',
  ];
  assert.deepEqual(
    PUBLIC_SEO_ROUTES.map((r) => r.id),
    expectedIds
  );

  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const route of PUBLIC_SEO_ROUTES) {
    const fr = route.meta.fr;
    assert.ok(fr.title.length >= 30 && fr.title.length <= 65, `Title length for ${route.id}`);
    assert.ok(
      fr.description.length >= 120 && fr.description.length <= 165,
      `Description length for ${route.id}`
    );
    assert.equal(titles.has(fr.title), false, `Duplicate title for ${route.id}`);
    assert.equal(descriptions.has(fr.description), false, `Duplicate description for ${route.id}`);
    titles.add(fr.title);
    descriptions.add(fr.description);
  }
});

test('parsePublicRoute identifies multilingual public URLs, private routes, and 404 unknown paths', () => {
  assert.deepEqual(parsePublicRoute('/'), {
    matched: true,
    routeId: 'home',
    lang: 'fr',
    canonicalPath: '/',
    isPrivateRoute: false,
    isNotFound: false,
  });

  assert.deepEqual(parsePublicRoute('/en/formation-scratch'), {
    matched: true,
    routeId: 'formation_scratch',
    lang: 'en',
    canonicalPath: '/en/formation-scratch',
    isPrivateRoute: false,
    isNotFound: false,
  });

  assert.deepEqual(parsePublicRoute('/ar/cours-programmation-thymio/'), {
    matched: true,
    routeId: 'cours_thymio',
    lang: 'ar',
    canonicalPath: '/ar/cours-programmation-thymio',
    isPrivateRoute: false,
    isNotFound: false,
  });

  const privateRoute = parsePublicRoute('/espace-eleve/dashboard');
  assert.equal(privateRoute.isPrivateRoute, true);
  assert.equal(privateRoute.matched, false);

  const notFound = parsePublicRoute('/cette-page-nexiste-pas');
  assert.equal(notFound.isNotFound, true);
  assert.equal(notFound.matched, false);
});

test('injectSeoIntoHtml injects canonical, hreflang, OG, Twitter, JSON-LD, and index, follow robots tag without noindex', () => {
  const baseHtml = `<!doctype html><html lang="fr"><head><meta charset="UTF-8"><title>Old</title></head><body><div id="root"></div></body></html>`;

  const thymioHtml = injectSeoIntoHtml(
    baseHtml,
    '/cours-programmation-thymio',
    'https://robotix-mahfoud3.vercel.app'
  );
  assert.ok(thymioHtml.includes('<html lang="fr" dir="ltr">'));
  assert.ok(thymioHtml.includes('Cours de Programmation Robot Thymio'));
  assert.ok(
    thymioHtml.includes(
      '<link rel="canonical" href="https://robotix-mahfoud3.vercel.app/cours-programmation-thymio" />'
    )
  );
  assert.ok(thymioHtml.includes('hreflang="ar"'));
  assert.ok(thymioHtml.includes('hreflang="en"'));
  assert.ok(thymioHtml.includes('hreflang="x-default"'));
  assert.ok(thymioHtml.includes('"@type":"Course"'));
  assert.ok(thymioHtml.includes('<meta name="robots" content="index, follow" />'));
  assert.equal(thymioHtml.includes('noindex'), false);

  const arHtml = injectSeoIntoHtml(baseHtml, '/ar/contact', 'https://robotix-mahfoud3.vercel.app');
  assert.ok(arHtml.includes('<html lang="ar" dir="rtl">'));
  assert.ok(arHtml.includes('"@type":"ContactPage"'));

  const notFoundHtml = injectSeoIntoHtml(
    baseHtml,
    '/unknown-page-404',
    'https://robotix-mahfoud3.vercel.app'
  );
  assert.ok(notFoundHtml.includes('<meta name="robots" content="index, follow" />'));
  assert.equal(notFoundHtml.includes('noindex'), false);
  assert.equal(notFoundHtml.includes('application/ld+json'), false);
});

test('generateSitemapXml and generateRobotsTxt include all multilingual URLs and disallow private spaces', () => {
  const sitemap = generateSitemapXml('https://robotix-mahfoud3.vercel.app', '2026-12-17');
  for (const route of PUBLIC_SEO_ROUTES) {
    assert.ok(sitemap.includes(`https://robotix-mahfoud3.vercel.app${buildPathForRouteAndLang(route.id, 'fr')}`));
    assert.ok(sitemap.includes(`https://robotix-mahfoud3.vercel.app${buildPathForRouteAndLang(route.id, 'en')}`));
    assert.ok(sitemap.includes(`https://robotix-mahfoud3.vercel.app${buildPathForRouteAndLang(route.id, 'ar')}`));
  }
  assert.equal(sitemap.includes('/espace-eleve'), false);
  assert.equal(sitemap.includes('/espace-prof'), false);

  const robots = generateRobotsTxt('https://robotix-mahfoud3.vercel.app');
  assert.ok(robots.includes('Disallow: /espace-eleve'));
  assert.ok(robots.includes('Disallow: /espace-parent'));
  assert.ok(robots.includes('Disallow: /espace-prof'));
  assert.ok(robots.includes('Disallow: /api/'));
  assert.ok(robots.includes('Sitemap: https://robotix-mahfoud3.vercel.app/sitemap.xml'));

  const schema = buildStructuredDataJsonLd('home', 'fr', 'https://robotix-mahfoud3.vercel.app');
  assert.ok(Array.isArray(schema['@graph']));
});
