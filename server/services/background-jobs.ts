import { db } from '../firebase-config';
import { WritingStyleProfile, SoapNote } from '@shared/schema';
import { styleExtractionService } from './style-extraction';
import { storage } from '../storage';

/**
 * Background Job Service
 * Handles async tasks like AI style learning without blocking request/response cycle
 */

export class BackgroundJobService {
  private jobQueue: Map<string, any> = new Map();
  private isProcessing: boolean = false;
  
  /**
   * Schedule a style learning job for a user
   */
  async scheduleStyleLearningJob(userId: string, profileId?: string): Promise<void> {
    const jobId = `style-learning-${userId}-${profileId || 'default'}-${Date.now()}`;
    
    this.jobQueue.set(jobId, {
      type: 'style-learning',
      userId,
      profileId,
      createdAt: new Date(),
      status: 'pending'
    });
    
    console.log(`[BackgroundJob] Scheduled style learning job: ${jobId}`);
    
    // Process queue asynchronously
    this.processQueue().catch(err => {
      console.error('[BackgroundJob] Queue processing error:', err);
    });
  }
  
  /**
   * Schedule a style profile update job
   */
  async scheduleStyleUpdateJob(userId: string, noteId: string, profileId?: string): Promise<void> {
    const jobId = `style-update-${userId}-${noteId}-${Date.now()}`;
    
    this.jobQueue.set(jobId, {
      type: 'style-update',
      userId,
      profileId,
      noteId,
      createdAt: new Date(),
      status: 'pending'
    });
    
    console.log(`[BackgroundJob] Scheduled style update job: ${jobId}`);
    
    // Process queue asynchronously
    this.processQueue().catch(err => {
      console.error('[BackgroundJob] Queue processing error:', err);
    });
  }
  
  /**
   * Process the job queue
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessing) {
      return; // Already processing
    }
    
    this.isProcessing = true;
    
    try {
      for (const [jobId, job] of this.jobQueue.entries()) {
        if (job.status === 'pending') {
          console.log(`[BackgroundJob] Processing job: ${jobId}`);
          
          try {
            job.status = 'processing';
            
            switch (job.type) {
              case 'style-learning':
                await this.processStyleLearningJob(job);
                break;
              case 'style-update':
                await this.processStyleUpdateJob(job);
                break;
              default:
                console.warn(`[BackgroundJob] Unknown job type: ${job.type}`);
            }
            
            job.status = 'completed';
            job.completedAt = new Date();
            
            // Remove completed job after a delay
            setTimeout(() => {
              this.jobQueue.delete(jobId);
            }, 60000); // Keep for 1 minute for debugging
            
          } catch (error) {
            console.error(`[BackgroundJob] Job ${jobId} failed:`, error);
            job.status = 'failed';
            job.error = error.message;
          }
        }
      }
    } finally {
      this.isProcessing = false;
    }
  }
  
  /**
   * Process style learning job - Analyzes user's SOAP notes to create/update style profile
   */
  private async processStyleLearningJob(job: any): Promise<void> {
    console.log(`[BackgroundJob] Style learning job started for user: ${job.userId}`);
    
    try {
      // Get quality notes for training
      const notes = await styleExtractionService.getQualityNotesForTraining(job.userId, 10);
      
      if (notes.length < 5) {
        console.log(`[BackgroundJob] Insufficient quality notes (${notes.length}) for user: ${job.userId}`);
        return;
      }
      
      console.log(`[BackgroundJob] Analyzing ${notes.length} notes for user: ${job.userId}`);
      
      // Analyze writing style
      const styleProfile = await styleExtractionService.analyzeWritingStyle(notes);
      
      if (!styleProfile) {
        console.error(`[BackgroundJob] Failed to analyze writing style for user: ${job.userId}`);
        return;
      }
      
      // Check if user already has a style profile
      const existingProfile = await storage.getWritingStyleProfile(job.userId, job.profileId);
      
      if (existingProfile) {
        // Deactivate old profile
        await storage.deactivateWritingStyleProfile(job.userId, job.profileId);
        
        // Create new version
        styleProfile.version = (existingProfile.version || 1) + 1;
        const newProfile = await storage.createWritingStyleProfile(styleProfile);
        
        // Clear cache so next SOAP generation uses updated profile
        const { clearStyleProfileCache } = await import('./context-aware-engine');
        clearStyleProfileCache(job.userId, job.profileId);
        
        console.log(`[BackgroundJob] Updated style profile for user: ${job.userId}, version: ${newProfile.version}, confidence: ${newProfile.confidence}, cache cleared`);
      } else {
        // Create first profile
        const newProfile = await storage.createWritingStyleProfile(styleProfile);
        
        // Clear cache so next SOAP generation uses new profile
        const { clearStyleProfileCache } = await import('./context-aware-engine');
        clearStyleProfileCache(job.userId, job.profileId);
        
        console.log(`[BackgroundJob] Created style profile for user: ${job.userId}, confidence: ${newProfile.confidence}, cache cleared`);
      }
      
    } catch (error) {
      console.error(`[BackgroundJob] Style learning error for user ${job.userId}:`, error);
      throw error;
    }
  }
  
  /**
   * Process style update job - Incrementally updates style profile with new note
   */
  private async processStyleUpdateJob(job: any): Promise<void> {
    console.log(`[BackgroundJob] Style update job started for user: ${job.userId}, note: ${job.noteId}`);
    
    try {
      // Get current style profile
      const existingProfile = await storage.getWritingStyleProfile(job.userId, job.profileId);
      
      if (!existingProfile) {
        console.log(`[BackgroundJob] No existing profile, scheduling full learning for user: ${job.userId}`);
        await this.scheduleStyleLearningJob(job.userId, job.profileId);
        return;
      }
      
      // Check if we need full retraining (every 10 new notes)
      const sourceNoteCount = existingProfile.sourceNoteCount || 0;
      if (sourceNoteCount > 0 && sourceNoteCount % 10 === 0) {
        console.log(`[BackgroundJob] Triggering full retraining after ${sourceNoteCount} notes for user: ${job.userId}`);
        await this.scheduleStyleLearningJob(job.userId, job.profileId);
        return;
      }
      
      // Incremental update - just increment source count
      await storage.updateWritingStyleProfile(existingProfile.id, {
        sourceNoteCount: sourceNoteCount + 1,
        lastTrainedAt: new Date()
      });
      
      console.log(`[BackgroundJob] Incremental update complete for user: ${job.userId}, total notes: ${sourceNoteCount + 1}`);
      
    } catch (error) {
      console.error(`[BackgroundJob] Style update error for user ${job.userId}:`, error);
      throw error;
    }
  }
  
  /**
   * Get job queue status (for monitoring)
   */
  getQueueStatus(): { total: number; pending: number; processing: number; completed: number; failed: number } {
    const jobs = Array.from(this.jobQueue.values());
    return {
      total: jobs.length,
      pending: jobs.filter(j => j.status === 'pending').length,
      processing: jobs.filter(j => j.status === 'processing').length,
      completed: jobs.filter(j => j.status === 'completed').length,
      failed: jobs.filter(j => j.status === 'failed').length
    };
  }
}

// Export singleton instance
export const backgroundJobService = new BackgroundJobService();
