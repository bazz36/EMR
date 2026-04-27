import * as fs from 'fs';
import * as ts from 'typescript';
import * as path from 'path';

const routesPath = path.resolve(process.cwd(), 'server/routes.ts');
const routesDir = path.resolve(process.cwd(), 'server/routes');
const sourceCode = fs.readFileSync(routesPath, 'utf8');

const sourceFile = ts.createSourceFile(
  'routes.ts',
  sourceCode,
  ts.ScriptTarget.Latest,
  true
);

let registerRoutesFn: ts.FunctionDeclaration | undefined;

for (const stmt of sourceFile.statements) {
  if (ts.isFunctionDeclaration(stmt) && stmt.name?.text === 'registerRoutes') {
    registerRoutesFn = stmt;
    break;
  }
}

if (!registerRoutesFn || !registerRoutesFn.body) {
  console.error("Could not find registerRoutes function");
  process.exit(1);
}

const groups: Record<string, string[]> = {};

function getText(node: ts.Node): string {
  return sourceCode.substring(node.pos, node.end);
}

for (const stmt of registerRoutesFn.body.statements) {
  let isRoute = false;
  let prefix = 'misc';
  
  if (ts.isExpressionStatement(stmt)) {
    const expr = stmt.expression;
    if (ts.isCallExpression(expr)) {
      if (ts.isPropertyAccessExpression(expr.expression)) {
        if (expr.expression.expression.getText() === 'app') {
          isRoute = true;
          const args = expr.arguments;
          if (args.length > 0 && ts.isStringLiteral(args[0])) {
            const routePath = args[0].text;
            
            if (routePath.startsWith('/api/auth')) prefix = 'auth';
            else if (routePath.startsWith('/api/patients')) prefix = 'patients';
            else if (routePath.startsWith('/api/telehealth')) prefix = 'telehealth';
            else if (routePath.startsWith('/api/training')) prefix = 'training';
            else if (routePath.startsWith('/api/profiles')) prefix = 'profiles';
            else if (routePath.startsWith('/api/admin')) prefix = 'admin';
            else if (routePath.startsWith('/api/clinic-note-headers') || routePath.startsWith('/api/templates') || routePath.startsWith('/api/procedure-templates') || routePath.startsWith('/api/custom-templates') || routePath.startsWith('/api/mtus-scribe-templates')) prefix = 'templates';
            else if (routePath.startsWith('/api/soap-notes') || routePath.startsWith('/api/transcriptions') || routePath.startsWith('/api/sessions')) prefix = 'transcriptions';
            else if (routePath.startsWith('/api/appointments') || routePath.startsWith('/api/schedule')) prefix = 'appointments';
            else if (routePath.startsWith('/api/rfa')) prefix = 'rfa';
            else if (routePath.startsWith('/api/emr')) prefix = 'emr';
            else prefix = 'misc';
          }
        }
      }
    }
  }
  
  if (!groups[prefix]) {
    groups[prefix] = [];
  }
  
  groups[prefix].push(getText(stmt));
}

let topLevelText = sourceCode.substring(0, registerRoutesFn.pos);
// Fix relative imports: from "./something" -> from "../something"
topLevelText = topLevelText.replace(/from "\.\//g, 'from "../');

for (const [prefix, statements] of Object.entries(groups)) {
  const routerCode = `
${topLevelText}
import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";

const router = Router();

${statements.join('\n').replace(/app\.(get|post|put|delete|patch)\(/g, 'router.$1(')}

export default router;
  `.trim();
  
  fs.writeFileSync(path.join(routesDir, `${prefix}.routes.ts`), routerCode);
}
console.log("Done generating routers.");
