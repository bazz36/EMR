---
title: Bulk note training pipeline for AI style learning
---
# Bulk Note Training Pipeline

## What & Why
Build a feature that lets physicians upload their existing clinic notes (PDFs or pasted text — potentially hundreds) so the AI can learn their exact writing style before they even start dictating. Currently, style learning only works on notes created inside the app and requires 10+ notes generated one-at-a-time. This feature gives day-one personalization by analyzing a physician's historical documentation patterns in bulk.

## Done looks like
- A new "Train AI on My Notes" section in Settings (or a dedicated page accessible from Settings) with a clear upload interface
- Physicians can upload multiple PDF files at once, or paste clinic note text into a text area, to feed their historical notes to the system
- The system extracts text from PDFs (using existing pdf-parse library), splits multi-note documents into individual notes, and stores them as training samples
- A training pipeline processes all uploaded notes through an enhanced StyleExtractionService — handling hundreds of notes by batching/sampling the most representative ones for GPT-4o analysis
- After training completes, the physician sees a "Style Preview" showing what the AI learned: their formality level, verbosity preference, common phrases, preferred terminology, section structure, and example output snippets
- The physician can accept the learned style (which activates it for all future AI-generated notes) or re-upload and retrain
- Training status is visible (uploading → extracting → analyzing → complete) with progress indication
- The learned style integrates with the existing WritingStyleProfile system and StyleProfileCache so it immediately applies to future SOAP note generation

## Out of scope
- OCR for scanned/image-based PDFs (text-based PDFs only for now)
- DOCX file parsing (PDF and pasted text only)
- Per-note-type style profiles (e.g., separate styles for WC vs PI) — single unified style profile
- Automatic re-training as new notes are created (the existing incremental learning system already handles this)

## Tasks
1. **Training notes storage** — Add a `training_notes` table to store uploaded training samples (extracted text, source filename, upload batch ID, quality score). Add a `training_batches` table to track upload sessions with status and progress.

2. **Bulk upload API endpoints** — Create endpoints for uploading PDF files (with pdf-parse text extraction) and pasting raw text. Support splitting a single large document into individual notes using AI-detected note boundaries. Store extracted notes as training samples.

3. **Enhanced style analysis pipeline** — Extend the StyleExtractionService to handle hundreds of training notes by: sampling the highest-quality and most diverse notes (up to 20-30 for GPT-4o), running multiple analysis passes for large datasets, and merging results into a comprehensive WritingStyleProfile. Include a "preview" endpoint that returns the learned style in human-readable format.

4. **Training UI** — Build the frontend interface: a file upload dropzone for PDFs (multiple file support), a text paste area, upload progress tracking, training status display (with stages: uploading → extracting → analyzing → complete), style preview panel showing learned patterns, and accept/retrain controls. Accessible from Settings page.

5. **Integration with existing style system** — Wire the new training pipeline into the existing WritingStyleProfile storage, StyleProfileCache invalidation, and background job system. Ensure bulk-trained profiles are used by the context-aware-engine exactly like organically-learned profiles.

## Relevant files
- `server/services/style-extraction.ts`
- `server/services/background-jobs.ts`
- `server/services/context-aware-engine.ts:12-41,142-206,538-555`
- `server/routes.ts:5945-5965`
- `shared/schema.ts:224-268`
- `client/src/pages/settings.tsx`
- `client/src/pages/patient-summary.tsx:2916-3007`