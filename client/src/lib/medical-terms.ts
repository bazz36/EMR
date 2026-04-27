// Comprehensive orthopedic medical terminology for enhanced transcription

export const orthopedicTerms = {
  anatomy: {
    bones: [
      'femur', 'tibia', 'fibula', 'patella', 'humerus', 'radius', 'ulna',
      'scapula', 'clavicle', 'sternum', 'ribs', 'vertebrae', 'sacrum',
      'pelvis', 'acetabulum', 'ilium', 'ischium', 'pubis', 'calcaneus',
      'talus', 'navicular', 'cuboid', 'metatarsals', 'phalanges'
    ],
    joints: [
      'knee', 'hip', 'shoulder', 'elbow', 'wrist', 'ankle', 'spine',
      'glenohumeral', 'acromioclavicular', 'sternoclavicular',
      'patellofemoral', 'tibiofemoral', 'subtalar', 'talonavicular'
    ],
    soft_tissue: [
      'meniscus', 'cartilage', 'ligament', 'tendon', 'muscle', 'fascia',
      'bursa', 'synovium', 'labrum', 'rotator cuff', 'ACL', 'PCL',
      'MCL', 'LCL', 'Achilles tendon', 'patellar tendon'
    ]
  },
  
  procedures: {
    arthroscopic: [
      'arthroscopy', 'meniscectomy', 'meniscal repair', 'ACL reconstruction',
      'rotator cuff repair', 'labral repair', 'chondroplasty',
      'synovectomy', 'loose body removal', 'microfracture'
    ],
    open_surgery: [
      'arthroplasty', 'total knee replacement', 'total hip replacement',
      'partial knee replacement', 'shoulder replacement', 'fusion',
      'osteotomy', 'fracture repair', 'internal fixation', 'external fixation'
    ],
    minimally_invasive: [
      'percutaneous', 'endoscopic', 'mini-open', 'arthroscopically assisted',
      'image-guided', 'computer-assisted', 'robotic-assisted'
    ]
  },
  
  conditions: {
    traumatic: [
      'fracture', 'dislocation', 'subluxation', 'sprain', 'strain',
      'contusion', 'laceration', 'avulsion', 'compression'
    ],
    degenerative: [
      'arthritis', 'osteoarthritis', 'rheumatoid arthritis', 'osteoporosis',
      'degenerative disc disease', 'spinal stenosis', 'spondylosis',
      'spondylolisthesis', 'chondromalacia'
    ],
    inflammatory: [
      'bursitis', 'tendinitis', 'synovitis', 'fasciitis', 'capsulitis',
      'epicondylitis', 'impingement syndrome'
    ]
  },
  
  implants_hardware: [
    'prosthesis', 'implant', 'screw', 'plate', 'rod', 'pin', 'wire',
    'nail', 'anchor', 'graft', 'cement', 'polyethylene', 'titanium',
    'cobalt chrome', 'ceramic', 'PEEK'
  ],
  
  surgical_instruments: [
    'arthroscope', 'probe', 'shaver', 'burr', 'grasper', 'scissors',
    'punch', 'rasp', 'reamer', 'drill', 'saw', 'osteotome', 'curette'
  ],
  
  imaging_diagnostics: [
    'X-ray', 'MRI', 'CT scan', 'ultrasound', 'bone scan', 'arthrogram',
    'myelogram', 'discogram', 'fluoroscopy', 'arthroscopy'
  ],
  
  measurements_grades: [
    'grade I', 'grade II', 'grade III', 'grade IV', 'millimeter', 'centimeter',
    'degree', 'flexion', 'extension', 'abduction', 'adduction',
    'internal rotation', 'external rotation', 'valgus', 'varus'
  ]
};

export const medicalAbbreviations = {
  'ACL': 'anterior cruciate ligament',
  'PCL': 'posterior cruciate ligament',
  'MCL': 'medial collateral ligament',
  'LCL': 'lateral collateral ligament',
  'ROM': 'range of motion',
  'DVT': 'deep vein thrombosis',
  'PE': 'pulmonary embolism',
  'ORIF': 'open reduction internal fixation',
  'TKA': 'total knee arthroplasty',
  'THA': 'total hip arthroplasty',
  'TSA': 'total shoulder arthroplasty',
  'MRI': 'magnetic resonance imaging',
  'CT': 'computed tomography',
  'EMG': 'electromyography',
  'NSAIDs': 'nonsteroidal anti-inflammatory drugs'
};

export const commonMisspellings = {
  'meniscus': ['miniscus', 'menicus', 'meniskus'],
  'arthroscopy': ['artroscopy', 'arthoscopy', 'arthrascopy'],
  'ligament': ['ligement', 'ligemant', 'ligamant'],
  'cartilage': ['cartlage', 'cartelage', 'cartlige'],
  'patella': ['patela', 'patellla', 'patellah'],
  'femur': ['feemer', 'femor', 'feemur'],
  'tibia': ['tibiia', 'tibea', 'tiba'],
  'fibula': ['fibulla', 'fibla', 'fibbula']
};

export function getOrthopedicSuggestions(word: string): string[] {
  const lowerWord = word.toLowerCase();
  const suggestions: string[] = [];
  
  // Check all categories for matches
  Object.values(orthopedicTerms).forEach(category => {
    if (Array.isArray(category)) {
      category.forEach(term => {
        if (term.toLowerCase().includes(lowerWord) || lowerWord.includes(term.toLowerCase())) {
          suggestions.push(term);
        }
      });
    } else {
      Object.values(category).forEach(subCategory => {
        subCategory.forEach(term => {
          if (term.toLowerCase().includes(lowerWord) || lowerWord.includes(term.toLowerCase())) {
            suggestions.push(term);
          }
        });
      });
    }
  });
  
  // Check abbreviations
  Object.entries(medicalAbbreviations).forEach(([abbrev, full]) => {
    if (abbrev.toLowerCase().includes(lowerWord) || full.toLowerCase().includes(lowerWord)) {
      suggestions.push(abbrev, full);
    }
  });
  
  return Array.from(new Set(suggestions)).slice(0, 10); // Remove duplicates and limit to 10
}

export function correctSpelling(word: string): string {
  const lowerWord = word.toLowerCase();
  
  // Check for common misspellings
  for (const [correct, variants] of Object.entries(commonMisspellings)) {
    if (variants.includes(lowerWord)) {
      return correct;
    }
  }
  
  return word; // Return original if no correction found
}
