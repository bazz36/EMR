import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { type ProcedureTemplate } from "@shared/schema";

interface SmartTemplateDetectorProps {
  transcriptionContent: string;
  availableTemplates: ProcedureTemplate[];
  onTemplateSelect: (template: ProcedureTemplate) => void;
  currentTemplate: ProcedureTemplate | null;
}

export default function SmartTemplateDetector({
  transcriptionContent,
  availableTemplates,
  onTemplateSelect,
  currentTemplate
}: SmartTemplateDetectorProps) {
  const [suggestedTemplate, setSuggestedTemplate] = useState<ProcedureTemplate | null>(null);
  const [confidence, setConfidence] = useState(0);

  const procedureKeywords: Record<string, string[]> = {
    // KNEE
    "Knee Arthroscopy": [
      "knee", "arthroscopy", "meniscus", "mcmurray", "lachman", "patella", 
      "joint line", "effusion", "cartilage", "acl", "pcl", "scope", "portal"
    ],
    "ACL Reconstruction": [
      "acl", "anterior cruciate", "reconstruction", "graft", "tunnel", "knee instability",
      "lachman", "pivot shift", "hamstring", "patellar tendon", "pivot"
    ],
    "Meniscectomy": [
      "meniscus", "meniscal tear", "meniscectomy", "bucket handle", "knee pain",
      "mcmurray", "joint line tenderness", "catching", "locking", "medial", "lateral"
    ],
    "Total Knee Arthroplasty": [
      "total knee", "tka", "knee replacement", "arthroplasty", "arthritis",
      "varus", "valgus", "prosthesis", "implant", "femoral component", "tibial"
    ],
    "Patellar Realignment": [
      "patella", "dislocation", "subluxation", "mpfl", "lateral release",
      "patellar instability", "apprehension", "tubercle", "tracking"
    ],

    // HIP
    "Total Hip Arthroplasty": [
      "total hip", "tha", "hip replacement", "arthroplasty", "acetabulum",
      "femoral head", "hip arthritis", "groin pain", "prosthesis", "stem", "cup"
    ],
    "Hip Arthroscopy": [
      "hip arthroscopy", "femoroacetabular", "fai", "impingement", "labral tear",
      "cam", "pincer", "labrum", "hip pain", "groin pain"
    ],
    "Hip Fracture ORIF": [
      "hip fracture", "femoral neck", "intertrochanteric", "orif", "garden",
      "sliding hip screw", "cannulated screws", "nail", "cephalomedullary"
    ],
    "Hip Revision Arthroplasty": [
      "revision hip", "loosening", "failed hip replacement", "osteolysis",
      "periprosthetic", "instability", "dislocation", "revision arthroplasty"
    ],

    // SHOULDER
    "Shoulder Arthroscopy": [
      "shoulder", "arthroscopy", "glenohumeral", "subacromial", "labrum",
      "biceps", "bursa", "portal", "beach chair"
    ],
    "Rotator Cuff Repair": [
      "rotator cuff", "supraspinatus", "infraspinatus", "subscapularis",
      "cuff tear", "shoulder pain", "weakness", "hawkins", "neer", "anchor"
    ],
    "Shoulder Labral Repair": [
      "labral tear", "bankart", "slap", "instability", "dislocation",
      "apprehension", "glenoid", "shoulder instability", "subluxation"
    ],
    "Total Shoulder Arthroplasty": [
      "total shoulder", "tsa", "reverse shoulder", "shoulder replacement",
      "arthroplasty", "glenoid", "humeral head", "glenohumeral arthritis"
    ],
    "Shoulder Arthrodesis": [
      "arthrodesis", "shoulder fusion", "brachial plexus", "failed arthroplasty",
      "fusion", "paralysis", "nerve injury"
    ],

    // SPINE
    "Lumbar Microdiscectomy": [
      "disc herniation", "microdiscectomy", "radiculopathy", "sciatica",
      "lumbar", "nerve root", "leg pain", "disc", "herniated"
    ],
    "Lumbar Fusion": [
      "lumbar fusion", "tlif", "plif", "alif", "posterolateral fusion",
      "spondylolisthesis", "degenerative disc", "pedicle screws", "interbody"
    ],
    "Cervical Fusion": [
      "cervical fusion", "acdf", "neck pain", "myelopathy", "cervical",
      "radiculopathy", "disc", "cord compression", "anterior cervical"
    ],
    "Laminectomy": [
      "laminectomy", "stenosis", "spinal stenosis", "claudication",
      "decompression", "lamina", "foraminotomy"
    ],
    "Vertebroplasty/Kyphoplasty": [
      "compression fracture", "vertebroplasty", "kyphoplasty", "vertebral fracture",
      "osteoporosis", "balloon", "cement", "pmma"
    ],

    // HAND & WRIST
    "Carpal Tunnel Release": [
      "carpal tunnel", "median nerve", "ctr", "numbness", "tingling",
      "hand", "thenar", "phalen", "tinel", "transverse carpal ligament"
    ],
    "Trigger Finger Release": [
      "trigger finger", "stenosing tenosynovitis", "catching", "locking",
      "a1 pulley", "finger", "thumb", "flexor"
    ],
    "ORIF Hand Fracture": [
      "hand fracture", "metacarpal", "phalanx", "finger fracture",
      "boxer fracture", "k-wire", "plate", "screw"
    ],
    "Dupuytren's Contracture Release": [
      "dupuytren", "contracture", "palmar fascia", "cord", "fasciectomy",
      "finger contracture", "ring finger", "small finger"
    ],

    // FOOT & ANKLE
    "Ankle Arthroscopy": [
      "ankle arthroscopy", "osteochondral", "ocd", "talus", "ankle impingement",
      "ankle pain", "syndesmosis", "anterior ankle"
    ],
    "Bunion Correction": [
      "bunion", "hallux valgus", "bunionectomy", "first metatarsal",
      "austin", "chevron", "scarf", "lapidus", "big toe"
    ],
    "Ankle Fracture ORIF": [
      "ankle fracture", "malleolus", "weber", "bimalleolar", "trimalleolar",
      "orif", "syndesmosis", "fibula", "tibia"
    ],
    "Achilles Tendon Repair": [
      "achilles rupture", "achilles tear", "tendon repair", "thompson test",
      "heel pain", "calf", "plantarflexion", "achilles"
    ],

    // ELBOW
    "Elbow Arthroscopy": [
      "elbow arthroscopy", "loose body", "osteophyte", "elbow stiffness",
      "radiocapitellar", "ulnohumeral", "olecranon", "coronoid"
    ],
    "Elbow Fracture ORIF": [
      "elbow fracture", "olecranon", "radial head", "distal humerus",
      "orif", "tension band", "elbow trauma"
    ],
    "Tennis/Golfer's Elbow Release": [
      "lateral epicondylitis", "medial epicondylitis", "tennis elbow",
      "golfer's elbow", "ecrb", "epicondyle", "elbow pain"
    ],

    // GENERAL
    "Fracture Closed Reduction": [
      "fracture", "closed reduction", "cast", "splint", "immobilization",
      "alignment", "displaced"
    ],
    "General Consultation": [
      "consultation", "evaluation", "assessment", "pain", "injury",
      "examination", "orthopedic", "musculoskeletal"
    ]
  };

  useEffect(() => {
    if (!transcriptionContent || transcriptionContent.length < 50) {
      setSuggestedTemplate(null);
      return;
    }

    const content = transcriptionContent.toLowerCase();
    let bestTemplate: ProcedureTemplate | null = null;
    let bestScore = 0;

    availableTemplates.forEach((template: ProcedureTemplate) => {
      const keywords = procedureKeywords[template.name as keyof typeof procedureKeywords] || [];
      if (keywords.length === 0) return;
      
      const matchCount = keywords.filter(keyword => 
        content.includes(keyword.toLowerCase())
      ).length;
      
      const score = matchCount / keywords.length;
      
      if (score > 0.3 && score > bestScore) {
        bestTemplate = template;
        bestScore = score;
      }
    });

    if (bestTemplate) {
      if (!currentTemplate || bestTemplate.id !== currentTemplate.id) {
        setSuggestedTemplate(bestTemplate);
        setConfidence(Math.round(bestScore * 100));
      } else {
        setSuggestedTemplate(null);
      }
    } else {
      setSuggestedTemplate(null);
    }
  }, [transcriptionContent, availableTemplates, currentTemplate]);

  if (!suggestedTemplate) return null;

  return (
    <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <i className="fas fa-lightbulb text-blue-600"></i>
          <span className="text-sm font-medium text-blue-900">
            Suggested Template: {suggestedTemplate.name}
          </span>
          <Badge variant="secondary" className="text-xs">
            {confidence}% match
          </Badge>
        </div>
        <div className="flex space-x-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setSuggestedTemplate(null)}
          >
            Dismiss
          </Button>
          <Button
            size="sm"
            onClick={() => {
              onTemplateSelect(suggestedTemplate);
              setSuggestedTemplate(null);
            }}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            Apply Template
          </Button>
        </div>
      </div>
      <p className="text-xs text-blue-700 mt-1">
        {suggestedTemplate.description}
      </p>
    </div>
  );
}