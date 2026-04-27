import * as fs from 'fs';
import * as ts from 'typescript';
import * as path from 'path';

const sourcePath = path.resolve(process.cwd(), 'server/db-storage.ts');
const targetDir = path.resolve(process.cwd(), 'server/repositories');
const sourceCode = fs.readFileSync(sourcePath, 'utf8');

const sourceFile = ts.createSourceFile(
  'db-storage.ts',
  sourceCode,
  ts.ScriptTarget.Latest,
  true
);

let dbStorageClass: ts.ClassDeclaration | undefined;
for (const stmt of sourceFile.statements) {
  if (ts.isClassDeclaration(stmt) && stmt.name?.text === 'DatabaseStorage') {
    dbStorageClass = stmt;
    break;
  }
}

if (!dbStorageClass) {
  console.error("Could not find DatabaseStorage class");
  process.exit(1);
}

// Get everything before the class
const topLevelText = sourceCode.substring(0, dbStorageClass.pos).replace(/from "\.\//g, 'from "../');

const groups: Record<string, string[]> = {
  UserRepository: [],
  PatientRepository: [],
  AppointmentRepository: [],
  BillingRepository: [],
  ClinicalDocumentationRepository: [],
  TemplateRepository: [],
  CareTeamRepository: [],
  ContractRepository: [],
  NotificationsRepository: [],
  AncillaryRepository: [],
  DicomRepository: [],
  FormsRepository: []
};

// Also keep track of the methods for the Facade
const facadeMethods: string[] = [];
const facadeInit: string[] = [];
const facadeProps: string[] = [];

// Mapping rules
function getRepoName(methodName: string): string {
  const overrides: Record<string, string> = {
    acceptInvitation: 'CareTeamRepository',
    rejectInvitation: 'CareTeamRepository',
    getPendingInvitations: 'CareTeamRepository',
    getUserSessions: 'ClinicalDocumentationRepository',
    getPatientSessions: 'ClinicalDocumentationRepository',
    getPatientSOAPNotes: 'ClinicalDocumentationRepository',
    getUserPatients: 'PatientRepository',
    getUserCustomTemplates: 'TemplateRepository',
    getPatientsByProfile: 'PatientRepository',
    getPatientsSharedWithUser: 'CareTeamRepository',
    getUserContractAcceptances: 'ContractRepository',
    getRequiredContractsForUser: 'ContractRepository',
    hasUserAcceptedContract: 'ContractRepository',
    getUserTemplates: 'TemplateRepository',
    getDoctorPreferences: 'AncillaryRepository', // or maybe UserRepository
    getSoapNotesByUser: 'ClinicalDocumentationRepository',
    getWritingStyleHistory: 'UserRepository',
    getPatientVisitHistory: 'PatientRepository',
  };
  
  if (overrides[methodName]) return overrides[methodName];

  if (methodName.includes('Billing') || methodName.includes('Payers') || methodName.includes('Payment') || methodName.includes('Appeal')) return 'BillingRepository';
  if (methodName.includes('Session') || methodName.includes('Transcription') || methodName.includes('SoapNote') || methodName.includes('TrainingNote')) return 'ClinicalDocumentationRepository';
  if (methodName.includes('Template') || methodName.includes('ClinicNoteHeader') || methodName.includes('Mtus')) return 'TemplateRepository';
  if (methodName.includes('CareTeam') || methodName.includes('CaseComment') || methodName.includes('SharedPatient') || methodName.includes('Invitation')) return 'CareTeamRepository';
  if (methodName.includes('Contract')) return 'ContractRepository';
  if (methodName.includes('Notification')) return 'NotificationsRepository';
  if (methodName.includes('Dicom')) return 'DicomRepository';
  if (methodName.includes('Form') || methodName.includes('Prescription') || methodName.includes('Rfa')) return 'FormsRepository';
  if (methodName.includes('User') || methodName.includes('ClinicSettings') || methodName.includes('WritingStyle')) return 'UserRepository';
  if (methodName.includes('Patient') || methodName.includes('Outcome') || methodName.includes('Protocol') || methodName.includes('PhysicianDecision')) return 'PatientRepository';
  if (methodName.includes('Appointment') || methodName.includes('Schedule') || methodName.includes('Checkin')) return 'AppointmentRepository';
  
  // Catch all
  return 'AncillaryRepository';
}

function getText(node: ts.Node): string {
  return sourceCode.substring(node.pos, node.end);
}

for (const member of dbStorageClass.members) {
  if (ts.isMethodDeclaration(member)) {
    const methodName = member.name.getText();
    const repoName = getRepoName(methodName);
    
    // Replace "this." with "this." if they call each other, but actually in repositories they will just call `this.`
    groups[repoName].push(getText(member));

    // For facade, we need to extract parameters and return types
    const paramsText = member.parameters.map(p => getText(p)).join(', ');
    const paramsCall = member.parameters.map(p => {
      // Handle destructured params or default values by just passing the name
      if (ts.isIdentifier(p.name)) {
        return p.name.text;
      }
      return 'arguments[0]'; // Simple fallback for complex destructured args
    }).join(', ');

    const returnType = member.type ? `: ${getText(member.type)}` : '';
    const isAsync = member.modifiers?.some(m => m.kind === ts.SyntaxKind.AsyncKeyword) ? 'async ' : '';

    const propName = repoName.charAt(0).toLowerCase() + repoName.slice(1);
    facadeMethods.push(`  ${isAsync}${methodName}(${paramsText})${returnType} {
    return this.${propName}.${methodName}(${paramsCall});
  }`);
  } else if (ts.isPropertyDeclaration(member) || ts.isConstructorDeclaration(member)) {
    // We'll keep constructor and properties in the facade manually, don't auto-extract them to repos
  }
}

// Generate the repositories
for (const [repoName, methods] of Object.entries(groups)) {
  const repoCode = `
${topLevelText}

export class ${repoName} {
${methods.join('\n\n')}
}
  `.trim();
  fs.writeFileSync(path.join(targetDir, `${repoName}.ts`), repoCode);
}

// Generate the new Facade
const facadeCode = `
${sourceCode.substring(0, dbStorageClass.pos)}
import { IStorage } from "./firebase-storage";
${Object.keys(groups).map(r => `import { ${r} } from "./repositories/${r}";`).join('\n')}

const MemoryStore = createMemoryStore(session);

export class DatabaseStorage implements IStorage {
  public sessionStore: session.SessionStore;
${Object.keys(groups).map(r => `  private ${r.charAt(0).toLowerCase() + r.slice(1)}: ${r};`).join('\n')}

  constructor() {
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000, // 24 hours
    });
${Object.keys(groups).map(r => `    this.${r.charAt(0).toLowerCase() + r.slice(1)} = new ${r}();`).join('\n')}
  }

${facadeMethods.join('\n\n')}
}
`.trim();

fs.writeFileSync(path.resolve(process.cwd(), 'server/db-storage-new.ts'), facadeCode);

console.log("Successfully extracted repositories and created new Facade!");
