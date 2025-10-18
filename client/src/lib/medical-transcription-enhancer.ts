// Enhanced Medical Transcription Enhancer for improved accuracy

interface MedicalTermCorrection {
  incorrect: string;
  correct: string;
  category: string;
}

class MedicalTranscriptionEnhancer {
  private medicalCorrections: MedicalTermCorrection[] = [
    // Anatomical terms
    { incorrect: "anterior", correct: "anterior", category: "anatomy" },
    { incorrect: "antipierior", correct: "anterior", category: "anatomy" },
    { incorrect: "posterior", correct: "posterior", category: "anatomy" },
    { incorrect: "posterior", correct: "posterior", category: "anatomy" },
    { incorrect: "lateral", correct: "lateral", category: "anatomy" },
    { incorrect: "laturel", correct: "lateral", category: "anatomy" },
    { incorrect: "medial", correct: "medial", category: "anatomy" },
    { incorrect: "media", correct: "medial", category: "anatomy" },
    { incorrect: "proximal", correct: "proximal", category: "anatomy" },
    { incorrect: "distal", correct: "distal", category: "anatomy" },
    
    // Movement terms
    { incorrect: "flexion", correct: "flexion", category: "movement" },
    { incorrect: "flection", correct: "flexion", category: "movement" },
    { incorrect: "extension", correct: "extension", category: "movement" },
    { incorrect: "abduction", correct: "abduction", category: "movement" },
    { incorrect: "adduction", correct: "adduction", category: "movement" },
    { incorrect: "rotation", correct: "rotation", category: "movement" },
    
    // Clinical findings
    { incorrect: "tenderness", correct: "tenderness", category: "finding" },
    { incorrect: "tender", correct: "tender", category: "finding" },
    { incorrect: "swelling", correct: "swelling", category: "finding" },
    { incorrect: "swolen", correct: "swelling", category: "finding" },
    { incorrect: "bruising", correct: "bruising", category: "finding" },
    { incorrect: "deformity", correct: "deformity", category: "finding" },
    { incorrect: "range of motion", correct: "range of motion", category: "finding" },
    { incorrect: "ROM", correct: "range of motion", category: "finding" },
    
    // Procedures and treatments
    { incorrect: "arthroscopy", correct: "arthroscopy", category: "procedure" },
    { incorrect: "arthroscopic", correct: "arthroscopic", category: "procedure" },
    { incorrect: "physical therapy", correct: "physical therapy", category: "treatment" },
    { incorrect: "PT", correct: "physical therapy", category: "treatment" },
    { incorrect: "occupational therapy", correct: "occupational therapy", category: "treatment" },
    { incorrect: "OT", correct: "occupational therapy", category: "treatment" },
    { incorrect: "injection", correct: "injection", category: "procedure" },
    { incorrect: "steroid injection", correct: "steroid injection", category: "procedure" },
    { incorrect: "epidural", correct: "epidural", category: "procedure" },
    
    // Imaging
    { incorrect: "MRI", correct: "MRI", category: "imaging" },
    { incorrect: "magnetic resonance", correct: "magnetic resonance imaging", category: "imaging" },
    { incorrect: "X-ray", correct: "X-ray", category: "imaging" },
    { incorrect: "x ray", correct: "X-ray", category: "imaging" },
    { incorrect: "CT scan", correct: "CT scan", category: "imaging" },
    { incorrect: "ultrasound", correct: "ultrasound", category: "imaging" },
    
    // Body parts
    { incorrect: "knee", correct: "knee", category: "bodypart" },
    { incorrect: "shoulder", correct: "shoulder", category: "bodypart" },
    { incorrect: "hip", correct: "hip", category: "bodypart" },
    { incorrect: "ankle", correct: "ankle", category: "bodypart" },
    { incorrect: "wrist", correct: "wrist", category: "bodypart" },
    { incorrect: "spine", correct: "spine", category: "bodypart" },
    { incorrect: "back", correct: "back", category: "bodypart" },
    { incorrect: "hand", correct: "hand", category: "bodypart" },
    { incorrect: "foot", correct: "foot", category: "bodypart" },
    { incorrect: "elbow", correct: "elbow", category: "bodypart" },
    
    // Common medical phrases
    { incorrect: "chief complaint", correct: "chief complaint", category: "documentation" },
    { incorrect: "history of present illness", correct: "history of present illness", category: "documentation" },
    { incorrect: "physical examination", correct: "physical examination", category: "documentation" },
    { incorrect: "assessment and plan", correct: "assessment and plan", category: "documentation" },
    { incorrect: "follow up", correct: "follow up", category: "documentation" },
    { incorrect: "follow-up", correct: "follow up", category: "documentation" },
    { incorrect: "return visit", correct: "return visit", category: "documentation" },
    
    // Medication terms
    { incorrect: "medication", correct: "medication", category: "medication" },
    { incorrect: "prescription", correct: "prescription", category: "medication" },
    { incorrect: "ibuprofen", correct: "ibuprofen", category: "medication" },
    { incorrect: "naproxen", correct: "naproxen", category: "medication" },
    { incorrect: "acetaminophen", correct: "acetaminophen", category: "medication" },
    { incorrect: "Tylenol", correct: "Tylenol", category: "medication" },
    { incorrect: "Advil", correct: "Advil", category: "medication" },
    
    // Common misheard words in medical context
    { incorrect: "and", correct: "and", category: "common" },
    { incorrect: "of", correct: "of", category: "common" },
    { incorrect: "the", correct: "the", category: "common" },
    { incorrect: "is", correct: "is", category: "common" },
    { incorrect: "has", correct: "has", category: "common" },
    { incorrect: "patient", correct: "patient", category: "common" },
    { incorrect: "doctor", correct: "doctor", category: "common" },
    { incorrect: "exam", correct: "examination", category: "common" },
    { incorrect: "examine", correct: "examine", category: "common" }
  ];

