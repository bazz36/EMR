// MTUS Guideline Scribe Templates for Workers' Compensation Documentation
// Based on California Division of Workers' Compensation Medical Treatment Utilization Schedule
// Enhanced with ACOEM Guidelines (2018-2025) recommendation levels

import { ACOEMRecommendationLevel } from "./mtus-guidelines-database";

export interface MTUSScribeTemplate {
  category: string;
  bodyPart: string;
  treatmentType: string;
  cptCodes: string[];
  frequency: string;
  duration: string;
  authorizationText: string;
  mtusReference: string;
  indication: string;
  rationale?: string;
  acoemLevel?: ACOEMRecommendationLevel;
  acoemCitation?: string;
  guidelineYear?: number;
}

export interface PhysicalExamTemplate {
  bodyPart: string;
  examType: string;
  template: string;
}

// CERVICAL SPINE TEMPLATES - Enhanced with ACOEM 2018 Evidence Levels
export const CERVICAL_TEMPLATES: MTUSScribeTemplate[] = [
  {
    category: "Cervical",
    bodyPart: "Cervical Spine",
    treatmentType: "Physical Therapy",
    cptCodes: ["97110", "97140", "97530"],
    frequency: "2-3 times per week",
    duration: "6 weeks",
    authorizationText: "I am requesting authorization for physical therapy to the cervical spine (97110, 97140, 97530), 2-3 times per week for 6 weeks. Per ACOEM Cervical and Thoracic Spine Disorders Guideline (2018), physical therapy including strengthening and stabilization exercises is STRONGLY RECOMMENDED (Level A) for the treatment of acute, subacute, or chronic cervicothoracic pain. Evidence: High-quality evidence supports active therapy as first-line treatment. Patient has documented functional deficits and rehabilitation potential.",
    mtusReference: "ACOEM Cervical and Thoracic Spine Disorders Guideline, October 2018 - Physical Therapy Section",
    indication: "Acute, subacute, or chronic cervicothoracic pain",
    acoemLevel: "A",
    acoemCitation: "ACOEM C/T Spine Guidelines 2018 - Strengthening and Stabilization Exercises",
    guidelineYear: 2018
  },
  {
    category: "Cervical",
    bodyPart: "Cervical Spine",
    treatmentType: "Manipulation/Chiropractic",
    cptCodes: ["98940", "98941"],
    frequency: "2 times per week",
    duration: "3 weeks",
    authorizationText: "I am requesting authorization for spinal manipulation to the cervical spine (98940, 98941), 2 times per week for 3 weeks. Per ACOEM Cervical and Thoracic Spine Disorders Guideline (2018), manipulation is STRONGLY RECOMMENDED (Level A) for acute and subacute neck pain without radiculopathy. Therapeutic care: Trial of 6 visits over 2 weeks, with evidence of objective functional improvement, up to 18 visits over 6-8 weeks per MTUS guidelines.",
    mtusReference: "ACOEM C/T Spine Guidelines 2018 - Manual Therapy Section; MTUS 8 C.C.R. §§9792.20",
    indication: "Acute or subacute mechanical cervical spine pain without radiculopathy",
    acoemLevel: "A",
    acoemCitation: "ACOEM C/T Spine Guidelines 2018 - Manipulation for Acute/Subacute Neck Pain",
    guidelineYear: 2018
  },
  {
    category: "Cervical",
    bodyPart: "Cervical Spine",
    treatmentType: "Acupuncture",
    cptCodes: ["97810", "97811"],
    frequency: "2 times per week",
    duration: "3 weeks",
    authorizationText: "I am requesting authorization for acupuncture to the cervical spine (97810, 97811), 2 times per week for 3 weeks. Per ACOEM Cervical and Thoracic Spine Disorders Guideline (2018), acupuncture is RECOMMENDED (Level C) for chronic cervicothoracic pain as an adjunct to facilitate more effective treatments. Indication: Chronic cervicothoracic pain patient who has had prior conservative treatment including physical therapy and medications.",
    mtusReference: "ACOEM C/T Spine Guidelines 2018 - Acupuncture Section; MTUS Chronic Pain Guidelines",
    indication: "Chronic cervicothoracic pain with or without radicular symptoms",
    acoemLevel: "C",
    acoemCitation: "ACOEM C/T Spine Guidelines 2018 - Acupuncture for Chronic Pain",
    guidelineYear: 2018
  },
  {
    category: "Cervical",
    bodyPart: "Cervical Spine",
    treatmentType: "Physical Therapy",
    cptCodes: ["97110"],
    frequency: "2 times per week",
    duration: "3 weeks",
    authorizationText: "I am requesting authorization for physical therapy to the cervical spine (97110), 2 times per week for 3 weeks. As per MTUS guidelines, physical therapy is recommended for cervicothoracic pain to improve functional capacity and reduce disability.",
    mtusReference: "MTUS - Physical Therapy for Cervicothoracic Pain",
    indication: "Cervical spine dysfunction requiring therapeutic exercise"
  },
  {
    category: "Cervical",
    bodyPart: "Cervical Spine",
    treatmentType: "Shockwave Therapy Initial",
    cptCodes: ["99199"],
    frequency: "once per week",
    duration: "6 weeks",
    authorizationText: "I am requesting authorization for Shockwave treatment to the cervical spine (99199), once per week for 6 weeks. In compliance with the California Code of Regulation 9792.5, I submit a Request for Authorization for Extracorporeal Shockwave Therapy (ESWT).",
    mtusReference: "California Code of Regulation 9792.5 - ESWT",
    indication: "Chronic cervical pain unresponsive to conservative treatment"
  },
  {
    category: "Cervical",
    bodyPart: "Cervical Spine",
    treatmentType: "Shockwave Therapy Continuation",
    cptCodes: ["99199"],
    frequency: "once per week",
    duration: "3 weeks",
    authorizationText: "The patient has now completed 6 sessions of shockwave to the cervical spine as previously requested. The patient reports improvement in function and in their pain levels. So, I am requesting authorization for Shockwave treatment to the cervical spine, once per week for 3 additional weeks. In compliance with the California Code of Regulation 9792.5, I submit a Request for Authorization for Extracorporeal Shockwave Therapy (ESWT).",
    mtusReference: "California Code of Regulation 9792.5 - ESWT",
    indication: "Continued improvement following initial ESWT course"
  },
  {
    category: "Cervical",
    bodyPart: "Cervical Spine",
    treatmentType: "MRI",
    cptCodes: ["72141"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for an MRI of the cervical spine w/o contrast (72141). ACOEM Guidelines, 2nd Edition, Chapter 8 – Neck and Upper Back Complaints, page 179, Table 8-7. Ability of Various Techniques to Identify and Define Neck and Upper Back Pathology. \"Imaging, Radiography, Computed tomography, CT, MRI, Myelo-CT and Myelography.\"",
    mtusReference: "ACOEM Guidelines, 2nd Edition, Chapter 8 - Neck and Upper Back Complaints",
    indication: "Suspected cervical spine pathology requiring advanced imaging"
  },
  {
    category: "Cervical",
    bodyPart: "Cervical Spine",
    treatmentType: "X-ray",
    cptCodes: ["72040"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for an x-ray of the cervical spine (72040). As per MTUS guidelines, the following is stated under X-ray for Acute Cervicothoracic Pain with Red Flags or Subacute or Chronic Cervicothoracic Pain. Recommendation: X-ray is recommended for acute cervicothoracic pain with red flags for fracture or serious systemic illness, subacute cervicothoracic pain that is not improving, or chronic cervicothoracic pain. Rationale: X-rays are non-invasive, low to moderate cost, and provide useful diagnostic information.",
    mtusReference: "MTUS - X-ray for Cervicothoracic Pain",
    indication: "Acute cervicothoracic pain with red flags or chronic pain"
  },
  {
    category: "Cervical",
    bodyPart: "Cervical Spine",
    treatmentType: "EMG/NCV",
    cptCodes: ["95860", "95861", "95885", "95886"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for an EMG/NCV study of the bilateral upper extremities. As per MTUS Guidelines, the following is stated under EMG with Upper Extremity Symptoms. Recommendation: Electrodiagnostic studies, which must include needle EMG, are recommended where a CT or MRI is equivocal and there is ongoing upper extremity pain that raise questions about whether there may be a neurological compromise that may be identifiable (i.e., upper extremity symptoms consistent with radiculopathy or peripheral nerve entrapment).",
    mtusReference: "MTUS - EMG with Upper Extremity Symptoms",
    indication: "Upper extremity symptoms with equivocal imaging"
  },
  {
    category: "Cervical",
    bodyPart: "Cervical Spine",
    treatmentType: "CT Scan",
    cptCodes: ["72125", "72126", "72127"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for a CT scan of the cervical spine. CT imaging is indicated to further evaluate bony pathology or when MRI is contraindicated.",
    mtusReference: "MTUS - Advanced Imaging for Cervical Spine",
    indication: "Evaluation of bony pathology or MRI contraindicated"
  },
  {
    category: "Cervical",
    bodyPart: "Cervical Spine",
    treatmentType: "Epidural Steroid Injection",
    cptCodes: ["64722", "62284", "77003"],
    frequency: "as indicated",
    duration: "series of up to 3",
    authorizationText: "I am requesting authorization for a cervical epidural steroid injection (CPT 64722, 62284, 77003) under local MAC sedation. After I reviewed the available diagnostic studies, the patient's subjective complaints, and my physical examination, my findings are the patient exhibits cervical pain that has a focal dermatomal radicular pain distribution. If under fluoroscopic guidance an epidural steroid injection can be placed at the affected disc level, the medication should reduce inflammation around the irritated nerve root and provide both diagnostic and therapeutic relief.",
    mtusReference: "MTUS - Epidural Steroid Injections for Radicular Pain",
    indication: "Cervical radicular pain with documented nerve root compression"
  },
  {
    category: "Cervical",
    bodyPart: "Cervical Spine",
    treatmentType: "Neurosurgeon Consultation",
    cptCodes: ["99243", "99244", "99245"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for a Neurosurgeon consultation to address treatment of the cervical spine.",
    mtusReference: "MTUS - Specialist Consultation",
    indication: "Complex cervical pathology requiring surgical evaluation"
  }
];

// THORACIC SPINE TEMPLATES
export const THORACIC_TEMPLATES: MTUSScribeTemplate[] = [
  {
    category: "Thoracic",
    bodyPart: "Thoracic Spine",
    treatmentType: "Acupuncture",
    cptCodes: ["97810", "97811"],
    frequency: "2 times per week",
    duration: "3 weeks",
    authorizationText: "I am requesting authorization for acupuncture to the thoracic spine (97810,97811) 2 times per week for 3 weeks. As per MTUS guidelines, the following is recommended under Acupuncture for Chronic Cervicothoracic Pain. Recommendation: Acupuncture is recommended for select use in chronic cervicothoracic pain with or without radicular symptoms as an adjunct to facilitate more effective treatments. Indications: As an adjunct treatment option for chronic cervicothoracic pain as a limited trial to assess efficacy.",
    mtusReference: "MTUS - Acupuncture for Chronic Cervicothoracic Pain",
    indication: "Chronic thoracic pain"
  },
  {
    category: "Thoracic",
    bodyPart: "Thoracic Spine",
    treatmentType: "Chiropractic Treatment",
    cptCodes: ["98940"],
    frequency: "2 times per week",
    duration: "3 weeks",
    authorizationText: "I am requesting authorization for chiropractic manipulation to the thoracic spine (98940), 2 times per week for 3 weeks with therapeutic exercises and adjustments as needed. As per MTUS Guidelines, the following is stated under Manual Therapy and Manipulation: \"Recommendations: Therapeutic care – Trial of 6 visits over 2 weeks, with evidence of objective functional improvement, a total of up to 18 visits over 6-8 weeks. (Chronic Pain Medical Treatment Guidelines 8 C.C.R. §§9792.20 et seq.)\"",
    mtusReference: "Chronic Pain Medical Treatment Guidelines 8 C.C.R. §§9792.20",
    indication: "Thoracic spine mechanical pain"
  },
  {
    category: "Thoracic",
    bodyPart: "Thoracic Spine",
    treatmentType: "Physiotherapy",
    cptCodes: ["97110"],
    frequency: "2 times per week",
    duration: "3 weeks",
    authorizationText: "I am requesting authorization for physiotherapy to the thoracic spine (97110), 2 times per week for 3 weeks in the form of a core-strengthening program. As per MTUS guidelines, the following is recommended under Strengthening and Stabilization Exercises for Acute, Subacute, or Chronic Cervicothoracic Pain. Recommendation: Strengthening, endurance, and aerobic exercises are moderately recommended for the treatment of acute, subacute, or chronic cervicothoracic pain. Indications: Acute, subacute, or chronic cervicothoracic pain patients.",
    mtusReference: "MTUS - Strengthening and Stabilization Exercises",
    indication: "Thoracic pain requiring core strengthening"
  },
  {
    category: "Thoracic",
    bodyPart: "Thoracic Spine",
    treatmentType: "Physical Therapy",
    cptCodes: ["97110"],
    frequency: "2 times per week",
    duration: "3 weeks",
    authorizationText: "I am requesting authorization for physical therapy to the thoracic spine (97110), 2 times per week for 3 weeks. As per MTUS guidelines, the following is recommended under Physical Therapy, Occupational Therapy, or Other Professionals for Mid to Moderate Acute, Subacute, or Chronic Cervical and Thoracic Pain. Recommendation: One or two visits to physical therapy, occupational therapy, or other professionals to initiate and reinforce an exercise program for mid to moderate acute, subacute, or chronic cervical and thoracic pain.",
    mtusReference: "MTUS - Physical Therapy for Cervical and Thoracic Pain",
    indication: "Thoracic pain requiring directed exercise program"
  },
  {
    category: "Thoracic",
    bodyPart: "Thoracic Spine",
    treatmentType: "MRI",
    cptCodes: ["72146"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for an MRI of the thoracic spine w/o contrast (72146). ACOEM Guidelines, 2nd Edition, Chapter 8 – Neck and Upper Back Complaints, page 179, Table 8-7. Ability of Various Techniques to Identify and Define Neck and Upper Back Pathology. \"Imaging, Radiography, Computed tomography, CT, MRI, Myelo-CT and Myelography.\"",
    mtusReference: "ACOEM Guidelines, 2nd Edition, Chapter 8",
    indication: "Suspected thoracic spine pathology"
  },
  {
    category: "Thoracic",
    bodyPart: "Thoracic Spine",
    treatmentType: "X-ray",
    cptCodes: ["72070"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for an x-ray of the thoracic spine (72070). As per MTUS guidelines, the following is recommended under X-ray for Acute Cervicothoracic Pain with Red Flags or Subacute or Chronic Cervicothoracic Pain. Recommendation: X-ray is recommended for acute cervicothoracic pain with red flags for fracture or serious systemic illness, subacute cervicothoracic pain that is not improving, or chronic cervicothoracic pain. Indication: Patients with red flags (e.g., trauma, osteoporosis risk, unexplained weight loss) or chronic pain.",
    mtusReference: "MTUS - X-ray for Cervicothoracic Pain",
    indication: "Thoracic pain with red flags or chronic presentation"
  },
  {
    category: "Thoracic",
    bodyPart: "Thoracic Spine",
    treatmentType: "CT Scan",
    cptCodes: ["72128", "72129", "72130"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for a CT scan of the thoracic spine.",
    mtusReference: "MTUS - Advanced Imaging",
    indication: "Evaluation of bony thoracic pathology"
  },
  {
    category: "Thoracic",
    bodyPart: "Thoracic Spine",
    treatmentType: "Epidural Steroid Injection",
    cptCodes: ["64722", "62284"],
    frequency: "as indicated",
    duration: "series of up to 3",
    authorizationText: "I am requesting authorization for a thoracic epidural steroid injection (CPT 64722, 62284) under local MAC sedation. After I reviewed the available diagnostic studies, the patient's subjective complaints, and my physical examination, my findings are the patient exhibits thoracic pain that has a focal dermatomal radicular pain distribution. If under fluoroscopic guidance an epidural steroid injection can be placed at the affected disc level, the medication should reduce inflammation around the irritated nerve root and provide both diagnostic and therapeutic relief.",
    mtusReference: "MTUS - Epidural Steroid Injections",
    indication: "Thoracic radicular pain"
  },
  {
    category: "Thoracic",
    bodyPart: "Thoracic Spine",
    treatmentType: "Neurosurgeon Consultation",
    cptCodes: ["99243", "99244", "99245"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for a Neurosurgeon consultation to address treatment to the thoracic spine.",
    mtusReference: "MTUS - Specialist Consultation",
    indication: "Complex thoracic pathology"
  }
];

// LUMBAR SPINE TEMPLATES - Enhanced with ACOEM 2019 Low Back Disorders Guidelines
export const LUMBAR_TEMPLATES: MTUSScribeTemplate[] = [
  {
    category: "Lumbar",
    bodyPart: "Lumbar Spine",
    treatmentType: "Physical Therapy",
    cptCodes: ["97110", "97140", "97530"],
    frequency: "2-3 times per week",
    duration: "6 weeks",
    authorizationText: "I am requesting authorization for physical therapy to the lumbar spine (97110, 97140, 97530), 2-3 times per week for 6 weeks. Per ACOEM Low Back Disorders Guideline (2019), physical therapy is STRONGLY RECOMMENDED (Level A) for subacute and chronic low back pain. Evidence: High-quality evidence supports active exercise therapy including strengthening, flexibility, and aerobic conditioning for functional improvement and pain reduction.",
    mtusReference: "ACOEM Low Back Disorders Guideline 2019 - Physical Therapy Section",
    indication: "Subacute or chronic low back pain",
    acoemLevel: "A",
    acoemCitation: "ACOEM Low Back Disorders 2019 - Exercise Therapy",
    guidelineYear: 2019
  },
  {
    category: "Lumbar",
    bodyPart: "Lumbar Spine",
    treatmentType: "Acupuncture",
    cptCodes: ["97810", "97811"],
    frequency: "2 times per week",
    duration: "3 weeks",
    authorizationText: "I am requesting authorization for acupuncture to the lumbar spine (97810,97811) 2 times per week for 3 weeks. As per MTUS guidelines, the following is recommended under Acupuncture for Treatment of Chronic Moderate to Severe Low Back Pain. Recommendation: Acupuncture is recommended for select use in the treatment of chronic moderate to severe low back pain as an adjunct to more efficacious treatments. Indications: Chronic LBP patients should have had NSAIDs and/or acetaminophen, an active exercise program, and patient education.",
    mtusReference: "MTUS - Acupuncture for Chronic Low Back Pain",
    indication: "Chronic moderate to severe low back pain",
    acoemLevel: "C",
    acoemCitation: "ACOEM Low Back Disorders 2019 - Acupuncture as Adjunct",
    guidelineYear: 2019
  },
  {
    category: "Lumbar",
    bodyPart: "Lumbar Spine",
    treatmentType: "Chiropractic/Manipulation",
    cptCodes: ["98940", "98941"],
    frequency: "2 times per week",
    duration: "3 weeks",
    authorizationText: "I am requesting authorization for spinal manipulation to the lumbar spine (98940, 98941), 2 times per week for 3 weeks. Per ACOEM Low Back Disorders Guideline (2019), manipulation is STRONGLY RECOMMENDED (Level A) for acute and subacute low back pain. Therapeutic care: Trial of 6 visits over 2 weeks, with evidence of objective functional improvement, up to 18 visits over 6-8 weeks per MTUS guidelines.",
    mtusReference: "ACOEM Low Back Disorders 2019 - Manual Therapy Section",
    indication: "Acute or subacute low back pain",
    acoemLevel: "A",
    acoemCitation: "ACOEM Low Back Disorders 2019 - Manipulation",
    guidelineYear: 2019
  },
  {
    category: "Lumbar",
    bodyPart: "Lumbar Spine",
    treatmentType: "NSAIDs",
    cptCodes: ["N/A"],
    frequency: "as directed",
    duration: "2-4 weeks",
    authorizationText: "Per ACOEM Low Back Disorders Guideline (2019), NSAIDs are STRONGLY RECOMMENDED (Level A) as first-line medication for acute low back pain. Evidence: High-quality studies demonstrate efficacy for short-term pain relief. Use lowest effective dose for shortest duration. Consider GI prophylaxis for at-risk patients.",
    mtusReference: "ACOEM Low Back Disorders 2019 - Medications Section",
    indication: "Acute low back pain requiring pharmacologic management",
    acoemLevel: "A",
    acoemCitation: "ACOEM Low Back Disorders 2019 - NSAID Therapy",
    guidelineYear: 2019
  },
  {
    category: "Lumbar",
    bodyPart: "Lumbar Spine",
    treatmentType: "Chiropractic Treatment",
    cptCodes: ["98940"],
    frequency: "2 times per week",
    duration: "3 weeks",
    authorizationText: "I am requesting authorization for chiropractic manipulation to the lumbar spine (98940), 2 times per week for 3 weeks with a central core training program and adjustments as needed. As per MTUS Guidelines, the following is stated under Manual Therapy and Manipulation: \"Recommended as an option. Therapeutic care – Trial of 6 visits over 2 weeks, with evidence of objective functional improvement, a total of up to 18 visits over 6-8 weeks. (Chronic Pain Medical Treatment Guidelines 8 C.C.R. §§9792.20 et seq.)\"",
    mtusReference: "Chronic Pain Medical Treatment Guidelines 8 C.C.R. §§9792.20",
    indication: "Lumbar spine mechanical pain"
  },
  {
    category: "Lumbar",
    bodyPart: "Lumbar Spine",
    treatmentType: "Physiotherapy",
    cptCodes: ["97110"],
    frequency: "2 times per week",
    duration: "3 weeks",
    authorizationText: "I am requesting authorization for physiotherapy to the lumbar spine (97110), 2 times per week for 3 weeks in the form of strengthening exercises. As per MTUS guidelines, the following is recommended under Strengthening Exercises for Acute (Late Recovery), Subacute, Chronic, or Post-Operative Low Back Pain. Recommendations: Strengthening exercises are recommended for patients with acute (late recovery), subacute, chronic, or post-operative low back pain. Specific strengthening exercises may include trunk stabilization, core strengthening, and functional training.",
    mtusReference: "MTUS - Strengthening Exercises for Low Back Pain",
    indication: "Low back pain requiring strengthening exercises"
  },
  {
    category: "Lumbar",
    bodyPart: "Lumbar Spine",
    treatmentType: "Physical Therapy",
    cptCodes: ["97110"],
    frequency: "2 times per week",
    duration: "3 weeks",
    authorizationText: "I am requesting authorization for physical therapy to the lumbar spine (97110), 2 times per week for 3 weeks. As per MTUS guidelines, the following is recommended under Physical Therapy, Occupational Therapy, or Other Professionals for Mild to Moderate Acute, Subacute, or Chronic Low Back Pain. Recommendations: A course of 4 to 6 appointments is typically recommended to initiate a directed therapeutic exercise program for mild to moderate acute, subacute, or chronic low back pain.",
    mtusReference: "MTUS - Physical Therapy for Low Back Pain",
    indication: "Low back pain requiring therapeutic exercise"
  },
  {
    category: "Lumbar",
    bodyPart: "Lumbar Spine",
    treatmentType: "Aqua Therapy",
    cptCodes: ["97113"],
    frequency: "2 times per week",
    duration: "4 weeks",
    authorizationText: "I am requesting authorization for aqua therapy to the lumbar spine (97113), 2 times per week for 4 weeks. Aquatic therapy is recommended for patients with chronic low back pain who have difficulty with land-based exercises due to pain or deconditioning.",
    mtusReference: "MTUS - Aquatic Therapy for Low Back Pain",
    indication: "Chronic low back pain with difficulty performing land-based exercises"
  },
  {
    category: "Lumbar",
    bodyPart: "Lumbar Spine",
    treatmentType: "Shockwave Therapy Initial",
    cptCodes: ["99199"],
    frequency: "once per week",
    duration: "6 weeks",
    authorizationText: "I am requesting authorization for Shockwave treatment to the lumbar spine (99199), once per week for 6 weeks. In compliance with the California Code of Regulation 9792.5, I submit a Request for Authorization for Extracorporeal Shockwave Therapy (ESWT).",
    mtusReference: "California Code of Regulation 9792.5 - ESWT",
    indication: "Chronic lumbar pain unresponsive to conservative treatment"
  },
  {
    category: "Lumbar",
    bodyPart: "Lumbar Spine",
    treatmentType: "MRI",
    cptCodes: ["72148"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for an MRI of the lumbar spine w/o contrast (72148). As per MTUS guidelines, MRI is recommended for patients with low back pain and radiculopathy when surgery or epidural injection is being considered, or when red flags for serious pathology are present.",
    mtusReference: "MTUS - MRI for Low Back Pain",
    indication: "Low back pain with radiculopathy or red flags"
  },
  {
    category: "Lumbar",
    bodyPart: "Lumbar Spine",
    treatmentType: "X-ray",
    cptCodes: ["72100", "72110"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for an x-ray of the lumbar spine (72100). As per MTUS guidelines, x-rays are recommended for acute low back pain with red flags for fracture or serious systemic illness, subacute low back pain that is not improving, or chronic low back pain.",
    mtusReference: "MTUS - X-ray for Low Back Pain",
    indication: "Low back pain with red flags or chronic presentation"
  },
  {
    category: "Lumbar",
    bodyPart: "Lumbar Spine",
    treatmentType: "EMG/NCV",
    cptCodes: ["95860", "95861", "95885", "95886"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for an EMG/NCV study of the bilateral lower extremities. As per MTUS Guidelines, electrodiagnostic studies are recommended when MRI or CT is equivocal and there is ongoing lower extremity pain with suspected radiculopathy or peripheral nerve involvement.",
    mtusReference: "MTUS - Electrodiagnostic Studies",
    indication: "Lower extremity symptoms with equivocal imaging"
  },
  {
    category: "Lumbar",
    bodyPart: "Lumbar Spine",
    treatmentType: "CT Scan",
    cptCodes: ["72131", "72132", "72133"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for a CT scan of the lumbar spine. CT imaging is indicated to evaluate bony pathology or when MRI is contraindicated.",
    mtusReference: "MTUS - Advanced Imaging",
    indication: "Evaluation of bony lumbar pathology"
  },
  {
    category: "Lumbar",
    bodyPart: "Lumbar Spine",
    treatmentType: "Epidural Steroid Injection",
    cptCodes: ["62322", "62323", "77003"],
    frequency: "as indicated",
    duration: "series of up to 3",
    authorizationText: "I am requesting authorization for a lumbar epidural steroid injection (CPT 62322, 62323, 77003) under local MAC sedation. After reviewing the available diagnostic studies, the patient's subjective complaints, and my physical examination, my findings indicate the patient exhibits lumbar pain with a focal dermatomal radicular distribution. Under fluoroscopic guidance, an epidural steroid injection at the affected disc level should reduce inflammation around the irritated nerve root and provide both diagnostic and therapeutic relief.",
    mtusReference: "MTUS - Epidural Steroid Injections for Radicular Pain",
    indication: "Lumbar radicular pain with documented nerve root compression"
  },
  {
    category: "Lumbar",
    bodyPart: "Lumbar Spine",
    treatmentType: "Facet Joint Injection",
    cptCodes: ["64493", "64494", "64495"],
    frequency: "as indicated",
    duration: "series",
    authorizationText: "I am requesting authorization for lumbar facet joint injections (CPT 64493, 64494, 64495) under fluoroscopic guidance. As per MTUS guidelines, facet joint injections may be considered for patients with chronic low back pain localized to the facet joints who have failed conservative treatment.",
    mtusReference: "MTUS - Facet Joint Interventions",
    indication: "Facet-mediated low back pain"
  },
  {
    category: "Lumbar",
    bodyPart: "Lumbar Spine",
    treatmentType: "Neurosurgeon Consultation",
    cptCodes: ["99243", "99244", "99245"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for a Neurosurgeon consultation to address treatment to the lumbar spine.",
    mtusReference: "MTUS - Specialist Consultation",
    indication: "Complex lumbar pathology requiring surgical evaluation"
  }
];

// SHOULDER TEMPLATES - Enhanced with ACOEM 2016 Shoulder Disorders Guidelines
export const SHOULDER_TEMPLATES: MTUSScribeTemplate[] = [
  {
    category: "Upper Extremity",
    bodyPart: "Shoulder",
    treatmentType: "Physical Therapy",
    cptCodes: ["97110", "97140", "97530"],
    frequency: "2-3 times per week",
    duration: "6 weeks",
    authorizationText: "I am requesting authorization for physical therapy to the shoulder (97110, 97140, 97530), 2-3 times per week for 6 weeks. Per ACOEM Shoulder Disorders Guideline (2016), physical therapy is STRONGLY RECOMMENDED (Level A) for rotator cuff tendinopathy and impingement. Evidence: High-quality studies demonstrate supervised exercise therapy improves function and reduces pain in shoulder disorders.",
    mtusReference: "ACOEM Shoulder Disorders Guideline 2016 - Physical Therapy Section",
    indication: "Rotator cuff tendinopathy, impingement syndrome, or adhesive capsulitis",
    acoemLevel: "A",
    acoemCitation: "ACOEM Shoulder Disorders 2016 - Exercise Therapy",
    guidelineYear: 2016
  },
  {
    category: "Upper Extremity",
    bodyPart: "Shoulder",
    treatmentType: "Subacromial Corticosteroid Injection",
    cptCodes: ["20610"],
    frequency: "as indicated",
    duration: "up to 3 per year",
    authorizationText: "I am requesting authorization for a subacromial corticosteroid injection (CPT 20610). Per ACOEM Shoulder Disorders Guideline (2016), corticosteroid injections are MODERATELY RECOMMENDED (Level B) for subacromial impingement/bursitis. Evidence: Moderate-quality studies show short-term pain relief. Should be used as adjunct to physical therapy.",
    mtusReference: "ACOEM Shoulder Disorders 2016 - Injection Therapy Section",
    indication: "Subacromial impingement or bursitis",
    acoemLevel: "B",
    acoemCitation: "ACOEM Shoulder Disorders 2016 - Corticosteroid Injection",
    guidelineYear: 2016
  },
  {
    category: "Upper Extremity",
    bodyPart: "Shoulder",
    treatmentType: "MRI",
    cptCodes: ["73221", "73222", "73223"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for an MRI of the shoulder (73221). Per ACOEM Shoulder Disorders Guideline (2016), MRI is MODERATELY RECOMMENDED (Level B) for suspected rotator cuff tear, labral pathology, or when conservative treatment has failed after 6 weeks. Provides detailed soft tissue assessment for surgical planning.",
    mtusReference: "ACOEM Shoulder Disorders 2016 - Diagnostic Imaging Section",
    indication: "Suspected rotator cuff tear or labral pathology",
    acoemLevel: "B",
    acoemCitation: "ACOEM Shoulder Disorders 2016 - MRI Imaging",
    guidelineYear: 2016
  },
  {
    category: "Upper Extremity",
    bodyPart: "Shoulder",
    treatmentType: "Rotator Cuff Repair",
    cptCodes: ["23412", "23410", "29827"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for rotator cuff repair surgery. Per ACOEM Shoulder Disorders Guideline (2016), rotator cuff repair is MODERATELY RECOMMENDED (Level B) for full-thickness tears with functional impairment who have failed 6-12 weeks of conservative treatment including physical therapy.",
    mtusReference: "ACOEM Shoulder Disorders 2016 - Surgical Section",
    indication: "Full-thickness rotator cuff tear with functional impairment",
    acoemLevel: "B",
    acoemCitation: "ACOEM Shoulder Disorders 2016 - Rotator Cuff Repair",
    guidelineYear: 2016
  },
  {
    category: "Upper Extremity",
    bodyPart: "Shoulder",
    treatmentType: "Orthopedic Surgery Consultation",
    cptCodes: ["99243", "99244", "99245"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for an Orthopedic Surgery consultation to evaluate the shoulder for potential surgical intervention.",
    mtusReference: "MTUS - Specialist Consultation",
    indication: "Shoulder pathology requiring surgical evaluation"
  }
];

// KNEE TEMPLATES - Enhanced with ACOEM 2016 Knee Disorders Guidelines
export const KNEE_TEMPLATES: MTUSScribeTemplate[] = [
  {
    category: "Lower Extremity",
    bodyPart: "Knee",
    treatmentType: "Physical Therapy",
    cptCodes: ["97110", "97140", "97530"],
    frequency: "2-3 times per week",
    duration: "6 weeks",
    authorizationText: "I am requesting authorization for physical therapy to the knee (97110, 97140, 97530), 2-3 times per week for 6 weeks. Per ACOEM Knee Disorders Guideline (2016), physical therapy is STRONGLY RECOMMENDED (Level A) for knee osteoarthritis and post-operative rehabilitation. Evidence: High-quality studies demonstrate exercise therapy improves function, reduces pain, and delays need for surgical intervention.",
    mtusReference: "ACOEM Knee Disorders Guideline 2016 - Physical Therapy Section",
    indication: "Knee osteoarthritis, meniscal injuries, or post-surgical rehabilitation",
    acoemLevel: "A",
    acoemCitation: "ACOEM Knee Disorders 2016 - Exercise Therapy",
    guidelineYear: 2016
  },
  {
    category: "Lower Extremity",
    bodyPart: "Knee",
    treatmentType: "NSAIDs",
    cptCodes: ["N/A"],
    frequency: "as directed",
    duration: "2-4 weeks",
    authorizationText: "Per ACOEM Knee Disorders Guideline (2016), NSAIDs are STRONGLY RECOMMENDED (Level A) for acute knee pain and osteoarthritis. Evidence: High-quality studies demonstrate efficacy for short-term pain relief. Use lowest effective dose for shortest duration.",
    mtusReference: "ACOEM Knee Disorders 2016 - Medications Section",
    indication: "Acute knee pain or osteoarthritis",
    acoemLevel: "A",
    acoemCitation: "ACOEM Knee Disorders 2016 - NSAID Therapy",
    guidelineYear: 2016
  },
  {
    category: "Lower Extremity",
    bodyPart: "Knee",
    treatmentType: "MRI",
    cptCodes: ["73721", "73722", "73723"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for an MRI of the knee (73721). Per ACOEM Knee Disorders Guideline (2016), MRI is MODERATELY RECOMMENDED (Level B) for suspected internal derangement, meniscal tear, or ligamentous injury when clinical examination is inconclusive or surgical planning is needed.",
    mtusReference: "ACOEM Knee Disorders 2016 - Diagnostic Imaging Section",
    indication: "Suspected meniscal or ligamentous pathology",
    acoemLevel: "B",
    acoemCitation: "ACOEM Knee Disorders 2016 - MRI Imaging",
    guidelineYear: 2016
  },
  {
    category: "Lower Extremity",
    bodyPart: "Knee",
    treatmentType: "Intra-articular Corticosteroid Injection",
    cptCodes: ["20610"],
    frequency: "as indicated",
    duration: "up to 3 per year",
    authorizationText: "I am requesting authorization for an intra-articular knee corticosteroid injection (CPT 20610). Per ACOEM Knee Disorders Guideline (2016), intra-articular corticosteroid injections are MODERATELY RECOMMENDED (Level B) for knee osteoarthritis flares or inflammatory conditions.",
    mtusReference: "ACOEM Knee Disorders 2016 - Injection Therapy Section",
    indication: "Knee osteoarthritis or inflammatory condition",
    acoemLevel: "B",
    acoemCitation: "ACOEM Knee Disorders 2016 - Corticosteroid Injection",
    guidelineYear: 2016
  },
  {
    category: "Lower Extremity",
    bodyPart: "Knee",
    treatmentType: "Hyaluronic Acid Injection (Viscosupplementation)",
    cptCodes: ["20610", "J7322"],
    frequency: "series of 3-5",
    duration: "weekly",
    authorizationText: "CAUTION: Per ACOEM Knee Disorders Guideline (2016), hyaluronic acid/viscosupplementation injections are MODERATELY NOT RECOMMENDED (Level Not-B) for knee osteoarthritis. Evidence: Moderate-quality studies show minimal clinically meaningful benefit over placebo with higher cost. Consider alternative treatments first.",
    mtusReference: "ACOEM Knee Disorders 2016 - Injection Therapy Section",
    indication: "Knee osteoarthritis - USE WITH CAUTION per ACOEM guidelines",
    acoemLevel: "Not-B",
    acoemCitation: "ACOEM Knee Disorders 2016 - Viscosupplementation NOT Recommended",
    guidelineYear: 2016
  },
  {
    category: "Lower Extremity",
    bodyPart: "Knee",
    treatmentType: "Arthroscopic Debridement for OA",
    cptCodes: ["29877", "29879"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "CAUTION: Per ACOEM Knee Disorders Guideline (2016), arthroscopic debridement/lavage is STRONGLY NOT RECOMMENDED (Level Not-A) for knee osteoarthritis WITHOUT mechanical symptoms. Evidence: High-quality RCTs show no benefit over sham surgery for degenerative knee conditions. This procedure should NOT be performed for osteoarthritis alone.",
    mtusReference: "ACOEM Knee Disorders 2016 - Surgical Section",
    indication: "STRONGLY NOT RECOMMENDED for OA without mechanical symptoms",
    acoemLevel: "Not-A",
    acoemCitation: "ACOEM Knee Disorders 2016 - Arthroscopic Debridement NOT Recommended for OA",
    guidelineYear: 2016
  },
  {
    category: "Lower Extremity",
    bodyPart: "Knee",
    treatmentType: "Arthroscopic Meniscectomy",
    cptCodes: ["29881", "29880", "29882"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for arthroscopic meniscectomy. Per ACOEM Knee Disorders Guideline (2016), meniscectomy is MODERATELY RECOMMENDED (Level B) for mechanical symptoms (locking, catching) with confirmed meniscal tear on MRI who have failed 6+ weeks of conservative treatment.",
    mtusReference: "ACOEM Knee Disorders 2016 - Surgical Section",
    indication: "Mechanical knee symptoms with confirmed meniscal tear",
    acoemLevel: "B",
    acoemCitation: "ACOEM Knee Disorders 2016 - Meniscectomy",
    guidelineYear: 2016
  }
];

// ANKLE/FOOT TEMPLATES - Based on ACOEM 2018 Ankle and Foot Disorders Guidelines
export const ANKLE_FOOT_TEMPLATES: MTUSScribeTemplate[] = [
  {
    category: "Lower Extremity",
    bodyPart: "Ankle/Foot",
    treatmentType: "Physical Therapy",
    cptCodes: ["97110", "97140", "97530"],
    frequency: "2-3 times per week",
    duration: "6 weeks",
    authorizationText: "I am requesting authorization for physical therapy to the ankle/foot (97110, 97140, 97530), 2-3 times per week for 6 weeks. Per ACOEM Ankle and Foot Disorders Guideline (2018), physical therapy is MODERATELY RECOMMENDED (Level B) for Achilles tendinopathy and plantar fasciitis. Evidence supports progressive exercise therapy for functional improvement.",
    mtusReference: "ACOEM Ankle and Foot Disorders Guideline, July 2018 - Physical Therapy Section",
    indication: "Achilles tendinopathy, plantar fasciitis, or ankle dysfunction",
    acoemLevel: "B",
    acoemCitation: "ACOEM Ankle/Foot Guidelines 2018 - Physical Therapy for Tendinopathy",
    guidelineYear: 2018
  },
  {
    category: "Lower Extremity",
    bodyPart: "Ankle/Foot",
    treatmentType: "Eccentric Exercise Program",
    cptCodes: ["97110", "97530"],
    frequency: "daily home program with PT supervision weekly",
    duration: "12 weeks",
    authorizationText: "I am requesting authorization for supervised eccentric exercise program for Achilles tendinopathy (97110, 97530), with weekly PT supervision for 12 weeks. Per ACOEM Ankle and Foot Disorders Guideline (2018), eccentric exercises are STRONGLY RECOMMENDED (Level A) for Achilles tendinopathy. Evidence: High-quality studies demonstrate eccentric loading as the most effective conservative treatment for Achilles tendinopathy.",
    mtusReference: "ACOEM Ankle/Foot Guidelines 2018 - Achilles Tendinopathy Section",
    indication: "Achilles tendinopathy requiring structured eccentric loading",
    acoemLevel: "A",
    acoemCitation: "ACOEM Ankle/Foot Guidelines 2018 - Eccentric Exercises for Achilles Tendinopathy",
    guidelineYear: 2018
  },
  {
    category: "Lower Extremity",
    bodyPart: "Ankle/Foot",
    treatmentType: "Night Splints",
    cptCodes: ["L4396", "L4397"],
    frequency: "nightly use",
    duration: "6-8 weeks trial",
    authorizationText: "I am requesting authorization for night splints for plantar fasciitis (L4396/L4397). Per ACOEM Ankle and Foot Disorders Guideline (2018), night splints are MODERATELY RECOMMENDED (Level B) for plantar fasciitis when initial conservative measures are insufficient. Maintains ankle in dorsiflexed position to prevent fascia contracture.",
    mtusReference: "ACOEM Ankle/Foot Guidelines 2018 - Plantar Heel Pain Section",
    indication: "Plantar fasciitis with morning stiffness and first-step pain",
    acoemLevel: "B",
    acoemCitation: "ACOEM Ankle/Foot Guidelines 2018 - Night Splints for Plantar Fasciitis",
    guidelineYear: 2018
  },
  {
    category: "Lower Extremity",
    bodyPart: "Ankle/Foot",
    treatmentType: "Custom Orthotics",
    cptCodes: ["L3000", "L3020", "L3030"],
    frequency: "one-time fitting",
    duration: "N/A",
    authorizationText: "I am requesting authorization for custom foot orthotics (L3000). Per ACOEM Ankle and Foot Disorders Guideline (2018), orthotics are MODERATELY RECOMMENDED (Level B) for plantar fasciitis and foot biomechanical disorders. Custom orthotics provide arch support and distribute plantar pressures.",
    mtusReference: "ACOEM Ankle/Foot Guidelines 2018 - Plantar Heel Pain Section",
    indication: "Plantar fasciitis or biomechanical foot disorders",
    acoemLevel: "B",
    acoemCitation: "ACOEM Ankle/Foot Guidelines 2018 - Orthotics for Plantar Fasciitis",
    guidelineYear: 2018
  },
  {
    category: "Lower Extremity",
    bodyPart: "Ankle/Foot",
    treatmentType: "Corticosteroid Injection",
    cptCodes: ["20550", "20605"],
    frequency: "as indicated",
    duration: "up to 3 per year",
    authorizationText: "I am requesting authorization for corticosteroid injection to the plantar fascia (20550/20605). Per ACOEM Ankle and Foot Disorders Guideline (2018), corticosteroid injections are RECOMMENDED (Level C) for select cases of plantar fasciitis unresponsive to 6+ weeks of conservative care. Patient has failed physical therapy, stretching, orthotics, and NSAIDs.",
    mtusReference: "ACOEM Ankle/Foot Guidelines 2018 - Plantar Fasciitis Injection Section",
    indication: "Plantar fasciitis refractory to conservative treatment",
    acoemLevel: "C",
    acoemCitation: "ACOEM Ankle/Foot Guidelines 2018 - Injection for Plantar Fasciitis",
    guidelineYear: 2018
  },
  {
    category: "Lower Extremity",
    bodyPart: "Ankle/Foot",
    treatmentType: "X-ray",
    cptCodes: ["73600", "73610", "73620", "73630"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for X-ray of the ankle/foot (73600/73610). Per ACOEM Ankle and Foot Disorders Guideline (2018), radiographs are STRONGLY RECOMMENDED (Level A) per Ottawa Ankle Rules for acute ankle trauma evaluation. Patient meets Ottawa criteria for radiographic evaluation.",
    mtusReference: "ACOEM Ankle/Foot Guidelines 2018 - Initial Assessment Section",
    indication: "Acute ankle/foot trauma meeting Ottawa Ankle Rules criteria",
    acoemLevel: "A",
    acoemCitation: "ACOEM Ankle/Foot Guidelines 2018 - Ottawa Ankle Rules",
    guidelineYear: 2018
  },
  {
    category: "Lower Extremity",
    bodyPart: "Ankle/Foot",
    treatmentType: "MRI",
    cptCodes: ["73721", "73718"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for MRI of the ankle/foot (73721). Per ACOEM Ankle and Foot Disorders Guideline (2018), MRI is RECOMMENDED (Level C) when clinical diagnosis is uncertain or surgical planning is needed. Conservative care has been attempted for 6+ weeks without adequate response.",
    mtusReference: "ACOEM Ankle/Foot Guidelines 2018 - Diagnostic Imaging Section",
    indication: "Suspected soft tissue pathology or surgical planning",
    acoemLevel: "C",
    acoemCitation: "ACOEM Ankle/Foot Guidelines 2018 - MRI Imaging",
    guidelineYear: 2018
  },
  {
    category: "Lower Extremity",
    bodyPart: "Ankle/Foot",
    treatmentType: "Achilles Tendon Repair",
    cptCodes: ["27650", "27654"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for surgical repair of acute Achilles tendon rupture (27650). Per ACOEM Ankle and Foot Disorders Guideline (2018), surgical repair is MODERATELY RECOMMENDED (Level B) for acute Achilles tendon rupture in active patients. Patient is an active individual with complete rupture confirmed by examination and imaging.",
    mtusReference: "ACOEM Ankle/Foot Guidelines 2018 - Achilles Tendon Rupture Section",
    indication: "Acute Achilles tendon rupture in active patient",
    acoemLevel: "B",
    acoemCitation: "ACOEM Ankle/Foot Guidelines 2018 - Surgical Repair of Achilles Rupture",
    guidelineYear: 2018
  }
];

// ELBOW TEMPLATES - Based on ACOEM 2025 Elbow Disorders Guidelines
export const ELBOW_TEMPLATES: MTUSScribeTemplate[] = [
  {
    category: "Upper Extremity",
    bodyPart: "Elbow",
    treatmentType: "Physical Therapy",
    cptCodes: ["97110", "97140", "97530"],
    frequency: "2-3 times per week",
    duration: "6-8 weeks",
    authorizationText: "I am requesting authorization for physical therapy to the elbow (97110, 97140, 97530), 2-3 times per week for 6-8 weeks. Per ACOEM Elbow Disorders Guideline (2025), physical therapy with progressive resistance exercises is STRONGLY RECOMMENDED (Level A) for lateral epicondylalgia. Evidence: High-quality studies support structured exercise therapy as first-line treatment.",
    mtusReference: "ACOEM Elbow Disorders Guideline, July 2025 - Physical Therapy Section",
    indication: "Lateral or medial epicondylalgia",
    acoemLevel: "A",
    acoemCitation: "ACOEM Elbow Disorders 2025 - Physical Therapy for Epicondylalgia",
    guidelineYear: 2025
  },
  {
    category: "Upper Extremity",
    bodyPart: "Elbow",
    treatmentType: "Eccentric Exercise Program",
    cptCodes: ["97110", "97530"],
    frequency: "daily home program with PT supervision",
    duration: "8-12 weeks",
    authorizationText: "I am requesting authorization for supervised eccentric exercise program for epicondylalgia (97110, 97530). Per ACOEM Elbow Disorders Guideline (2025), eccentric exercises are STRONGLY RECOMMENDED (Level A) for lateral and medial epicondylalgia. Tyler Twist and similar protocols have strong evidence for tendon rehabilitation.",
    mtusReference: "ACOEM Elbow Disorders 2025 - Lateral and Medial Epicondylalgia Section",
    indication: "Lateral or medial epicondylalgia requiring eccentric loading",
    acoemLevel: "A",
    acoemCitation: "ACOEM Elbow Disorders 2025 - Eccentric Exercises for Epicondylalgia",
    guidelineYear: 2025
  },
  {
    category: "Upper Extremity",
    bodyPart: "Elbow",
    treatmentType: "Topical NSAIDs",
    cptCodes: ["N/A - Prescription"],
    frequency: "2-4 times daily",
    duration: "4-6 weeks",
    authorizationText: "I am prescribing topical NSAIDs (diclofenac gel) for epicondylalgia. Per ACOEM Elbow Disorders Guideline (2025), topical NSAIDs are STRONGLY RECOMMENDED (Level A) for epicondylalgia. Evidence: High-quality studies show efficacy with minimal systemic side effects compared to oral NSAIDs.",
    mtusReference: "ACOEM Elbow Disorders 2025 - Medication Section",
    indication: "Lateral or medial epicondylalgia",
    acoemLevel: "A",
    acoemCitation: "ACOEM Elbow Disorders 2025 - Topical NSAIDs for Epicondylalgia",
    guidelineYear: 2025
  },
  {
    category: "Upper Extremity",
    bodyPart: "Elbow",
    treatmentType: "Counterforce Brace",
    cptCodes: ["L3900", "L3905"],
    frequency: "use during aggravating activities",
    duration: "as needed",
    authorizationText: "I am requesting authorization for a counterforce elbow brace (L3900). Per ACOEM Elbow Disorders Guideline (2025), counterforce bracing is RECOMMENDED (Level C) for symptomatic relief of epicondylalgia during activity. Brace reduces strain on the common extensor/flexor origin.",
    mtusReference: "ACOEM Elbow Disorders 2025 - Bracing Section",
    indication: "Lateral or medial epicondylalgia",
    acoemLevel: "C",
    acoemCitation: "ACOEM Elbow Disorders 2025 - Counterforce Bracing",
    guidelineYear: 2025
  },
  {
    category: "Upper Extremity",
    bodyPart: "Elbow",
    treatmentType: "EMG/NCV Study",
    cptCodes: ["95860", "95861", "95885", "95886"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for EMG/NCV study of the upper extremity (95860, 95861). Per ACOEM Elbow Disorders Guideline (2025), electrodiagnostic studies are MODERATELY RECOMMENDED (Level B) for suspected ulnar neuropathy at the elbow when clinical examination is inconclusive. Patient has symptoms consistent with ulnar nerve entrapment.",
    mtusReference: "ACOEM Elbow Disorders 2025 - Ulnar Nerve Entrapment Section",
    indication: "Suspected ulnar neuropathy at the elbow",
    acoemLevel: "B",
    acoemCitation: "ACOEM Elbow Disorders 2025 - EMG for Ulnar Neuropathy",
    guidelineYear: 2025
  },
  {
    category: "Upper Extremity",
    bodyPart: "Elbow",
    treatmentType: "Ulnar Nerve Decompression",
    cptCodes: ["64718", "64719"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for ulnar nerve decompression at the elbow (64718). Per ACOEM Elbow Disorders Guideline (2025), surgical decompression is MODERATELY RECOMMENDED (Level B) for ulnar nerve entrapment with failed conservative treatment. Patient has completed 3+ months of conservative care including splinting, activity modification, and therapy without adequate improvement. EMG confirms ulnar neuropathy.",
    mtusReference: "ACOEM Elbow Disorders 2025 - Ulnar Nerve Entrapment Surgical Section",
    indication: "Ulnar nerve entrapment with failed conservative treatment",
    acoemLevel: "B",
    acoemCitation: "ACOEM Elbow Disorders 2025 - Ulnar Nerve Decompression Surgery",
    guidelineYear: 2025
  },
  {
    category: "Upper Extremity",
    bodyPart: "Elbow",
    treatmentType: "Olecranon Bursa Aspiration",
    cptCodes: ["20605", "20600"],
    frequency: "as indicated",
    duration: "N/A",
    authorizationText: "I am requesting authorization for olecranon bursa aspiration (20605). Per ACOEM Elbow Disorders Guideline (2025), aspiration is MODERATELY RECOMMENDED (Level B) for symptomatic olecranon bursitis to rule out septic bursitis and provide symptomatic relief. Fluid will be sent for analysis to exclude infection.",
    mtusReference: "ACOEM Elbow Disorders 2025 - Olecranon Bursitis Section",
    indication: "Symptomatic olecranon bursitis",
    acoemLevel: "B",
    acoemCitation: "ACOEM Elbow Disorders 2025 - Olecranon Bursitis Aspiration",
    guidelineYear: 2025
  },
  {
    category: "Upper Extremity",
    bodyPart: "Elbow",
    treatmentType: "Corticosteroid Injection - NOT RECOMMENDED",
    cptCodes: ["20550", "20605"],
    frequency: "NOT RECOMMENDED",
    duration: "N/A",
    authorizationText: "IMPORTANT: Per ACOEM Elbow Disorders Guideline (2025), corticosteroid injections are MODERATELY NOT RECOMMENDED (Level Not-B) for lateral epicondylalgia. Evidence: While providing short-term pain relief, corticosteroid injections are associated with WORSE long-term outcomes compared to placebo or physical therapy. Alternative treatments should be pursued.",
    mtusReference: "ACOEM Elbow Disorders 2025 - Injection Therapy Section - NOT RECOMMENDED",
    indication: "NOT RECOMMENDED for epicondylalgia - use alternative treatments",
    acoemLevel: "Not-B",
    acoemCitation: "ACOEM Elbow Disorders 2025 - Corticosteroid Injections NOT RECOMMENDED",
    guidelineYear: 2025
  },
  {
    category: "Upper Extremity",
    bodyPart: "Elbow",
    treatmentType: "PRP Injection",
    cptCodes: ["0232T"],
    frequency: "INSUFFICIENT EVIDENCE",
    duration: "N/A",
    authorizationText: "NOTE: Per ACOEM Elbow Disorders Guideline (2025), PRP (Platelet-Rich Plasma) injections have INSUFFICIENT EVIDENCE - NO RECOMMENDATION (Level I-NR) for epicondylalgia. There is inadequate quality evidence to recommend for or against PRP at this time. Consider evidence-based alternatives first.",
    mtusReference: "ACOEM Elbow Disorders 2025 - Injection Therapy Section",
    indication: "Insufficient evidence to recommend - consider alternatives",
    acoemLevel: "I-NR",
    acoemCitation: "ACOEM Elbow Disorders 2025 - PRP Insufficient Evidence",
    guidelineYear: 2025
  }
];

// HAND/WRIST TEMPLATES - Based on ACOEM 2018 Hand, Wrist, and Forearm Disorders Guidelines
export const HAND_WRIST_TEMPLATES: MTUSScribeTemplate[] = [
  {
    category: "Upper Extremity",
    bodyPart: "Hand/Wrist",
    treatmentType: "Wrist Splinting",
    cptCodes: ["L3908", "L3916"],
    frequency: "nightly and as needed",
    duration: "6-8 weeks",
    authorizationText: "I am requesting authorization for wrist splint (L3908) for carpal tunnel syndrome. Per ACOEM Hand, Wrist, and Forearm Disorders Guideline (2018), wrist splinting is STRONGLY RECOMMENDED (Level A) as initial treatment for carpal tunnel syndrome. Neutral position splinting, particularly nocturnal use, reduces pressure on the median nerve.",
    mtusReference: "ACOEM Hand/Wrist Guideline 2018 - Carpal Tunnel Section",
    indication: "Carpal tunnel syndrome initial treatment",
    acoemLevel: "A",
    acoemCitation: "ACOEM Hand/Wrist 2018 - Splinting for CTS",
    guidelineYear: 2018
  },
  {
    category: "Upper Extremity",
    bodyPart: "Hand/Wrist",
    treatmentType: "EMG/NCV Study",
    cptCodes: ["95860", "95861", "95885", "95886"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for EMG/NCV study of the upper extremity (95860, 95861, 95885). Per ACOEM Hand, Wrist, and Forearm Disorders Guideline (2018), electrodiagnostic studies are STRONGLY RECOMMENDED (Level A) for carpal tunnel syndrome diagnosis confirmation prior to surgery. Patient has clinical symptoms consistent with CTS and is being evaluated for potential surgical intervention.",
    mtusReference: "ACOEM Hand/Wrist Guideline 2018 - Diagnostic Studies Section",
    indication: "Carpal tunnel syndrome - pre-surgical evaluation",
    acoemLevel: "A",
    acoemCitation: "ACOEM Hand/Wrist 2018 - EMG/NCV for CTS Diagnosis",
    guidelineYear: 2018
  },
  {
    category: "Upper Extremity",
    bodyPart: "Hand/Wrist",
    treatmentType: "Carpal Tunnel Corticosteroid Injection",
    cptCodes: ["20526"],
    frequency: "1-2 injections",
    duration: "4-6 weeks apart if repeated",
    authorizationText: "I am requesting authorization for carpal tunnel corticosteroid injection (20526). Per ACOEM Hand, Wrist, and Forearm Disorders Guideline (2018), corticosteroid injection is MODERATELY RECOMMENDED (Level B) for mild-moderate carpal tunnel syndrome as a bridge to surgery or as a therapeutic trial. Patient has failed splinting and activity modification.",
    mtusReference: "ACOEM Hand/Wrist Guideline 2018 - Carpal Tunnel Injection Section",
    indication: "Mild-moderate carpal tunnel syndrome",
    acoemLevel: "B",
    acoemCitation: "ACOEM Hand/Wrist 2018 - CTS Injection Therapy",
    guidelineYear: 2018
  },
  {
    category: "Upper Extremity",
    bodyPart: "Hand/Wrist",
    treatmentType: "Carpal Tunnel Release Surgery",
    cptCodes: ["64721"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for carpal tunnel release surgery (64721). Per ACOEM Hand, Wrist, and Forearm Disorders Guideline (2018), carpal tunnel release is STRONGLY RECOMMENDED (Level A) for moderate-severe carpal tunnel syndrome with failed conservative treatment. Patient has completed 6+ weeks of splinting, activity modification, and/or injection therapy without adequate improvement. EMG/NCV confirms median neuropathy at the wrist.",
    mtusReference: "ACOEM Hand/Wrist Guideline 2018 - Carpal Tunnel Surgery Section",
    indication: "Moderate-severe carpal tunnel syndrome with failed conservative care",
    acoemLevel: "A",
    acoemCitation: "ACOEM Hand/Wrist 2018 - Carpal Tunnel Release",
    guidelineYear: 2018
  },
  {
    category: "Upper Extremity",
    bodyPart: "Hand/Wrist",
    treatmentType: "Physical/Occupational Therapy",
    cptCodes: ["97110", "97140", "97530"],
    frequency: "2-3 times per week",
    duration: "4-6 weeks",
    authorizationText: "I am requesting authorization for hand therapy (97110, 97140, 97530), 2-3 times per week for 4-6 weeks. Per ACOEM Hand, Wrist, and Forearm Disorders Guideline (2018), hand therapy is MODERATELY RECOMMENDED (Level B) for tendon disorders, post-surgical rehabilitation, and hand/wrist dysfunction. Includes tendon gliding, strengthening, and desensitization as indicated.",
    mtusReference: "ACOEM Hand/Wrist Guideline 2018 - Therapy Section",
    indication: "Hand/wrist dysfunction, tendon disorders, or post-surgical rehabilitation",
    acoemLevel: "B",
    acoemCitation: "ACOEM Hand/Wrist 2018 - Hand Therapy",
    guidelineYear: 2018
  },
  {
    category: "Upper Extremity",
    bodyPart: "Hand/Wrist",
    treatmentType: "Trigger Finger Injection",
    cptCodes: ["20550"],
    frequency: "1-2 injections",
    duration: "as indicated",
    authorizationText: "I am requesting authorization for trigger finger corticosteroid injection (20550). Per ACOEM Hand, Wrist, and Forearm Disorders Guideline (2018), corticosteroid injection is MODERATELY RECOMMENDED (Level B) for trigger finger as first-line treatment. Up to 2 injections may be attempted before considering surgical release.",
    mtusReference: "ACOEM Hand/Wrist Guideline 2018 - Trigger Finger Section",
    indication: "Trigger finger (stenosing tenosynovitis)",
    acoemLevel: "B",
    acoemCitation: "ACOEM Hand/Wrist 2018 - Trigger Finger Injection",
    guidelineYear: 2018
  },
  {
    category: "Upper Extremity",
    bodyPart: "Hand/Wrist",
    treatmentType: "De Quervain's Tenosynovitis Injection",
    cptCodes: ["20550"],
    frequency: "1-2 injections",
    duration: "as indicated",
    authorizationText: "I am requesting authorization for corticosteroid injection for de Quervain's tenosynovitis (20550). Per ACOEM Hand, Wrist, and Forearm Disorders Guideline (2018), corticosteroid injection is MODERATELY RECOMMENDED (Level B) for de Quervain's tenosynovitis after failed splinting.",
    mtusReference: "ACOEM Hand/Wrist Guideline 2018 - de Quervain's Section",
    indication: "De Quervain's tenosynovitis",
    acoemLevel: "B",
    acoemCitation: "ACOEM Hand/Wrist 2018 - de Quervain's Injection",
    guidelineYear: 2018
  },
  {
    category: "Upper Extremity",
    bodyPart: "Hand/Wrist",
    treatmentType: "Wrist MRI",
    cptCodes: ["73221", "73222", "73223"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for MRI of the wrist (73221). Per ACOEM Hand, Wrist, and Forearm Disorders Guideline (2018), MRI is RECOMMENDED (Level C) when clinical diagnosis is uncertain or for surgical planning in TFCC injuries, scapholunate ligament tears, or occult fractures.",
    mtusReference: "ACOEM Hand/Wrist Guideline 2018 - Diagnostic Imaging Section",
    indication: "Suspected TFCC injury, ligament tear, or occult fracture",
    acoemLevel: "C",
    acoemCitation: "ACOEM Hand/Wrist 2018 - Wrist MRI",
    guidelineYear: 2018
  }
];

// PHYSICAL EXAMINATION TEMPLATES
export const PHYSICAL_EXAM_TEMPLATES: PhysicalExamTemplate[] = [
  {
    bodyPart: "Cervical Spine",
    examType: "Cervical Spine Examination",
    template: `Cervical Spine Examination:
Palpation reveals tenderness at disc levels C1-C2, C2-C3, C3-C4, C4-C5, C5-C6, C6-C7, and C7-T1, bilaterally / on the right side / on the left side.

Palpable tenderness over the paraspinal muscles, suboccipital muscles, trapezius, and scapula, bilaterally / on the right side / on the left side.

Deep Tendon Reflexes (DTR):
Upper Extremities:
C5 Biceps: Right: 2/2, Left: 2/2
C6 Brachioradialis: Right: 2/2, Left: 2/2
C7: Triceps: Right: 2/2, Left: 2/2

Upper Dermatome:
The patient has a noted sensory deficit in the upper extremity with distorted superficial tactile sensibility (diminished light touch) corresponding to the C5 dermatome, C6 dermatome, C7 dermatome, and C8 dermatome, bilaterally, on the right side, the left side.

Upper Myotome:
There is a motor deficit of the upper extremity, a slight active range of motion against gravity with decreased resistance corresponding to the C5 myotome, C6 myotome, C7 myotome, and C8 myotome, bilaterally, on the right side, on the left side.`
  },
  {
    bodyPart: "Lumbar Spine",
    examType: "Lumbar Spine Examination",
    template: `Lumbar Spine Examination:
Palpation reveals tenderness at disc levels L1-L2, L2-L3, L3-L4, L4-L5, and L5-S1, bilaterally / on the right side / on the left side.

Palpable tenderness over the paraspinal muscles, sacroiliac joints, and gluteal muscles, bilaterally / on the right side / on the left side.

Deep Tendon Reflexes (DTR):
Lower Extremities:
L4 Patellar: Right: 2/2, Left: 2/2
S1 Achilles: Right: 2/2, Left: 2/2

Lower Dermatome:
The patient has a noted sensory deficit in the lower extremity with distorted superficial tactile sensibility (diminished light touch) corresponding to the L4 dermatome, L5 dermatome, and S1 dermatome, bilaterally, on the right side, the left side.

Lower Myotome:
There is a motor deficit of the lower extremity corresponding to the L4 myotome (quadriceps), L5 myotome (extensor hallucis longus), and S1 myotome (gastrocnemius), bilaterally, on the right side, on the left side.

Special Tests:
Straight Leg Raise: Positive / Negative at ___ degrees, bilaterally / on the right / on the left.
Slump Test: Positive / Negative.`
  }
];

// Combine all templates for easy lookup
export const ALL_MTUS_TEMPLATES: MTUSScribeTemplate[] = [
  ...CERVICAL_TEMPLATES,
  ...THORACIC_TEMPLATES,
  ...LUMBAR_TEMPLATES,
  ...SHOULDER_TEMPLATES,
  ...KNEE_TEMPLATES,
  ...ANKLE_FOOT_TEMPLATES,
  ...ELBOW_TEMPLATES,
  ...HAND_WRIST_TEMPLATES
];

// Helper function to get templates by body part
export function getTemplatesByBodyPart(bodyPart: string): MTUSScribeTemplate[] {
  const normalizedPart = bodyPart.toLowerCase();
  return ALL_MTUS_TEMPLATES.filter(t => 
    t.bodyPart.toLowerCase().includes(normalizedPart) ||
    t.category.toLowerCase().includes(normalizedPart)
  );
}

// Helper function to get template by treatment type and body part
export function getTemplate(bodyPart: string, treatmentType: string): MTUSScribeTemplate | undefined {
  const normalizedPart = bodyPart.toLowerCase();
  const normalizedType = treatmentType.toLowerCase();
  return ALL_MTUS_TEMPLATES.find(t =>
    (t.bodyPart.toLowerCase().includes(normalizedPart) || t.category.toLowerCase().includes(normalizedPart)) &&
    t.treatmentType.toLowerCase().includes(normalizedType)
  );
}

// Helper function to search templates by keyword
export function searchTemplates(keyword: string): MTUSScribeTemplate[] {
  const normalizedKeyword = keyword.toLowerCase();
  return ALL_MTUS_TEMPLATES.filter(t =>
    t.bodyPart.toLowerCase().includes(normalizedKeyword) ||
    t.treatmentType.toLowerCase().includes(normalizedKeyword) ||
    t.authorizationText.toLowerCase().includes(normalizedKeyword) ||
    t.cptCodes.some(code => code.includes(normalizedKeyword))
  );
}

// Helper function to get physical exam template
export function getPhysicalExamTemplate(bodyPart: string): PhysicalExamTemplate | undefined {
  const normalizedPart = bodyPart.toLowerCase();
  return PHYSICAL_EXAM_TEMPLATES.find(t =>
    t.bodyPart.toLowerCase().includes(normalizedPart)
  );
}

// Helper function to get templates by ACOEM recommendation level
export function getTemplatesByACOEMLevel(level: string): MTUSScribeTemplate[] {
  return ALL_MTUS_TEMPLATES.filter(t => t.acoemLevel === level);
}

// Helper function to get strongly recommended templates (Level A)
export function getStronglyRecommendedTemplates(): MTUSScribeTemplate[] {
  return ALL_MTUS_TEMPLATES.filter(t => t.acoemLevel === "A");
}

// Helper function to get NOT recommended templates
export function getNotRecommendedTemplates(): MTUSScribeTemplate[] {
  return ALL_MTUS_TEMPLATES.filter(t => 
    t.acoemLevel && (t.acoemLevel.startsWith("Not-") || t.acoemLevel === "I-Not")
  );
}

// Export service object
export const mtusScribeTemplatesService = {
  getAllTemplates: () => ALL_MTUS_TEMPLATES,
  getTemplatesByBodyPart,
  getTemplate,
  searchTemplates,
  getPhysicalExamTemplate,
  getPhysicalExamTemplates: () => PHYSICAL_EXAM_TEMPLATES,
  getCervicalTemplates: () => CERVICAL_TEMPLATES,
  getThoracicTemplates: () => THORACIC_TEMPLATES,
  getLumbarTemplates: () => LUMBAR_TEMPLATES,
  getShoulderTemplates: () => SHOULDER_TEMPLATES,
  getKneeTemplates: () => KNEE_TEMPLATES,
  getAnkleFootTemplates: () => ANKLE_FOOT_TEMPLATES,
  getElbowTemplates: () => ELBOW_TEMPLATES,
  getHandWristTemplates: () => HAND_WRIST_TEMPLATES,
  getTemplatesByACOEMLevel,
  getStronglyRecommendedTemplates,
  getNotRecommendedTemplates
};
