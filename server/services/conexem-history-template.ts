import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface ConexemHistoryData {
  patientFirstName: string;
  patientLastName: string;
  patientGender: "male" | "female";
  injuryType: "CT" | "DOI";
  dateOfInjury?: string;
  employer?: string;
  jobTitle?: string;
  accidentDescription: string;
  bodyPartsInjured: string[];
  nonMusculoskeletalSymptoms?: string[];
  reportedInjuryTo?: string;
  informedAboutWorkersComp: boolean;
  referredForTreatment: boolean;
  treatmentReceived: {
    xrayBodyParts?: string[];
    mriBodyParts?: string[];
    physicalTherapySessions?: number;
    acupunctureSessions?: number;
    treatmentHelpful?: boolean;
    medicationsPrescribed?: boolean;
    medicationsList?: string[];
  };
  workRestrictions: {
    given: boolean;
    continuesWorking: boolean;
    worseningWithDuties: boolean;
  };
  selfProcuredTreatment?: {
    location?: string;
    city?: string;
    doctorName?: string;
    specialty?: string;
  };
  hasAttorney: boolean;
  attorneyReferredDoctors?: {
    name: string;
    specialty: string;
    treatmentCompleted: string;
  }[];
  currentWorkStatus: "working" | "not_working" | "retired" | "TTD";
  currentEmployer?: string;
  sameEmployer?: boolean;
  employmentStartDate?: string;
  hoursPerDay?: number;
  daysPerWeek?: number;
  jobDuties: string;
  physicalRequirements: string[];
  notWorkingDate?: string;
  activitiesOfDailyLiving: {
    selfCare: {
      severity: "slight" | "moderate" | "severe";
      difficulties: string[];
    };
    physicalActivity: {
      severity: "slight" | "moderate" | "severe";
      difficulties: string[];
    };
    handActivities: {
      severity: "slight" | "moderate" | "severe";
      difficulties: string[];
    };
    travel: {
      severity: "slight" | "moderate" | "severe";
      difficulties: string[];
    };
    sleep: {
      severity: "slight" | "moderate" | "severe";
      hoursWithoutMedication: number;
      hoursWithMedication: number;
      difficulties: string[];
    };
  };
  reviewOfSystems: {
    constitutional: string;
    allergyImmunology: string;
    skin: string;
    eyes: string;
    ent: string;
    respiratory: string;
    cardiovascular: string;
    gastrointestinal: string;
    musculoskeletal: string;
    neurological: string;
    psychiatric: string;
  };
  pastMedicalHistory: {
    hasIllnesses: boolean;
    illnesses?: {
      condition: string;
      treatment?: string;
      medication?: string;
    }[];
  };
  pastSurgicalHistory: {
    hasSurgeries: boolean;
    surgeries?: {
      procedure: string;
      year?: string;
    }[];
  };
  pastWorkRelatedInjuries: {
    hasInjuries: boolean;
    injuries?: {
      bodyPart: string;
      employer: string;
      year: string;
      description: string;
      treatmentReceived: string;
      caseSettled: boolean;
      painResolved: boolean;
    }[];
  };
  pastAutoSportsPersonalInjuries: {
    hasInjuries: boolean;
    injuries?: {
      type: "MVA" | "sports" | "personal";
      year: string;
      description: string;
      bodyPartsAffected: string[];
      treatmentReceived: string;
      hadAttorney?: boolean;
      caseSettled?: boolean;
      painResolved: boolean;
    }[];
  };
  currentMedications: {
    hasMedications: boolean;
    medications?: {
      name: string;
      dosage?: string;
      frequency?: string;
    }[];
  };
  allergies: {
    hasAllergies: boolean;
    allergyList?: string[];
  };
  bodyPartComplaints: {
    head?: {
      frequency: "constant" | "frequent" | "intermittent";
      location: string;
      sensitivityToLight: boolean;
      sensitivityToSound: boolean;
      ringingInEars: boolean;
      durationMinutes?: number;
      occurrencesPerWeek?: number;
      alleviatedBy?: string;
    };
    cervical?: {
      frequency: "constant" | "frequent" | "intermittent" | "activity-dependent";
      radiatesTo?: string[];
      painDescription: string[];
      numbnessAndTingling: boolean;
      radiationPattern?: string;
      painLevel: number;
      painWithMedication?: number;
    };
    thoracic?: {
      frequency: "constant" | "frequent" | "intermittent" | "activity-dependent";
      radiatesTo?: string[];
      painDescription: string[];
      painLevel: number;
      painWithMedication?: number;
    };
    lumbar?: {
      frequency: "constant" | "frequent" | "intermittent" | "activity-dependent";
      radiatesTo?: string[];
      painDescription: string[];
      numbnessAndTingling: boolean;
      radiationPattern?: string;
      painLevel: number;
      painWithMedication?: number;
    };
    shoulder?: {
      side: "left" | "right" | "bilateral";
      frequency: "constant" | "frequent" | "intermittent" | "activity-dependent";
      painDescription: string[];
      painLevel: number;
      painWithMedication?: number;
    };
    knee?: {
      side: "left" | "right" | "bilateral";
      frequency: "constant" | "frequent" | "intermittent" | "activity-dependent";
      painDescription: string[];
      painLevel: number;
      painWithMedication?: number;
    };
    wrist?: {
      side: "left" | "right" | "bilateral";
      frequency: "constant" | "frequent" | "intermittent" | "activity-dependent";
      painDescription: string[];
      painLevel: number;
      painWithMedication?: number;
    };
    hip?: {
      side: "left" | "right" | "bilateral";
      frequency: "constant" | "frequent" | "intermittent" | "activity-dependent";
      painDescription: string[];
      painLevel: number;
      painWithMedication?: number;
    };
    ankle?: {
      side: "left" | "right" | "bilateral";
      frequency: "constant" | "frequent" | "intermittent" | "activity-dependent";
      painDescription: string[];
      painLevel: number;
      painWithMedication?: number;
    };
  };
}

