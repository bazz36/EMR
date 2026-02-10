import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import {
  Search, BookOpen, FileText, Printer, ChevronLeft,
  Activity, Bone, Heart, Brain, Hand, Footprints
} from "lucide-react";
import Sidebar from "@/components/sidebar";

interface ConditionInfo {
  name: string;
  icd10: string;
  overview: string;
  commonSymptoms: string[];
  diagnosticWorkup: string[];
  treatmentOptions: string[];
  workersCompNotes?: string;
}

interface PostOpPaperwork {
  procedure: string;
  cptCodes: string[];
  instructions: {
    immediatePostOp: string[];
    woundCare: string[];
    activityRestrictions: string[];
    medications: string[];
    physicalTherapy: string[];
    followUp: string[];
    redFlags: string[];
  };
  expectedRecoveryTimeline: string;
  workStatusGuidelines?: string;
}

const BODY_REGIONS = [
  { id: "shoulder", label: "Shoulder", icon: Activity },
  { id: "knee", label: "Knee", icon: Bone },
  { id: "hip", label: "Hip", icon: Heart },
  { id: "spine", label: "Spine", icon: Brain },
  { id: "hand-wrist", label: "Hand & Wrist", icon: Hand },
  { id: "foot-ankle", label: "Foot & Ankle", icon: Footprints },
];

