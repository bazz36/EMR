import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface DoctorWritingStyle {
  id: string;
  doctorId: number;
  doctorName: string;
  styleCharacteristics: {
    formality: 'formal' | 'moderate' | 'casual';
    verbosity: 'concise' | 'moderate' | 'detailed';
    terminology: 'technical' | 'mixed' | 'simplified';
    structure: 'bullet_points' | 'paragraphs' | 'mixed';
    sections: string[];
    commonPhrases: string[];
    preferredAbbreviations: Record<string, string>;
    sentencePatterns: string[];
  };
  noteExamples: Array<{
    originalTranscript: string;
    doctorNote: string;
    procedureType: string;
    analysisDate: Date;
  }>;
  confidence: number;
  lastUpdated: Date;
  isActive: boolean;
}

export interface CustomNoteTemplate {
  id: string;
  doctorId: number;
  name: string;
  procedureType: string;
  sections: Array<{
    name: string;
    order: number;
    required: boolean;
    defaultContent: string;
    styleInstructions: string;
  }>;
  writingStyleId: string;
  generationInstructions: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface NoteGenerationRequest {
  transcript: string;
  doctorId: number;
  procedureType: string;
  patientInfo: any;
  sessionData: any;
  useCustomStyle: boolean;
  templateId?: string;
}

export class CustomNoteTemplatesService {
  private writingStyles: Map<number, DoctorWritingStyle> = new Map();
  private customTemplates: Map<string, CustomNoteTemplate> = new Map();
  private doctorNoteHistory: Map<number, Array<{ transcript: string; note: string; date: Date }>> = new Map();