function getPronoun(gender: "male" | "female"): { he: string; his: string; him: string; He: string; His: string } {
  if (gender === "male") {
    return { he: "he", his: "his", him: "him", He: "He", His: "His" };
  }
  return { he: "she", his: "her", him: "her", He: "She", His: "Her" };
}

function getTitle(gender: "male" | "female"): string {
  return gender === "male" ? "Mr." : "Ms.";
}

export function generateConexemHistory(data: ConexemHistoryData): string {
  const p = getPronoun(data.patientGender);
  const title = getTitle(data.patientGender);
  const fullName = `${data.patientFirstName} ${data.patientLastName}`;
  
  let history = "";
  
  history += "HISTORY OF INJURY:\n\n";
  
  if (data.injuryType === "CT") {
    history += `${title} ${fullName} developed pain symptoms to ${p.his} ${data.bodyPartsInjured.join(", ")} due to repetitive work duties such as ${data.jobDuties} while working for ${data.employer || "(employer)"} in the capacity of a/an ${data.jobTitle || "(job title)"}.\n\n`;
    
    if (data.nonMusculoskeletalSymptoms && data.nonMusculoskeletalSymptoms.length > 0) {
      history += `In addition, patient acquired secondary issues such as ${data.nonMusculoskeletalSymptoms.join(", ")}.\n\n`;
    }
  } else {
    history += `${title} ${fullName} ${data.accidentDescription}\n\n`;
  }
  
  history += `${title} ${data.patientLastName} ${data.reportedInjuryTo ? "reported" : "did not report"} the injury to their ${data.reportedInjuryTo || "supervisor"} and ${p.he} was ${data.informedAboutWorkersComp ? "" : "not "}informed by the employer about filling out paperwork for workers' compensation when the injury was reported.\n\n`;
  
  history += `${title} ${data.patientLastName} stated that ${p.he} was ${data.referredForTreatment ? "" : "not "}referred for medical treatment by the employer. `;
  
  const treatments: string[] = [];
  if (data.treatmentReceived.xrayBodyParts && data.treatmentReceived.xrayBodyParts.length > 0) {
    treatments.push(`${p.He} underwent x-ray of ${data.treatmentReceived.xrayBodyParts.join(", ")}`);
  }
  if (data.treatmentReceived.mriBodyParts && data.treatmentReceived.mriBodyParts.length > 0) {
    treatments.push(`MRI scan of ${data.treatmentReceived.mriBodyParts.join(", ")}`);
  }
  if (data.treatmentReceived.physicalTherapySessions) {
    treatments.push(`completed ${data.treatmentReceived.physicalTherapySessions} sessions of physical therapy`);
  }
  if (data.treatmentReceived.acupunctureSessions) {
    treatments.push(`${data.treatmentReceived.acupunctureSessions} sessions of acupuncture treatment`);
  }
  
  if (treatments.length > 0) {
    history += treatments.join(", ");
    if (data.treatmentReceived.treatmentHelpful !== undefined) {
      history += `, and found it ${data.treatmentReceived.treatmentHelpful ? "helpful" : "not helpful"}`;
    }
    history += ". ";
  }
  
  if (data.treatmentReceived.medicationsPrescribed) {
    history += `${p.He} was prescribed medication(s) for pain and inflammation. `;
  }
  
  history += `${title} ${data.patientLastName} was ${data.workRestrictions.given ? "given" : "not given"} work restrictions and ${data.workRestrictions.continuesWorking ? "continues" : "continued"} to work with pain${data.workRestrictions.worseningWithDuties ? " and worsening with job duties" : ""}.\n\n`;
  
  if (data.selfProcuredTreatment) {
    history += `${title} ${data.patientLastName} stated that ${p.he} self-procured treatment at ${data.selfProcuredTreatment.location || "(location)"} in ${data.selfProcuredTreatment.city || "(city)"}`;
    if (data.selfProcuredTreatment.doctorName) {
      history += ` with ${data.selfProcuredTreatment.doctorName}, ${data.selfProcuredTreatment.specialty || "M.D."}`;
    }
    history += ".\n\n";
  }
  
  if (data.hasAttorney) {
    history += `${p.He} engaged the services of an attorney because the patient required adequate medical treatment due to the industrial injuries caused by ${data.injuryType === "CT" ? "repetitive customary work duties" : "the work-related accident"}.\n\n`;
    
    if (data.attorneyReferredDoctors && data.attorneyReferredDoctors.length > 0) {
      history += "The attorney has referred them to the following doctors:\n";
      data.attorneyReferredDoctors.forEach(doc => {
        history += `- ${doc.name}, ${doc.specialty}: ${doc.treatmentCompleted}\n`;
      });
      history += "\n";
    }
  }
  
  history += `${title} ${data.patientLastName} is currently ${data.currentWorkStatus === "TTD" ? "on TTD" : data.currentWorkStatus.replace("_", " ")} at this time`;
  if (data.currentWorkStatus === "working") {
    history += ` for ${data.sameEmployer ? "the same" : "another"} company${data.currentEmployer && !data.sameEmployer ? ` (${data.currentEmployer})` : ""}`;
  }
  history += ".\n\n";
  
  history += "EMPLOYMENT DETAILS:\n\n";
  
  if (data.employmentStartDate) {
    history += `The patient began working for the employer on ${data.employmentStartDate}.\n`;
  }
  if (data.hoursPerDay) {
    history += `The patient worked ${data.hoursPerDay} hours a day.\n`;
  }
  if (data.daysPerWeek) {
    history += `The patient worked ${data.daysPerWeek} days a week.\n`;
  }
  history += "\n";
  
  history += "JOB DUTIES:\n\n";
  history += `${data.jobDuties}\n\n`;
  
  history += "PHYSICAL REQUIREMENTS OF THE JOB:\n\n";
  history += `${data.physicalRequirements.join(", ")}\n\n`;
  
  if (data.currentWorkStatus !== "working" && data.notWorkingDate) {
    history += `The patient has not been working since ${data.notWorkingDate}.\n\n`;
  }
  
  history += "PRESENT COMPLAINTS:\n\n";
  
  history += "Activities of Daily Living:\n\n";
  
  const adl = data.activitiesOfDailyLiving;
  
  history += `Self-Care, Personal Hygiene: As a result of the industrially-related accident, the patient reports ${adl.selfCare.severity} difficulty with ${adl.selfCare.difficulties.join(", ")}.\n\n`;
  
  history += `Physical Activity: As a result of the industrial-related accident, the patient has ${adl.physicalActivity.severity} difficulty with ${adl.physicalActivity.difficulties.join(", ")}.\n\n`;
  
  history += `Non-Specialized Hand Activities: As a result of the industrial-related accident, the patient has ${adl.handActivities.severity} difficulty with ${adl.handActivities.difficulties.join(", ")}.\n\n`;
  
  history += `Travel: As a result of the industrial-related accident, the patient has ${adl.travel.severity} difficulty with ${adl.travel.difficulties.join(", ")}.\n\n`;
  
  history += `Sleep: The patient reports ${adl.sleep.severity} difficulty maintaining a nightly sleeping pattern, including ${adl.sleep.difficulties.join(", ")}, and reports sleeping approximately ${adl.sleep.hoursWithoutMedication} hours per night without medication and approximately ${adl.sleep.hoursWithMedication} hours per night with medication, as a result of the industrial related accident.\n\n`;
  
  history += "REVIEW OF SYSTEMS:\n\n";
  const ros = data.reviewOfSystems;
  history += `Constitutional: ${ros.constitutional}\n`;
  history += `Allergy/Immunology: ${ros.allergyImmunology}\n`;
  history += `Skin: ${ros.skin}\n`;
  history += `Eyes: ${ros.eyes}\n`;
  history += `ENT: ${ros.ent}\n`;
  history += `Respiratory: ${ros.respiratory}\n`;
  history += `Cardiovascular: ${ros.cardiovascular}\n`;
  history += `Gastrointestinal: ${ros.gastrointestinal}\n`;
  history += `Musculoskeletal: ${ros.musculoskeletal}\n`;
  history += `Neurological: ${ros.neurological}\n`;
  history += `Psychiatric: ${ros.psychiatric}\n\n`;
  
  history += "PAST MEDICAL HISTORY:\n\n";
  if (!data.pastMedicalHistory.hasIllnesses) {
    history += "The patient denies any illnesses.\n\n";
  } else if (data.pastMedicalHistory.illnesses) {
    data.pastMedicalHistory.illnesses.forEach(illness => {
      history += `${illness.condition}`;
      if (illness.treatment) history += `, currently under ${illness.treatment}`;
      if (illness.medication) history += `, is taking ${illness.medication}`;
      history += ".\n";
    });
    history += "\n";
  }
  
  history += "PAST SURGICAL HISTORY:\n\n";
  if (!data.pastSurgicalHistory.hasSurgeries) {
    history += "The patient denies any prior surgeries.\n\n";
  } else if (data.pastSurgicalHistory.surgeries) {
    data.pastSurgicalHistory.surgeries.forEach(surgery => {
      history += `${surgery.procedure}`;
      if (surgery.year) {
        history += `, ${surgery.year}`;
      } else {
        history += " (Patient does not recall the exact date at this time)";
      }
      history += ".\n";
    });
    history += "\n";
  }
  
  history += "PAST WORK-RELATED INJURIES:\n\n";
  if (!data.pastWorkRelatedInjuries.hasInjuries) {
    history += "The patient denies any previous work injuries.\n";
    history += "Prior to the injury, the patient was in good physical condition. Prior to the injury, the patient had no problems with his currently injured body parts.\n\n";
  } else if (data.pastWorkRelatedInjuries.injuries) {
    data.pastWorkRelatedInjuries.injuries.forEach(injury => {
      history += `${title} ${data.patientLastName} reports sustaining an injury to ${p.his} ${injury.bodyPart} while working for ${injury.employer} back in ${injury.year}. ${p.He} stated ${injury.description}. ${injury.treatmentReceived}`;
      if (injury.caseSettled) {
        history += ` ${p.His} case settled`;
      }
      history += `. ${p.He} stated that ${p.his} pain ${injury.painResolved ? "resolved" : "did not resolve"}.\n`;
    });
    history += "\n";
  }
  
  history += "PAST AUTOMOBILE, SPORTS, OR PERSONAL INJURIES:\n\n";
  if (!data.pastAutoSportsPersonalInjuries.hasInjuries) {
    history += "The patient denies any previous automobile/sports injuries.\n";
    history += "Prior to the injury, the patient was in good physical condition. Prior to the injury, the patient had no problems with his currently injured body parts.\n\n";
  } else if (data.pastAutoSportsPersonalInjuries.injuries) {
    data.pastAutoSportsPersonalInjuries.injuries.forEach(injury => {
      if (injury.type === "MVA") {
        history += `${title} ${data.patientLastName} was involved in a Motor Vehicle Accident ${injury.description} back in ${injury.year}. ${p.He} sustained injuries to ${p.his} ${injury.bodyPartsAffected.join(", ")}`;
        if (injury.hadAttorney) history += `, ${p.he} hired an attorney regarding this accident`;
        history += `. ${injury.treatmentReceived}`;
        if (injury.caseSettled) history += `. ${p.His} case settled`;
        history += `. ${p.He} reports ${p.his} pain ${injury.painResolved ? "resolved" : "did not resolve"}.\n`;
      } else if (injury.type === "sports") {
        history += `${title} ${data.patientLastName} ${injury.description} back in ${injury.year}. ${p.He} sustained injuries to ${p.his} ${injury.bodyPartsAffected.join(", ")}. ${injury.treatmentReceived}. ${p.He} stated that ${p.his} pain ${injury.painResolved ? "resolved" : "did not resolve"}.\n`;
      } else {
        history += `${title} ${data.patientLastName} ${injury.description} back in ${injury.year}. ${p.He} sustained injuries to ${p.his} ${injury.bodyPartsAffected.join(", ")}. ${injury.treatmentReceived}. ${p.He} stated that ${p.his} pain ${injury.painResolved ? "resolved" : "did not resolve"}.\n`;
      }
    });
    history += "\n";
  }
  
  history += "PATIENT MEDICATIONS:\n\n";
  if (!data.currentMedications.hasMedications) {
    history += "The patient does not currently use any medication at this time.\n\n";
  } else if (data.currentMedications.medications) {
    history += "The patient is currently taking:\n";
    data.currentMedications.medications.forEach(med => {
      history += `- ${med.name}`;
      if (med.dosage) history += ` ${med.dosage}`;
      if (med.frequency) history += `, ${med.frequency}`;
      history += "\n";
    });
    history += "\n";
  }
  
  history += "ALLERGIES:\n\n";
  if (!data.allergies.hasAllergies) {
    history += "The patient does not report any known allergies.\n\n";
  } else if (data.allergies.allergyList) {
    history += `The patient reports allergies to: ${data.allergies.allergyList.join(", ")}.\n\n`;
  }
  
  history += "BODY PART COMPLAINTS:\n\n";
  
  if (data.bodyPartComplaints.head) {
    const head = data.bodyPartComplaints.head;
    history += `Head: The patient complains of ${head.frequency} ${head.location} headaches. The patient ${head.sensitivityToLight ? "reports" : "denies"} sensitivity to light${head.sensitivityToSound ? " and" : "."} ${head.sensitivityToSound ? "sound." : ""} The patient ${head.ringingInEars ? "reports" : "denies"} ringing of the ears.`;
    if (head.durationMinutes) history += ` The headaches last approximately ${head.durationMinutes} minutes`;
    if (head.occurrencesPerWeek) history += ` and occur ${head.occurrencesPerWeek} times a week`;
    if (head.alleviatedBy) history += `. Headaches are alleviated by ${head.alleviatedBy}`;
    history += ".\n\n";
  }
  
  if (data.bodyPartComplaints.cervical) {
    const cervical = data.bodyPartComplaints.cervical;
    history += `Cervical: The patient complains of ${cervical.frequency} pain in the cervical${cervical.radiatesTo ? ` radiating to the ${cervical.radiatesTo.join(", ")}` : ""} which is described as ${cervical.painDescription.join("/")}`;
    if (cervical.numbnessAndTingling) {
      history += ` and is associated with intermittent numbness and tingling${cervical.radiationPattern ? ` radiating to the ${cervical.radiationPattern}` : ""}`;
    }
    history += `. The pain is rated ${cervical.painLevel} on a numeric rating scale of 0-10.`;
    if (cervical.painWithMedication !== undefined) {
      history += ` The patient reports that the use of medication helps to reduce cervical pain to ${cervical.painWithMedication} out of 10.`;
    }
    history += "\n\n";
  }
  
  if (data.bodyPartComplaints.thoracic) {
    const thoracic = data.bodyPartComplaints.thoracic;
    history += `Thoracic: The patient complains of ${thoracic.frequency} pain in the thoracic${thoracic.radiatesTo ? ` radiating into the ${thoracic.radiatesTo.join("/")}` : ""} which is described as ${thoracic.painDescription.join("/")}. The pain is rated ${thoracic.painLevel} on a numeric rating scale of 0-10.`;
    if (thoracic.painWithMedication !== undefined) {
      history += ` The patient reports that the use of medication helps to reduce thoracic pain to ${thoracic.painWithMedication} out of 10.`;
    }
    history += "\n\n";
  }
  
  if (data.bodyPartComplaints.lumbar) {
    const lumbar = data.bodyPartComplaints.lumbar;
    history += `Lumbar: The patient complains of ${lumbar.frequency} pain in the lumbar${lumbar.radiatesTo ? ` radiating to the ${lumbar.radiatesTo.join(", ")}` : ""} which is described as ${lumbar.painDescription.join("/")}`;
    if (lumbar.numbnessAndTingling) {
      history += ` and is associated with intermittent numbness and tingling${lumbar.radiationPattern ? ` radiating to the ${lumbar.radiationPattern}` : ""}`;
    }
    history += `. The pain is rated ${lumbar.painLevel} on a numeric rating scale of 0-10.`;
    if (lumbar.painWithMedication !== undefined) {
      history += ` The patient reports that the use of medication helps to reduce lumbar pain to ${lumbar.painWithMedication} out of 10.`;
    }
    history += "\n\n";
  }
  
  if (data.bodyPartComplaints.shoulder) {
    const shoulder = data.bodyPartComplaints.shoulder;
    history += `${shoulder.side === "bilateral" ? "Bilateral" : shoulder.side.charAt(0).toUpperCase() + shoulder.side.slice(1)} Shoulder: The patient complains of ${shoulder.frequency} pain in the ${shoulder.side} shoulder which is described as ${shoulder.painDescription.join("/")}. The pain is rated ${shoulder.painLevel} on a numeric rating scale of 0-10.`;
    if (shoulder.painWithMedication !== undefined) {
      history += ` The patient reports that the use of medication helps to reduce shoulder pain to ${shoulder.painWithMedication} out of 10.`;
    }
    history += "\n\n";
  }
  
  if (data.bodyPartComplaints.knee) {
    const knee = data.bodyPartComplaints.knee;
    history += `${knee.side === "bilateral" ? "Bilateral" : knee.side.charAt(0).toUpperCase() + knee.side.slice(1)} Knee: The patient complains of ${knee.frequency} pain in the ${knee.side} knee which is described as ${knee.painDescription.join("/")}. The pain is rated ${knee.painLevel} on a numeric rating scale of 0-10.`;
    if (knee.painWithMedication !== undefined) {
      history += ` The patient reports that the use of medication helps to reduce knee pain to ${knee.painWithMedication} out of 10.`;
    }
    history += "\n\n";
  }
  
  return history;
}