  private commonMisheardPhrases: { [key: string]: string } = {
    // Common medical phrase corrections
    "range emotion": "range of motion",
    "range a motion": "range of motion",
    "rain motion": "range of motion",
    "chief complaint": "chief complaint",
    "she complaint": "chief complaint",
    "physical therapy": "physical therapy",
    "fiscal therapy": "physical therapy",
    "follow up": "follow up",
    "fallow up": "follow up",
    "magnetic resonance": "magnetic resonance imaging",
    "magnet resonance": "magnetic resonance imaging",
    "steroid injection": "steroid injection",
    "steroid injections": "steroid injections",
    "asteroid injection": "steroid injection",
    "anterior posterior": "anterior and posterior",
    "medial lateral": "medial and lateral",
    "proximal distal": "proximal and distal"
  };

  enhanceStreamingText(text: string, isInterim: boolean = false): string {
    if (!text || text.trim().length === 0) return text;

    let enhanced = text.toLowerCase();
    
    // First pass: Fix common misheard phrases
    Object.entries(this.commonMisheardPhrases).forEach(([incorrect, correct]) => {
      const regex = new RegExp(incorrect.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      enhanced = enhanced.replace(regex, correct);
    });

    // Second pass: Fix individual medical terms
    this.medicalCorrections.forEach(correction => {
      if (correction.incorrect !== correction.correct) {
        const regex = new RegExp(`\\b${correction.incorrect.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
        enhanced = enhanced.replace(regex, correction.correct);
      }
    });

    // Third pass: Context-aware corrections for medical scenarios
    enhanced = this.applyContextualCorrections(enhanced);

    // Capitalize proper medical terms and sentence beginnings
    enhanced = this.capitalizeMedicalTerms(enhanced);

    return enhanced;
  }

  private applyContextualCorrections(text: string): string {
    let corrected = text;

    // Medical examination context corrections
    const examContext = [
      { pattern: /on (examination|exam)/gi, replacement: "On examination" },
      { pattern: /physical (examination|exam)/gi, replacement: "physical examination" },
      { pattern: /range of motion/gi, replacement: "range of motion" },
      { pattern: /left (knee|shoulder|hip|ankle|wrist)/gi, replacement: (match: string) => `left ${match.split(' ')[1]}` },
      { pattern: /right (knee|shoulder|hip|ankle|wrist)/gi, replacement: (match: string) => `right ${match.split(' ')[1]}` },
    ];

    examContext.forEach(({ pattern, replacement }) => {
      if (typeof replacement === 'string') {
        corrected = corrected.replace(pattern, replacement);
      } else {
        corrected = corrected.replace(pattern, replacement);
      }
    });

    return corrected;
  }

  private capitalizeMedicalTerms(text: string): string {
    let capitalized = text;

    // Capitalize sentence beginnings
    capitalized = capitalized.replace(/(^|[.!?]\s+)([a-z])/g, (match, prefix, letter) => 
      prefix + letter.toUpperCase()
    );

    // Capitalize specific medical acronyms
    const acronyms = ['MRI', 'CT', 'ROM', 'PT', 'OT', 'HPI', 'PMH', 'PSH'];
    acronyms.forEach(acronym => {
      const regex = new RegExp(`\\b${acronym.toLowerCase()}\\b`, 'g');
      capitalized = capitalized.replace(regex, acronym);
    });

    return capitalized;
  }

  // Method for real-time confidence scoring
  calculateTranscriptionConfidence(originalText: string, enhancedText: string): number {
    const originalWords = originalText.toLowerCase().split(/\s+/);
    const enhancedWords = enhancedText.toLowerCase().split(/\s+/);
    
    let corrections = 0;
    let medicalTerms = 0;
    
    // Count medical terms and corrections
    enhancedWords.forEach((word, index) => {
      if (originalWords[index] && originalWords[index] !== word) {
        corrections++;
      }
      
      if (this.isMedicalTerm(word)) {
        medicalTerms++;
      }
    });

    // Base confidence starts high and decreases with corrections
    let confidence = 0.95 - (corrections * 0.02);
    
    // Boost confidence for medical terms
    confidence += (medicalTerms * 0.01);
    
    // Ensure confidence stays within bounds
    return Math.max(0.3, Math.min(0.99, confidence));
  }

  private isMedicalTerm(word: string): boolean {
    return this.medicalCorrections.some(correction => 
      correction.correct.toLowerCase().includes(word.toLowerCase()) ||
      word.toLowerCase().includes(correction.correct.toLowerCase())
    );
  }

  // Method to get suggestions for unclear speech
  getSuggestionsForText(text: string): string[] {
    const suggestions: string[] = [];
    const words = text.toLowerCase().split(/\s+/);
    
    words.forEach(word => {
      const medicalMatches = this.medicalCorrections.filter(correction =>
        correction.correct.toLowerCase().includes(word) ||
        word.includes(correction.correct.toLowerCase())
      );
      
      medicalMatches.forEach(match => {
        if (!suggestions.includes(match.correct)) {
          suggestions.push(match.correct);
        }
      });
    });

    return suggestions.slice(0, 5); // Return top 5 suggestions
  }
}

export const medicalTranscriptionEnhancer = new MedicalTranscriptionEnhancer();