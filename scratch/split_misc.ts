import * as fs from 'fs';
import * as ts from 'typescript';
import * as path from 'path';

const sourcePath = path.resolve(process.cwd(), 'server/routes/misc.routes.ts');
const targetDir = path.resolve(process.cwd(), 'server/routes');
const sourceCode = fs.readFileSync(sourcePath, 'utf8');

const sourceFile = ts.createSourceFile(
  'misc.routes.ts',
  sourceCode,
  ts.ScriptTarget.Latest,
  true
);

let routerDecl: ts.VariableStatement | undefined;
for (const stmt of sourceFile.statements) {
  if (ts.isVariableStatement(stmt)) {
    const decl = stmt.declarationList.declarations[0];
    if (decl.name.getText() === 'router' && decl.initializer?.getText() === 'Router()') {
      routerDecl = stmt;
      break;
    }
  }
}

if (!routerDecl) {
  console.error("Could not find const router = Router();");
  process.exit(1);
}

const topLevelText = sourceCode.substring(0, routerDecl.pos);

const groups: Record<string, string[]> = {
  'billing.routes': [],
  'analytics.routes': [],
  'clinical-ai.routes': [],
  'team-collaboration.routes': [],
  'notes-generation.routes': [],
  'communications.routes': [],
  'patient-forms.routes': [],
  'imaging.routes': [],
  'system-settings.routes': [],
  'assistant.routes': [],
  'misc.routes': [] // Keep leftovers here
};

function getRouteGroup(pathStr: string): string {
  if (pathStr.includes('/billing')) return 'billing.routes';
  if (pathStr.includes('/analytics') || pathStr.includes('/stats') || pathStr.includes('/outcomes')) return 'analytics.routes';
  if (pathStr.includes('/clinical') || pathStr.includes('/pre-visit') || pathStr.includes('/quality') || pathStr.includes('/coding') || pathStr.includes('/ortho') || pathStr.includes('/predict') || pathStr.includes('/style-profile') || pathStr.includes('/scholar') || pathStr.includes('/education') || pathStr.includes('/workflow')) return 'clinical-ai.routes';
  if (pathStr.includes('/care-team') || pathStr.includes('/collaboration') || pathStr.includes('/comments') || pathStr.includes('/shared-patients') || pathStr.includes('/shared-access')) return 'team-collaboration.routes';
  if (pathStr.includes('/notes') || pathStr.includes('/scribe') || pathStr.includes('/ehr') || pathStr.includes('/note-export-templates')) return 'notes-generation.routes';
  if (pathStr.includes('/voice') || pathStr.includes('/status') || pathStr.includes('/public/checkin')) return 'communications.routes';
  if (pathStr.includes('/patient-history') || pathStr.includes('/alerts') || pathStr.includes('/vitals') || pathStr.includes('/referrals') || pathStr.includes('/prescriptions') || pathStr.includes('/work-status-forms')) return 'patient-forms.routes';
  if (pathStr.includes('/dicom')) return 'imaging.routes';
  if (pathStr.includes('/clinic-settings') || pathStr.includes('/appointment-types') || pathStr.includes('/physician-decisions') || pathStr.includes('/protocols')) return 'system-settings.routes';
  if (pathStr.includes('/ai-assistant')) return 'assistant.routes';
  
  return 'misc.routes';
}

function getText(node: ts.Node): string {
  return sourceCode.substring(node.pos, node.end);
}

for (const stmt of sourceFile.statements) {
  if (stmt.pos <= routerDecl.end) continue;
  if (ts.isExportAssignment(stmt)) continue;

  let assignedTo = 'misc.routes';
  if (ts.isExpressionStatement(stmt)) {
    const expr = stmt.expression;
    if (ts.isCallExpression(expr) && ts.isPropertyAccessExpression(expr.expression)) {
      if (expr.expression.expression.getText() === 'router' || expr.expression.expression.getText() === 'app') {
        const firstArg = expr.arguments[0];
        if (firstArg && ts.isStringLiteral(firstArg)) {
          assignedTo = getRouteGroup(firstArg.text);
        }
      }
    }
  }

  groups[assignedTo].push(getText(stmt));
}

for (const [groupName, statements] of Object.entries(groups)) {
  if (statements.length === 0) continue;
  
  const content = `
${topLevelText}
const router = Router();

${statements.join('\n\n')}

export default router;
  `.trim() + '\n';

  fs.writeFileSync(path.join(targetDir, `${groupName}.ts`), content);
}

console.log("Successfully split misc.routes.ts!");