export async function extractHistoryFromVoiceCall(transcript: string, patientName: string, patientGender: "male" | "female"): Promise<ConexemHistoryData> {
  const nameParts = patientName.split(" ");
  const firstName = nameParts[0] || "";
  const lastName = nameParts.slice(1).join(" ") || nameParts[0] || "";
  
  const systemPrompt = `You are a medical history extraction specialist. Extract structured patient history information from a voice call transcript.

The patient's name is ${patientName} (${patientGender}).

Extract all available information and format it as a JSON object matching this structure. For any information not mentioned in the transcript, use reasonable defaults or mark as not applicable.

IMPORTANT EXTRACTION RULES:
1. Write in complete sentences with correct grammar and punctuation
2. NO abbreviations
3. Do NOT add diagnoses into the history
4. Be detailed with job duties and accident descriptions
5. For dates, use mm/dd/yyyy format when available
6. If patient doesn't recall something specific, note "Patient does not recall exact date/location/name"

Return a JSON object with these fields (include all fields even if empty or default):
{
  "injuryType": "CT" or "DOI" (CT for continuous trauma/repetitive, DOI for specific date of injury),
  "dateOfInjury": "mm/dd/yyyy if known",
  "employer": "company name",
  "jobTitle": "patient's job title",
  "accidentDescription": "detailed description of how patient was injured",
  "bodyPartsInjured": ["list", "of", "body", "parts"],
  "nonMusculoskeletalSymptoms": ["psychological", "hypertension", "etc."],
  "reportedInjuryTo": "job title of person injury was reported to",
  "informedAboutWorkersComp": true/false,
  "referredForTreatment": true/false,
  "treatmentReceived": {
    "xrayBodyParts": ["body parts"],
    "mriBodyParts": ["body parts"],
    "physicalTherapySessions": number or null,
    "acupunctureSessions": number or null,
    "treatmentHelpful": true/false/null,
    "medicationsPrescribed": true/false,
    "medicationsList": ["medication names"]
  },
  "workRestrictions": {
    "given": true/false,
    "continuesWorking": true/false,
    "worseningWithDuties": true/false
  },
  "selfProcuredTreatment": {
    "location": "name of place",
    "city": "city name",
    "doctorName": "doctor name",
    "specialty": "specialty"
  } or null,
  "hasAttorney": true/false,
  "attorneyReferredDoctors": [{"name": "Dr. Name", "specialty": "Orthopedic", "treatmentCompleted": "MRI, injections"}],
  "currentWorkStatus": "working" / "not_working" / "retired" / "TTD",
  "currentEmployer": "employer name",
  "sameEmployer": true/false,
  "employmentStartDate": "mm/dd/yyyy",
  "hoursPerDay": number,
  "daysPerWeek": number,
  "jobDuties": "detailed description of job duties",
  "physicalRequirements": ["bending", "lifting", "etc."],
  "notWorkingDate": "mm/dd/yyyy if not working",
  "activitiesOfDailyLiving": {
    "selfCare": {"severity": "slight/moderate/severe", "difficulties": ["bathing", "dressing", etc.]},
    "physicalActivity": {"severity": "slight/moderate/severe", "difficulties": ["bending", "lifting", etc.]},
    "handActivities": {"severity": "slight/moderate/severe", "difficulties": ["grasping", "gripping", etc.]},
    "travel": {"severity": "slight/moderate/severe", "difficulties": ["driving", "prolonged sitting", etc.]},
    "sleep": {"severity": "slight/moderate/severe", "hoursWithoutMedication": number, "hoursWithMedication": number, "difficulties": ["frequent waking", "inability to fall asleep", etc.]}
  },
  "reviewOfSystems": {
    "constitutional": "The patient denies fever or chills.",
    "allergyImmunology": "The patient denies blistering skin or hives.",
    "skin": "The patient denies rash, abscess, laceration, burn, bruise, or trauma.",
    "eyes": "The patient denies pain, blurry/double vision, or redness of the eyes.",
    "ent": "The patient denies ear pain or sore throat.",
    "respiratory": "The patient denies shortness of breath.",
    "cardiovascular": "The patient denies chest pain.",
    "gastrointestinal": "The patient denies any gastrointestinal pain.",
    "musculoskeletal": "Described in body part complaints.",
    "neurological": "The patient denies any neurological symptoms.",
    "psychiatric": "Based on symptoms mentioned."
  },
  "pastMedicalHistory": {"hasIllnesses": true/false, "illnesses": [{"condition": "name", "treatment": "PCP care", "medication": "med name"}]},
  "pastSurgicalHistory": {"hasSurgeries": true/false, "surgeries": [{"procedure": "name", "year": "yyyy or null"}]},
  "pastWorkRelatedInjuries": {"hasInjuries": true/false, "injuries": [...]},
  "pastAutoSportsPersonalInjuries": {"hasInjuries": true/false, "injuries": [...]},
  "currentMedications": {"hasMedications": true/false, "medications": [{"name": "med", "dosage": "mg", "frequency": "daily"}]},
  "allergies": {"hasAllergies": true/false, "allergyList": ["allergy names"]},
  "bodyPartComplaints": {
    "cervical": {"frequency": "constant/frequent/intermittent/activity-dependent", "radiatesTo": ["areas"], "painDescription": ["aching", "sharp"], "numbnessAndTingling": true/false, "radiationPattern": "area", "painLevel": 0-10, "painWithMedication": 0-10},
    "lumbar": {...similar...},
    "shoulder": {"side": "left/right/bilateral", ...similar...},
    ... other body parts as applicable
  }
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Extract patient history from this voice call transcript:\n\n${transcript}` }
      ],
      response_format: { type: "json_object" },
      temperature: 0.3
    });

    const extractedData = JSON.parse(response.choices[0].message.content || "{}");
    
    const defaults: ConexemHistoryData = {
      patientFirstName: firstName,
      patientLastName: lastName,
      patientGender: patientGender,
      injuryType: "DOI",
      accidentDescription: "",
      bodyPartsInjured: [],
      informedAboutWorkersComp: false,
      referredForTreatment: false,
      treatmentReceived: {},
      workRestrictions: { given: false, continuesWorking: true, worseningWithDuties: false },
      hasAttorney: false,
      currentWorkStatus: "working",
      jobDuties: "",
      physicalRequirements: [],
      activitiesOfDailyLiving: {
        selfCare: { severity: "moderate", difficulties: [] },
        physicalActivity: { severity: "moderate", difficulties: [] },
        handActivities: { severity: "moderate", difficulties: [] },
        travel: { severity: "moderate", difficulties: [] },
        sleep: { severity: "moderate", hoursWithoutMedication: 4, hoursWithMedication: 6, difficulties: [] }
      },
      reviewOfSystems: {
        constitutional: "The patient denies fever or chills.",
        allergyImmunology: "The patient denies blistering skin or hives.",
        skin: "The patient denies rash, abscess, laceration, burn, bruise, or trauma.",
        eyes: "The patient denies pain, blurry/double vision, or redness of the eyes.",
        ent: "The patient denies ear pain or sore throat.",
        respiratory: "The patient denies shortness of breath.",
        cardiovascular: "The patient denies chest pain.",
        gastrointestinal: "The patient denies any gastrointestinal pain.",
        musculoskeletal: "See body part complaints.",
        neurological: "The patient denies any neurological symptoms.",
        psychiatric: "The patient denies any psychiatric symptoms."
      },
      pastMedicalHistory: { hasIllnesses: false },
      pastSurgicalHistory: { hasSurgeries: false },
      pastWorkRelatedInjuries: { hasInjuries: false },
      pastAutoSportsPersonalInjuries: { hasInjuries: false },
      currentMedications: { hasMedications: false },
      allergies: { hasAllergies: false },
      bodyPartComplaints: {}
    };
    
    return {
      ...defaults,
      ...extractedData,
      patientFirstName: firstName,
      patientLastName: lastName,
      patientGender: patientGender
    };
  } catch (error) {
    console.error("Error extracting history from voice call:", error);
    throw error;
  }
}

export const conexemHistoryService = {
  generateConexemHistory,
  extractHistoryFromVoiceCall
};
