import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';
const suspicious = /Ã[\u0080-\u00bf]|Â[\u0080-\u00bf]|â€[\u0080-\u00bf]|ðŸ|\uFFFD/u;
export async function scanServedUtf8() {
  const files = (await Promise.all(
    ['src', 'prisma/data'].map(async (directory) =>
      (await readdir(directory, { recursive: true, withFileTypes: true }))
        .filter((entry) => entry.isFile() && /\.(?:json|ts)$/.test(entry.name))
        .map((entry) => path.join(entry.parentPath, entry.name)),
    ),
  )).flat();
  const issues: { file: string; line: number; value: string }[] = [];
  for (const file of files) {
    let text: string;
    try {
      text = await readFile(file, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue;
      throw error;
    }
    const check = (value: string, line: number) => {
      if (suspicious.test(value)) issues.push({ file, line, value: value.slice(0, 100) });
    };
    if (file.endsWith('.json')) {
      const visit = (value: unknown) => {
        if (typeof value === 'string') {
          if (suspicious.test(value))
            check(value, text.slice(0, Math.max(0, text.indexOf(JSON.stringify(value)))).split('\n').length);
        }
        else if (Array.isArray(value)) value.forEach(visit);
        else if (value && typeof value === 'object')
          for (const [key, child] of Object.entries(value)) {
            check(key, 1);
            visit(child);
          }
      };
      visit(JSON.parse(text));
    } else {
      const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
      const visit = (node: ts.Node) => {
        if (
          ts.isStringLiteralLike(node) ||
          ts.isTemplateHead(node) ||
          ts.isTemplateMiddle(node) ||
          ts.isTemplateTail(node)
        )
          check(node.text, source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1);
        ts.forEachChild(node, visit);
      };
      visit(source);
    }
  }
  return { files: files.length, issues };
}
if (process.argv[1]?.replaceAll('\\', '/').endsWith('/check-utf8.ts')) {
  const result = await scanServedUtf8();
  console.log(JSON.stringify(result, null, 2));
  if (result.issues.length) process.exitCode = 1;
}