  async learnDoctorWritingStyle(
    doctorId: number,
    doctorName: string,
    sampleNotes: Array<{
      transcript: string;
      doctorNote: string;
      procedureType: string;
    }>
  ): Promise<DoctorWritingStyle> {
    try {
      const prompt = `
Analyze these medical notes written by Dr. ${doctorName} to learn their unique writing style and preferences:

SAMPLE NOTES:
${sampleNotes.map((sample, index) => `
SAMPLE ${index + 1}:
TRANSCRIPT: ${sample.transcript}
DOCTOR'S NOTE: ${sample.doctorNote}
PROCEDURE: ${sample.procedureType}
---`).join('\n')}

Analyze and extract:

1. WRITING CHARACTERISTICS:
   - Formality level (formal/moderate/casual)
   - Verbosity (concise/moderate/detailed)
   - Medical terminology usage (technical/mixed/simplified)
   - Structure preference (bullet_points/paragraphs/mixed)

2. CONTENT PATTERNS:
   - Preferred note sections and their order
   - Common phrases and expressions used
   - Preferred medical abbreviations
   - Typical sentence patterns and structure

3. STYLE ELEMENTS:
   - How they describe physical findings
   - How they present treatment plans
   - How they document patient interactions
   - Preferred assessment and plan format

Return detailed analysis as JSON:
{
  "styleCharacteristics": {
    "formality": "formal|moderate|casual",
    "verbosity": "concise|moderate|detailed", 
    "terminology": "technical|mixed|simplified",
    "structure": "bullet_points|paragraphs|mixed",
    "sections": ["string"],
    "commonPhrases": ["string"],
    "preferredAbbreviations": {"abbreviation": "expansion"},
    "sentencePatterns": ["string"]
  },
  "confidence": number,
  "generationInstructions": "detailed instructions for replicating this style"
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.2,
        max_tokens: 2500
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      let styleData;
      try {
        styleData = JSON.parse(content);
      } catch (parseError) {
        // Create fallback style
        styleData = this.createFallbackStyle();
      }

      const writingStyle: DoctorWritingStyle = {
        id: `style_${doctorId}_${Date.now()}`,
        doctorId,
        doctorName,
        noteExamples: sampleNotes.map(sample => ({
          ...sample,
          analysisDate: new Date()
        })),
        lastUpdated: new Date(),
        isActive: true,
        ...styleData
      };

      this.writingStyles.set(doctorId, writingStyle);
      return writingStyle;

    } catch (error) {
      console.error("Writing style learning error:", error);
      throw error;
    }
  }

  async generateNoteInDoctorStyle(request: NoteGenerationRequest): Promise<{
    generatedNote: string;
    confidence: number;
    styleMatch: number;
    sections: Record<string, string>;
  }> {
    try {
      const writingStyle = this.writingStyles.get(request.doctorId);
      
      let styleInstructions = "Generate a professional medical note.";
      let confidence = 0.7;

      if (writingStyle && request.useCustomStyle) {
        styleInstructions = this.buildStyleInstructions(writingStyle);
        confidence = writingStyle.confidence;
      }

      const customTemplate = request.templateId ? 
        this.customTemplates.get(request.templateId) : 
        this.getDefaultTemplateForProcedure(request.procedureType, request.doctorId);

      const prompt = `
Generate a medical note in the specific style of Dr. ${writingStyle?.doctorName || 'Provider'} based on this clinical encounter:

TRANSCRIPT: ${request.transcript}
PATIENT INFO: ${JSON.stringify(request.patientInfo, null, 2)}
PROCEDURE TYPE: ${request.procedureType}
SESSION DATA: ${JSON.stringify(request.sessionData, null, 2)}

DOCTOR'S WRITING STYLE:
${styleInstructions}

${customTemplate ? `
CUSTOM TEMPLATE SECTIONS:
${customTemplate.sections.map(section => `${section.name}: ${section.styleInstructions}`).join('\n')}
` : ''}

Generate a note that:
1. Matches the doctor's exact writing style and preferences
2. Uses their preferred terminology and abbreviations
3. Follows their typical note structure and section order
4. Incorporates their common phrases and expressions
5. Maintains their level of detail and formality

Return the note in the doctor's authentic style, structured as they would write it.

Also provide:
- Individual sections broken down
- Style match confidence score (0-1)

Return as JSON:
{
  "generatedNote": "complete note text",
  "confidence": number,
  "styleMatch": number,
  "sections": {
    "chief_complaint": "text",
    "history": "text", 
    "physical_exam": "text",
    "assessment": "text",
    "plan": "text"
  }
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 3000
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      try {
        const result = JSON.parse(content);
        
        // Store the generated note for future style learning
        this.addToNoteHistory(request.doctorId, request.transcript, result.generatedNote);
        
        return {
          generatedNote: result.generatedNote,
          confidence: result.confidence || confidence,
          styleMatch: result.styleMatch || 0.8,
          sections: result.sections || {}
        };
      } catch (parseError) {
        // Return fallback if parsing fails
        return {
          generatedNote: content,
          confidence: 0.6,
          styleMatch: 0.6,
          sections: {}
        };
      }

    } catch (error) {
      console.error("Note generation error:", error);
      throw error;
    }
  }

  async createCustomTemplate(
    doctorId: number,
    name: string,
    procedureType: string,
    sampleNote: string,
    preferences: {
      requiredSections: string[];
      optionalSections: string[];
      sectionOrder: string[];
      specialInstructions: string;
    }
  ): Promise<CustomNoteTemplate> {
    try {
      const prompt = `
Create a custom note template based on this doctor's preferences and sample note:

SAMPLE NOTE: ${sampleNote}
PROCEDURE TYPE: ${procedureType}
REQUIRED SECTIONS: ${preferences.requiredSections.join(', ')}
OPTIONAL SECTIONS: ${preferences.optionalSections.join(', ')}
SECTION ORDER: ${preferences.sectionOrder.join(' → ')}
SPECIAL INSTRUCTIONS: ${preferences.specialInstructions}

Create a detailed template that includes:
1. Section definitions with styling instructions
2. Default content for each section
3. Generation instructions that maintain consistency
4. Style guidelines specific to this doctor

Return as JSON:
{
  "sections": [
    {
      "name": "string",
      "order": number,
      "required": boolean,
      "defaultContent": "string",
      "styleInstructions": "string"
    }
  ],
  "generationInstructions": "comprehensive instructions for generating notes with this template"
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.2,
        max_tokens: 2000
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      let templateData;
      try {
        templateData = JSON.parse(content);
      } catch (parseError) {
        templateData = this.createFallbackTemplate(procedureType);
      }

      const template: CustomNoteTemplate = {
        id: `template_${doctorId}_${Date.now()}`,
        doctorId,
        name,
        procedureType,
        writingStyleId: this.writingStyles.get(doctorId)?.id || '',
        isDefault: false,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...templateData
      };

      this.customTemplates.set(template.id, template);
      return template;

    } catch (error) {
      console.error("Custom template creation error:", error);
      throw error;
    }
  }

  async refineWritingStyle(
    doctorId: number,
    feedback: {
      generatedNote: string;
      correctNote: string;
      improvements: string[];
      preferences: string[];
    }
  ): Promise<DoctorWritingStyle> {
    try {
      const currentStyle = this.writingStyles.get(doctorId);
      if (!currentStyle) {
        throw new Error("Writing style not found for doctor");
      }

      const prompt = `
Refine this doctor's writing style based on feedback:

CURRENT STYLE: ${JSON.stringify(currentStyle.styleCharacteristics, null, 2)}
GENERATED NOTE: ${feedback.generatedNote}
CORRECT NOTE: ${feedback.correctNote}
IMPROVEMENTS NEEDED: ${feedback.improvements.join(', ')}
DOCTOR'S PREFERENCES: ${feedback.preferences.join(', ')}

Analyze the differences and update the style characteristics to better match the doctor's preferences.

Return updated style characteristics as JSON:
{
  "styleCharacteristics": {
    "formality": "formal|moderate|casual",
    "verbosity": "concise|moderate|detailed",
    "terminology": "technical|mixed|simplified", 
    "structure": "bullet_points|paragraphs|mixed",
    "sections": ["string"],
    "commonPhrases": ["string"],
    "preferredAbbreviations": {"abbreviation": "expansion"},
    "sentencePatterns": ["string"]
  },
  "confidence": number
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.2,
        max_tokens: 2000
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      try {
        const refinedData = JSON.parse(content);
        
        // Update the writing style
        currentStyle.styleCharacteristics = refinedData.styleCharacteristics;
        currentStyle.confidence = Math.min(refinedData.confidence + 0.1, 1.0);
        currentStyle.lastUpdated = new Date();

        // Add the feedback as a new example
        currentStyle.noteExamples.push({
          originalTranscript: '',
          doctorNote: feedback.correctNote,
          procedureType: 'refinement',
          analysisDate: new Date()
        });

        this.writingStyles.set(doctorId, currentStyle);
        return currentStyle;

      } catch (parseError) {
        throw new Error("Failed to parse refined style data");
      }

    } catch (error) {
      console.error("Style refinement error:", error);
      throw error;
    }
  }

  private buildStyleInstructions(style: DoctorWritingStyle): string {
    const characteristics = style.styleCharacteristics;
    
    return `
Write in a ${characteristics.formality} tone with ${characteristics.verbosity} level of detail.
Use ${characteristics.terminology} medical terminology.
Structure the note using ${characteristics.structure}.

Preferred sections in order: ${characteristics.sections.join(', ')}

Common phrases to incorporate: ${characteristics.commonPhrases.slice(0, 5).join(', ')}

Preferred abbreviations: ${Object.entries(characteristics.preferredAbbreviations).slice(0, 10).map(([abbr, full]) => `${abbr} (${full})`).join(', ')}

Follow these sentence patterns: ${characteristics.sentencePatterns.slice(0, 3).join('; ')}
`;
  }

  private createFallbackStyle(): any {
    return {
      styleCharacteristics: {
        formality: 'moderate',
        verbosity: 'moderate',
        terminology: 'technical',
        structure: 'paragraphs',
        sections: ['Chief Complaint', 'History', 'Physical Exam', 'Assessment', 'Plan'],
        commonPhrases: ['Patient reports', 'On examination', 'Plan includes'],
        preferredAbbreviations: { 'ROM': 'Range of Motion', 'TTP': 'Tender to Palpation' },
        sentencePatterns: ['Patient presents with...', 'Examination reveals...', 'Recommend...']
      },
      confidence: 0.5,
      generationInstructions: 'Generate a standard professional medical note.'
    };
  }

  private createFallbackTemplate(procedureType: string): any {
    return {
      sections: [
        {
          name: 'Chief Complaint',
          order: 1,
          required: true,
          defaultContent: 'Patient\'s primary concern',
          styleInstructions: 'Brief statement of main issue'
        },
        {
          name: 'Assessment',
          order: 2,
          required: true,
          defaultContent: 'Clinical assessment',
          styleInstructions: 'Professional medical assessment'
        },
        {
          name: 'Plan',
          order: 3,
          required: true,
          defaultContent: 'Treatment plan',
          styleInstructions: 'Clear treatment recommendations'
        }
      ],
      generationInstructions: 'Generate a professional medical note following standard format.'
    };
  }

  private addToNoteHistory(doctorId: number, transcript: string, note: string): void {
    if (!this.doctorNoteHistory.has(doctorId)) {
      this.doctorNoteHistory.set(doctorId, []);
    }
    
    const history = this.doctorNoteHistory.get(doctorId)!;
    history.push({
      transcript,
      note,
      date: new Date()
    });

    // Keep only last 50 notes for performance
    if (history.length > 50) {
      history.shift();
    }
  }

  private getDefaultTemplateForProcedure(procedureType: string, doctorId: number): CustomNoteTemplate | undefined {
    return Array.from(this.customTemplates.values()).find(
      template => template.procedureType === procedureType && 
                  template.doctorId === doctorId && 
                  template.isDefault
    );
  }

  // Public methods for accessing data
  getDoctorWritingStyle(doctorId: number): DoctorWritingStyle | undefined {
    return this.writingStyles.get(doctorId);
  }

  getCustomTemplates(doctorId: number): CustomNoteTemplate[] {
    return Array.from(this.customTemplates.values()).filter(
      template => template.doctorId === doctorId
    );
  }

  getTemplateById(templateId: string): CustomNoteTemplate | undefined {
    return this.customTemplates.get(templateId);
  }

  getAllWritingStyles(): DoctorWritingStyle[] {
    return Array.from(this.writingStyles.values());
  }
}

export const customNoteTemplatesService = new CustomNoteTemplatesService();