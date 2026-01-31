// MTUS Guideline Scribe Templates for Workers' Compensation Documentation
// Based on California Division of Workers' Compensation Medical Treatment Utilization Schedule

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
}

export interface PhysicalExamTemplate {
  bodyPart: string;
  examType: string;
  template: string;
}

// CERVICAL SPINE TEMPLATES
export const CERVICAL_TEMPLATES: MTUSScribeTemplate[] = [
  {
    category: "Cervical",
    bodyPart: "Cervical Spine",
    treatmentType: "Acupuncture",
    cptCodes: ["97810", "97811"],
    frequency: "2 times per week",
    duration: "3 weeks",
    authorizationText: "I am requesting authorization for acupuncture to the cervical spine (97810,97811) 2 times per week for 3 weeks. As per MTUS guidelines, the following is recommended under Acupuncture for Chronic Cervicothoracic Pain. Recommendation: Acupuncture is recommended for select use in chronic cervicothoracic pain with or without radicular symptoms as an adjunct to facilitate more effective treatments. Indications: As an adjunct treatment option for chronic cervicothoracic pain as a limited trial to assess efficacy. Evidence: There is moderate-quality evidence that acupuncture provides short-term relief of cervicothoracic pain.",
    mtusReference: "Chronic Pain Medical Treatment Guidelines - Acupuncture for Chronic Cervicothoracic Pain",
    indication: "Chronic cervicothoracic pain with or without radicular symptoms"
  },
  {
    category: "Cervical",
    bodyPart: "Cervical Spine",
    treatmentType: "Chiropractic Treatment",
    cptCodes: ["98940"],
    frequency: "2 times per week",
    duration: "3 weeks",
    authorizationText: "I am requesting authorization for chiropractic manipulation to the cervical spine (98940), 2 times per week for 3 weeks with isometric exercises and adjustments as needed. As per MTUS Guidelines, the following is stated under Manual Therapy and Manipulation: \"Recommendations: Therapeutic care – Trial of 6 visits over 2 weeks, with evidence of objective functional improvement, a total of up to 18 visits over 6-8 weeks. (Chronic Pain Medical Treatment Guidelines 8 C.C.R. §§9792.20 et seq.)\"",
    mtusReference: "Chronic Pain Medical Treatment Guidelines 8 C.C.R. §§9792.20 - Manual Therapy and Manipulation",
    indication: "Mechanical cervical spine pain requiring manual therapy"
  },
  {
    category: "Cervical",
    bodyPart: "Cervical Spine",
    treatmentType: "Physiotherapy",
    cptCodes: ["97110"],
    frequency: "2 times per week",
    duration: "3 weeks",
    authorizationText: "I am requesting authorization for physiotherapy to the cervical spine (97110), 2 times per week for 3 weeks in the form of isometric exercises. As per MTUS guidelines, the following is recommended under Strengthening and Stabilization Exercises for Acute, Subacute, or Chronic Cervicothoracic Pain. Recommendation: Strengthening, endurance, and aerobic exercises are moderately recommended for the treatment of acute, subacute, or chronic cervicothoracic pain. Indications: Acute, subacute, or chronic cervicothoracic pain patients who have not responded adequately to initial treatment.",
    mtusReference: "MTUS - Strengthening and Stabilization Exercises for Cervicothoracic Pain",
    indication: "Acute, subacute, or chronic cervicothoracic pain"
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

// LUMBAR SPINE TEMPLATES
export const LUMBAR_TEMPLATES: MTUSScribeTemplate[] = [
  {
    category: "Lumbar",
    bodyPart: "Lumbar Spine",
    treatmentType: "Acupuncture",
    cptCodes: ["97810", "97811"],
    frequency: "2 times per week",
    duration: "3 weeks",
    authorizationText: "I am requesting authorization for acupuncture to the lumbar spine (97810,97811) 2 times per week for 3 weeks. As per MTUS guidelines, the following is recommended under Acupuncture for Treatment of Chronic Moderate to Severe Low Back Pain. Recommendation: Acupuncture is recommended for select use in the treatment of chronic moderate to severe low back pain as an adjunct to more efficacious treatments. Indications: Chronic LBP patients should have had NSAIDs and/or acetaminophen, an active exercise program, and patient education.",
    mtusReference: "MTUS - Acupuncture for Chronic Low Back Pain",
    indication: "Chronic moderate to severe low back pain"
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

// SHOULDER TEMPLATES
export const SHOULDER_TEMPLATES: MTUSScribeTemplate[] = [
  {
    category: "Upper Extremity",
    bodyPart: "Shoulder",
    treatmentType: "Physical Therapy",
    cptCodes: ["97110", "97140"],
    frequency: "2-3 times per week",
    duration: "6 weeks",
    authorizationText: "I am requesting authorization for physical therapy to the shoulder (97110, 97140), 2-3 times per week for 6 weeks. As per MTUS guidelines, physical therapy is recommended for shoulder disorders including rotator cuff pathology, impingement syndrome, and adhesive capsulitis.",
    mtusReference: "MTUS - Physical Therapy for Shoulder Disorders",
    indication: "Shoulder dysfunction requiring therapeutic intervention"
  },
  {
    category: "Upper Extremity",
    bodyPart: "Shoulder",
    treatmentType: "MRI",
    cptCodes: ["73221", "73222", "73223"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for an MRI of the shoulder (73221). As per MTUS guidelines, MRI is recommended for suspected rotator cuff tear, labral pathology, or when conservative treatment has failed after 6 weeks.",
    mtusReference: "MTUS - MRI for Shoulder Disorders",
    indication: "Suspected rotator cuff or labral pathology"
  },
  {
    category: "Upper Extremity",
    bodyPart: "Shoulder",
    treatmentType: "Subacromial Injection",
    cptCodes: ["20610"],
    frequency: "as indicated",
    duration: "up to 3 per year",
    authorizationText: "I am requesting authorization for a subacromial corticosteroid injection (CPT 20610). As per MTUS guidelines, corticosteroid injections are recommended for shoulder impingement syndrome and rotator cuff tendinopathy as an adjunct to physical therapy.",
    mtusReference: "MTUS - Corticosteroid Injections for Shoulder",
    indication: "Shoulder impingement or rotator cuff tendinopathy"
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

// KNEE TEMPLATES
export const KNEE_TEMPLATES: MTUSScribeTemplate[] = [
  {
    category: "Lower Extremity",
    bodyPart: "Knee",
    treatmentType: "Physical Therapy",
    cptCodes: ["97110", "97140"],
    frequency: "2-3 times per week",
    duration: "6 weeks",
    authorizationText: "I am requesting authorization for physical therapy to the knee (97110, 97140), 2-3 times per week for 6 weeks. As per MTUS guidelines, physical therapy is recommended for knee disorders including osteoarthritis, meniscal injuries, and post-surgical rehabilitation.",
    mtusReference: "MTUS - Physical Therapy for Knee Disorders",
    indication: "Knee dysfunction requiring therapeutic intervention"
  },
  {
    category: "Lower Extremity",
    bodyPart: "Knee",
    treatmentType: "MRI",
    cptCodes: ["73721", "73722", "73723"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for an MRI of the knee (73721). As per MTUS guidelines, MRI is recommended for suspected internal derangement, meniscal tear, or ligamentous injury when clinical examination is inconclusive.",
    mtusReference: "MTUS - MRI for Knee Disorders",
    indication: "Suspected meniscal or ligamentous pathology"
  },
  {
    category: "Lower Extremity",
    bodyPart: "Knee",
    treatmentType: "Intra-articular Injection",
    cptCodes: ["20610"],
    frequency: "as indicated",
    duration: "up to 3 per year",
    authorizationText: "I am requesting authorization for an intra-articular knee injection (CPT 20610). As per MTUS guidelines, corticosteroid injections may be considered for knee osteoarthritis or inflammatory conditions.",
    mtusReference: "MTUS - Intra-articular Injections for Knee",
    indication: "Knee osteoarthritis or inflammatory condition"
  },
  {
    category: "Lower Extremity",
    bodyPart: "Knee",
    treatmentType: "Viscosupplementation",
    cptCodes: ["20610", "J7322"],
    frequency: "series of 3-5",
    duration: "weekly",
    authorizationText: "I am requesting authorization for viscosupplementation (hyaluronic acid) injections to the knee. As per MTUS guidelines, viscosupplementation may be considered for patients with knee osteoarthritis who have failed conservative treatment including physical therapy and oral medications.",
    mtusReference: "MTUS - Viscosupplementation for Knee OA",
    indication: "Knee osteoarthritis unresponsive to conservative treatment"
  },
  {
    category: "Lower Extremity",
    bodyPart: "Knee",
    treatmentType: "Arthroscopy",
    cptCodes: ["29881", "29880", "29882"],
    frequency: "one-time",
    duration: "N/A",
    authorizationText: "I am requesting authorization for knee arthroscopy. As per MTUS guidelines, arthroscopic surgery is recommended for mechanical symptoms such as locking or catching, confirmed meniscal tears, or loose bodies when conservative treatment has failed.",
    mtusReference: "MTUS - Knee Arthroscopy",
    indication: "Mechanical knee symptoms with failed conservative care"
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
  ...KNEE_TEMPLATES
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
  getKneeTemplates: () => KNEE_TEMPLATES
};
