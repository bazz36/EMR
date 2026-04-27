import { openai } from './openai-client';
import { SoapNote, WritingStyleProfile, InsertWritingStyleProfile, TrainingNote } from '@shared/schema';
import { storage } from '../storage';

/**
 * Style Extraction Service
 * Analyzes SOAP notes to learn a physician's writing style and preferences
 */

export class StyleExtractionService {
  
  /**
   * Analyze SOAP notes to extract writing style patterns
   */
  async analyzeWritingStyle(notes: SoapNote[]): Promise<InsertWritingStyleProfile | null> {
    if (notes.length < 5) {
      console.log('[StyleExtraction] Insufficient notes for style analysis (need at least 5)');
      return null;
    }
    
    try {
      // Extract key content from notes for analysis
      const noteContent = notes.map(note => ({
        subjective: note.subjective || '',
        objective: note.objective || '',
        assessment: note.assessment || '',
        plan: note.plan || '',
        hasImaging: !!note.imaging,
        sectionCount: [note.subjective, note.objective, note.assessment, note.plan, note.imaging].filter(Boolean).length
      }));
      
      const prompt = `You are a medical documentation analyst. Analyze these ${notes.length} SOAP notes to identify the physician's unique writing style.

SOAP NOTES SAMPLE:
${JSON.stringify(noteContent.slice(0, 10), null, 2)}

Extract the following style characteristics:

1. **Formality Level**: formal | casual | moderate
   - Formal: Uses complete sentences, medical jargon, proper grammar
   - Casual: Uses abbreviations, shorthand, conversational tone
   - Moderate: Mix of both

2. **Verbosity Level**: concise | detailed | comprehensive
   - Concise: Brief, to-the-point, minimal detail
   - Detailed: Thorough explanations, moderate length
   - Comprehensive: Extensive detail, very thorough

3. **Terminology Preferences**:
   - Preferred medical terms (if any patterns exist)
   - Common abbreviations used
   - Phrases to avoid

4. **Section Preferences**:
   - Does the doctor include a separate Imaging section? (true/false)
   - Does the doctor separate Assessment and Plan? (true/false)
   - Preferred level of pertinent negatives detail: minimal | standard | comprehensive

5. **Common Phrases**: List 5-10 phrases frequently used by this physician

6. **Sentence Patterns**: Describe typical sentence structure (e.g., "Uses bullet points", "Prefers numbered lists", "Writes flowing paragraphs")

7. **Section Order**: List the typical order of sections used

Return your analysis as JSON:
{
  "formality": "formal|casual|moderate",
  "verbosity": "concise|detailed|comprehensive",
  "terminology": {
    "preferredTerms": {"general_term": "preferred_specific_term"},
    "abbreviations": {"abbreviation": "full_term"},
    "avoidedPhrases": ["phrase1", "phrase2"]
  },
  "sectionPreferences": {
    "includeImaging": boolean,
    "separateAssessmentAndPlan": boolean,
    "pertinentNegativesDetail": "minimal|standard|comprehensive"
  },
  "commonPhrases": ["phrase1", "phrase2", ...],
  "sentencePatterns": ["pattern1", "pattern2", ...],
  "sectionOrder": ["subjective", "objective", "assessment", "plan", ...]
}`;

      const response = await openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: 'You are an expert medical documentation analyst specializing in identifying physician writing styles. Be objective and base analysis strictly on the provided notes.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        response_format: { type: 'json_object' },
        temperature: 0.1
      });
      
      const analysis = JSON.parse(response.choices[0].message.content || '{}');
      
      // Calculate confidence based on note count and consistency
      const confidence = this.calculateConfidence(notes.length, analysis);
      
      // Get source note IDs
      const sourceNoteIds = notes.map(n => n.id);
      
      // Get user ID from first note
      const userId = notes[0].userId;
      
      const styleProfile: InsertWritingStyleProfile = {
        userId,
        formality: analysis.formality || 'moderate',
        verbosity: analysis.verbosity || 'detailed',
        terminology: analysis.terminology,
        sectionOrder: analysis.sectionOrder || ['subjective', 'objective', 'assessment', 'plan'],
        commonPhrases: analysis.commonPhrases || [],
        sentencePatterns: analysis.sentencePatterns || [],
        sectionPreferences: analysis.sectionPreferences,
        confidence,
        lastTrainedAt: new Date(),
        sourceNoteCount: notes.length,
        sourceNoteIds,
        isActive: true,
        version: 1,
        qualityScore: this.calculateQualityScore(notes)
      };
      
