import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Link } from "wouter";
import { 
  Mic, FileText, DollarSign, Shield, Brain, Stethoscope, 
  CheckCircle, TrendingUp, Clock, Zap, Target, Award,
  ArrowRight, Play, Sparkles, Activity, User, Loader2
} from "lucide-react";

// Patient Scenarios Data
const SCENARIOS = [
  {
    id: "acute-injury",
    name: "Acute ACL Tear",
    patient: "Sarah M., 24yo, Soccer Player",
    description: "Young athlete with acute knee injury during game",
    color: "from-red-500 to-orange-500",
    transcription: "Patient is a 24-year-old female collegiate soccer player who presents with acute onset right knee pain and swelling. The injury occurred during yesterday's game when she planted her right foot and attempted to pivot. She heard a pop and immediately fell to the ground with severe pain. Unable to continue playing. Currently has significant swelling and feels knee is unstable. Pain is 9 out of 10.",
    soapNote: {
      subjective: "24-year-old female collegiate soccer player presents with acute onset right knee pain following non-contact pivoting injury during game yesterday. Reports hearing audible 'pop' at time of injury with immediate severe pain and inability to bear weight. Currently experiencing significant swelling, instability sensation, and pain rated 9/10. Denies prior knee injuries.",
      objective: "Physical Examination - Right Knee:\n• Inspection: Significant effusion, no visible deformity\n• ROM: Flexion limited to 90° (pain), Extension -10° (locked)\n• Palpation: Joint line tenderness present medially and laterally\n• Lachman Test: POSITIVE with no endpoint (Grade 3)\n• Anterior Drawer: POSITIVE\n• Pivot Shift: Not performed due to acute injury\n• McMurray Test: Unable to perform (pain/swelling)\n• Varus/Valgus Stress: Stable at 0° and 30°",
      assessment: "1. Complete ACL tear, right knee (M23.519)\n2. Probable medial meniscus tear (M23.201)\n3. Acute hemarthrosis (M25.061)\n\nClinical Reasoning: Mechanism of injury (non-contact pivot), audible pop, positive Lachman with no endpoint, and anterior drawer are classic for ACL tear. Associated meniscal injury common in acute ACL tears.",
      plan: "1. MRI right knee ordered - urgent (within 48hrs)\n2. Crutches, NWB right lower extremity\n3. Ice 20min q2-3hrs, compression wrap, elevate\n4. Ketorolac 10mg TID x 5 days for pain\n5. Referral to orthopedic surgery for ACL reconstruction\n6. Work restriction: No sports/physical activity\n7. Follow-up: 3 days with MRI results"
    },
    physicalExam: {
      detected: "Knee Examination - Acute Injury Protocol",
      findings: [
        { test: "Inspection", status: "documented", finding: "Significant effusion present", severity: "abnormal" },
        { test: "Range of Motion", status: "documented", finding: "Flexion 0-90° (limited)", severity: "abnormal" },
        { test: "Lachman Test", status: "documented", finding: "Positive - Grade 3", severity: "critical" },
        { test: "Anterior Drawer", status: "documented", finding: "Positive", severity: "critical" },
        { test: "McMurray Test", status: "unable", finding: "Unable to perform (acute pain)", severity: "pending" },
        { test: "Varus/Valgus Stress", status: "documented", finding: "Stable", severity: "normal" }
      ],
      completeness: 92,
      redFlags: ["No endpoint on Lachman test suggests complete ligament rupture", "Significant effusion within 24hrs indicates hemarthrosis"]
    },
    clinicalSupport: {
      diagnosis: "Complete ACL Tear with probable medial meniscus injury",
      confidence: 95,
      considerations: [
        { diagnosis: "Complete ACL rupture", probability: 95, reasoning: "Classic mechanism, positive Lachman Grade 3, anterior drawer positive" },
        { diagnosis: "Medial meniscus tear", probability: 75, reasoning: "Joint line tenderness, common associated injury with ACL tears" },
        { diagnosis: "MCL sprain", probability: 30, reasoning: "Varus/valgus stress stable makes this less likely" }
      ],
      redFlags: [
        { flag: "Neurovascular compromise", status: "Negative - distal pulses intact, sensation normal" },
        { flag: "Fracture", status: "Low risk - no bony tenderness, awaiting MRI" }
      ]
    },
    coding: {
      cpt: [
        { code: "99204", description: "Office visit, new patient, moderate complexity", confidence: 95, modifier: "" },
        { code: "20610", description: "Arthrocentesis, major joint (knee effusion)", confidence: 85, modifier: "RT" }
      ],
      icd10: [
        { code: "M23.519", description: "Complete ACL tear, unspecified knee", confidence: 95 },
        { code: "M23.201", description: "Derangement of medial meniscus, right knee", confidence: 75 },
        { code: "M25.061", description: "Hemarthrosis, right knee", confidence: 90 }
      ]
    },
    rfa: {
      procedure: "Arthroscopic ACL reconstruction with meniscal repair",
      approvalScore: 92,
      likelihood: "Very High",
      metrics: [
        { name: "Medical Necessity", score: 95, status: "excellent" },
        { name: "Documentation Completeness", score: 92, status: "strong" },
        { name: "MTUS Compliance", score: 89, status: "good" }
      ],
      risks: [
        { severity: "low", issue: "MRI not yet completed", recommendation: "Submit RFA after MRI confirms diagnosis" }
      ],
      strengths: [
        "Clear traumatic mechanism documented",
        "Physical exam findings definitive for ACL tear",
        "Functional limitations well documented",
        "Conservative treatment not appropriate for complete ACL tear in young athlete"
      ]
    },
    billing: {
      current: "$465",
      optimized: "$625",
      increase: "$160",
      breakdown: [
        { item: "Office Visit (99204)", current: 315, optimized: 315, notes: "Appropriate level" },
        { item: "Arthrocentesis (20610-RT)", current: 150, optimized: 150, notes: "Documented and performed" },
        { item: "Missing: Extended HPI documentation", current: 0, optimized: 85, notes: "Document 4+ HPI elements to support 99205" },
        { item: "Missing: Modifier -25 opportunity", current: 0, optimized: 75, notes: "Separate E&M from procedure with -25 modifier" }
      ],
      suggestions: [
        { action: "Upgrade to 99205 - Document timing, severity, modifying factors, associated symptoms for extended HPI", impact: "+$85", priority: "High" },
        { action: "Add modifier -25 to E&M code (separately identifiable from arthrocentesis)", impact: "+$75", priority: "High" },
        { action: "Document medical decision making complexity (multiple diagnoses, prescription management)", impact: "Supports higher level", priority: "Medium" }
      ]
    }
  },
  {
    id: "chronic-pain",
    name: "Chronic Knee OA",
    patient: "Robert K., 58yo, Construction Worker",
    description: "Worker with chronic knee pain, conservative treatment",
    color: "from-amber-500 to-yellow-600",
    transcription: "Patient is a 58-year-old male construction worker with chronic bilateral knee pain, worse on the right, progressively worsening over the past 3 years. Pain is 6 out of 10 at rest, 8 out of 10 with activity. Reports morning stiffness lasting about 30 minutes. Has tried over-the-counter NSAIDs with minimal relief. Pain limits ability to climb ladders and kneel. Previous X-rays from 2 years ago showed early degenerative changes.",
    soapNote: {
      subjective: "58-year-old male construction worker presents with chronic progressive bilateral knee pain (R>L) over 3 years. Reports pain 6/10 at rest, 8/10 with activity. Morning stiffness ~30 minutes. OTC NSAIDs provide minimal relief. Functional limitations include difficulty climbing ladders, kneeling, prolonged standing. Denies trauma, locking, or giving way. Work involves heavy physical labor.",
      objective: "Physical Examination - Bilateral Knees (R>L):\n• Inspection: Mild effusion R knee, no erythema\n• ROM: Right 0-115° (crepitus), Left 0-125°\n• Palpation: Medial/lateral joint line tenderness bilaterally\n• McMurray Test: Negative bilaterally\n• Lachman Test: Stable bilaterally\n• Varus Stress: Mild laxity noted\n• Gait: Antalgic on right\n\nX-ray Right Knee (2-view): Moderate joint space narrowing medial compartment, subchondral sclerosis, small osteophytes. Kellgren-Lawrence Grade 3.",
      assessment: "1. Osteoarthritis, right knee, moderate (M17.11)\n2. Osteoarthritis, left knee, mild (M17.12)\n3. Chronic pain syndrome (G89.29)\n\nClinical Reasoning: Progressive symptoms, exam findings of crepitus and joint line tenderness, radiographic evidence of moderate OA. Conservative treatment trial appropriate per MTUS guidelines before surgical intervention.",
      plan: "1. Physical therapy - 8 weeks, focus on quad strengthening\n2. Intra-articular cortisone injection, right knee today\n3. Prescription: Meloxicam 15mg daily, Tylenol 1000mg TID PRN\n4. Unloader brace trial for right knee\n5. Weight loss counseling (BMI 31)\n6. Work modification: Limit ladder climbing, provide kneeling pads\n7. Follow-up: 6 weeks post-PT to assess response\n8. If failed conservative treatment x 12 weeks, consider viscosupplementation or surgical consultation"
    },
    physicalExam: {
      detected: "Knee Examination - Degenerative",
      findings: [
        { test: "Inspection", status: "documented", finding: "Mild effusion right knee", severity: "mild-abnormal" },
        { test: "Range of Motion", status: "documented", finding: "Right 0-115° with crepitus", severity: "abnormal" },
        { test: "McMurray Test", status: "documented", finding: "Negative", severity: "normal" },
        { test: "Lachman Test", status: "documented", finding: "Stable", severity: "normal" },
        { test: "Varus Stress", status: "documented", finding: "Mild laxity", severity: "mild-abnormal" },
        { test: "Gait Assessment", status: "documented", finding: "Antalgic on right", severity: "abnormal" }
      ],
      completeness: 88,
      redFlags: []
    },
    clinicalSupport: {
      diagnosis: "Moderate Osteoarthritis with conservative treatment indicated",
      confidence: 92,
      considerations: [
        { diagnosis: "Primary osteoarthritis, right knee", probability: 95, reasoning: "Radiographic confirmation, clinical exam consistent, age-appropriate" },
        { diagnosis: "Meniscal degeneration", probability: 60, reasoning: "Common in OA, but McMurray negative makes acute tear unlikely" },
        { diagnosis: "Inflammatory arthritis", probability: 10, reasoning: "No systemic symptoms, no significant effusion or warmth" }
      ],
      redFlags: [
        { flag: "Septic arthritis", status: "Negative - no fever, no warmth, chronic presentation" },
        { flag: "Tumor/metastatic disease", status: "Low risk - age-appropriate changes on X-ray" }
      ]
    },
    coding: {
      cpt: [
        { code: "99213", description: "Office visit, established patient, low-moderate complexity", confidence: 90, modifier: "25" },
        { code: "20610", description: "Arthrocentesis/injection, major joint", confidence: 95, modifier: "RT" },
        { code: "73560", description: "X-ray knee, 2 views", confidence: 100, modifier: "" }
      ],
      icd10: [
        { code: "M17.11", description: "Unilateral primary osteoarthritis, right knee", confidence: 95 },
        { code: "M17.12", description: "Unilateral primary osteoarthritis, left knee", confidence: 90 },
        { code: "G89.29", description: "Other chronic pain", confidence: 85 }
      ]
    },
    rfa: {
      procedure: "Conservative treatment (PT, injections) - Pre-authorization for potential TKA if failed",
      approvalScore: 78,
      likelihood: "Moderate-High",
      metrics: [
        { name: "Medical Necessity", score: 85, status: "good" },
        { name: "Documentation Completeness", score: 75, status: "adequate" },
        { name: "MTUS Compliance", score: 72, status: "adequate" }
      ],
      risks: [
        { severity: "medium", issue: "Conservative treatment timeline not fully documented", recommendation: "Specify exact duration of prior OTC NSAID trial and outcomes" },
        { severity: "medium", issue: "Functional capacity evaluation not documented", recommendation: "Add specific work limitations and ADL impacts with concrete examples" }
      ],
      strengths: [
        "Radiographic evidence documented",
        "Following MTUS guidelines for stepwise conservative care",
        "Work-related functional limitations documented"
      ]
    },
    billing: {
      current: "$385",
      optimized: "$520",
      increase: "$135",
      breakdown: [
        { item: "Office Visit (99213)", current: 140, optimized: 195, notes: "Upgrade to 99214 possible" },
        { item: "Injection (20610-RT)", current: 145, optimized: 145, notes: "Appropriate" },
        { item: "X-ray (73560)", current: 100, optimized: 100, notes: "Appropriate" },
        { item: "Missing: Bilateral modifier documentation", current: 0, optimized: 80, notes: "Document bilateral knee exam for bilateral coding" }
      ],
      suggestions: [
        { action: "Upgrade to 99214 - Document detailed HPI (location, duration, severity, timing, modifying factors), ROS (MSK + 1 other system), and moderate MDM", impact: "+$55", priority: "High" },
        { action: "Consider bilateral injection coding if clinically indicated and documented", impact: "+$80", priority: "Medium" },
        { action: "Ensure modifier -25 documented (E&M separate from procedure)", impact: "Prevents denial", priority: "High" }
      ]
    }
  },
  {
    id: "postop-followup",
    name: "Post-Op Rotator Cuff",
    patient: "Linda T., 62yo, Post-Operative Day 14",
    description: "Recovery from rotator cuff repair, routine follow-up",
    color: "from-green-500 to-emerald-600",
    transcription: "Patient is a 62-year-old female, post-operative day 14 following arthroscopic rotator cuff repair of the right shoulder. Surgical procedure performed 2 weeks ago for full-thickness supraspinatus tear. Currently in sling immobilizer. Reports pain well-controlled with Norco, rating 3 out of 10. Incision sites healing well, no signs of infection. Completed first physical therapy session yesterday focusing on passive range of motion. Sleeping in recliner chair. No numbness or tingling in hand.",
    soapNote: {
      subjective: "62-year-old female, POD#14 following arthroscopic rotator cuff repair (full-thickness supraspinatus tear). Pain well-controlled 3/10 on Norco. Incisions healing without drainage or erythema. Completed first PT session with passive ROM exercises. Compliance with sling immobilizer excellent. Sleeping in recliner. Denies numbness, tingling, or neurovascular symptoms.",
      objective: "Physical Examination - Right Shoulder:\n• Surgical Sites: Three portal sites clean, dry, intact. No erythema, drainage, or warmth\n• Inspection: Mild atrophy noted (expected), in sling immobilizer\n• Active ROM: Deferred (post-op protocol)\n• Passive ROM: Forward flexion 85°, external rotation 15° (appropriate for POD#14)\n• Neurovascular: Radial pulse 2+, sensation intact C5-T1 distributions, hand motor 5/5\n• Wound healing: Sutures/steri-strips intact, no complications",
      assessment: "1. Status post arthroscopic rotator cuff repair, right shoulder - healing well (Z98.89)\n2. Full-thickness rotator cuff tear, repaired (M75.11)\n3. Post-operative pain, controlled (G89.18)\n\nClinical Reasoning: Patient progressing appropriately post-operatively. No signs of infection or complications. ROM improving within expected parameters for 2-week post-op. Pain management adequate.",
      plan: "1. Continue sling immobilizer x 4 more weeks (total 6 weeks)\n2. Physical therapy - passive ROM only, 2x/week x 4 weeks\n3. Medications: Continue Norco 5mg q6h PRN, wean as tolerated\n4. Activity: No lifting, pushing, pulling with R arm\n5. May remove sling for showering only\n6. Suture removal not needed (absorbable)\n7. Return to work: Light duty only, no overhead activities x 12 weeks\n8. Follow-up: 4 weeks (POD#6wks) for ROM assessment and progress to active assisted ROM phase"
    },
    physicalExam: {
      detected: "Shoulder Examination - Post-Operative",
      findings: [
        { test: "Surgical Site Inspection", status: "documented", finding: "Clean, dry, intact - no complications", severity: "normal" },
        { test: "Passive ROM - Forward Flexion", status: "documented", finding: "85° (appropriate for POD#14)", severity: "normal" },
        { test: "Passive ROM - External Rotation", status: "documented", finding: "15° (appropriate for POD#14)", severity: "normal" },
        { test: "Neurovascular Assessment", status: "documented", finding: "Intact pulses, sensation, motor", severity: "normal" },
        { test: "Active ROM", status: "deferred", finding: "Deferred per post-op protocol", severity: "pending" },
        { test: "Strength Testing", status: "deferred", finding: "Not performed (too early)", severity: "pending" }
      ],
      completeness: 95,
      redFlags: []
    },
    clinicalSupport: {
      diagnosis: "Routine post-operative recovery, no complications",
      confidence: 98,
      considerations: [
        { diagnosis: "Normal post-op healing", probability: 98, reasoning: "Wounds healing well, ROM appropriate, pain controlled, no red flags" },
        { diagnosis: "Surgical site infection", probability: 2, reasoning: "No fever, erythema, drainage, or warmth - very unlikely" },
        { diagnosis: "Neurovascular injury", probability: 1, reasoning: "Neuro exam normal, pulses intact" }
      ],
      redFlags: [
        { flag: "Infection", status: "Negative - no fever, no wound complications" },
        { flag: "Neurovascular compromise", status: "Negative - all parameters normal" },
        { flag: "Re-tear", status: "Low risk at this stage - will monitor ROM progression" }
      ]
    },
    coding: {
      cpt: [
        { code: "99213", description: "Office visit, established patient, post-operative", confidence: 95, modifier: "" },
        { code: "97110", description: "Therapeutic exercises (if performed in office)", confidence: 60, modifier: "" }
      ],
      icd10: [
        { code: "Z98.89", description: "Other specified postprocedural states", confidence: 95 },
        { code: "M75.11", description: "Complete rotator cuff tear, right shoulder", confidence: 90 },
        { code: "G89.18", description: "Other acute postprocedural pain", confidence: 85 }
      ]
    },
    rfa: {
      procedure: "Continued Physical Therapy post rotator cuff repair",
      approvalScore: 95,
      likelihood: "Very High",
      metrics: [
        { name: "Medical Necessity", score: 98, status: "excellent" },
        { name: "Documentation Completeness", score: 94, status: "strong" },
        { name: "MTUS Compliance", score: 93, status: "strong" }
      ],
      risks: [],
      strengths: [
        "Post-operative care clearly indicated",
        "Surgical documentation referenced",
        "ROM measurements documented showing need for continued PT",
        "No complications documented",
        "Treatment plan aligns with standard post-op protocol"
      ]
    },
    billing: {
      current: "$140",
      optimized: "$210",
      increase: "$70",
      breakdown: [
        { item: "Post-Op Visit (99213)", current: 140, optimized: 195, notes: "Upgrade to 99214 possible" },
        { item: "Missing: In-office PT documentation", current: 0, optimized: 65, notes: "If passive ROM performed in office, code 97110" }
      ],
      suggestions: [
        { action: "Upgrade to 99214 - Document detailed wound assessment, comprehensive ROM measurements, review of PT progress, medication management", impact: "+$55", priority: "High" },
        { action: "Code for in-office therapeutic procedures if passive ROM instruction performed during visit (97110)", impact: "+$65", priority: "Medium" },
        { action: "Ensure surgical CPT code referenced for proper global period calculation", impact: "Prevents denial", priority: "High" }
      ]
    }
  }
];

