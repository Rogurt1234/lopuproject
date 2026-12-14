import ts from 'typescript';
export type ErrorEntry = { statuses: Set<number>; messages: Set<string> };
const codePattern = /^[A-Z][A-Z_0-9]{2,70}$/;
export const frameworkErrors: Record<string, number> = {
  VALIDATION_ERROR: 400,
  INVALID_JSON: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  BODY_TOO_LARGE: 413,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
  DRAINING: 503,
  SERVICE_STARTING: 503,
  DATABASE_UNAVAILABLE: 503,
  NOT_CONFIGURED: 503,
  DISK_LOW: 503,
  BASEMAP_UNAVAILABLE: 503,
  RANGE_NOT_SATISFIABLE: 416,
  RESPONSE_SCHEMA_ERROR: 500,
};
// The common OpenAPI gateway representation predates the finite code catalogue.
export const documentedErrorStatuses: Record<string, number[]> = { UPSTREAM_UNAVAILABLE: [502] };
const text = (node: ts.Node | undefined) =>
  node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
    ? node.text
    : undefined;
const numeric = (node: ts.Node | undefined) =>
  node && ts.isNumericLiteral(node) ? Number(node.text) : undefined;
function literals(node: ts.Node | undefined): string[] {
  if (node && ts.isParenthesizedExpression(node)) return literals(node.expression);
  const value = text(node);
  if (value) return codePattern.test(value) ? [value] : [];
  return node && ts.isConditionalExpression(node)
    ? [...literals(node.whenTrue), ...literals(node.whenFalse)]
    : [];
}
function finiteCode(node: ts.Node): boolean {
  if (ts.isParenthesizedExpression(node)) return finiteCode(node.expression);
  if (ts.isConditionalExpression(node))
    return finiteCode(node.whenTrue) && finiteCode(node.whenFalse);
  const value = text(node);
  return value !== undefined && codePattern.test(value);
}
export function collectApiErrors(
  sourceText: string,
  file: string,
  entries: Map<string, ErrorEntry>,
) {
  const source = ts.createSourceFile(file, sourceText, ts.ScriptTarget.Latest, true),
    normalized = file.replaceAll('\\', '/'),
    dynamic: ts.NewExpression[] = [];
  function put(code: string, status?: number, message?: string) {
    if (!codePattern.test(code)) return;
    let entry = entries.get(code);
    if (!entry) {
      entry = { statuses: new Set(), messages: new Set() };
      entries.set(code, entry);
    }
    if (status !== undefined) entry.statuses.add(status);
    if (message) entry.messages.add(message);
  }
  function variants(status: ts.Expression | undefined, code: ts.Expression, message?: string) {
    if (ts.isParenthesizedExpression(code)) {
      variants(status, code.expression, message);
      return;
    }
    if (status && ts.isParenthesizedExpression(status)) {
      variants(status.expression, code, message);
      return;
    }
    if (
      status &&
      ts.isConditionalExpression(status) &&
      ts.isConditionalExpression(code) &&
      status.condition.getText(source).replace(/\s/g, '') ===
        code.condition.getText(source).replace(/\s/g, '')
    ) {
      variants(status.whenTrue, code.whenTrue, message);
      variants(status.whenFalse, code.whenFalse, message);
      return;
    }
    if (ts.isConditionalExpression(code)) {
      variants(status, code.whenTrue, message);
      variants(status, code.whenFalse, message);
      return;
    }
    const value = text(code);
    if (value) {
      if (status && ts.isConditionalExpression(status)) {
        variants(status.whenTrue, code, message);
        variants(status.whenFalse, code, message);
      } else {
        const number = numeric(status);
        if (number === undefined) throw new Error('Review dynamic HTTP status in ' + normalized);
        put(value, number, message);
      }
    }
  }
  const visit = (node: ts.Node) => {
    if (
      ts.isNewExpression(node) &&
      node.expression.getText(source) === 'AppError' &&
      node.arguments?.[1]
    ) {
      if (finiteCode(node.arguments[1]))
        variants(node.arguments[0], node.arguments[1], text(node.arguments[2]));
      else dynamic.push(node);
    }
    if (
      ts.isPropertyAssignment(node) &&
      node.name.getText(source) === 'error' &&
      ts.isObjectLiteralExpression(node.initializer)
    ) {
      const properties = node.initializer.properties.filter(ts.isPropertyAssignment),
        code = properties.find((property) => property.name.getText(source) === 'code'),
        message = properties.find((property) => property.name.getText(source) === 'message');
      if (code)
        for (const value of literals(code.initializer))
          put(value, undefined, message && text(message.initializer));
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  if (!dynamic.length) return;
  if (dynamic.length !== 1) throw new Error('Review dynamic HTTP codes in ' + normalized);
  const operation = dynamic[0]!,
    message = text(operation.arguments?.[2]),
    codes = new Set<string>();
  if (normalized.endsWith('/services/market-policy.ts')) {
    const factory = source.statements.find(
      (node): node is ts.FunctionDeclaration =>
        ts.isFunctionDeclaration(node) && node.name?.text === 'marketEntitlementError',
    );
    if (factory) {
      const returns = (node: ts.Node) => {
        if (ts.isReturnStatement(node))
          for (const value of literals(node.expression)) codes.add(value);
        ts.forEachChild(node, returns);
      };
      returns(factory);
    }
  } else if (normalized.endsWith('/services/calendars/ics.ts')) {
    codes.add('CALENDAR_SOURCE_INVALID');
    let whitelists = 0;
    const arrays = (node: ts.Node) => {
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'includes' &&
        ts.isArrayLiteralExpression(node.expression.expression) &&
        node.arguments[0]?.getText(source).endsWith('.code')
      ) {
        whitelists++;
        for (const value of node.expression.expression.elements.flatMap(literals)) codes.add(value);
      }
      ts.forEachChild(node, arrays);
    };
    arrays(source);
    if (whitelists !== 1) throw new Error('Review calendar error-code whitelist in ' + normalized);
  } else throw new Error('Review dynamic HTTP codes in ' + normalized);
  if (!codes.size || numeric(operation.arguments?.[0]) === undefined)
    throw new Error('No finite reviewed HTTP code set in ' + normalized);
  for (const code of codes) put(code, numeric(operation.arguments?.[0]), message);
}