      return styleProfile;
      
    } catch (error) {
      console.error('[StyleExtraction] Error analyzing writing style:', error);
      return null;
    }
  }
  
  /**
   * Calculate confidence score based on note quantity and quality
   */
  private calculateConfidence(noteCount: number, analysis: any): number {
    let confidence = 0;
    
    // Base confidence from note count (0-0.6)
    if (noteCount >= 20) confidence += 0.6;
    else if (noteCount >= 15) confidence += 0.5;
    else if (noteCount >= 10) confidence += 0.4;
    else if (noteCount >= 5) confidence += 0.3;
    else confidence += 0.2;
    
    // Additional confidence from analysis consistency (0-0.4)
    if (analysis.commonPhrases && analysis.commonPhrases.length >= 5) confidence += 0.1;
    if (analysis.sentencePatterns && analysis.sentencePatterns.length >= 2) confidence += 0.1;
    if (analysis.terminology && Object.keys(analysis.terminology).length > 0) confidence += 0.1;
    if (analysis.sectionOrder && analysis.sectionOrder.length >= 3) confidence += 0.1;
    
    return Math.min(confidence, 1.0);
  }
  
  /**
   * Calculate quality score of notes (0-100)
   */
  private calculateQualityScore(notes: SoapNote[]): number {
    let totalScore = 0;
    
    notes.forEach(note => {
      let noteScore = 0;
      
      // Check completeness (0-50 points)
      if (note.subjective) noteScore += 12.5;
      if (note.objective) noteScore += 12.5;
      if (note.assessment) noteScore += 12.5;
      if (note.plan) noteScore += 12.5;
      
      // Check detail level (0-30 points)
      const totalLength = (note.subjective?.length || 0) + (note.objective?.length || 0) + 
                         (note.assessment?.length || 0) + (note.plan?.length || 0);
      if (totalLength > 500) noteScore += 30;
      else if (totalLength > 300) noteScore += 20;
      else if (totalLength > 150) noteScore += 10;
      
      // Check structure (0-20 points)
      if (note.imaging) noteScore += 5;
      if (note.pertinentNegatives && note.pertinentNegatives.length > 0) noteScore += 5;
      if (note.primaryDiagnosis) noteScore += 5;
      if (note.cptCodes && note.cptCodes.length > 0) noteScore += 5;
      
      totalScore += noteScore;
    });
    
    return Math.min(Math.round(totalScore / notes.length), 100);
  }
  
  /**
   * Build style instructions for OpenAI prompts
   */
  buildStyleInstructions(profile: WritingStyleProfile): string {
    const instructions: string[] = [];
    
    // Formality
    if (profile.formality === 'formal') {
      instructions.push('- Use formal medical language with complete sentences and proper grammar');
    } else if (profile.formality === 'casual') {
      instructions.push('- Use a conversational tone with medical abbreviations where appropriate');
    } else {
      instructions.push('- Use a balanced tone - professional but not overly formal');
    }
    
    // Verbosity
    if (profile.verbosity === 'concise') {
      instructions.push('- Keep descriptions brief and to-the-point');
    } else if (profile.verbosity === 'comprehensive') {
      instructions.push('- Provide extensive detail and thorough explanations');
    } else {
      instructions.push('- Provide moderate detail - thorough but not excessive');
    }
    
    // Common phrases
    if (profile.commonPhrases && profile.commonPhrases.length > 0) {
      instructions.push(`- Incorporate these common phrases naturally: ${profile.commonPhrases.slice(0, 5).join(', ')}`);
    }
    
    // Section preferences
    const sectionPrefs = (profile as any).sectionPreferences;
    if (sectionPrefs) {
      if (sectionPrefs.includeImaging) {
        instructions.push('- Include a separate Imaging section');
      }
      if (sectionPrefs.separateAssessmentAndPlan) {
        instructions.push('- Keep Assessment and Plan as separate sections');
      }
      if (sectionPrefs.pertinentNegativesDetail) {
        instructions.push(`- Include ${sectionPrefs.pertinentNegativesDetail} level of pertinent negatives`);
      }
    }
    
    // Terminology
    if ((profile.terminology as any)?.preferredTerms) {
      const terms = Object.entries((profile.terminology as any).preferredTerms).slice(0, 3);
      if (terms.length > 0) {
        instructions.push(`- Preferred terminology: ${terms.map(([k, v]) => `use "${v}" instead of "${k}"`).join(', ')}`);
      }
    }
    
    // Section order
    if (profile.sectionOrder && profile.sectionOrder.length > 0) {
      instructions.push(`- Follow this section order: ${profile.sectionOrder.join(' → ')}`);
    }
    
    return instructions.join('\n');
  }
  
  /**
   * Get quality SOAP notes for a user (for training)
   */
  async getQualityNotesForTraining(userId: string, minCount: number = 10): Promise<SoapNote[]> {
    try {
      // Get all user's SOAP notes from Firebase
      if (!storage.getSoapNotesByUser) {
        console.warn('[StyleExtraction] getSoapNotesByUser not available in storage');
        return [];
      }
      
      const allNotes = await storage.getSoapNotesByUser(userId);
      
      // Filter for quality notes
      const qualityNotes = allNotes.filter((note: SoapNote) => {
        // Must be finalized or signed
        if (note.status !== 'final' && note.status !== 'signed') return false;
        
        // Must have core sections
        if (!note.subjective || !note.objective || !note.assessment || !note.plan) return false;
        
        // Must have minimum content
        const totalLength = note.subjective.length + note.objective.length + 
                           note.assessment.length + note.plan.length;
        if (totalLength < 100) return false;
        
        // If rated, must be >= 3 stars
        if (note.qualityRating && note.qualityRating < 3) return false;
        
        return true;
      });
      
      // Sort by creation date (most recent first) and limit
      return qualityNotes
        .sort((a: SoapNote, b: SoapNote) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, Math.min(qualityNotes.length, 20)); // Max 20 notes for analysis
      
    } catch (error) {
      console.error('[StyleExtraction] Error getting quality notes:', error);
      return [];
    }
  }
  async analyzeBulkTrainingNotes(
    trainingNoteTexts: string[],
    userId: string
  ): Promise<{ profile: InsertWritingStyleProfile; preview: any } | null> {
    if (trainingNoteTexts.length < 3) {
      console.log('[StyleExtraction] Insufficient training notes for bulk analysis (need at least 3)');
      return null;
    }

    try {
      const sampleSize = Math.min(trainingNoteTexts.length, 30);
      const sampled = trainingNoteTexts.length <= sampleSize
        ? trainingNoteTexts
        : this.diverseSample(trainingNoteTexts, sampleSize);

      const truncated = sampled.map((text, i) => ({
        noteIndex: i + 1,
        content: text.slice(0, 3000)
      }));

      const prompt = `You are a medical documentation analyst. Analyze these ${sampled.length} clinic notes (from a total of ${trainingNoteTexts.length}) to identify the physician's unique writing style.

CLINIC NOTES:
${JSON.stringify(truncated, null, 2)}

Extract the following style characteristics:

1. **Formality Level**: formal | casual | moderate
2. **Verbosity Level**: concise | detailed | comprehensive
3. **Terminology Preferences**: preferred medical terms, abbreviations, phrases to avoid
4. **Section Preferences**: imaging section usage, assessment/plan separation, pertinent negatives detail
5. **Common Phrases**: 5-10 phrases frequently used
6. **Sentence Patterns**: typical sentence structures (bullets, numbered lists, paragraphs, etc.)
7. **Section Order**: typical SOAP section ordering
8. **Summary**: A 2-3 sentence plain-English description of this physician's writing style

Return JSON:
{
  "formality": "formal|casual|moderate",
  "verbosity": "concise|detailed|comprehensive",
  "terminology": {
    "preferredTerms": {"general_term": "preferred_specific_term"},
    "abbreviations": {"abbreviation": "full_term"},
    "avoidedPhrases": ["phrase1"]
  },
  "sectionPreferences": {
    "includeImaging": boolean,
    "separateAssessmentAndPlan": boolean,
    "pertinentNegativesDetail": "minimal|standard|comprehensive"
  },
  "commonPhrases": ["phrase1", "phrase2"],
  "sentencePatterns": ["pattern1", "pattern2"],
  "sectionOrder": ["subjective", "objective", "assessment", "plan"],
  "styleSummary": "Plain English description of this doctor's writing style."
}`;

      const response = await openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: 'You are an expert medical documentation analyst. Analyze the provided notes objectively.'
          },
          { role: 'user', content: prompt }
        ],
        response_format: { type: 'json_object' },
        temperature: 0.1
      });

      const analysis = JSON.parse(response.choices[0].message.content || '{}');
      const noteCount = trainingNoteTexts.length;

      let confidence = 0;
      if (noteCount >= 50) confidence += 0.7;
      else if (noteCount >= 20) confidence += 0.6;
      else if (noteCount >= 10) confidence += 0.5;
      else if (noteCount >= 5) confidence += 0.4;
      else confidence += 0.3;

      if (analysis.commonPhrases?.length >= 5) confidence += 0.1;
      if (analysis.sentencePatterns?.length >= 2) confidence += 0.1;
      if (analysis.terminology && Object.keys(analysis.terminology).length > 0) confidence += 0.05;
      if (analysis.sectionOrder?.length >= 3) confidence += 0.05;
      confidence = Math.min(confidence, 1.0);

      const profile: InsertWritingStyleProfile = {
        userId,
        formality: analysis.formality || 'moderate',
        verbosity: analysis.verbosity || 'detailed',
        terminology: analysis.terminology,
        sectionOrder: analysis.sectionOrder || ['subjective', 'objective', 'assessment', 'plan'],
        commonPhrases: analysis.commonPhrases || [],
        sentencePatterns: analysis.sentencePatterns || [],
        sectionPreferences: analysis.sectionPreferences,
        confidence,
        lastTrainedAt: new Date(),
        sourceNoteCount: noteCount,
        sourceNoteIds: [],
        isActive: true,
        version: 1,
        qualityScore: this.estimateBulkQuality(trainingNoteTexts)
      };

      const preview = {
        styleSummary: analysis.styleSummary || 'Style analysis complete.',
        formality: analysis.formality,
        verbosity: analysis.verbosity,
        topPhrases: (analysis.commonPhrases || []).slice(0, 5),
        sentencePatterns: (analysis.sentencePatterns || []).slice(0, 3),
        terminologyExamples: analysis.terminology?.preferredTerms
          ? Object.entries(analysis.terminology.preferredTerms).slice(0, 5)
          : [],
        confidence: Math.round(confidence * 100),
        noteCount
      };

      return { profile, preview };
    } catch (error) {
      console.error('[StyleExtraction] Bulk training analysis error:', error);
      return null;
    }
  }

  private diverseSample(notes: string[], sampleSize: number): string[] {
    const sorted = [...notes].sort((a, b) => b.length - a.length);
    const result: string[] = [];
    const step = Math.max(1, Math.floor(sorted.length / sampleSize));
    for (let i = 0; i < sorted.length && result.length < sampleSize; i += step) {
      result.push(sorted[i]);
    }
    while (result.length < sampleSize && result.length < sorted.length) {
      const remaining = sorted.filter(n => !result.includes(n));
      if (remaining.length === 0) break;
      result.push(remaining[Math.floor(Math.random() * remaining.length)]);
    }
    return result;
  }

  private estimateBulkQuality(texts: string[]): number {
    let totalScore = 0;
    texts.forEach(text => {
      let score = 0;
      const wordCount = text.split(/\s+/).length;
      if (wordCount > 200) score += 40;
      else if (wordCount > 100) score += 30;
      else if (wordCount > 50) score += 20;
      else score += 10;

      const hasSoapSections = /subjective|objective|assessment|plan|history|examination|diagnosis|hpi|ros/i.test(text);
      if (hasSoapSections) score += 30;

      const hasMedTerms = /ROM|MRI|CT|X-ray|diagnosis|prognosis|tenderness|palpation|flexion|extension|edema|atrophy/i.test(text);
      if (hasMedTerms) score += 20;

      if (text.length > 200) score += 10;
      totalScore += score;
    });
    return Math.min(Math.round(totalScore / texts.length), 100);
  }
}

// Export singleton instance
export const styleExtractionService = new StyleExtractionService();
