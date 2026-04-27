import fs from 'fs';
import path from 'path';

const filePath = path.join(process.cwd(), 'client/src/pages/patient-selection.tsx');
let content = fs.readFileSync(filePath, 'utf-8');

// 1. Extract the `<DialogContent>` down to `</DialogContent>`
const dialogContentStartIdx = content.indexOf('<DialogContent className="max-w-2xl max-h-[90vh]');
const dialogContentEndStr = '</DialogContent>';
const dialogContentEndIdx = content.indexOf(dialogContentEndStr, dialogContentStartIdx) + dialogContentEndStr.length;

if (dialogContentStartIdx === -1 || dialogContentEndIdx === -1) {
  console.error("Could not find DialogContent bounds");
  process.exit(1);
}

const dialogContentText = content.substring(dialogContentStartIdx, dialogContentEndIdx);

// 2. Remove the `<Dialog open={...}>` and `<DialogTrigger asChild>` from the card
// and replace the button to have onClick

const originalButtonStart = `<Dialog open={isAddDialogOpen} onOpenChange={(open) => {
                        setIsAddDialogOpen(open);
                        if (!open) {
                          setAddPatientTab("manual");
                          setReferralFile(null);
                          setExtractedFields([]);
                        }
                      }}>
                      <DialogTrigger asChild>
                        <Button 
                          size="lg" 
                          className="w-full h-16 text-lg bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 shadow-md hover:shadow-lg transition-all duration-200 active:scale-95 hover:scale-105"
                          data-testid="button-add-new-patient"
                        >
                          <UserPlus className="mr-2 h-6 w-6" />
                          Add New Patient
                        </Button>
                      </DialogTrigger>`;

const newButton = `<Button 
                          size="lg" 
                          className="w-full h-16 text-lg bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 shadow-md hover:shadow-lg transition-all duration-200 active:scale-95 hover:scale-105"
                          data-testid="button-add-new-patient"
                          onClick={() => setIsAddDialogOpen(true)}
                        >
                          <UserPlus className="mr-2 h-6 w-6" />
                          Add New Patient
                        </Button>`;

content = content.replace(originalButtonStart, newButton);

// 3. Remove the original extracted DialogContent
content = content.replace(dialogContentText, '');

// 4. Also remove the leftover `</Dialog>` closing tag that was right after `</DialogContent>`
content = content.replace(/\s*<\/Dialog>/, '');

// 5. Append the standalone Dialog to the bottom of the component
const standaloneDialog = `
            {/* Global Dialog for Add Patient */}
            <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
              setIsAddDialogOpen(open);
              if (!open) {
                setAddPatientTab("manual");
                setReferralFile(null);
                setExtractedFields([]);
              }
            }}>
              ${dialogContentText}
            </Dialog>
`;

// Insert it right before the second to last `</div>` (which is inside the main render)
// It's safer to just inject it right before `</Dialog>` was, no wait, `</Dialog>` was inside the grid.
// Let's find the closing tag of the main container: `        </div>\n      </div>\n    </div>\n  );\n}`
content = content.replace(
  '          </div>\n        </div>\n      </div>\n    </div>\n  );\n}',
  standaloneDialog + '\n          </div>\n        </div>\n      </div>\n    </div>\n  );\n}'
);

fs.writeFileSync(filePath, content, 'utf-8');
console.log("Successfully fixed patient-selection.tsx");
