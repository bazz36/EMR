import crypto from 'crypto';

export class EncryptionService {
  private readonly algorithm = 'aes-256-gcm';
  private readonly keyLength = 32;
  private readonly ivLength = 16;
  private readonly tagLength = 16;
  
  // In production, this should come from environment variables or key management service
  private readonly encryptionKey: Buffer;

  constructor() {
    const keyString = process.env.ENCRYPTION_KEY || this.generateKey();
    this.encryptionKey = Buffer.from(keyString, 'hex');
    
    if (this.encryptionKey.length !== this.keyLength) {
      throw new Error('Invalid encryption key length. Must be 32 bytes (64 hex characters)');
    }
  }

  private generateKey(): string {
    const key = crypto.randomBytes(this.keyLength).toString('hex');
    console.warn('Generated new encryption key. Set ENCRYPTION_KEY environment variable:', key);
    return key;
  }

  /**
   * Encrypt sensitive data (PHI)
   */
  encrypt(plaintext: string): string {
    if (!plaintext) return plaintext;
    
    const iv = crypto.randomBytes(this.ivLength);
    const cipher = crypto.createCipheriv(this.algorithm, this.encryptionKey, iv);
    
    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const tag = cipher.getAuthTag();
    
    // Combine iv, tag, and encrypted data
    return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted}`;
  }

  /**
   * Decrypt sensitive data (PHI)
   */
  decrypt(encryptedData: string): string {
    if (!encryptedData || encryptedData.split(':').length !== 3) return encryptedData;
    
    try {
      const parts = encryptedData.split(':');
      const iv = Buffer.from(parts[0], 'hex');
      const tag = Buffer.from(parts[1], 'hex');
      const encrypted = parts[2];
      
      const decipher = crypto.createDecipheriv(this.algorithm, this.encryptionKey, iv);
      decipher.setAuthTag(tag);
      
      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (error) {
      console.error('Decryption failed:', error);
      throw new Error('Failed to decrypt data');
    }
  }

  /**
   * Hash sensitive data for storage (one-way)
   */
  hash(data: string): string {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  /**
   * Generate secure random token
   */
  generateSecureToken(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }
}

export const encryptionService = new EncryptionService();