#!/usr/bin/env python3
"""
Speaker Diarization Service for Medical Transcription
Separates doctor and patient voices using AssemblyAI
"""

import assemblyai as aai
import json
import os
import re
from typing import Dict, List, Optional, Tuple
from dataclasses import dataclass
from enum import Enum

class SpeakerRole(Enum):
    DOCTOR = "Doctor"
    PATIENT = "Patient"
    OTHER = "Other"

@dataclass
class SpeakerSegment:
    speaker_id: str
    role: SpeakerRole
    text: str
    start_time: float
    end_time: float
    confidence: float

@dataclass
class ConversationAnalysis:
    conversation_summary: str
    patient_concerns: List[str]
    doctor_assessments: List[str]
    doctor_recommendations: List[str]
    conversation_insights: str
    role_based_transcript: List[Dict[str, str]]
    soap_note: str

class MedicalSpeakerDiarization:
    def __init__(self, api_key: str):
        aai.settings.api_key = api_key
        
        # Medical terminology patterns for role identification
        self.doctor_patterns = [
            r'\b(examination|assess|diagnose|treatment|procedure|surgery|prescription|recommend|order|mri|ct|x-ray)\b',
            r'\b(plan|follow.?up|referral|therapy|medication|dose|mg|ml|cpt|icd)\b',
            r'\b(palpation|auscultation|inspection|range of motion|rom|special test)\b',
            r'\b(negative|positive|normal|abnormal|tender|swollen|edema)\b',
            r'\b(mcmurray|lachman|neer|hawkins|straight leg raise|slr)\b'
        ]
        
        self.patient_patterns = [
            r'\b(pain|hurt|ache|sore|stiff|swollen|numb|tingling)\b',
            r'\b(can\'t|cannot|difficult|hard to|unable to|trouble)\b',
            r'\b(started|began|since|ago|weeks|months|years)\b',
            r'\b(worried|concerned|scared|afraid|anxious)\b',
            r'\b(feels like|seems like|think it\'s|maybe)\b'
        ]

    def transcribe_with_diarization(self, audio_file_path: str) -> Dict:
        """Transcribe audio with speaker diarization enabled"""
        try:
            config = aai.TranscriptionConfig(
                speaker_labels=True,
                speakers_expected=2,  # Typically doctor and patient
                language_detection=True,
                punctuate=True,
                format_text=True
            )
            
            transcriber = aai.Transcriber(config=config)
            transcript = transcriber.transcribe(audio_file_path)
            
            if transcript.status == aai.TranscriptStatus.error:
                raise Exception(f"Transcription failed: {transcript.error}")
            
            return {
                "text": transcript.text,
                "utterances": transcript.utterances,
                "confidence": transcript.confidence,
                "audio_duration": transcript.audio_duration
            }
            
        except Exception as e:
            raise Exception(f"AssemblyAI transcription error: {str(e)}")

    def assign_speaker_roles(self, utterances: List) -> List[SpeakerSegment]:
        """Intelligently assign doctor/patient roles to speakers"""
        speaker_scores = {}
        segments = []
        
        # First pass: analyze content to score speakers
        for utterance in utterances:
            speaker_id = utterance.speaker
            text = utterance.text.lower()
            
            if speaker_id not in speaker_scores:
                speaker_scores[speaker_id] = {"doctor_score": 0, "patient_score": 0, "total_words": 0}
            
            # Count medical terminology usage
            doctor_matches = sum(len(re.findall(pattern, text, re.IGNORECASE)) for pattern in self.doctor_patterns)
            patient_matches = sum(len(re.findall(pattern, text, re.IGNORECASE)) for pattern in self.patient_patterns)
            
            word_count = len(text.split())
            speaker_scores[speaker_id]["doctor_score"] += doctor_matches
            speaker_scores[speaker_id]["patient_score"] += patient_matches
            speaker_scores[speaker_id]["total_words"] += word_count
        
        # Assign roles based on scores
        speaker_roles = {}
        for speaker_id, scores in speaker_scores.items():
            doctor_ratio = scores["doctor_score"] / max(scores["total_words"], 1)
            patient_ratio = scores["patient_score"] / max(scores["total_words"], 1)
            
            if doctor_ratio > patient_ratio and doctor_ratio > 0.02:  # Threshold for medical terminology
                speaker_roles[speaker_id] = SpeakerRole.DOCTOR
            elif patient_ratio > doctor_ratio and patient_ratio > 0.01:
                speaker_roles[speaker_id] = SpeakerRole.PATIENT
            else:
                # Default assignment: first speaker with more medical terms = doctor
                if not any(role == SpeakerRole.DOCTOR for role in speaker_roles.values()):
                    speaker_roles[speaker_id] = SpeakerRole.DOCTOR
                else:
                    speaker_roles[speaker_id] = SpeakerRole.PATIENT
        
        # Create speaker segments
        for utterance in utterances:
            role = speaker_roles.get(utterance.speaker, SpeakerRole.OTHER)
            segment = SpeakerSegment(
                speaker_id=utterance.speaker,
                role=role,
                text=utterance.text,
                start_time=utterance.start / 1000,  # Convert to seconds
                end_time=utterance.end / 1000,
                confidence=utterance.confidence
            )
            segments.append(segment)
        
        return segments

    def analyze_conversation(self, segments: List[SpeakerSegment]) -> ConversationAnalysis:
        """Analyze conversation to extract insights and generate structured output"""
        
        # Separate by role
        doctor_segments = [s for s in segments if s.role == SpeakerRole.DOCTOR]
        patient_segments = [s for s in segments if s.role == SpeakerRole.PATIENT]
        
        # Extract patient concerns
        patient_concerns = self._extract_patient_concerns(patient_segments)
        
        # Extract doctor assessments and recommendations
        doctor_assessments = self._extract_doctor_assessments(doctor_segments)
        doctor_recommendations = self._extract_doctor_recommendations(doctor_segments)
        
        # Generate conversation summary
        conversation_summary = self._generate_conversation_summary(segments)
        
        # Generate insights
        conversation_insights = self._generate_conversation_insights(patient_segments, doctor_segments)
        
        # Create role-based transcript
        role_based_transcript = [
            {
                "speaker": segment.role.value,
                "text": segment.text,
                "timestamp": f"{segment.start_time:.1f}s"
            }
            for segment in segments
        ]
        
        # Generate SOAP note from full conversation
        full_conversation = " ".join([segment.text for segment in segments])
        soap_note = self._generate_soap_note(full_conversation)
        
        return ConversationAnalysis(
            conversation_summary=conversation_summary,
            patient_concerns=patient_concerns,
            doctor_assessments=doctor_assessments,
            doctor_recommendations=doctor_recommendations,
            conversation_insights=conversation_insights,
            role_based_transcript=role_based_transcript,
            soap_note=soap_note
        )

    def _extract_patient_concerns(self, patient_segments: List[SpeakerSegment]) -> List[str]:
        """Extract main patient concerns from their statements"""
        concerns = []
        patient_text = " ".join([s.text for s in patient_segments])
        
        # Look for pain/symptom descriptions
        pain_patterns = [
            r'(.*pain.*(?:in|on|at|around)\s+(?:my\s+)?(?:left|right)?\s*\w+)',
            r'(.*hurt.*when.*)',
            r'(.*can\'t.*)',
            r'(.*difficulty.*)',
            r'(.*problem.*with.*)'
        ]
        
        for pattern in pain_patterns:
            matches = re.findall(pattern, patient_text, re.IGNORECASE)
            concerns.extend([match.strip() for match in matches if len(match.strip()) > 10])
        
        return concerns[:5]  # Top 5 concerns

    def _extract_doctor_assessments(self, doctor_segments: List[SpeakerSegment]) -> List[str]:
        """Extract clinical assessments from doctor statements"""
        assessments = []
        doctor_text = " ".join([s.text for s in doctor_segments])
        
        assessment_patterns = [
            r'(.*(?:suspect|think|appears|seems|likely|diagnosis).*)',
            r'(.*(?:examination shows|findings|positive|negative).*)',
            r'(.*(?:based on|considering|given).*)'
        ]
        
        for pattern in assessment_patterns:
            matches = re.findall(pattern, doctor_text, re.IGNORECASE)
            assessments.extend([match.strip() for match in matches if len(match.strip()) > 15])
        
        return assessments[:5]

    def _extract_doctor_recommendations(self, doctor_segments: List[SpeakerSegment]) -> List[str]:
        """Extract treatment recommendations from doctor statements"""
        recommendations = []
        doctor_text = " ".join([s.text for s in doctor_segments])
        
        recommendation_patterns = [
            r'(.*(?:recommend|suggest|order|prescribe|need to|should).*)',
            r'(.*(?:plan|treatment|therapy|medication|surgery).*)',
            r'(.*(?:follow.?up|return|see me|appointment).*)'
        ]
        
        for pattern in recommendation_patterns:
            matches = re.findall(pattern, doctor_text, re.IGNORECASE)
            recommendations.extend([match.strip() for match in matches if len(match.strip()) > 15])
        
        return recommendations[:5]

    def _generate_conversation_summary(self, segments: List[SpeakerSegment]) -> str:
        """Generate a concise conversation summary"""
        patient_text = " ".join([s.text for s in segments if s.role == SpeakerRole.PATIENT])
        doctor_text = " ".join([s.text for s in segments if s.role == SpeakerRole.DOCTOR])
        
        # Extract key elements
        chief_complaint = self._extract_chief_complaint(patient_text)
        clinical_findings = self._extract_clinical_findings(doctor_text)
        treatment_plan = self._extract_treatment_plan(doctor_text)
        
        summary = f"Patient reports {chief_complaint}. "
        if clinical_findings:
            summary += f"Doctor's assessment: {clinical_findings}. "
        if treatment_plan:
            summary += f"Treatment plan: {treatment_plan}."
        
        return summary

    def _extract_chief_complaint(self, patient_text: str) -> str:
        """Extract main complaint from patient text"""
        # Simple extraction of first pain/problem mention
        pain_match = re.search(r'(\w+\s+(?:pain|hurt|ache|problem|issue))', patient_text, re.IGNORECASE)
        if pain_match:
            return pain_match.group(1).lower()
        return "symptoms"

    def _extract_clinical_findings(self, doctor_text: str) -> str:
        """Extract clinical findings from doctor text"""
        findings_match = re.search(r'(positive|negative|normal|abnormal).*?(?:test|examination|finding)', doctor_text, re.IGNORECASE)
        if findings_match:
            return findings_match.group(0)
        return ""

    def _extract_treatment_plan(self, doctor_text: str) -> str:
        """Extract treatment plan from doctor text"""
        plan_match = re.search(r'((?:order|prescribe|recommend).*?)(?:\.|$)', doctor_text, re.IGNORECASE)
        if plan_match:
            return plan_match.group(1)
        return ""

    def _generate_conversation_insights(self, patient_segments: List[SpeakerSegment], doctor_segments: List[SpeakerSegment]) -> str:
        """Generate insights about the conversation dynamics"""
        patient_text = " ".join([s.text for s in patient_segments])
        doctor_text = " ".join([s.text for s in doctor_segments])
        
        insights = []
        
        # Analyze patient concerns
        if any(word in patient_text.lower() for word in ['worried', 'scared', 'concerned', 'afraid']):
            insights.append("Patient expressed emotional concerns about their condition")
        
        # Analyze doctor focus
        if any(term in doctor_text.lower() for term in ['surgery', 'operation', 'procedure']):
            insights.append("Doctor discussed surgical intervention options")
        
        # Agreement/disagreement analysis
        if any(phrase in patient_text.lower() for phrase in ['not sure', 'unsure', 'hesitant', 'worried about']):
            insights.append("Patient showed hesitation about recommended treatment")
        
        if not insights:
            insights.append("Collaborative discussion with clear communication between doctor and patient")
        
        return ". ".join(insights) + "."

    def _generate_soap_note(self, full_conversation: str) -> str:
        """Generate SOAP note from full conversation (placeholder - would use OpenAI in actual implementation)"""
        # This would typically call the existing OpenAI service
        # For now, return a structured format
        return f"SOAP NOTE GENERATED FROM CONVERSATION:\n\nS: {self._extract_subjective(full_conversation)}\nO: {self._extract_objective(full_conversation)}\nA: Clinical assessment needed\nP: Treatment plan as discussed"

    def _extract_subjective(self, text: str) -> str:
        """Extract subjective information from conversation"""
        # Simple extraction - in production would be more sophisticated
        return "Patient reported symptoms as discussed in conversation"

    def _extract_objective(self, text: str) -> str:
        """Extract objective information from conversation"""
        return "Physical examination findings as noted during visit"

