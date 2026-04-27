import fs from 'fs';
import path from 'path';

const routesPath = path.join(process.cwd(), 'server', 'routes.ts');
let content = fs.readFileSync(routesPath, 'utf8');

// Define the route snippet
const scribeRoute = `
  // Real-time AI Scribe Processing
  app.post("/api/scribe/process", async (req, res) => {
    try {
      const { transcript, previousState } = req.body;
      const { extractClinicalFieldsStream } = await import("./services/realtime-extraction");
      
      const newState = await extractClinicalFieldsStream(transcript || "", previousState || {
        hpi: "", ros: "", physicalExam: "", assessment: "", plan: "", flags: []
      });
      
      res.json(newState);
    } catch (error) {
      console.error('Real-time scribe process error:', error);
      res.status(500).json({ error: 'Failed to process scribe text' });
    }
  });
`;

// Insert it before the catch-all or around line 6550 (near ambient transcription)
// Let's just find "app.post("/api/transcriptions/advanced"" and put it before that
const targetStr = 'app.post("/api/transcriptions/advanced"';
if (content.includes(targetStr)) {
  content = content.replace(targetStr, scribeRoute + '\\n  ' + targetStr);
  fs.writeFileSync(routesPath, content, 'utf8');
  console.log("Successfully added /api/scribe/process route");
} else {
  // Just append before registerN8nRoutes
  const n8nStr = 'registerN8nRoutes(app);';
  if (content.includes(n8nStr)) {
    content = content.replace(n8nStr, scribeRoute + '\\n  ' + n8nStr);
    fs.writeFileSync(routesPath, content, 'utf8');
    console.log("Successfully added /api/scribe/process route near end");
  } else {
    console.log("Could not find insertion point.");
  }
}