const CONDITIONS: Record<string, ConditionInfo[]> = {
  shoulder: [
    {
      name: "Rotator Cuff Tear",
      icd10: "M75.10",
      overview: "A rotator cuff tear involves damage to one or more of the four tendons (supraspinatus, infraspinatus, teres minor, subscapularis) that stabilize the shoulder joint. Tears can be partial or full-thickness and may result from acute injury or chronic degeneration. They are common in workers' compensation cases involving repetitive overhead activities.",
      commonSymptoms: [
        "Pain at rest, especially when lying on the affected side",
        "Weakness when lifting or rotating the arm",
        "Crackling sensation (crepitus) with certain movements",
        "Difficulty reaching behind back or overhead",
        "Night pain disrupting sleep"
      ],
      diagnosticWorkup: [
        "Physical exam: Drop arm test, empty can test (Jobe's), external rotation lag sign",
        "X-ray: Rule out fractures, assess acromial morphology",
        "MRI: Gold standard for evaluating tear size, location, and muscle atrophy",
        "Ultrasound: Dynamic assessment of tendon integrity"
      ],
      treatmentOptions: [
        "Conservative: NSAIDs, physical therapy (rotator cuff strengthening), corticosteroid injections",
        "Surgical: Arthroscopic rotator cuff repair for full-thickness tears or failed conservative management",
        "Post-surgical rehabilitation: 4-6 month recovery protocol with progressive ROM and strengthening"
      ],
      workersCompNotes: "Per ACOEM guidelines, initial conservative management for 6-12 weeks is recommended before surgical consideration. Document mechanism of injury, work-relatedness, and functional limitations. MTUS allows up to 6 physical therapy visits initially."
    },
    {
      name: "Shoulder Impingement Syndrome",
      icd10: "M75.40",
      overview: "Shoulder impingement occurs when the rotator cuff tendons are compressed between the humeral head and the acromion during overhead arm movements. It is one of the most common shoulder complaints and can progress to rotator cuff tendinopathy or tears if untreated.",
      commonSymptoms: [
        "Pain with overhead reaching or lifting",
        "Pain radiating from front of shoulder to lateral arm",
        "Painful arc of motion (60-120 degrees of abduction)",
        "Difficulty sleeping on affected side",
        "Gradual onset of weakness"
      ],
      diagnosticWorkup: [
        "Physical exam: Neer's test, Hawkins-Kennedy test, painful arc",
        "X-ray: Acromial morphology, AC joint spurring",
        "MRI if symptoms persist beyond 6 weeks of conservative treatment",
        "Diagnostic subacromial injection (lidocaine) to confirm diagnosis"
      ],
      treatmentOptions: [
        "Conservative: Activity modification, NSAIDs, rotator cuff and scapular stabilization exercises",
        "Subacromial corticosteroid injection (limit to 3 per year)",
        "Surgical: Arthroscopic subacromial decompression if 3-6 months of conservative management fails"
      ],
      workersCompNotes: "Common in occupations with repetitive overhead work. MTUS recommends 6 weeks of conservative care before advanced imaging. Document aggravating work activities and modified duty options."
    },
    {
      name: "Adhesive Capsulitis (Frozen Shoulder)",
      icd10: "M75.00",
      overview: "Adhesive capsulitis is a condition characterized by progressive stiffness and pain in the shoulder joint due to thickening and contraction of the joint capsule. It progresses through freezing, frozen, and thawing stages over 12-18 months. Higher incidence in diabetic patients.",
      commonSymptoms: [
        "Progressive loss of both active and passive range of motion",
        "Pain with movement, especially external rotation",
        "Night pain",
        "Difficulty with daily activities (dressing, reaching)",
        "Gradual onset without specific injury in many cases"
      ],
      diagnosticWorkup: [
        "Physical exam: Global loss of ROM, especially external rotation",
        "X-ray: Rule out other pathology (normal in adhesive capsulitis)",
        "MRI: May show capsular thickening; helps rule out rotator cuff pathology",
        "Labs: Fasting glucose/HbA1c to screen for diabetes"
      ],
      treatmentOptions: [
        "Conservative: Gentle stretching program, NSAIDs, physical therapy emphasizing ROM",
        "Intra-articular corticosteroid injection",
        "Hydrodilatation (distension arthrography)",
        "Surgical: Manipulation under anesthesia or arthroscopic capsular release for refractory cases"
      ],
      workersCompNotes: "Can develop secondary to a work injury or post-surgical immobilization. Document baseline ROM measurements and progression. MTUS supports physical therapy 2-3 times per week for 6-8 weeks."
    },
    {
      name: "SLAP Tear (Superior Labral Tear)",
      icd10: "S43.431A",
      overview: "A SLAP (Superior Labrum Anterior and Posterior) tear involves damage to the top of the labrum where the biceps tendon attaches. Classified into Types I-IV. Common in overhead athletes and workers performing repetitive overhead motions or after a fall on an outstretched hand.",
      commonSymptoms: [
        "Deep shoulder pain, often hard to localize",
        "Clicking, popping, or catching sensation",
        "Pain with overhead activities",
        "Decreased throwing velocity (in athletes)",
        "Feeling of shoulder instability"
      ],
      diagnosticWorkup: [
        "Physical exam: O'Brien's test, Speed's test, crank test",
        "MRI arthrogram: Best imaging modality for labral tears",
        "Standard MRI may miss small tears",
        "X-ray: Rule out associated bony pathology"
      ],
      treatmentOptions: [
        "Conservative: Activity modification, NSAIDs, physical therapy focusing on scapular stabilization",
        "Surgical: Arthroscopic SLAP repair (Type II) or biceps tenodesis (older patients)",
        "Type I and III lesions may be debrided arthroscopically"
      ],
      workersCompNotes: "Document specific mechanism of injury. SLAP repairs require 4-6 months recovery. For workers over 40, biceps tenodesis may yield faster return to work. Obtain pre-authorization for MRI arthrogram."
    }
  ],
  knee: [
    {
      name: "ACL Tear (Anterior Cruciate Ligament)",
      icd10: "S83.511A",
      overview: "An ACL tear is a common knee injury involving partial or complete disruption of the anterior cruciate ligament. It most often occurs during pivoting, cutting, or landing from a jump. ACL injuries frequently occur with associated meniscal and collateral ligament injuries (the 'unhappy triad').",
      commonSymptoms: [
        "Audible 'pop' at time of injury",
        "Rapid onset of knee swelling (hemarthrosis)",
        "Feeling of knee instability or 'giving way'",
        "Difficulty bearing weight immediately after injury",
        "Loss of full range of motion"
      ],
      diagnosticWorkup: [
        "Physical exam: Lachman test (most sensitive), anterior drawer, pivot shift",
        "X-ray: Rule out fractures (Segond fracture pathognomonic)",
        "MRI: Confirm ACL tear, evaluate meniscus and other ligaments",
        "KT-1000 arthrometer for objective laxity measurement"
      ],
      treatmentOptions: [
        "Conservative: Bracing, physical therapy, activity modification (for low-demand patients)",
        "Surgical: Arthroscopic ACL reconstruction with autograft (BTB or hamstring) or allograft",
        "Pre-habilitation before surgery improves outcomes",
        "Post-operative rehabilitation: 6-9 month progressive protocol"
      ],
      workersCompNotes: "Clear mechanism of injury documentation is essential. Per ACOEM, surgical reconstruction is recommended for active workers who need knee stability. Typical return to full duty: 6-9 months post-reconstruction. Modified duty may be available at 3-4 months."
    },
    {
      name: "Meniscus Tear",
      icd10: "S83.200A",
      overview: "Meniscal tears involve damage to the C-shaped cartilage pads (medial and lateral menisci) that cushion and stabilize the knee. Tears can be traumatic (younger patients) or degenerative (older patients). Tear patterns include bucket-handle, radial, horizontal, and complex tears.",
      commonSymptoms: [
        "Knee pain along the joint line",
        "Swelling (may be delayed 24-48 hours)",
        "Mechanical symptoms: locking, catching, clicking",
        "Difficulty squatting or kneeling",
        "Sensation of knee giving way"
      ],
      diagnosticWorkup: [
        "Physical exam: McMurray's test, Apley grind test, joint line tenderness",
        "X-ray: Standing AP, lateral, and sunrise views to evaluate for arthritis",
        "MRI: Confirm tear type, location, and associated pathology"
      ],
      treatmentOptions: [
        "Conservative: RICE, NSAIDs, physical therapy (for stable, degenerative tears)",
        "Surgical: Arthroscopic partial meniscectomy for irreparable tears",
        "Meniscal repair: For peripheral tears in young patients (better blood supply)",
        "Meniscal transplant: For young patients with total meniscectomy and symptoms"
      ],
      workersCompNotes: "Distinguish between traumatic and degenerative tears for causation. MTUS recommends 4-6 weeks conservative care for degenerative tears before surgical consideration. Traumatic bucket-handle tears with locking may warrant earlier surgical intervention."
    },
    {
      name: "Total Knee Arthroplasty (Knee Replacement)",
      icd10: "M17.11",
      overview: "Total knee arthroplasty (TKA) is indicated for end-stage osteoarthritis or post-traumatic arthritis when conservative measures have failed. It involves replacing the damaged cartilage and bone surfaces with metal and polyethylene components. TKA is one of the most successful orthopedic procedures.",
      commonSymptoms: [
        "Chronic knee pain with weight bearing and stairs",
        "Progressive loss of range of motion",
        "Bony enlargement and deformity (varus/valgus)",
        "Failure of conservative measures (injections, therapy, medications)",
        "Significant impact on daily activities and quality of life"
      ],
      diagnosticWorkup: [
        "Standing AP, lateral, and panoramic long-leg alignment X-rays",
        "Assessment of bone density (DEXA scan if osteoporosis suspected)",
        "Pre-operative labs, EKG, medical clearance",
        "Grading: Kellgren-Lawrence classification of osteoarthritis"
      ],
      treatmentOptions: [
        "Conservative (pre-surgical): Weight management, activity modification, PT, NSAIDs, viscosupplementation, corticosteroid injections",
        "Surgical: Total knee arthroplasty (cemented or cementless)",
        "Partial knee replacement (unicompartmental) for isolated disease",
        "Post-operative: Aggressive early mobilization, CPM machine, 3 months PT"
      ],
      workersCompNotes: "For work-related end-stage arthritis, document the industrial causation pathway. Pre-authorization required. Average return to sedentary work: 6-8 weeks; return to medium/heavy labor may not be feasible. Permanent work restrictions are common. QME/AME evaluation typically follows MMI."
    },
    {
      name: "Patellofemoral Syndrome",
      icd10: "M22.2X9",
      overview: "Patellofemoral pain syndrome (PFPS) is anterior knee pain resulting from abnormal tracking or overloading of the patellofemoral joint. It is one of the most common causes of knee pain, particularly in workers who frequently kneel, squat, or climb stairs.",
      commonSymptoms: [
        "Anterior knee pain, especially with stairs, squatting, or prolonged sitting",
        "Pain worsens with activity and improves with rest",
        "Crepitus or grinding sensation behind kneecap",
        "Mild swelling around the patella",
        "Stiffness after prolonged sitting ('theater sign')"
      ],
      diagnosticWorkup: [
        "Physical exam: Patellar grind test, patellar tilt/glide, VMO assessment",
        "X-ray: Sunrise/Merchant view to assess patellar alignment",
        "MRI only if symptoms are refractory or to rule out other pathology"
      ],
      treatmentOptions: [
        "Physical therapy: VMO strengthening, hip abductor strengthening, patellar taping",
        "NSAIDs and activity modification",
        "Patellar stabilizing brace",
        "Surgical: Lateral release or tibial tubercle osteotomy (rarely needed)"
      ],
      workersCompNotes: "Common in occupations requiring prolonged kneeling or squatting. Document specific work activities that aggravate symptoms. Most cases respond to 6-8 weeks of directed physical therapy. Modified duty limiting stairs and squatting is typically effective."
    }
  ],
  hip: [
    {
      name: "Total Hip Arthroplasty (Hip Replacement)",
      icd10: "M16.11",
      overview: "Total hip arthroplasty (THA) involves replacing the damaged hip joint with prosthetic components. It is indicated for end-stage osteoarthritis, avascular necrosis, or femoral neck fractures. Approaches include anterior, posterior, and lateral. Modern implants have excellent longevity (15-25+ years).",
      commonSymptoms: [
        "Groin pain with weight bearing and activity",
        "Stiffness and decreased range of motion",
        "Difficulty with ambulation, stairs, and shoe tying",
        "Night pain and rest pain",
        "Limp (antalgic or Trendelenburg gait)"
      ],
      diagnosticWorkup: [
        "X-ray: AP pelvis and lateral hip (joint space narrowing, osteophytes, sclerosis)",
        "CT scan: For complex deformity planning",
        "Pre-operative templating for component sizing",
        "Medical optimization: Cardiac clearance, dental clearance, infection screening"
      ],
      treatmentOptions: [
        "Conservative: Weight management, PT, activity modification, NSAIDs, intra-articular injections",
        "Surgical: Total hip arthroplasty (anterior, posterior, or lateral approach)",
        "Hip resurfacing: For young, active males with adequate bone stock",
        "Post-operative: Weight bearing as tolerated, hip precautions (posterior approach), 6-12 weeks PT"
      ],
      workersCompNotes: "Document industrial causation for post-traumatic arthritis. Pre-authorization required. Posterior approach: hip precautions for 6-12 weeks. Anterior approach: fewer restrictions, faster return to work. Return to sedentary work: 4-6 weeks. Full duty: 3-6 months depending on demands."
    },
    {
      name: "Hip Labral Tear",
      icd10: "S73.191A",
      overview: "A hip labral tear involves damage to the fibrocartilaginous ring (labrum) that lines the acetabulum. It commonly results from femoroacetabular impingement (FAI), hip dysplasia, or acute trauma. Labral tears cause hip pain and can accelerate cartilage degeneration.",
      commonSymptoms: [
        "Deep groin pain, sometimes radiating to the buttock",
        "Mechanical symptoms: clicking, locking, or catching",
        "Pain with prolonged sitting or hip flexion activities",
        "Pain with pivoting or twisting motions",
        "Stiffness and decreased internal rotation"
      ],
      diagnosticWorkup: [
        "Physical exam: FADIR test (flexion, adduction, internal rotation), log roll",
        "X-ray: AP pelvis to assess for FAI morphology (cam or pincer)",
        "MRI arthrogram: Gold standard for labral tear diagnosis",
        "Diagnostic intra-articular injection to confirm intra-articular source of pain"
      ],
      treatmentOptions: [
        "Conservative: Activity modification, PT focusing on hip stability, NSAIDs",
        "Intra-articular corticosteroid or PRP injection",
        "Surgical: Hip arthroscopy with labral repair and FAI correction (osteoplasty)",
        "Post-operative: Protected weight bearing 2-4 weeks, return to full activity 3-6 months"
      ],
      workersCompNotes: "May result from work-related acute trauma or repetitive hip flexion. Document the specific mechanism. Hip arthroscopy requires pre-authorization. Average return to full duty: 3-4 months for sedentary, 5-6 months for heavy labor."
    },
    {
      name: "Trochanteric Bursitis (Greater Trochanteric Pain Syndrome)",
      icd10: "M70.60",
      overview: "Greater trochanteric pain syndrome (GTPS) encompasses bursitis and tendinopathy of the gluteal tendons at the greater trochanter. It causes lateral hip pain and is common in middle-aged adults, particularly those with altered gait mechanics or who sleep on one side.",
      commonSymptoms: [
        "Lateral hip pain over the greater trochanter",
        "Pain with lying on the affected side",
        "Pain with climbing stairs or walking on inclines",
        "Tenderness directly over the trochanter",
        "Pain may radiate down the lateral thigh"
      ],
      diagnosticWorkup: [
        "Physical exam: Point tenderness over greater trochanter, pain with resisted hip abduction",
        "X-ray: Rule out other hip pathology",
        "MRI/Ultrasound: If refractory to treatment, evaluate for gluteal tendon tears",
        "Consider lumbar spine evaluation to rule out referred pain"
      ],
      treatmentOptions: [
        "Conservative: Ice, NSAIDs, activity modification, sleep positioning",
        "Physical therapy: Hip abductor strengthening, ITB stretching",
        "Corticosteroid injection (trochanteric bursa) – very effective",
        "Surgical: Rarely needed; endoscopic bursectomy for refractory cases"
      ],
      workersCompNotes: "Often exacerbated by prolonged standing, walking on uneven surfaces, or stair climbing at work. Most cases resolve with 1-2 injections and therapy. Document pre-existing conditions. Modified duty avoiding prolonged standing is typically sufficient."
    }
  ],
  spine: [
    {
      name: "Lumbar Disc Herniation",
      icd10: "M51.16",
      overview: "Lumbar disc herniation occurs when the nucleus pulposus protrudes through the annulus fibrosus, potentially compressing adjacent nerve roots. Most common at L4-L5 and L5-S1 levels. It is the leading cause of sciatica and a frequent workers' compensation diagnosis.",
      commonSymptoms: [
        "Low back pain with radiculopathy (sciatica)",
        "Pain radiating down the leg in a dermatomal pattern",
        "Numbness, tingling, or weakness in the leg/foot",
        "Symptoms worsen with sitting, bending, or Valsalva maneuver",
        "Cauda equina symptoms (rare but urgent): bladder/bowel dysfunction"
      ],
      diagnosticWorkup: [
        "Physical exam: Straight leg raise (SLR), crossed SLR, neurological exam",
        "X-ray: Initial evaluation for alignment and degenerative changes",
        "MRI: Gold standard for herniation evaluation",
        "EMG/NCS: If diagnosis is unclear or for chronic radiculopathy evaluation"
      ],
      treatmentOptions: [
        "Conservative: NSAIDs, activity modification, physical therapy, epidural steroid injections",
        "Surgical: Microdiscectomy for persistent symptoms after 6-12 weeks or progressive neurological deficit",
        "Endoscopic discectomy: Minimally invasive alternative",
        "Lumbar fusion: For recurrent herniations or associated instability"
      ],
      workersCompNotes: "One of the most common work-related spine injuries. MTUS recommends 6 weeks of conservative care before MRI (unless red flags present). Document lifting mechanism, weight involved, and body position. Epidural steroid injections limited to 3 per year per MTUS. Pre-authorization required for surgery."
    },
    {
      name: "Lumbar Spinal Stenosis",
      icd10: "M48.06",
      overview: "Lumbar spinal stenosis is narrowing of the spinal canal that compresses the neural elements. It is most commonly degenerative and affects patients over 50. Central stenosis causes neurogenic claudication; foraminal stenosis causes radiculopathy.",
      commonSymptoms: [
        "Neurogenic claudication: leg pain and weakness with walking/standing",
        "Symptoms improve with sitting or leaning forward (shopping cart sign)",
        "Bilateral leg symptoms (central stenosis)",
        "Progressive difficulty walking distances",
        "Low back stiffness"
      ],
      diagnosticWorkup: [
        "Physical exam: Normal neurological exam at rest is common; symptoms reproduced with extension",
        "X-ray: Degenerative changes, spondylolisthesis",
        "MRI: Cross-sectional area of the spinal canal, severity of stenosis",
        "CT myelogram: If MRI is contraindicated"
      ],
      treatmentOptions: [
        "Conservative: PT (flexion-based exercises), NSAIDs, epidural steroid injections",
        "Surgical: Laminectomy for central stenosis, foraminotomy for foraminal stenosis",
        "Laminectomy with fusion if associated instability or spondylolisthesis",
        "Interspinous process devices (limited indications)"
      ],
      workersCompNotes: "Degenerative stenosis may be aggravated by work activities. Distinguish between industrial causation and natural aging. MTUS guidelines on spinal surgery: must document failure of adequate conservative care (minimum 6 weeks PT, at least 1 epidural injection). Pre-authorization required."
    },
    {
      name: "Cervical Radiculopathy",
      icd10: "M54.12",
      overview: "Cervical radiculopathy results from compression or irritation of cervical nerve roots, typically from disc herniation or foraminal stenosis. Most common at C5-C6 and C6-C7 levels. Causes neck pain with arm radiation in a dermatomal pattern.",
      commonSymptoms: [
        "Neck pain radiating to shoulder, arm, or hand",
        "Numbness/tingling in a dermatomal pattern",
        "Weakness in specific muscle groups (deltoid, biceps, triceps, grip)",
        "Pain worsened by neck extension or rotation toward affected side",
        "Relief with arm elevation (hand on head position)"
      ],
      diagnosticWorkup: [
        "Physical exam: Spurling's test, shoulder abduction relief sign, reflex and motor testing",
        "X-ray: Cervical alignment, degenerative changes, foraminal narrowing",
        "MRI cervical spine: Evaluate disc herniation and foraminal stenosis",
        "EMG/NCS: For chronic cases or to differentiate from peripheral neuropathy"
      ],
      treatmentOptions: [
        "Conservative: NSAIDs, cervical collar (short-term), PT (cervical traction, ROM, strengthening)",
        "Cervical epidural steroid injection or selective nerve root block",
        "Surgical: Anterior cervical discectomy and fusion (ACDF) or cervical disc replacement",
        "Posterior foraminotomy for lateral disc herniations"
      ],
      workersCompNotes: "Common from work-related neck injuries (motor vehicle accidents, falls, overhead work). MTUS recommends conservative care for minimum 6 weeks. Document neurological deficits at each visit. Surgical pre-authorization requires documented failure of conservative care and correlating imaging."
    }
  ],
  "hand-wrist": [
    {
      name: "Carpal Tunnel Syndrome",
      icd10: "G56.00",
      overview: "Carpal tunnel syndrome (CTS) is the most common peripheral nerve entrapment, caused by compression of the median nerve within the carpal tunnel. It is a frequent workers' compensation diagnosis, especially in occupations involving repetitive hand motions, forceful gripping, or vibration exposure.",
      commonSymptoms: [
        "Numbness and tingling in thumb, index, middle, and radial half of ring finger",
        "Night symptoms (hand falling asleep), relieved by shaking",
        "Weakness in grip and pinch strength",
        "Dropping objects",
        "Thenar muscle atrophy (advanced cases)"
      ],
      diagnosticWorkup: [
        "Physical exam: Tinel's sign, Phalen's test, Durkan's compression test",
        "Nerve conduction study/EMG: Confirms diagnosis and severity (mild, moderate, severe)",
        "X-ray: Rule out bony abnormalities",
        "Ultrasound: Cross-sectional area of median nerve (>10mm² suggests CTS)"
      ],
      treatmentOptions: [
        "Conservative: Night splinting (neutral wrist position), ergonomic modifications, NSAIDs",
        "Corticosteroid injection into the carpal tunnel",
        "Surgical: Open or endoscopic carpal tunnel release (for moderate-severe or failed conservative)",
        "Post-operative: Immediate finger motion, grip strengthening at 4-6 weeks"
      ],
      workersCompNotes: "Must establish work-relatedness (repetitive motion, forceful gripping, vibration). MTUS requires NCS/EMG for surgical pre-authorization. Document job duties in detail. Ergonomic job site evaluation recommended. Return to modified duty: 2-4 weeks post-surgery. Full duty: 6-8 weeks."
    },
    {
      name: "Trigger Finger (Stenosing Tenosynovitis)",
      icd10: "M65.30",
      overview: "Trigger finger is a condition where a finger gets stuck in a bent position due to inflammation and narrowing of the A1 pulley sheath surrounding the flexor tendon. It is common in workers who perform repetitive gripping activities.",
      commonSymptoms: [
        "Finger clicking, popping, or catching with flexion/extension",
        "Finger locking in bent position (requiring passive extension)",
        "Pain at the base of the affected finger (A1 pulley)",
        "Morning stiffness that improves with use",
        "Palpable nodule at the base of the finger"
      ],
      diagnosticWorkup: [
        "Physical exam: Palpable triggering, tenderness over A1 pulley",
        "Clinical diagnosis – imaging rarely needed",
        "X-ray: Only if bony pathology suspected",
        "Ultrasound: Can demonstrate tendon thickening and A1 pulley inflammation"
      ],
      treatmentOptions: [
        "Conservative: Splinting, NSAIDs, activity modification",
        "Corticosteroid injection at A1 pulley (60-90% effective with 1-2 injections)",
        "Surgical: Open A1 pulley release (for failed injections or locked trigger finger)",
        "Percutaneous trigger finger release: Office-based alternative"
      ],
      workersCompNotes: "Document specific repetitive gripping activities at work. Conservative treatment (splinting + injection) should be tried first per MTUS. Surgical release is a minor procedure with return to modified duty in 1-2 weeks, full duty in 3-4 weeks."
    },
    {
      name: "De Quervain's Tenosynovitis",
      icd10: "M65.4",
      overview: "De Quervain's tenosynovitis is inflammation of the first dorsal compartment tendons (abductor pollicis longus and extensor pollicis brevis) at the radial styloid. It causes radial-sided wrist pain and is common with repetitive thumb use and wrist deviation.",
      commonSymptoms: [
        "Pain at the radial side of the wrist (thumb side)",
        "Pain with gripping, pinching, or wringing motions",
        "Swelling over the radial styloid",
        "Difficulty with thumb opposition",
        "Pain radiating up the forearm"
      ],
      diagnosticWorkup: [
        "Physical exam: Finkelstein's test (pathognomonic), tenderness over first dorsal compartment",
        "Clinical diagnosis – imaging usually not required",
        "Ultrasound: Can show tendon thickening and fluid around the sheath",
        "X-ray: Rule out scaphoid fracture or CMC arthritis if indicated"
      ],
      treatmentOptions: [
        "Conservative: Thumb spica splint, NSAIDs, activity modification",
        "Corticosteroid injection into first dorsal compartment (80-90% effective)",
        "Surgical: First dorsal compartment release (for recalcitrant cases)",
        "Ergonomic modifications: Avoid sustained pinch and repetitive wrist deviation"
      ],
      workersCompNotes: "Common in occupations requiring repetitive thumb use (assembly work, data entry, tool use). MTUS supports injection as first-line treatment after splinting trial. Surgical release is outpatient with return to modified duty in 1-2 weeks."
    }
  ],
  "foot-ankle": [
    {
      name: "Achilles Tendon Rupture",
      icd10: "S86.011A",
      overview: "Achilles tendon rupture is a complete or partial tear of the largest tendon in the body. It commonly occurs during sudden forceful push-off activities. The classic presentation is acute calf pain with a palpable gap. Treatment can be surgical or conservative depending on patient factors.",
      commonSymptoms: [
        "Sudden sharp pain in the back of the ankle ('kicked in the calf' sensation)",
        "Audible pop at time of injury",
        "Difficulty walking and inability to push off or stand on toes",
        "Palpable gap in the tendon",
        "Swelling and bruising along the calf"
      ],
      diagnosticWorkup: [
        "Physical exam: Thompson test (calf squeeze test – absence of plantar flexion confirms rupture)",
        "Palpable gap 2-6 cm proximal to insertion",
        "Ultrasound: Confirm rupture and measure gap distance",
        "MRI: For equivocal cases or to assess partial tears"
      ],
      treatmentOptions: [
        "Conservative: Functional rehabilitation with early weight bearing in equinus cast/boot (for low-demand patients)",
        "Surgical: Open or minimally invasive Achilles repair (for active patients)",
        "Post-operative: Non-weight bearing 2-4 weeks, progressive weight bearing in boot, full recovery 4-6 months",
        "Rehabilitation: Critical for both surgical and non-surgical management"
      ],
      workersCompNotes: "Document exact mechanism (fall, misstep, pushing/pulling). Surgical repair generally recommended for active workers due to lower re-rupture rate. Return to modified duty (sedentary): 4-6 weeks. Full duty: 4-6 months. Permanent partial disability may apply."
    },
    {
      name: "Plantar Fasciitis",
      icd10: "M72.2",
      overview: "Plantar fasciitis is the most common cause of heel pain, resulting from degeneration and microtears of the plantar fascia at its calcaneal insertion. It is common in workers who spend long hours standing or walking on hard surfaces.",
      commonSymptoms: [
        "Sharp heel pain with first steps in the morning",
        "Pain improves with walking but returns after prolonged standing",
        "Pain at the medial calcaneal tubercle",
        "Pain worsens over the course of a long workday",
        "Tightness in the calf and Achilles tendon"
      ],
      diagnosticWorkup: [
        "Physical exam: Point tenderness at medial calcaneal tubercle, pain with passive dorsiflexion",
        "X-ray: May show heel spur (not diagnostic – incidental finding in many)",
        "Ultrasound: Plantar fascia thickness >4mm suggests fasciitis",
        "MRI: For refractory cases to rule out stress fracture or nerve entrapment"
      ],
      treatmentOptions: [
        "Conservative: Stretching (calf and plantar fascia), cushioned insoles, night splints, NSAIDs",
        "Corticosteroid injection (limited to 1-2 due to fat pad atrophy risk)",
        "Extracorporeal shock wave therapy (ESWT) for chronic cases",
        "Surgical: Plantar fasciotomy (rare – for failed 6-12 months of conservative care)"
      ],
      workersCompNotes: "Common in occupations requiring prolonged standing on hard surfaces (warehouse, retail, construction). Document daily standing/walking hours. MTUS recommends minimum 6 months of conservative care before surgery. Ergonomic interventions: anti-fatigue mats, supportive footwear."
    },
    {
      name: "Ankle Fracture",
      icd10: "S82.891A",
      overview: "Ankle fractures involve breaks in one or more of the malleoli (medial, lateral, posterior). They are classified using the Weber or Lauge-Hansen systems. Stability of the ankle mortise determines treatment approach. Common from falls, missteps, and industrial accidents.",
      commonSymptoms: [
        "Immediate pain and inability to bear weight",
        "Rapid swelling and bruising around the ankle",
        "Visible deformity (displaced fractures)",
        "Tenderness over the fractured malleolus",
        "Inability to move the ankle"
      ],
      diagnosticWorkup: [
        "X-ray: AP, lateral, and mortise views of the ankle",
        "Ottawa ankle rules to guide imaging decisions",
        "CT scan: For complex fracture patterns or posterior malleolus involvement",
        "Stress views: To assess deltoid ligament integrity in Weber B fractures"
      ],
      treatmentOptions: [
        "Conservative: Cast/boot immobilization for stable, non-displaced fractures",
        "Surgical: ORIF (open reduction internal fixation) for displaced or unstable fractures",
        "Syndesmotic fixation if high fibula fracture with widened mortise",
        "Post-operative: Non-weight bearing 6 weeks, progressive weight bearing, PT 6-12 weeks"
      ],
      workersCompNotes: "Industrial fractures are clearly work-related when they occur on the job. Document mechanism (fall height, surface, footwear). Pre-authorization needed for surgery. Return to sedentary duty: 2-4 weeks (post-op). Full duty: 3-4 months. Hardware removal may be needed later."
    }
  ]
};