def process_audio_with_diarization(audio_file_path: str, api_key: str) -> Dict:
    """Main function to process audio file with speaker diarization"""
    try:
        diarizer = MedicalSpeakerDiarization(api_key)
        
        # Step 1: Transcribe with diarization
        transcription_result = diarizer.transcribe_with_diarization(audio_file_path)
        
        # Step 2: Assign speaker roles
        segments = diarizer.assign_speaker_roles(transcription_result["utterances"])
        
        # Step 3: Analyze conversation
        analysis = diarizer.analyze_conversation(segments)
        
        return {
            "success": True,
            "transcription": transcription_result["text"],
            "speaker_segments": [
                {
                    "speaker_id": s.speaker_id,
                    "role": s.role.value,
                    "text": s.text,
                    "start_time": s.start_time,
                    "end_time": s.end_time,
                    "confidence": s.confidence
                }
                for s in segments
            ],
            "conversation_analysis": {
                "conversation_summary": analysis.conversation_summary,
                "patient_concerns": analysis.patient_concerns,
                "doctor_assessments": analysis.doctor_assessments,
                "doctor_recommendations": analysis.doctor_recommendations,
                "conversation_insights": analysis.conversation_insights,
                "role_based_transcript": analysis.role_based_transcript,
                "soap_note": analysis.soap_note
            },
            "audio_duration": transcription_result["audio_duration"],
            "overall_confidence": transcription_result["confidence"]
        }
        
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }

if __name__ == "__main__":
    # Test function
    import sys
    if len(sys.argv) > 1:
        api_key = os.getenv("ASSEMBLYAI_API_KEY")
        if not api_key:
            print(json.dumps({"success": False, "error": "ASSEMBLYAI_API_KEY environment variable not set"}, indent=2))
            sys.exit(1)
        result = process_audio_with_diarization(sys.argv[1], api_key)
        print(json.dumps(result, indent=2))