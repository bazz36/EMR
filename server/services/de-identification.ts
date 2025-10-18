import { encryptionService } from '../security/encryption';

export class DeIdentificationService {
  /**
   * De-identify a transcript by replacing PII with placeholders.
   */
  deIdentifyTranscript(transcript: string): string {
    let deIdentifiedTranscript = transcript;

    // Replace names
    deIdentifiedTranscript = deIdentifiedTranscript.replace(/\b(John|Jane)\s(Doe|Smith|Jones|Williams|Brown|Davis|Miller|Wilson|Moore|Taylor)\b/gi, '[PATIENT_NAME]');

    // Replace dates of birth
    deIdentifiedTranscript = deIdentifiedTranscript.replace(/\b(0?[1-9]|1[0-2])\/(0?[1-9]|[12][0-9]|3[01])\/((19|20)\d\d)\b/g, '[DATE_OF_BIRTH]');

    // Replace addresses
    deIdentifiedTranscript = deIdentifiedTranscript.replace(/\b\d{1,5}\s[a-zA-Z0-9\s]{1,100}(Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct)\b/gi, '[ADDRESS]');

    // Replace phone numbers
    deIdentifiedTranscript = deIdentifiedTranscript.replace(/\b\(?\d{3}\)?[-\.\s]?\d{3}[-\.\s]?\d{4}\b/g, '[PHONE_NUMBER]');

    // Replace email addresses
    deIdentifiedTranscript = deIdentifiedTranscript.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[EMAIL_ADDRESS]');

    return deIdentifiedTranscript;
  }
}

export const deIdentificationService = new DeIdentificationService();
