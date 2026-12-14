import ts from 'typescript';

const text = (node: ts.Node | undefined) =>
  node && ts.isStringLiteralLike(node) ? node.text : undefined;
function unwrap(node: ts.Expression): ts.Expression {
  return ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node) ||
    ts.isParenthesizedExpression(node)
    ? unwrap(node.expression)
    : node;
}
export function collectFixedUiLabels(code: string, file: string, labels: Set<string>) {
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true),
    normalized = file.replaceAll('\\', '/');
  function visit(node: ts.Node) {
    if (ts.isObjectLiteralExpression(node)) {
      const properties = new Map(
        node.properties
          .filter(ts.isPropertyAssignment)
          .map((property) => [
            property.name.getText(source).replace(/^['"]|['"]$/g, ''),
            text(property.initializer),
          ]),
      );
      for (const [key, value] of properties)
        if (key.endsWith('_en') && value && properties.get(key.slice(0, -3) + '_et'))
          labels.add(value);
    }
    if (ts.isVariableDeclaration(node) && node.initializer) {
      const name = node.name.getText(source),
        value = unwrap(node.initializer);
      if (
        ts.isArrayLiteralExpression(value) &&
        normalized.endsWith('/flag-catalog.ts') &&
        name === 'definitions'
      )
        for (const row of value.elements)
          if (ts.isArrayLiteralExpression(row)) {
            const english = text(row.elements[2]);
            if (english) labels.add(english);
          }
      if (
        ts.isArrayLiteralExpression(value) &&
        normalized.endsWith('/catalogs.ts') &&
        name === 'labels'
      )
        for (const row of value.elements)
          if (ts.isArrayLiteralExpression(row))
            for (const index of [1, 3]) {
              const english = text(row.elements[index]);
              if (english) labels.add(english);
            }
    }
    if (
      ts.isReturnStatement(node) &&
      node.expression &&
      ts.isArrayLiteralExpression(node.expression) &&
      normalized.endsWith('/maps/ais.ts')
    ) {
      const english = text(node.expression.elements[1]);
      if (english) labels.add(english);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}
