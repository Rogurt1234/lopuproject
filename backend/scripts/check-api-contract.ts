import 'dotenv/config';
process.env.SESSION_SECRET ??= 'contract-check-secret-with-more-than-32-characters';
const { createApp } = await import('../src/app.js');
const { endpoints, openApiDocument } = await import('../src/api/schemas.js');
const { assertRouteCoverage } = await import('../src/api/route-inventory.js');
const { streamSchemas } = await import('../src/api/v3-schemas.js');
const { db } = await import('../src/db/client.js');
const { supportsCanonical } = await import(
  '../src/api/conventions/representation.js'
);
const { assertMonetaryRules } = await import('../src/api/conventions/money.js');
const { assertNativePageCoverage } = await import('../src/api/conventions/pages.js');
const { assertCataloguePolicies } = await import('../src/api/conventions/catalogues.js');
const { assertHistoryPolicies } = await import('../src/api/conventions/histories.js');
const { assertViewPolicies } = await import('../src/api/conventions/views.js');
try {
  const document = openApiDocument();
  assertNativePageCoverage(endpoints);
  assertCataloguePolicies(endpoints);
  assertHistoryPolicies(endpoints);
  assertViewPolicies(endpoints);
  for (const endpoint of endpoints.filter(supportsCanonical)) {
    const key = endpoint.method.toUpperCase() + ' ' + endpoint.path;
    assertMonetaryRules(key, endpoint.response!);
  }
  const routes = assertRouteCoverage(createApp().router, document);
  const operations = Object.values(document.paths).flatMap((methods) => Object.values(methods)),
    ids = operations.map((operation) => (operation as { operationId?: unknown }).operationId);
  if (ids.some((id) => typeof id !== 'string' || !id) || new Set(ids).size !== ids.length)
    throw new Error('Every operation must have a unique stable operationId');
  console.log(
    JSON.stringify({
      routes: routes.length,
      operations: operations.length,
      events: Object.keys(streamSchemas).length,
      coverage: 'complete',
    }),
  );
} finally {
  await db.$disconnect();
}