const POST_OP_PAPERWORK: Record<string, PostOpPaperwork[]> = {
  shoulder: [
    {
      procedure: "Arthroscopic Rotator Cuff Repair",
      cptCodes: ["29827"],
      instructions: {
        immediatePostOp: [
          "Wear sling at all times for 6 weeks, including while sleeping",
          "Apply ice to the shoulder for 20 minutes every 2 hours while awake for the first 72 hours",
          "Keep the surgical dressings clean and dry for 48 hours",
          "Sleep in a reclined position or with pillows supporting the arm"
        ],
        woundCare: [
          "Remove surgical dressings after 48 hours",
          "Apply clean bandages over portal sites",
          "Keep incisions dry for 5-7 days (no soaking, no swimming)",
          "Steri-strips will fall off on their own in 7-10 days",
          "Monitor for signs of infection: increasing redness, warmth, drainage, or fever >101°F"
        ],
        activityRestrictions: [
          "No lifting with the operative arm for 6 weeks",
          "No driving while wearing the sling (typically 6 weeks)",
          "Avoid reaching behind the back or overhead for 8-12 weeks",
          "No pushing or pulling with the operative arm for 6 weeks",
          "Begin pendulum exercises only as instructed by your surgeon"
        ],
        medications: [
          "Pain medication as prescribed (typically narcotic for 1-2 weeks, then transition to Tylenol/NSAIDs)",
          "Take anti-inflammatory medication (ibuprofen or naproxen) as directed ONLY if approved by surgeon",
          "Continue any blood thinner medications as directed by your primary care physician",
          "Take stool softener if using narcotic pain medication"
        ],
        physicalTherapy: [
          "Begin physical therapy within 1 week of surgery",
          "Weeks 0-6: Passive range of motion only, pendulum exercises",
          "Weeks 6-12: Active-assisted range of motion, begin gentle strengthening",
          "Weeks 12-16: Progressive strengthening, functional activities",
          "Weeks 16-24: Return to full activities as tolerated",
          "Attend PT 2-3 times per week for the first 3 months"
        ],
        followUp: [
          "First post-operative visit: 7-10 days after surgery",
          "Suture removal at 10-14 days",
          "Progress check at 6 weeks",
          "Functional assessment at 12 weeks",
          "Final outcome evaluation at 6 months"
        ],
        redFlags: [
          "Fever greater than 101°F (38.3°C)",
          "Increasing redness, swelling, or drainage from incision sites",
          "Numbness or tingling in the hand that does not resolve with position change",
          "Sudden increase in pain not controlled by medication",
          "Difficulty breathing or chest pain (seek emergency care immediately)"
        ]
      },
      expectedRecoveryTimeline: "Full recovery typically takes 4-6 months. Most patients notice significant improvement by 3 months. Return to desk work: 1-2 weeks. Return to light manual work: 3-4 months. Return to heavy manual labor: 5-6 months.",
      workStatusGuidelines: "Off work or modified duty (one-handed activities only) for 6 weeks. Light duty (no lifting >5 lbs with operative arm) at 6-12 weeks. Medium duty at 12-16 weeks. Full duty at 4-6 months depending on job demands."
    },
    {
      procedure: "Arthroscopic Subacromial Decompression",
      cptCodes: ["29826"],
      instructions: {
        immediatePostOp: [
          "Wear sling for comfort (typically 3-7 days)",
          "Apply ice for 20 minutes every 2 hours for first 48-72 hours",
          "Begin gentle shoulder pendulum exercises day 1 post-op",
          "Take prescribed pain medications as directed"
        ],
        woundCare: [
          "Keep dressings clean and dry for 48 hours",
          "Small portal incisions (5mm) – steri-strips or glue closure",
          "May shower after 48 hours with waterproof covering",
          "No swimming or soaking for 2 weeks"
        ],
        activityRestrictions: [
          "No heavy lifting >10 lbs for 2-4 weeks",
          "Avoid sustained overhead activities for 4 weeks",
          "Light activities of daily living are encouraged",
          "May begin driving once off narcotic pain medication (typically 3-5 days)"
        ],
        medications: [
          "Narcotic pain medication for 3-5 days, then transition to over-the-counter",
          "Ibuprofen 400-600mg every 6 hours with food (if no contraindications)",
          "Acetaminophen 1000mg every 6 hours (may alternate with ibuprofen)"
        ],
        physicalTherapy: [
          "Begin formal PT at 1-2 weeks post-op",
          "Focus on regaining full range of motion first 2-4 weeks",
          "Progressive strengthening weeks 4-8",
          "Typical course: 6-8 weeks of therapy",
          "Home exercise program emphasis throughout"
        ],
        followUp: [
          "First follow-up: 7-10 days post-op",
          "Progress check at 4 weeks",
          "Discharge evaluation at 6-8 weeks"
        ],
        redFlags: [
          "Fever >101°F",
          "Increasing swelling or redness around portal sites",
          "Persistent numbness or weakness in the hand/arm",
          "Pain not improving after 2 weeks"
        ]
      },
      expectedRecoveryTimeline: "Most patients return to normal activities within 6-8 weeks. Pain relief is often noticed within 2-4 weeks. Full overhead strength recovery at 8-12 weeks.",
      workStatusGuidelines: "Off work or sedentary duty: 1-2 weeks. Light duty (no overhead work): 2-4 weeks. Full duty: 6-8 weeks."
    }
  ],
  knee: [
    {
      procedure: "ACL Reconstruction",
      cptCodes: ["29888"],
      instructions: {
        immediatePostOp: [
          "Wear knee brace locked in extension for walking, may unlock for sitting/exercises",
          "Apply ice continuously with cold therapy unit or 20 minutes on/off",
          "Elevate the leg above heart level as much as possible for first 72 hours",
          "Begin ankle pumps immediately to prevent blood clots"
        ],
        woundCare: [
          "Keep dressings in place for 48-72 hours",
          "Remove outer dressings after 72 hours, leave steri-strips in place",
          "May shower after 72 hours, pat incisions dry",
          "No soaking or swimming for 3-4 weeks until incisions fully healed"
        ],
        activityRestrictions: [
          "Partial weight bearing with crutches for first 2 weeks, then progressive weight bearing",
          "No pivoting, twisting, or cutting motions for 6 months",
          "No running until cleared by surgeon (typically 4-5 months)",
          "No contact sports until 8-12 months post-op with passing functional testing",
          "No kneeling on the operative knee for 3 months"
        ],
        medications: [
          "Pain medication as prescribed: narcotic for 1-2 weeks, then transition",
          "Aspirin 81mg or 325mg daily for 2-4 weeks for DVT prophylaxis (as directed)",
          "Anti-inflammatory medication after discontinuing narcotics",
          "Start stool softener if taking narcotic medication"
        ],
        physicalTherapy: [
          "Begin PT within 3-5 days of surgery",
          "Weeks 0-2: Quad sets, straight leg raises, patellar mobilization, ROM goals",
          "Weeks 2-6: Progressive weight bearing, closed chain exercises, stationary bike",
          "Weeks 6-12: Full weight bearing, progressive strengthening, balance training",
          "Months 3-6: Agility drills, sport-specific training",
          "Months 6-9: Functional testing, return-to-sport protocol",
          "Attend PT 3 times per week initially, then 2 times per week"
        ],
        followUp: [
          "First post-op visit: 7-10 days",
          "Progress check at 6 weeks, 3 months, 6 months",
          "Functional testing at 6-9 months for return to activity clearance",
          "Annual follow-up for graft assessment"
        ],
        redFlags: [
          "Calf pain, swelling, or redness (possible DVT – seek immediate care)",
          "Fever >101°F",
          "Significant increase in knee swelling or warmth",
          "Inability to perform straight leg raise",
          "Numbness that does not resolve"
        ]
      },
      expectedRecoveryTimeline: "Full recovery: 9-12 months. Walking without crutches: 3-4 weeks. Running: 4-6 months. Full sport clearance: 9-12 months with functional testing.",
      workStatusGuidelines: "Off work: 1-2 weeks. Sedentary duty: 2-4 weeks. Light duty (no standing >4 hours): 6-8 weeks. Medium duty: 3-4 months. Full unrestricted duty: 6-9 months."
    },
    {
      procedure: "Arthroscopic Partial Meniscectomy",
      cptCodes: ["29881"],
      instructions: {
        immediatePostOp: [
          "Weight bearing as tolerated with crutches for 3-7 days",
          "Apply ice for 20 minutes every 2 hours for first 48-72 hours",
          "Elevate the leg when sitting or lying down",
          "Begin gentle knee bending exercises day of surgery"
        ],
        woundCare: [
          "Keep dressings clean and dry for 48 hours",
          "Steri-strips over small portal incisions – leave in place until they fall off",
          "May shower after 48 hours",
          "No baths, pools, or hot tubs for 2 weeks"
        ],
        activityRestrictions: [
          "Crutches for 3-7 days, then wean as tolerated",
          "No squatting or deep knee bending for 2-3 weeks",
          "No running for 4-6 weeks",
          "May drive once off narcotic medications and can bend knee comfortably (typically 3-7 days)"
        ],
        medications: [
          "Narcotic pain medication for 3-5 days",
          "Transition to ibuprofen 400-600mg every 6 hours with food",
          "Acetaminophen as supplement for pain control"
        ],
        physicalTherapy: [
          "Begin PT at 1-2 weeks post-op",
          "Focus on quadriceps strengthening and ROM restoration",
          "Progressive return to normal activities over 4-6 weeks",
          "Typical course: 4-6 weeks of therapy"
        ],
        followUp: [
          "First follow-up: 7-10 days post-op",
          "Progress check at 4-6 weeks",
          "Discharge if recovered at 6-8 weeks"
        ],
        redFlags: [
          "Increasing knee swelling or warmth after initial improvement",
          "Fever >101°F",
          "Calf pain or swelling (possible blood clot)",
          "Inability to straighten the knee fully",
          "Locking or catching (may indicate re-tear or loose body)"
        ]
      },
      expectedRecoveryTimeline: "Most patients return to normal activities in 4-6 weeks. Walking without crutches: 3-7 days. Light exercise: 2-3 weeks. Full activities: 4-6 weeks.",
      workStatusGuidelines: "Off work: 3-7 days. Sedentary duty: 1 week. Light duty: 2-3 weeks. Full duty: 4-6 weeks."
    },
    {
      procedure: "Total Knee Arthroplasty",
      cptCodes: ["27447"],
      instructions: {
        immediatePostOp: [
          "Weight bearing as tolerated with walker or crutches from day 1",
          "Apply ice for 20 minutes, 3-4 times daily",
          "Wear compression stockings (TED hose) for 2-4 weeks",
          "Begin ankle pumps and quad sets immediately after surgery"
        ],
        woundCare: [
          "Keep surgical dressing in place for 48-72 hours",
          "Staples or sutures removed at 2-3 weeks",
          "Keep incision dry until staples are removed",
          "Monitor for signs of infection at the incision"
        ],
        activityRestrictions: [
          "Use walker/crutches for 2-4 weeks, then cane as needed",
          "No kneeling on the operative knee for 6-12 months",
          "Avoid high-impact activities (running, jumping) permanently",
          "No driving for 4-6 weeks (right knee) or 2 weeks (left knee, automatic transmission)",
          "Use elevated toilet seat and shower chair initially"
        ],
        medications: [
          "Blood thinner (aspirin, Eliquis, or Lovenox) for 2-6 weeks as prescribed",
          "Narcotic pain medication, weaning over 2-4 weeks",
          "Transition to acetaminophen and/or anti-inflammatory",
          "Iron supplement if significant blood loss during surgery"
        ],
        physicalTherapy: [
          "Begin PT in hospital, day 1 post-op",
          "Outpatient PT starts 1-2 weeks after discharge, 2-3 times per week",
          "ROM goal: 0° extension, 120° flexion by 6-8 weeks",
          "Progressive strengthening and balance training",
          "Typical PT duration: 6-12 weeks",
          "CPM machine may be used at home for first 2-4 weeks"
        ],
        followUp: [
          "First post-op visit: 2-3 weeks (staple removal)",
          "Progress check: 6 weeks",
          "Outcome assessment: 3 months, 6 months",
          "Annual X-ray follow-up recommended for implant surveillance"
        ],
        redFlags: [
          "Calf pain, redness, or swelling (DVT – seek immediate care)",
          "Chest pain or shortness of breath (PE – call 911)",
          "Fever >101.5°F",
          "Increasing wound drainage after 5 days",
          "Sudden loss of ability to straighten or bend the knee"
        ]
      },
      expectedRecoveryTimeline: "Significant improvement by 6-8 weeks. Walking without assistive device: 4-6 weeks. Maximum improvement: 6-12 months. Full recovery: up to 1 year.",
      workStatusGuidelines: "Off work: 4-8 weeks. Sedentary duty: 6-8 weeks. Light duty: 8-12 weeks. Medium duty: 3-4 months. Heavy labor may require permanent restrictions or job reassignment."
    }
  ],
  hip: [
    {
      procedure: "Total Hip Arthroplasty (Posterior Approach)",
      cptCodes: ["27130"],
      instructions: {
        immediatePostOp: [
          "Weight bearing as tolerated with walker from day 1",
          "Keep abduction pillow between legs while in bed",
          "Apply ice to hip for 20 minutes, 3-4 times daily",
          "Wear compression stockings for 2-4 weeks"
        ],
        woundCare: [
          "Keep dressing in place for 48-72 hours",
          "Staples removed at 2-3 weeks",
          "Keep incision dry until staples are removed",
          "Inspect incision daily for signs of infection"
        ],
        activityRestrictions: [
          "POSTERIOR HIP PRECAUTIONS for 6-12 weeks:",
          "  - Do not bend hip past 90 degrees",
          "  - Do not cross legs or ankles",
          "  - Do not rotate the operative leg inward (no internal rotation)",
          "Use raised toilet seat, shower chair, and reacher/grabber",
          "No driving for 4-6 weeks",
          "No high-impact sports (running, jumping) permanently",
          "Sleep on back or non-operative side with pillow between legs"
        ],
        medications: [
          "Blood thinner for DVT prophylaxis: 2-6 weeks as prescribed",
          "Narcotic pain medication, transition to OTC by 2-4 weeks",
          "Anti-inflammatory medication as tolerated",
          "Iron supplement if needed for post-operative anemia"
        ],
        physicalTherapy: [
          "Inpatient PT begins day 1 post-op (gait training, transfers)",
          "Outpatient PT: 2-3 times per week for 6-12 weeks",
          "Focus on hip strengthening, gait normalization, and balance",
          "Progressive activity advancement: stationary bike at 4 weeks",
          "Pool therapy may begin once incision is fully healed"
        ],
        followUp: [
          "First post-op visit: 2-3 weeks (staple removal)",
          "Progress check: 6 weeks (X-rays)",
          "Outcome assessment: 3 months, 1 year",
          "Long-term: X-ray every 2-5 years for implant monitoring"
        ],
        redFlags: [
          "Sudden sharp pain with a pop (possible dislocation – DO NOT try to reduce; go to ER)",
          "Calf pain, swelling, or redness (DVT)",
          "Chest pain or difficulty breathing (PE – call 911)",
          "Fever >101.5°F",
          "Increased wound drainage or foul odor"
        ]
      },
      expectedRecoveryTimeline: "Walking with a cane: 2-4 weeks. Driving: 4-6 weeks. Full activity (within restrictions): 3-6 months. Maximum improvement: 6-12 months.",
      workStatusGuidelines: "Off work: 4-8 weeks. Sedentary work: 4-6 weeks. Light duty: 6-12 weeks. Medium duty: 3-4 months. Heavy labor: may require permanent modification."
    },
    {
      procedure: "Hip Arthroscopy (Labral Repair + FAI Correction)",
      cptCodes: ["29916", "29914"],
      instructions: {
        immediatePostOp: [
          "Partial weight bearing (20 lbs foot-flat) with crutches for 2-4 weeks",
          "Wear hip brace as instructed (may limit flexion/rotation)",
          "Apply ice to hip for 20 minutes every 2 hours for first 72 hours",
          "Begin CPM (continuous passive motion) machine if prescribed"
        ],
        woundCare: [
          "Small portal incisions (1-2 cm) – keep dry for 48 hours",
          "Steri-strips or sutures removed at 7-10 days",
          "May shower after 48 hours, no soaking for 2 weeks"
        ],
        activityRestrictions: [
          "Crutches for 2-4 weeks with partial weight bearing",
          "No deep squatting or lunging for 6-8 weeks",
          "No running for 3-4 months",
          "Avoid crossing legs for 4 weeks",
          "No prolonged sitting >30 minutes for first 2 weeks"
        ],
        medications: [
          "Narcotic pain medication for 5-7 days",
          "Anti-inflammatory medication as directed (may be delayed to allow healing)",
          "Baby aspirin for DVT prevention for 2-4 weeks",
          "Muscle relaxant as needed for hip spasms"
        ],
        physicalTherapy: [
          "Begin PT within 1 week of surgery",
          "Weeks 0-4: Passive ROM, gentle hip stretching, pool therapy when wounds healed",
          "Weeks 4-8: Active ROM, progressive strengthening, stationary bike",
          "Weeks 8-16: Functional training, sport-specific exercises",
          "Attend PT 2-3 times per week for 3-4 months"
        ],
        followUp: [
          "First post-op: 7-10 days (suture removal)",
          "Progress check: 6 weeks, 3 months",
          "Return-to-sport assessment: 4-6 months"
        ],
        redFlags: [
          "Numbness or tingling in the thigh or genitals that persists >24 hours",
          "Inability to bear any weight on the leg",
          "Fever >101°F",
          "Significant increase in hip swelling",
          "Clicking or locking of the hip"
        ]
      },
      expectedRecoveryTimeline: "Crutch-free walking: 3-4 weeks. Full ROM: 6-8 weeks. Running: 3-4 months. Full sport/heavy activity: 4-6 months.",
      workStatusGuidelines: "Off work: 1-2 weeks. Sedentary duty: 2 weeks. Light duty: 4-6 weeks. Full duty: 3-4 months."
    }
  ],
  spine: [
    {
      procedure: "Lumbar Microdiscectomy",
      cptCodes: ["63030"],
      instructions: {
        immediatePostOp: [
          "Walk 10-15 minutes every 2-3 hours starting day of surgery",
          "Apply ice to the incision area for 15-20 minutes every few hours",
          "Use log-roll technique to get in and out of bed",
          "Sleep on back or side with pillow between knees"
        ],
        woundCare: [
          "Keep incision dry and covered for 48-72 hours",
          "Sutures or staples removed at 10-14 days",
          "May shower after 48-72 hours, no soaking for 4 weeks",
          "No creams or ointments on the incision unless directed"
        ],
        activityRestrictions: [
          "No bending, lifting >10 lbs, or twisting (BLT precautions) for 4-6 weeks",
          "No prolonged sitting >30 minutes at a time for 2-4 weeks",
          "Walking is encouraged – gradually increase distance",
          "No driving for 1-2 weeks (or while on narcotics)",
          "No strenuous exercise for 6-8 weeks"
        ],
        medications: [
          "Narcotic pain medication for 1-2 weeks, then transition to OTC",
          "Muscle relaxant (cyclobenzaprine) for 1-2 weeks as needed",
          "Anti-inflammatory medication after 1-2 weeks (allows healing)",
          "Gabapentin if nerve pain persists (as prescribed)"
        ],
        physicalTherapy: [
          "Begin PT at 4-6 weeks post-op",
          "Core stabilization and spine mechanics education",
          "Progressive strengthening over 6-8 weeks",
          "Ergonomic training for return to work",
          "Home exercise program emphasis for long-term spine health"
        ],
        followUp: [
          "First post-op visit: 2 weeks",
          "Progress check: 6 weeks",
          "Final assessment: 3 months"
        ],
        redFlags: [
          "New or worsening leg weakness or numbness",
          "Loss of bladder or bowel control (EMERGENCY – go to ER immediately)",
          "Fever >101°F",
          "Wound drainage, redness, or opening",
          "Severe headache when upright (possible CSF leak)"
        ]
      },
      expectedRecoveryTimeline: "Leg pain relief: often immediate post-op. Walking comfortably: 1-2 weeks. Driving: 1-2 weeks. Full recovery: 6-12 weeks.",
      workStatusGuidelines: "Off work: 1-2 weeks (sedentary workers). Sedentary duty: 2-3 weeks. Light duty: 4-6 weeks. Medium duty: 6-8 weeks. Heavy duty: 8-12 weeks. 10% re-herniation rate."
    },
    {
      procedure: "Anterior Cervical Discectomy and Fusion (ACDF)",
      cptCodes: ["22551", "22552"],
      instructions: {
        immediatePostOp: [
          "Wear cervical collar as directed (typically 4-6 weeks)",
          "Apply ice to the front of the neck for 15-20 minutes, several times daily",
          "Sleep with head slightly elevated (extra pillow or wedge)",
          "Eat soft foods for the first few days (sore throat is normal)"
        ],
        woundCare: [
          "Anterior incision along a skin crease – steri-strips or glue closure",
          "Keep dry for 48-72 hours",
          "Steri-strips will fall off in 7-10 days",
          "Mild bruising and swelling of the throat is expected for 1-2 weeks"
        ],
        activityRestrictions: [
          "Wear cervical collar as prescribed (rigid or soft)",
          "No lifting >10 lbs for 6 weeks",
          "No driving while wearing cervical collar",
          "Avoid bending or twisting the neck for 6 weeks",
          "No contact sports or high-risk activities for 3-6 months"
        ],
        medications: [
          "Narcotic pain medication for 1-2 weeks",
          "Muscle relaxant for neck spasms",
          "Throat lozenges or spray for sore throat (2-4 weeks duration)",
          "Calcium and Vitamin D supplement to support bone fusion"
        ],
        physicalTherapy: [
          "Begin gentle neck exercises at 6-8 weeks (after fusion shows early healing)",
          "Isometric cervical strengthening, postural training",
          "Progressive ROM after collar discontinuation",
          "Typical course: 6-8 weeks of therapy",
          "Avoid aggressive cervical manipulation permanently"
        ],
        followUp: [
          "First post-op visit: 2 weeks",
          "X-ray at 6 weeks to assess fusion progress",
          "CT scan at 3-6 months to confirm fusion (if indicated)",
          "Final assessment at 6-12 months"
        ],
        redFlags: [
          "Difficulty breathing or swallowing (may indicate swelling – seek immediate care)",
          "New or worsening arm weakness or numbness",
          "Voice changes that persist >2 weeks",
          "Fever >101°F",
          "Neck swelling or wound drainage"
        ]
      },
      expectedRecoveryTimeline: "Arm pain relief: often immediate. Collar discontinuation: 4-6 weeks. Driving: after collar removal. Full fusion: 3-6 months. Maximum recovery: 6-12 months.",
      workStatusGuidelines: "Off work: 2-4 weeks. Sedentary (with collar): 2-4 weeks. Light duty (after collar off): 6-8 weeks. Medium duty: 3-4 months. Heavy duty: 4-6 months (if cleared)."
    }
  ],
  "hand-wrist": [
    {
      procedure: "Carpal Tunnel Release",
      cptCodes: ["64721"],
      instructions: {
        immediatePostOp: [
          "Keep hand elevated above heart level for 48-72 hours",
          "Wiggle fingers frequently to reduce swelling",
          "Apply ice over the bandage for 15-20 minutes every few hours",
          "Keep the bulky dressing in place until follow-up"
        ],
        woundCare: [
          "Keep dressing clean and dry for 5-7 days",
          "Dressing changed at first post-op visit",
          "Sutures removed at 10-14 days",
          "Scar massage with lotion starting at 3 weeks to prevent adhesions"
        ],
        activityRestrictions: [
          "No heavy gripping or lifting >5 lbs for 3-4 weeks",
          "Light finger motion and daily activities are encouraged immediately",
          "May drive once off narcotic medications (typically 3-5 days)",
          "No pushing with the heel of the hand for 4-6 weeks",
          "Pillar pain (palm soreness) is normal and may last 2-3 months"
        ],
        medications: [
          "Narcotic pain medication for 3-5 days",
          "Transition to ibuprofen or acetaminophen",
          "Ice and elevation are the best pain management"
        ],
        physicalTherapy: [
          "Usually not required for straightforward carpal tunnel release",
          "If stiffness persists at 4 weeks, PT may be prescribed",
          "Home exercises: tendon gliding, finger ROM, grip strengthening at 4 weeks",
          "Desensitization exercises for scar sensitivity"
        ],
        followUp: [
          "First post-op visit: 7-10 days",
          "Suture removal: 10-14 days",
          "Final check: 4-6 weeks"
        ],
        redFlags: [
          "Increasing numbness or weakness in fingers",
          "Fever >101°F",
          "Excessive swelling or discoloration of fingers",
          "Wound reopening or drainage",
          "Loss of finger motion"
        ]
      },
      expectedRecoveryTimeline: "Symptom relief: often within days for nighttime numbness. Grip strength recovery: 4-8 weeks. Pillar pain resolution: 2-3 months. Full recovery: 6-8 weeks.",
      workStatusGuidelines: "Off work: 3-7 days (desk work). Sedentary duty: 1 week. Light duty: 2-3 weeks. Medium duty: 4-6 weeks. Heavy manual labor: 6-8 weeks."
    },
    {
      procedure: "Trigger Finger Release",
      cptCodes: ["26055"],
      instructions: {
        immediatePostOp: [
          "Keep hand elevated for 24-48 hours",
          "Begin gentle finger bending and straightening immediately",
          "Keep bandage clean and dry",
          "Apply ice for 15-20 minutes several times daily"
        ],
        woundCare: [
          "Small incision (1-2 cm) at base of finger – sutures or steri-strips",
          "Keep dry for 48 hours",
          "Sutures removed at 10-14 days if present",
          "Scar massage at 3 weeks"
        ],
        activityRestrictions: [
          "Light use of hand immediately – finger motion is encouraged",
          "No heavy gripping or lifting >5 lbs for 2-3 weeks",
          "May drive once comfortable (typically 2-3 days)",
          "Most daily activities can be resumed within 1 week"
        ],
        medications: [
          "Over-the-counter pain medication is usually sufficient",
          "Short course of narcotic pain medication if needed (1-3 days)",
          "Ice and elevation for swelling"
        ],
        physicalTherapy: [
          "Rarely needed – home exercises are usually sufficient",
          "Active finger flexion and extension exercises",
          "If stiffness persists beyond 3-4 weeks, refer for therapy"
        ],
        followUp: [
          "First post-op visit: 7-10 days",
          "Final check: 3-4 weeks"
        ],
        redFlags: [
          "Persistent triggering after surgery",
          "Infection signs: redness, warmth, drainage",
          "Numbness along the side of the finger (digital nerve injury)",
          "Inability to fully straighten or bend the finger"
        ]
      },
      expectedRecoveryTimeline: "Immediate resolution of triggering. Full use of hand: 2-3 weeks. Complete recovery: 3-4 weeks.",
      workStatusGuidelines: "Off work: 1-3 days. Light/modified duty: 1-2 weeks. Full duty: 3-4 weeks."
    }
  ],
  "foot-ankle": [
    {
      procedure: "Achilles Tendon Repair",
      cptCodes: ["27650"],
      instructions: {
        immediatePostOp: [
          "Non-weight bearing in a splint or cast for 2 weeks",
          "Keep leg elevated above heart level as much as possible",
          "Apply ice above the cast/splint to reduce swelling",
          "Use crutches or knee scooter for mobility"
        ],
        woundCare: [
          "Keep cast/splint dry at all times",
          "Incision check at first post-op visit (2 weeks)",
          "Sutures removed at 2-3 weeks",
          "Wound healing is critical – Achilles skin is prone to complications"
        ],
        activityRestrictions: [
          "Non-weight bearing for 2-4 weeks",
          "Transition to walking boot (equinus position) at 2-4 weeks",
          "Progressive weight bearing in boot: weeks 4-8",
          "Boot with heel wedges, gradually removed over 4-6 weeks",
          "No running for 4-6 months",
          "No jumping or sprinting for 6-9 months"
        ],
        medications: [
          "Narcotic pain medication for 1-2 weeks",
          "Blood thinner (aspirin or Lovenox) for DVT prevention during non-weight bearing period",
          "Transition to acetaminophen/ibuprofen",
          "Vitamin C for wound healing support"
        ],
        physicalTherapy: [
          "Begin gentle ankle ROM in boot at 4 weeks",
          "Formal PT begins at 6-8 weeks: ROM, progressive strengthening",
          "Eccentric heel drop exercises (gold standard for Achilles rehab)",
          "Progressive return to jogging at 4-5 months",
          "Full sport at 6-9 months with functional testing"
        ],
        followUp: [
          "First post-op: 2 weeks (cast change, wound check)",
          "Boot transition: 4 weeks",
          "Progress check: 6 weeks, 3 months, 6 months"
        ],
        redFlags: [
          "Severe calf pain or swelling (DVT)",
          "Sudden 'pop' or pain suggesting re-rupture",
          "Wound breakdown or opening (high risk in this area)",
          "Fever >101°F",
          "Inability to push down on gas pedal (loss of push-off)"
        ]
      },
      expectedRecoveryTimeline: "Weight bearing in boot: 4-6 weeks. Walking in shoes: 8-12 weeks. Running: 4-6 months. Full sport/labor: 6-9 months.",
      workStatusGuidelines: "Off work: 2-4 weeks (desk work). Sedentary duty: 2-4 weeks. Walking duties: 8-12 weeks. Full duty (standing/walking heavy): 5-6 months. Re-rupture rate: 3-5% surgical, 10-12% non-surgical."
    },
    {
      procedure: "Ankle ORIF (Open Reduction Internal Fixation)",
      cptCodes: ["27792", "27814"],
      instructions: {
        immediatePostOp: [
          "Non-weight bearing in a splint for 2 weeks",
          "Elevate above heart level and apply ice around splint",
          "Use crutches or knee scooter",
          "Wiggle toes frequently to maintain circulation"
        ],
        woundCare: [
          "Keep splint/cast completely dry",
          "Incision check and suture/staple removal at 2 weeks",
          "Transition to removable boot or cast at 2 weeks",
          "Monitor hardware sites for irritation"
        ],
        activityRestrictions: [
          "Non-weight bearing for 6 weeks",
          "Transition to weight bearing in boot at 6 weeks (with X-ray confirmation)",
          "Progressive weight bearing weeks 6-10",
          "Transition to supportive shoe at 10-12 weeks",
          "No running or impact activities for 3-4 months"
        ],
        medications: [
          "Narcotic pain medication for 1-2 weeks",
          "DVT prophylaxis (aspirin or Lovenox) during non-weight bearing period",
          "Calcium and Vitamin D for bone healing",
          "Anti-inflammatory after 6 weeks (to not interfere with bone healing)"
        ],
        physicalTherapy: [
          "Begin PT at 6 weeks when weight bearing starts",
          "Focus on ankle ROM, proprioception, and strengthening",
          "Progressive gait training, balance exercises",
          "Typical course: 8-12 weeks of therapy"
        ],
        followUp: [
          "Post-op visit: 2 weeks (suture removal)",
          "X-ray and weight bearing decision: 6 weeks",
          "Progress check: 10-12 weeks",
          "Hardware removal discussion: 12-18 months if symptomatic"
        ],
        redFlags: [
          "Toes turning blue, numb, or very swollen (compartment syndrome risk)",
          "Cast/splint feels too tight",
          "Fever >101°F or foul odor from cast",
          "Calf pain or swelling (DVT)",
          "Pain not improving after 2 weeks"
        ]
      },
      expectedRecoveryTimeline: "Weight bearing: 6 weeks. Walking without boot: 10-12 weeks. Full recovery: 3-6 months. Hardware may be removed at 12-18 months if bothersome.",
      workStatusGuidelines: "Off work: 2-6 weeks depending on job. Sedentary duty: 2-3 weeks. Light duty (seated): 6 weeks. Walking duty: 10-12 weeks. Full duty: 3-4 months. 10-20% may need hardware removal."
    }
  ]
};

