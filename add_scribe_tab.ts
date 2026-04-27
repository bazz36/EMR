import fs from 'fs';
import path from 'path';

const summaryPath = path.join(process.cwd(), 'client', 'src', 'pages', 'patient-summary.tsx');
let content = fs.readFileSync(summaryPath, 'utf8');

// Add import
const importStatement = "import { RealtimeScribePanel } from '@/components/realtime-scribe-panel';\\n";
content = importStatement + content;

// Add TabsTrigger
const tabsTrigger = `                  <TabsTrigger value="realtime-scribe" className="text-xs px-3 py-2 whitespace-nowrap text-indigo-700 bg-indigo-50 border border-indigo-200">
                    <Mic className="h-4 w-4 mr-1 text-indigo-600 animate-pulse" />
                    Live Scribe
                  </TabsTrigger>
`;

const tabsListEnd = '</TabsList>';
content = content.replace(tabsListEnd, tabsTrigger + '                ' + tabsListEnd);

// Add TabsContent
const tabsContent = `
              {/* Real-time AI Scribe Tab */}
              <TabsContent value="realtime-scribe" className="h-[calc(100vh-200px)]">
                <RealtimeScribePanel onSave={(data) => {
                  toast({ title: "Note Saved", description: "Successfully saved real-time generated note." });
                }} />
              </TabsContent>
`;

// Insert after the <TabsList> wrapper div
const tabsListWrapperEnd = '              </div>\\n\\n              {/* Summary Tab - Last Visit & Pre-visit Summary */}';
content = content.replace(tabsListWrapperEnd, '              </div>\\n' + tabsContent + '\\n              {/* Summary Tab - Last Visit & Pre-visit Summary */}');

// Add Mic to imports if not there
if (!content.includes('Mic,')) {
  content = content.replace('import { Calendar, FileText', 'import { Mic, Calendar, FileText');
}

fs.writeFileSync(summaryPath, content, 'utf8');
console.log("Successfully updated patient-summary.tsx");
