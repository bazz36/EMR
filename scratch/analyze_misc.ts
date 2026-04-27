import * as fs from 'fs';
import * as ts from 'typescript';
import * as path from 'path';

const sourcePath = path.resolve(process.cwd(), 'server/routes/misc.routes.ts');
const sourceCode = fs.readFileSync(sourcePath, 'utf8');

const sourceFile = ts.createSourceFile(
  'misc.routes.ts',
  sourceCode,
  ts.ScriptTarget.Latest,
  true
);

const routes: { method: string, path: string }[] = [];

function visit(node: ts.Node) {
  if (ts.isCallExpression(node)) {
    const expr = node.expression;
    if (ts.isPropertyAccessExpression(expr)) {
      if (expr.expression.getText() === 'router' || expr.expression.getText() === 'app') {
        const method = expr.name.getText();
        if (['get', 'post', 'put', 'patch', 'delete'].includes(method)) {
          const firstArg = node.arguments[0];
          if (firstArg && ts.isStringLiteral(firstArg)) {
            routes.push({ method: method.toUpperCase(), path: firstArg.text });
          }
        }
      }
    }
  }
  ts.forEachChild(node, visit);
}

visit(sourceFile);

const grouped: Record<string, string[]> = {};
for (const r of routes) {
  const prefix = r.path.split('/')[2] || 'root'; // /api/{prefix}/...
  if (!grouped[prefix]) grouped[prefix] = [];
  grouped[prefix].push(`[${r.method}] ${r.path}`);
}

console.log(JSON.stringify(grouped, null, 2));