export default function LibraryPage() {
  const [activeTab, setActiveTab] = useState("education");
  const [selectedRegion, setSelectedRegion] = useState("shoulder");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedCondition, setExpandedCondition] = useState<string | null>(null);
  const [expandedProcedure, setExpandedProcedure] = useState<string | null>(null);

  const filteredConditions = CONDITIONS[selectedRegion]?.filter(c =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.icd10.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.overview.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  const filteredProcedures = POST_OP_PAPERWORK[selectedRegion]?.filter(p =>
    p.procedure.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.cptCodes.some(c => c.includes(searchQuery))
  ) || [];

  const handlePrint = (procedureIndex: number) => {
    const procedure = POST_OP_PAPERWORK[selectedRegion]?.[procedureIndex];
    if (!procedure) return;

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>Post-Operative Instructions - ${procedure.procedure}</title>
          <style>
            body { font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; color: #1a1a1a; }
            h1 { font-size: 20px; border-bottom: 2px solid #4F46E5; padding-bottom: 8px; color: #4F46E5; }
            h2 { font-size: 16px; margin-top: 20px; color: #374151; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px; }
            ul { padding-left: 20px; }
            li { margin-bottom: 6px; font-size: 13px; line-height: 1.5; }
            .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
            .cpt { color: #6b7280; font-size: 13px; }
            .timeline { background: #f3f4f6; padding: 12px; border-radius: 6px; margin: 16px 0; font-size: 13px; }
            .work-status { background: #eef2ff; padding: 12px; border-radius: 6px; font-size: 13px; }
            .red-flags { border: 2px solid #ef4444; padding: 12px; border-radius: 6px; }
            .red-flags h2 { color: #ef4444; }
            .patient-info { border: 1px solid #d1d5db; padding: 12px; border-radius: 6px; margin-bottom: 20px; }
            .patient-info label { font-weight: bold; display: inline-block; width: 120px; }
            .patient-info input { border-bottom: 1px solid #9ca3af; width: 250px; padding: 2px; }
            .signature-line { margin-top: 40px; display: flex; justify-content: space-between; }
            .signature-line div { text-align: center; }
            .signature-line .line { border-top: 1px solid #1a1a1a; width: 200px; margin-top: 40px; padding-top: 4px; font-size: 12px; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Post-Operative Instructions: ${procedure.procedure}</h1>
          </div>
          <p class="cpt">CPT Code(s): ${procedure.cptCodes.join(', ')}</p>

          <div class="patient-info">
            <p><label>Patient Name:</label> ______________________________</p>
            <p><label>Date of Surgery:</label> ______________________________</p>
            <p><label>Surgeon:</label> ______________________________</p>
          </div>

          <h2>Immediate Post-Operative Care</h2>
          <ul>${procedure.instructions.immediatePostOp.map(i => `<li>${i}</li>`).join('')}</ul>

          <h2>Wound Care</h2>
          <ul>${procedure.instructions.woundCare.map(i => `<li>${i}</li>`).join('')}</ul>

          <h2>Activity Restrictions</h2>
          <ul>${procedure.instructions.activityRestrictions.map(i => `<li>${i}</li>`).join('')}</ul>

          <h2>Medications</h2>
          <ul>${procedure.instructions.medications.map(i => `<li>${i}</li>`).join('')}</ul>

          <h2>Physical Therapy</h2>
          <ul>${procedure.instructions.physicalTherapy.map(i => `<li>${i}</li>`).join('')}</ul>

          <h2>Follow-Up Appointments</h2>
          <ul>${procedure.instructions.followUp.map(i => `<li>${i}</li>`).join('')}</ul>

          <div class="red-flags">
            <h2>Warning Signs - Call Your Surgeon Immediately If You Experience:</h2>
            <ul>${procedure.instructions.redFlags.map(i => `<li>${i}</li>`).join('')}</ul>
          </div>

          <div class="timeline">
            <h2 style="margin-top: 0;">Expected Recovery Timeline</h2>
            <p>${procedure.expectedRecoveryTimeline}</p>
          </div>

          ${procedure.workStatusGuidelines ? `
          <div class="work-status">
            <h2 style="margin-top: 0;">Work Status Guidelines</h2>
            <p>${procedure.workStatusGuidelines}</p>
          </div>
          ` : ''}

          <div class="signature-line">
            <div>
              <div class="line">Patient Signature</div>
            </div>
            <div>
              <div class="line">Date</div>
            </div>
            <div>
              <div class="line">Physician Signature</div>
            </div>
          </div>

          <script>window.print();</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 to-indigo-50/30 dark:from-slate-950 dark:to-indigo-950/20">
      <Sidebar />
      <main className="flex-1 overflow-y-auto p-4 md:p-6 pt-16 md:pt-6">
        <div className="max-w-6xl mx-auto">
          <div className="mb-6">
            <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
              Orthopedic Library
            </h1>
            <p className="text-slate-600 dark:text-slate-400 mt-1">
              Educational materials and post-operative paperwork for common orthopedic conditions
            </p>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList className="grid w-full max-w-md grid-cols-2">
              <TabsTrigger value="education" className="flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                Conditions
              </TabsTrigger>
              <TabsTrigger value="postop" className="flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Post-Op Paperwork
              </TabsTrigger>
            </TabsList>

            <div className="flex flex-col md:flex-row gap-4 mb-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
                <Input
                  placeholder={activeTab === "education" ? "Search conditions, ICD-10 codes..." : "Search procedures, CPT codes..."}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 mb-4">
              {BODY_REGIONS.map(region => {
                const Icon = region.icon;
                return (
                  <Button
                    key={region.id}
                    variant={selectedRegion === region.id ? "default" : "outline"}
                    size="sm"
                    onClick={() => {
                      setSelectedRegion(region.id);
                      setExpandedCondition(null);
                      setExpandedProcedure(null);
                    }}
                    className={selectedRegion === region.id
                      ? "bg-indigo-600 hover:bg-indigo-700 text-white"
                      : "hover:border-indigo-300 dark:hover:border-indigo-700"
                    }
                  >
                    <Icon className="w-4 h-4 mr-1" />
                    {region.label}
                  </Button>
                );
              })}
            </div>

            <TabsContent value="education" className="space-y-4">
              {filteredConditions.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center text-slate-500">
                    No conditions found matching your search.
                  </CardContent>
                </Card>
              ) : (
                <Accordion
                  type="single"
                  collapsible
                  value={expandedCondition || ""}
                  onValueChange={(v) => setExpandedCondition(v || null)}
                >
                  {filteredConditions.map((condition, idx) => (
                    <AccordionItem key={idx} value={condition.name} className="border rounded-lg mb-3 px-1 bg-white dark:bg-slate-900/60 shadow-sm">
                      <AccordionTrigger className="px-4 py-3 hover:no-underline">
                        <div className="flex items-center gap-3 text-left">
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {condition.name}
                            </div>
                            <Badge variant="secondary" className="mt-1 font-mono text-xs">
                              ICD-10: {condition.icd10}
                            </Badge>
                          </div>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="px-4 pb-4">
                        <div className="space-y-5">
                          <div>
                            <h4 className="font-semibold text-sm text-indigo-700 dark:text-indigo-400 mb-2">Overview</h4>
                            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{condition.overview}</p>
                          </div>

                          <div>
                            <h4 className="font-semibold text-sm text-indigo-700 dark:text-indigo-400 mb-2">Common Symptoms</h4>
                            <ul className="space-y-1">
                              {condition.commonSymptoms.map((s, i) => (
                                <li key={i} className="text-sm text-slate-700 dark:text-slate-300 flex items-start gap-2">
                                  <span className="text-indigo-500 mt-1">•</span>
                                  {s}
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div>
                            <h4 className="font-semibold text-sm text-indigo-700 dark:text-indigo-400 mb-2">Diagnostic Workup</h4>
                            <ul className="space-y-1">
                              {condition.diagnosticWorkup.map((d, i) => (
                                <li key={i} className="text-sm text-slate-700 dark:text-slate-300 flex items-start gap-2">
                                  <span className="text-indigo-500 mt-1">•</span>
                                  {d}
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div>
                            <h4 className="font-semibold text-sm text-indigo-700 dark:text-indigo-400 mb-2">Treatment Options</h4>
                            <ul className="space-y-1">
                              {condition.treatmentOptions.map((t, i) => (
                                <li key={i} className="text-sm text-slate-700 dark:text-slate-300 flex items-start gap-2">
                                  <span className="text-indigo-500 mt-1">•</span>
                                  {t}
                                </li>
                              ))}
                            </ul>
                          </div>

                          {condition.workersCompNotes && (
                            <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
                              <h4 className="font-semibold text-sm text-amber-800 dark:text-amber-400 mb-2">
                                Workers' Compensation Notes
                              </h4>
                              <p className="text-sm text-amber-900 dark:text-amber-300 leading-relaxed">
                                {condition.workersCompNotes}
                              </p>
                            </div>
                          )}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              )}
            </TabsContent>

            <TabsContent value="postop" className="space-y-4">
              {filteredProcedures.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center text-slate-500">
                    No procedures found matching your search.
                  </CardContent>
                </Card>
              ) : (
                <Accordion
                  type="single"
                  collapsible
                  value={expandedProcedure || ""}
                  onValueChange={(v) => setExpandedProcedure(v || null)}
                >
                  {filteredProcedures.map((proc, idx) => (
                    <AccordionItem key={idx} value={proc.procedure} className="border rounded-lg mb-3 px-1 bg-white dark:bg-slate-900/60 shadow-sm">
                      <AccordionTrigger className="px-4 py-3 hover:no-underline">
                        <div className="flex items-center gap-3 text-left flex-1">
                          <div className="flex-1">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {proc.procedure}
                            </div>
                            <div className="flex gap-1 mt-1">
                              {proc.cptCodes.map(code => (
                                <Badge key={code} variant="outline" className="font-mono text-xs">
                                  CPT: {code}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="px-4 pb-4">
                        <div className="space-y-5">
                          <div className="flex justify-end">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handlePrint(idx)}
                              className="gap-2"
                            >
                              <Printer className="w-4 h-4" />
                              Print Patient Copy
                            </Button>
                          </div>

                          <InstructionSection title="Immediate Post-Operative Care" items={proc.instructions.immediatePostOp} />
                          <InstructionSection title="Wound Care" items={proc.instructions.woundCare} />
                          <InstructionSection title="Activity Restrictions" items={proc.instructions.activityRestrictions} />
                          <InstructionSection title="Medications" items={proc.instructions.medications} />
                          <InstructionSection title="Physical Therapy" items={proc.instructions.physicalTherapy} />
                          <InstructionSection title="Follow-Up Schedule" items={proc.instructions.followUp} />

                          <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-lg p-4">
                            <h4 className="font-semibold text-sm text-red-700 dark:text-red-400 mb-2">
                              Warning Signs - When to Call Your Surgeon
                            </h4>
                            <ul className="space-y-1">
                              {proc.instructions.redFlags.map((item, i) => (
                                <li key={i} className="text-sm text-red-800 dark:text-red-300 flex items-start gap-2">
                                  <span className="text-red-500 mt-1">⚠</span>
                                  {item}
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 rounded-lg p-4">
                            <h4 className="font-semibold text-sm text-indigo-700 dark:text-indigo-400 mb-2">
                              Expected Recovery Timeline
                            </h4>
                            <p className="text-sm text-indigo-900 dark:text-indigo-300 leading-relaxed">
                              {proc.expectedRecoveryTimeline}
                            </p>
                          </div>

                          {proc.workStatusGuidelines && (
                            <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
                              <h4 className="font-semibold text-sm text-amber-800 dark:text-amber-400 mb-2">
                                Work Status Guidelines
                              </h4>
                              <p className="text-sm text-amber-900 dark:text-amber-300 leading-relaxed">
                                {proc.workStatusGuidelines}
                              </p>
                            </div>
                          )}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}

function InstructionSection({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h4 className="font-semibold text-sm text-indigo-700 dark:text-indigo-400 mb-2">{title}</h4>
      <ul className="space-y-1">
        {items.map((item, i) => (
          <li key={i} className="text-sm text-slate-700 dark:text-slate-300 flex items-start gap-2">
            <span className="text-indigo-500 mt-1">•</span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