function Demo() {
  const [activeScenario, setActiveScenario] = useState(SCENARIOS[0]);
  const [activeFeature, setActiveFeature] = useState<string>("ai-scribe");
  const [isTyping, setIsTyping] = useState(false);
  const [displayedText, setDisplayedText] = useState("");
  const [aiProgress, setAiProgress] = useState<string[]>([]);
  const demoContentRef = useRef<HTMLDivElement>(null);
  
  // Interactive controls state
  const [painLevel, setPainLevel] = useState(8);
  const [docQuality, setDocQuality] = useState(85);
  const [examFindings, setExamFindings] = useState({
    effusion: true,
    tenderness: true,
    rom_limited: true,
    instability: true
  });

  // Typing animation effect
  useEffect(() => {
    if (isTyping && activeFeature === "ai-scribe") {
      const text = activeScenario.transcription;
      let index = 0;
      setDisplayedText("");
      setAiProgress(["Starting AI transcription..."]);
      
      const typingInterval = setInterval(() => {
        if (index < text.length) {
          setDisplayedText(text.substring(0, index + 1));
          index++;
          
          // Add AI progress notifications at key points
          if (index === Math.floor(text.length * 0.3)) {
            setAiProgress(prev => [...prev, "Detecting medical terminology..."]);
          }
          if (index === Math.floor(text.length * 0.6)) {
            setAiProgress(prev => [...prev, "Analyzing clinical context..."]);
          }
          if (index === text.length - 1) {
            setAiProgress(prev => [...prev, "Transcription complete ✓"]);
            setIsTyping(false);
          }
        }
      }, 30);
      
      return () => clearInterval(typingInterval);
    }
  }, [isTyping, activeFeature, activeScenario]);

  // Calculate dynamic values based on interactive controls
  const getDynamicBilling = () => {
    const baseIncrease = parseInt(activeScenario.billing.increase.replace(/[$,]/g, ''));
    const qualityMultiplier = docQuality / 85; // 85 is baseline
    const dynamicIncrease = Math.round(baseIncrease * qualityMultiplier);
    const newOptimized = parseInt(activeScenario.billing.current.replace(/[$,]/g, '')) + dynamicIncrease;
    return {
      increase: `$${dynamicIncrease}`,
      optimized: `$${newOptimized}`
    };
  };

  const getDynamicRFAScore = () => {
    const baseScore = activeScenario.rfa.approvalScore;
    const qualityBonus = Math.round((docQuality - 85) / 3); // +/- 5 points per 15% quality change
    return Math.max(0, Math.min(100, baseScore + qualityBonus));
  };

  const features = [
    {
      id: "ai-scribe",
      icon: <Mic className="h-8 w-8" />,
      title: "AI Medical Scribe",
      subtitle: "Real-time transcription with medical intelligence",
      color: activeScenario.color,
    },
    {
      id: "soap-generation",
      icon: <FileText className="h-8 w-8" />,
      title: "Comprehensive SOAP Notes",
      subtitle: "Doctor-grade clinical documentation",
      color: activeScenario.color,
    },
    {
      id: "physical-exam",
      icon: <Stethoscope className="h-8 w-8" />,
      title: "Smart Physical Exam",
      subtitle: "AI-powered exam recognition",
      color: activeScenario.color,
    },
    {
      id: "clinical-support",
      icon: <Brain className="h-8 w-8" />,
      title: "Clinical Decision Support",
      subtitle: "AI diagnostic assistance",
      color: activeScenario.color,
    },
    {
      id: "medical-coding",
      icon: <Activity className="h-8 w-8" />,
      title: "Medical Coding AI",
      subtitle: "Automatic CPT & ICD-10 codes",
      color: activeScenario.color,
    },
    {
      id: "rfa-approval",
      icon: <Shield className="h-8 w-8" />,
      title: "RFA Approval Analyzer",
      subtitle: "Pre-submission review",
      color: activeScenario.color,
    },
    {
      id: "billing-optimization",
      icon: <DollarSign className="h-8 w-8" />,
      title: "Billing Optimization",
      subtitle: "Maximize compliant revenue",
      color: activeScenario.color,
    }
  ];

  const stats = [
    { label: "Time Saved Per Visit", value: "15 min", icon: <Clock className="h-5 w-5" /> },
    { label: "Documentation Accuracy", value: "95%+", icon: <CheckCircle className="h-5 w-5" /> },
    { label: "Revenue Increase", value: getDynamicBilling().increase + "/visit", icon: <TrendingUp className="h-5 w-5" /> },
    { label: "RFA Approval Rate", value: getDynamicRFAScore() + "%", icon: <Target className="h-5 w-5" /> }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Hero Section */}
      <div className="relative overflow-hidden bg-gradient-to-r from-indigo-600 via-purple-600 to-violet-600 text-white">
        <div className="absolute inset-0 bg-black/10"></div>
        <div className="relative max-w-7xl mx-auto px-6 py-20">
          <div className="text-center">
            <Badge className="mb-4 bg-white/20 text-white border-white/30 px-4 py-1.5">
              <Sparkles className="h-4 w-4 mr-2" />
              Live Interactive Demo
            </Badge>
            <h1 className="text-5xl md:text-6xl font-bold mb-6 bg-clip-text text-transparent bg-gradient-to-r from-white to-blue-100">
              OrthoPal AI Pro
            </h1>
            <p className="text-xl md:text-2xl mb-8 text-blue-100 max-w-3xl mx-auto">
              Experience the most advanced AI-powered medical transcription platform
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <Link href="/signup">
                <Button size="lg" className="bg-white text-indigo-600 hover:bg-blue-50 px-8 py-6 text-lg">
                  <Play className="h-5 w-5 mr-2" />
                  Start Free Trial
                </Button>
              </Link>
              <Link href="/login">
                <Button size="lg" variant="outline" className="border-white text-white hover:bg-white/10 px-8 py-6 text-lg">
                  Sign In
                  <ArrowRight className="h-5 w-5 ml-2" />
                </Button>
              </Link>
              <Link href="/features">
                <Button size="lg" variant="ghost" className="text-white hover:bg-white/10 px-8 py-6 text-lg">
                  View All Features
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {stats.map((stat, index) => (
              <div key={index} className="text-center">
                <div className="flex items-center justify-center mb-2 text-indigo-600">
                  {stat.icon}
                </div>
                <div className="text-3xl font-bold text-gray-900 mb-1">{stat.value}</div>
                <div className="text-sm text-gray-600">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Patient Scenario Selector */}
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-2">Choose a Patient Scenario</h2>
          <p className="text-lg text-gray-600">See how OrthoPal AI Pro handles different clinical situations</p>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {SCENARIOS.map((scenario) => (
            <Card
              key={scenario.id}
              className={`cursor-pointer transition-all duration-300 hover:shadow-xl ${
                activeScenario.id === scenario.id
                  ? 'ring-4 ring-indigo-500 shadow-2xl scale-105'
                  : 'hover:scale-102'
              }`}
              onClick={() => {
                setActiveScenario(scenario);
                setIsTyping(false);
                setDisplayedText("");
                setAiProgress([]);
              }}
            >
              <CardHeader className={`bg-gradient-to-r ${scenario.color} text-white rounded-t-lg`}>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl font-bold">{scenario.name}</CardTitle>
                    <p className="text-sm text-white/90 mt-1">{scenario.patient}</p>
                  </div>
                  <User className="h-10 w-10" />
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                <p className="text-sm text-gray-600">{scenario.description}</p>
                {activeScenario.id === scenario.id && (
                  <Badge className="mt-3 bg-indigo-100 text-indigo-700">
                    <CheckCircle className="h-3 w-3 mr-1" />
                    Active Scenario
                  </Badge>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Interactive Controls Panel */}
        <Card className="mb-12 bg-gradient-to-br from-violet-50 to-indigo-50 border-2 border-indigo-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-indigo-600" />
              Interactive Controls - Adjust & See Real-Time Changes
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <Label className="text-base font-semibold">Pain Level: {painLevel}/10</Label>
                <Slider
                  value={[painLevel]}
                  onValueChange={(value) => setPainLevel(value[0])}
                  min={1}
                  max={10}
                  step={1}
                  className="w-full"
                />
                <p className="text-sm text-gray-600">Affects coding severity and billing recommendations</p>
              </div>
              
              <div className="space-y-3">
                <Label className="text-base font-semibold">Documentation Quality: {docQuality}%</Label>
                <Slider
                  value={[docQuality]}
                  onValueChange={(value) => setDocQuality(value[0])}
                  min={60}
                  max={100}
                  step={5}
                  className="w-full"
                />
                <p className="text-sm text-gray-600">Impacts RFA approval score and billing optimization</p>
              </div>
            </div>

            <div className="bg-white p-4 rounded-lg">
              <Label className="text-base font-semibold mb-3 block">Physical Exam Findings (Toggle On/Off)</Label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="flex items-center space-x-2">
                  <Switch
                    id="effusion"
                    checked={examFindings.effusion}
                    onCheckedChange={(checked) => setExamFindings({...examFindings, effusion: checked})}
                  />
                  <Label htmlFor="effusion" className="cursor-pointer">Effusion</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="tenderness"
                    checked={examFindings.tenderness}
                    onCheckedChange={(checked) => setExamFindings({...examFindings, tenderness: checked})}
                  />
                  <Label htmlFor="tenderness" className="cursor-pointer">Tenderness</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="rom_limited"
                    checked={examFindings.rom_limited}
                    onCheckedChange={(checked) => setExamFindings({...examFindings, rom_limited: checked})}
                  />
                  <Label htmlFor="rom_limited" className="cursor-pointer">ROM Limited</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="instability"
                    checked={examFindings.instability}
                    onCheckedChange={(checked) => setExamFindings({...examFindings, instability: checked})}
                  />
                  <Label htmlFor="instability" className="cursor-pointer">Instability</Label>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Feature Showcase */}
        <div className="mb-12">
          <div className="text-center mb-8">
            <h2 className="text-4xl font-bold text-gray-900 mb-4">
              Powerful Features, Seamlessly Integrated
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Explore how OrthoPal AI Pro transforms your clinical workflow
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            {features.map((feature) => (
              <Card
                key={feature.id}
                className={`cursor-pointer transition-all duration-300 hover:shadow-lg ${
                  activeFeature === feature.id ? 'ring-2 ring-indigo-500 shadow-xl' : ''
                }`}
                onClick={() => {
                  setActiveFeature(feature.id);
                  setIsTyping(false);
                  // Smooth scroll to demo content
                  setTimeout(() => {
                    demoContentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                  }, 100);
                }}
              >
                <CardHeader className={`bg-gradient-to-r ${feature.color} text-white rounded-t-lg`}>
                  <div className="flex items-center gap-3">
                    {feature.icon}
                    <div>
                      <CardTitle className="text-lg">{feature.title}</CardTitle>
                      <p className="text-sm text-white/90">{feature.subtitle}</p>
                    </div>
                  </div>
                </CardHeader>
              </Card>
            ))}
          </div>

          {/* Feature Demo Display */}
          <div ref={demoContentRef} className="scroll-mt-6">
            <div className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white p-4 rounded-t-lg mb-0">
              <h3 className="text-xl font-bold flex items-center gap-2">
                {features.find(f => f.id === activeFeature)?.icon}
                {features.find(f => f.id === activeFeature)?.title} - Interactive Demo
              </h3>
            </div>
            <Card className="border-2 border-indigo-200 rounded-t-none shadow-2xl">
              <CardContent className="p-8">
              
              {/* AI Scribe */}
              {activeFeature === "ai-scribe" && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-2xl font-bold text-gray-900">Live Transcription Demo</h3>
                    <Button
                      onClick={() => setIsTyping(true)}
                      disabled={isTyping}
                      className="bg-gradient-to-r from-indigo-600 to-violet-600"
                    >
                      {isTyping ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Transcribing...
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4 mr-2" />
                          Start Transcription
                        </>
                      )}
                    </Button>
                  </div>

                  {/* AI Progress Timeline */}
                  {aiProgress.length > 0 && (
                    <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-200">
                      <h4 className="font-semibold text-indigo-900 mb-2 flex items-center gap-2">
                        <Brain className="h-4 w-4" />
                        AI Processing Timeline
                      </h4>
                      <div className="space-y-1">
                        {aiProgress.map((step, index) => (
                          <div key={index} className="flex items-center gap-2 text-sm text-indigo-700">
                            <CheckCircle className="h-3 w-3 text-green-600" />
                            {step}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="bg-gray-50 p-6 rounded-lg border-2 border-gray-200 min-h-[200px] font-mono text-sm">
                    {displayedText || (
                      <p className="text-gray-400 italic">Click "Start Transcription" to see live typing animation...</p>
                    )}
                    {isTyping && <span className="animate-pulse">|</span>}
                  </div>
                </div>
              )}

              {/* SOAP Notes */}
              {activeFeature === "soap-generation" && (
                <div className="space-y-6">
                  <h3 className="text-2xl font-bold text-gray-900">AI-Generated SOAP Note</h3>
                  <Tabs defaultValue="subjective" className="w-full">
                    <TabsList className="grid w-full grid-cols-4">
                      <TabsTrigger value="subjective">Subjective</TabsTrigger>
                      <TabsTrigger value="objective">Objective</TabsTrigger>
                      <TabsTrigger value="assessment">Assessment</TabsTrigger>
                      <TabsTrigger value="plan">Plan</TabsTrigger>
                    </TabsList>
                    <TabsContent value="subjective" className="space-y-3">
                      <Badge className="bg-blue-100 text-blue-700">Patient History</Badge>
                      <div className="bg-blue-50 p-6 rounded-lg border border-blue-200 whitespace-pre-line">
                        {activeScenario.soapNote.subjective}
                      </div>
                    </TabsContent>
                    <TabsContent value="objective" className="space-y-3">
                      <Badge className="bg-green-100 text-green-700">Physical Examination</Badge>
                      <div className="bg-green-50 p-6 rounded-lg border border-green-200 whitespace-pre-line font-mono text-sm">
                        {activeScenario.soapNote.objective}
                      </div>
                    </TabsContent>
                    <TabsContent value="assessment" className="space-y-3">
                      <Badge className="bg-purple-100 text-purple-700">Clinical Diagnosis</Badge>
                      <div className="bg-purple-50 p-6 rounded-lg border border-purple-200 whitespace-pre-line">
                        {activeScenario.soapNote.assessment}
                      </div>
                    </TabsContent>
                    <TabsContent value="plan" className="space-y-3">
                      <Badge className="bg-orange-100 text-orange-700">Treatment Plan</Badge>
                      <div className="bg-orange-50 p-6 rounded-lg border border-orange-200 whitespace-pre-line">
                        {activeScenario.soapNote.plan}
                      </div>
                    </TabsContent>
                  </Tabs>
                </div>
              )}

              {/* Physical Exam */}
              {activeFeature === "physical-exam" && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-2xl font-bold text-gray-900">AI Physical Exam Analysis</h3>
                    <Badge className="bg-purple-600 text-white text-lg px-4 py-2">
                      {activeScenario.physicalExam.completeness}% Complete
                    </Badge>
                  </div>
                  <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
                    <p className="font-semibold text-purple-900">Detected: {activeScenario.physicalExam.detected}</p>
                  </div>
                  <div className="space-y-3">
                    {activeScenario.physicalExam.findings.map((finding, index) => (
                      <Card key={index} className={`border-l-4 ${
                        finding.severity === 'critical' ? 'border-l-red-500 bg-red-50' :
                        finding.severity === 'abnormal' ? 'border-l-orange-500 bg-orange-50' :
                        finding.severity === 'mild-abnormal' ? 'border-l-yellow-500 bg-yellow-50' :
                        finding.severity === 'pending' ? 'border-l-gray-400 bg-gray-50' :
                        'border-l-green-500 bg-green-50'
                      }`}>
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-semibold text-gray-900">{finding.test}</p>
                              <p className="text-sm text-gray-600">{finding.finding}</p>
                            </div>
                            <Badge className={
                              finding.status === 'documented' ? 'bg-green-600' :
                              finding.status === 'inferred' ? 'bg-blue-600' :
                              finding.status === 'unable' ? 'bg-gray-600' :
                              'bg-yellow-600'
                            }>
                              {finding.status}
                            </Badge>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                  {activeScenario.physicalExam.redFlags && activeScenario.physicalExam.redFlags.length > 0 && (
                    <div className="bg-red-50 p-4 rounded-lg border-2 border-red-300">
                      <h4 className="font-semibold text-red-900 mb-2">⚠️ Clinical Red Flags</h4>
                      {activeScenario.physicalExam.redFlags.map((flag, index) => (
                        <p key={index} className="text-sm text-red-700">• {flag}</p>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Clinical Decision Support */}
              {activeFeature === "clinical-support" && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-2xl font-bold text-gray-900">AI Clinical Decision Support</h3>
                    <Badge className="bg-indigo-600 text-white text-lg px-4 py-2">
                      {activeScenario.clinicalSupport.confidence}% Confidence
                    </Badge>
                  </div>
                  <div className="bg-indigo-50 p-6 rounded-lg border-2 border-indigo-200">
                    <h4 className="font-bold text-indigo-900 text-xl mb-2">Primary Diagnosis</h4>
                    <p className="text-indigo-700 text-lg">{activeScenario.clinicalSupport.diagnosis}</p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-3 text-lg">Differential Diagnoses</h4>
                    <div className="space-y-3">
                      {activeScenario.clinicalSupport.considerations.map((consideration, index) => (
                        <Card key={index} className="bg-gradient-to-r from-blue-50 to-indigo-50">
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between mb-2">
                              <p className="font-semibold text-gray-900">{consideration.diagnosis}</p>
                              <Badge className={
                                consideration.probability >= 90 ? 'bg-green-600' :
                                consideration.probability >= 70 ? 'bg-blue-600' :
                                consideration.probability >= 50 ? 'bg-yellow-600' :
                                'bg-gray-600'
                              }>
                                {consideration.probability}% probability
                              </Badge>
                            </div>
                            <p className="text-sm text-gray-600">{consideration.reasoning}</p>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                  <div className="bg-yellow-50 p-4 rounded-lg border-2 border-yellow-300">
                    <h4 className="font-semibold text-yellow-900 mb-3">🔍 Red Flag Assessment</h4>
                    {activeScenario.clinicalSupport.redFlags.map((flag, index) => (
                      <div key={index} className="mb-2">
                        <p className="font-medium text-yellow-900">{flag.flag}</p>
                        <p className="text-sm text-yellow-700">{flag.status}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Medical Coding */}
              {activeFeature === "medical-coding" && (
                <div className="space-y-6">
                  <h3 className="text-2xl font-bold text-gray-900">AI-Generated Medical Codes</h3>
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-3 text-lg flex items-center gap-2">
                      <Activity className="h-5 w-5 text-blue-600" />
                      CPT Procedure Codes
                    </h4>
                    <div className="space-y-3">
                      {activeScenario.coding.cpt.map((code, index) => (
                        <Card key={index} className="border-l-4 border-l-blue-500 bg-blue-50">
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-3 mb-1">
                                  <p className="font-bold text-blue-900 text-lg">{code.code}</p>
                                  {code.modifier && (
                                    <Badge className="bg-blue-600 text-white">-{code.modifier}</Badge>
                                  )}
                                  <Badge className={
                                    code.confidence >= 90 ? 'bg-green-600' :
                                    code.confidence >= 80 ? 'bg-yellow-600' :
                                    'bg-orange-600'
                                  }>
                                    {code.confidence}% confidence
                                  </Badge>
                                </div>
                                <p className="text-sm text-gray-700">{code.description}</p>
                              </div>
                              <CheckCircle className="h-6 w-6 text-blue-600" />
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-3 text-lg flex items-center gap-2">
                      <Target className="h-5 w-5 text-green-600" />
                      ICD-10 Diagnosis Codes
                    </h4>
                    <div className="space-y-3">
                      {activeScenario.coding.icd10.map((code, index) => (
                        <Card key={index} className="border-l-4 border-l-green-500 bg-green-50">
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-3 mb-1">
                                  <p className="font-bold text-green-900 text-lg">{code.code}</p>
                                  <Badge className={
                                    code.confidence >= 90 ? 'bg-green-600' :
                                    code.confidence >= 80 ? 'bg-yellow-600' :
                                    'bg-orange-600'
                                  }>
                                    {code.confidence}% confidence
                                  </Badge>
                                </div>
                                <p className="text-sm text-gray-700">{code.description}</p>
                              </div>
                              <CheckCircle className="h-6 w-6 text-green-600" />
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* RFA Approval */}
              {activeFeature === "rfa-approval" && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-2xl font-bold text-gray-900">RFA Approval Analysis</h3>
                    <div className="text-right">
                      <p className="text-sm text-gray-600">Approval Score</p>
                      <p className="text-4xl font-bold text-indigo-600">{getDynamicRFAScore()}/100</p>
                      <Badge className={
                        getDynamicRFAScore() >= 90 ? 'bg-green-600 mt-2' :
                        getDynamicRFAScore() >= 80 ? 'bg-blue-600 mt-2' :
                        getDynamicRFAScore() >= 70 ? 'bg-yellow-600 mt-2' :
                        'bg-orange-600 mt-2'
                      }>
                        {getDynamicRFAScore() >= 90 ? 'Very High' :
                         getDynamicRFAScore() >= 80 ? 'High' :
                         getDynamicRFAScore() >= 70 ? 'Moderate' : 'Low'} Likelihood
                      </Badge>
                    </div>
                  </div>

                  <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-200">
                    <p className="font-semibold text-indigo-900">Procedure: {activeScenario.rfa.procedure}</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {activeScenario.rfa.metrics.map((metric, index) => (
                      <Card key={index} className="bg-gradient-to-br from-indigo-50 to-purple-50">
                        <CardContent className="p-6 text-center">
                          <p className="text-sm text-gray-600 mb-2">{metric.name}</p>
                          <p className="text-3xl font-bold text-indigo-600 mb-1">{metric.score}%</p>
                          <Badge className={
                            metric.status === 'excellent' ? 'bg-green-600' :
                            metric.status === 'strong' ? 'bg-blue-600' :
                            metric.status === 'good' ? 'bg-teal-600' :
                            'bg-yellow-600'
                          }>
                            {metric.status}
                          </Badge>
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  {activeScenario.rfa.strengths && activeScenario.rfa.strengths.length > 0 && (
                    <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                      <h4 className="font-semibold text-green-900 mb-3 flex items-center gap-2">
                        <CheckCircle className="h-5 w-5" />
                        Documentation Strengths
                      </h4>
                      <div className="space-y-1">
                        {activeScenario.rfa.strengths.map((strength, index) => (
                          <p key={index} className="text-sm text-green-700">✓ {strength}</p>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeScenario.rfa.risks && activeScenario.rfa.risks.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-gray-900 mb-3">⚠️ Improvement Opportunities</h4>
                      <div className="space-y-3">
                        {activeScenario.rfa.risks.map((risk, index) => (
                          <Card key={index} className={`border-l-4 ${
                            risk.severity === 'high' ? 'border-l-red-500 bg-red-50' :
                            risk.severity === 'medium' ? 'border-l-yellow-500 bg-yellow-50' :
                            'border-l-blue-500 bg-blue-50'
                          }`}>
                            <CardContent className="p-4">
                              <div className="flex items-start gap-3">
                                <Badge className={
                                  risk.severity === 'high' ? 'bg-red-600' :
                                  risk.severity === 'medium' ? 'bg-yellow-600' :
                                  'bg-blue-600'
                                }>
                                  {risk.severity}
                                </Badge>
                                <div className="flex-1">
                                  <p className="font-semibold text-gray-900 mb-1">{risk.issue}</p>
                                  <p className="text-sm text-gray-600">💡 {risk.recommendation}</p>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Billing Optimization */}
              {activeFeature === "billing-optimization" && (
                <div className="space-y-6">
                  <h3 className="text-2xl font-bold text-gray-900">Billing Optimization Analysis</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="bg-gray-50">
                      <CardContent className="p-6 text-center">
                        <p className="text-sm text-gray-600 mb-2">Current Billing</p>
                        <p className="text-3xl font-bold text-gray-900">{activeScenario.billing.current}</p>
                      </CardContent>
                    </Card>
                    <Card className="bg-gradient-to-br from-teal-500 to-cyan-600 text-white">
                      <CardContent className="p-6 text-center">
                        <p className="text-sm text-teal-100 mb-2">Optimized Revenue</p>
                        <p className="text-3xl font-bold">{getDynamicBilling().optimized}</p>
                      </CardContent>
                    </Card>
                    <Card className="bg-green-50">
                      <CardContent className="p-6 text-center">
                        <p className="text-sm text-gray-600 mb-2">Potential Increase</p>
                        <p className="text-3xl font-bold text-green-600">{getDynamicBilling().increase}</p>
                      </CardContent>
                    </Card>
                  </div>

                  <div>
                    <h4 className="font-semibold text-gray-900 mb-3 text-lg">Revenue Optimization Opportunities</h4>
                    <div className="space-y-3">
                      {activeScenario.billing.suggestions.map((suggestion, index) => (
                        <Card key={index} className="border-l-4 border-l-teal-500 bg-gradient-to-r from-teal-50 to-cyan-50">
                          <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-3 mb-2">
                                  <Badge className={suggestion.priority === 'High' ? 'bg-red-600 text-white' : suggestion.priority === 'Medium' ? 'bg-yellow-600 text-white' : 'bg-blue-600 text-white'}>
                                    {suggestion.priority} Priority
                                  </Badge>
                                  <span className="font-bold text-teal-600 text-xl">{suggestion.impact}</span>
                                </div>
                                <p className="text-gray-700">{suggestion.action}</p>
                              </div>
                              <CheckCircle className="h-8 w-8 text-teal-600 flex-shrink-0 ml-4" />
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-violet-600 text-white py-20">
        <div className="max-w-4xl mx-auto text-center px-6">
          <Award className="h-16 w-16 mx-auto mb-6" />
          <h2 className="text-4xl font-bold mb-6">Ready to Transform Your Practice?</h2>
          <p className="text-xl text-blue-100 mb-8">
            Join orthopedic practices saving 15 minutes per visit while improving documentation quality and revenue
          </p>
          <div className="flex flex-wrap gap-4 justify-center">
            <Link href="/signup">
              <Button size="lg" className="bg-white text-indigo-600 hover:bg-blue-50 px-8 py-6 text-lg">
                <Play className="h-5 w-5 mr-2" />
                Start Free Trial
              </Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="outline" className="border-white text-white hover:bg-white/10 px-8 py-6 text-lg">
                Sign In
                <ArrowRight className="h-5 w-5 ml-2" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Demo;
