import { WebSocketServer, WebSocket } from 'ws';
import { createServer } from 'http';

export interface CollaborationSession {
  id: string;
  patientId: number;
  participants: Array<{
    userId: number;
    name: string;
    role: 'attending' | 'resident' | 'nurse' | 'scribe';
    joinedAt: Date;
    isActive: boolean;
  }>;
  sharedDocument: {
    content: string;
    version: number;
    lastModified: Date;
    edits: Array<{
      userId: number;
      timestamp: Date;
      type: 'insert' | 'delete' | 'format';
      position: number;
      content: string;
    }>;
  };
  voiceChannels: Array<{
    channelId: string;
    participants: number[];
    isRecording: boolean;
    transcription: string;
  }>;
  annotations: Array<{
    id: string;
    userId: number;
    position: number;
    type: 'comment' | 'suggestion' | 'correction';
    content: string;
    timestamp: Date;
    resolved: boolean;
  }>;
  status: 'active' | 'paused' | 'completed';
  createdAt: Date;
}

export interface CollaborationMessage {
  type: 'join' | 'leave' | 'edit' | 'voice' | 'annotation' | 'cursor' | 'awareness';
  sessionId: string;
  userId: number;
  data: any;
  timestamp: Date;
}

export class RealTimeCollaborationService {
  private sessions: Map<string, CollaborationSession> = new Map();
  private connections: Map<string, WebSocket> = new Map();
  private userSessions: Map<number, string> = new Map();

  constructor() {
    this.setupWebSocketServer();
  }

  private setupWebSocketServer() {
    // This would be integrated with the main server
    console.log('Real-time collaboration service initialized');
  }

  async createCollaborationSession(
    patientId: number,
    initiatorId: number,
    initiatorName: string,
    initiatorRole: 'attending' | 'resident' | 'nurse' | 'scribe'
  ): Promise<CollaborationSession> {
    const sessionId = `collab_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const session: CollaborationSession = {
      id: sessionId,
      patientId,
      participants: [{
        userId: initiatorId,
        name: initiatorName,
        role: initiatorRole,
        joinedAt: new Date(),
        isActive: true
      }],
      sharedDocument: {
        content: '',
        version: 1,
        lastModified: new Date(),
        edits: []
      },
      voiceChannels: [{
        channelId: 'main',
        participants: [initiatorId],
        isRecording: false,
        transcription: ''
      }],
      annotations: [],
      status: 'active',
      createdAt: new Date()
    };

    this.sessions.set(sessionId, session);
    this.userSessions.set(initiatorId, sessionId);

    return session;
  }

  async joinSession(
    sessionId: string,
    userId: number,
    userName: string,
    userRole: 'attending' | 'resident' | 'nurse' | 'scribe'
  ): Promise<CollaborationSession | null> {
    const session = this.sessions.get(sessionId);
    if (!session) return null;

    // Check if user is already in session
    const existingParticipant = session.participants.find(p => p.userId === userId);
    if (existingParticipant) {
      existingParticipant.isActive = true;
      existingParticipant.joinedAt = new Date();
    } else {
      session.participants.push({
        userId,
        name: userName,
        role: userRole,
        joinedAt: new Date(),
        isActive: true
      });
    }

    this.userSessions.set(userId, sessionId);
    this.broadcastToSession(sessionId, {
      type: 'join',
      sessionId,
      userId,
      data: { userName, userRole },
      timestamp: new Date()
    });

    return session;
  }

  async leaveSession(sessionId: string, userId: number): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    const participant = session.participants.find(p => p.userId === userId);
    if (participant) {
      participant.isActive = false;
    }

    this.userSessions.delete(userId);
    this.broadcastToSession(sessionId, {
      type: 'leave',
      sessionId,
      userId,
      data: {},
      timestamp: new Date()
    });

    // Clean up session if no active participants
    const activeParticipants = session.participants.filter(p => p.isActive);
    if (activeParticipants.length === 0) {
      session.status = 'completed';
      setTimeout(() => {
        this.sessions.delete(sessionId);
      }, 300000); // Keep session data for 5 minutes after last participant leaves
    }
  }

  async updateDocument(
    sessionId: string,
    userId: number,
    edit: {
      type: 'insert' | 'delete' | 'format';
      position: number;
      content: string;
    }
  ): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    // Apply edit to document
    const document = session.sharedDocument;
    document.edits.push({
      userId,
      timestamp: new Date(),
      ...edit
    });

    // Update document content based on edit type
    if (edit.type === 'insert') {
      document.content = 
        document.content.slice(0, edit.position) + 
        edit.content + 
        document.content.slice(edit.position);
    } else if (edit.type === 'delete') {
      document.content = 
        document.content.slice(0, edit.position) + 
        document.content.slice(edit.position + edit.content.length);
    }

    document.version++;
    document.lastModified = new Date();

    // Broadcast edit to all participants
    this.broadcastToSession(sessionId, {
      type: 'edit',
      sessionId,
      userId,
      data: {
        edit,
        newVersion: document.version,
        content: document.content
      },
      timestamp: new Date()
    });
  }

  async addAnnotation(
    sessionId: string,
    userId: number,
    annotation: {
      position: number;
      type: 'comment' | 'suggestion' | 'correction';
      content: string;
    }
  ): Promise<string> {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error('Session not found');

    const annotationId = `ann_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const newAnnotation = {
      id: annotationId,
      userId,
      timestamp: new Date(),
      resolved: false,
      ...annotation
    };

    session.annotations.push(newAnnotation);

    this.broadcastToSession(sessionId, {
      type: 'annotation',
      sessionId,
      userId,
      data: { annotation: newAnnotation },
      timestamp: new Date()
    });

    return annotationId;
  }

  async resolveAnnotation(
    sessionId: string,
    annotationId: string,
    userId: number
  ): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    const annotation = session.annotations.find(a => a.id === annotationId);
    if (annotation) {
      annotation.resolved = true;
      
      this.broadcastToSession(sessionId, {
        type: 'annotation',
        sessionId,
        userId,
        data: { annotationId, resolved: true },
        timestamp: new Date()
      });
    }
  }

  async startVoiceRecording(sessionId: string, channelId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    const voiceChannel = session.voiceChannels.find(vc => vc.channelId === channelId);
    if (voiceChannel) {
      voiceChannel.isRecording = true;
      voiceChannel.transcription = '';
      
      this.broadcastToSession(sessionId, {
        type: 'voice',
        sessionId,
        userId: 0, // System message
        data: { action: 'start_recording', channelId },
        timestamp: new Date()
      });
    }
  }

  async updateVoiceTranscription(
    sessionId: string,
    channelId: string,
    transcription: string
  ): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    const voiceChannel = session.voiceChannels.find(vc => vc.channelId === channelId);
    if (voiceChannel) {
      voiceChannel.transcription = transcription;
      
      this.broadcastToSession(sessionId, {
        type: 'voice',
        sessionId,
        userId: 0, // System message
        data: { action: 'transcription_update', channelId, transcription },
        timestamp: new Date()
      });
    }
  }

  async getSessionState(sessionId: string): Promise<CollaborationSession | null> {
    return this.sessions.get(sessionId) || null;
  }

  async getActiveSessionsForUser(userId: number): Promise<CollaborationSession[]> {
    const sessions: CollaborationSession[] = [];
    
    for (const session of this.sessions.values()) {
      const participant = session.participants.find(p => p.userId === userId && p.isActive);
      if (participant) {
        sessions.push(session);
      }
    }
    
    return sessions;
  }

  private broadcastToSession(sessionId: string, message: CollaborationMessage): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    const activeParticipants = session.participants.filter(p => p.isActive);
    
    activeParticipants.forEach(participant => {
      const connection = this.connections.get(`${participant.userId}_${sessionId}`);
      if (connection && connection.readyState === WebSocket.OPEN) {
        connection.send(JSON.stringify(message));
      }
    });
  }

  handleWebSocketConnection(ws: WebSocket, userId: number, sessionId: string): void {
    const connectionId = `${userId}_${sessionId}`;
    this.connections.set(connectionId, ws);

    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        this.handleWebSocketMessage(message, userId, sessionId);
      } catch (error) {
        console.error('Invalid WebSocket message:', error);
      }
    });

    ws.on('close', () => {
      this.connections.delete(connectionId);
      this.leaveSession(sessionId, userId);
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
      this.connections.delete(connectionId);
    });
  }

  private handleWebSocketMessage(message: any, userId: number, sessionId: string): void {
    switch (message.type) {
      case 'edit':
        this.updateDocument(sessionId, userId, message.data);
        break;
      case 'annotation':
        this.addAnnotation(sessionId, userId, message.data);
        break;
      case 'cursor':
        // Broadcast cursor position to other participants
        this.broadcastToSession(sessionId, {
          type: 'cursor',
          sessionId,
          userId,
          data: message.data,
          timestamp: new Date()
        });
        break;
      case 'awareness':
        // Broadcast user awareness (typing, selection, etc.)
        this.broadcastToSession(sessionId, {
          type: 'awareness',
          sessionId,
          userId,
          data: message.data,
          timestamp: new Date()
        });
        break;
      default:
        console.warn('Unknown message type:', message.type);
    }
  }

  async generateCollaborationReport(sessionId: string): Promise<{
    summary: string;
    participantContributions: Array<{
      userId: number;
      name: string;
      role: string;
      edits: number;
      annotations: number;
      timeActive: number;
    }>;
    documentHistory: Array<{
      timestamp: Date;
      userId: number;
      action: string;
      content: string;
    }>;
    finalDocument: string;
  }> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error('Session not found');
    }

    const participantContributions = session.participants.map(participant => ({
      userId: participant.userId,
      name: participant.name,
      role: participant.role,
      edits: session.sharedDocument.edits.filter(edit => edit.userId === participant.userId).length,
      annotations: session.annotations.filter(ann => ann.userId === participant.userId).length,
      timeActive: 0 // Would calculate based on join/leave times
    }));

    const documentHistory = session.sharedDocument.edits.map(edit => ({
      timestamp: edit.timestamp,
      userId: edit.userId,
      action: edit.type,
      content: edit.content
    }));

    return {
      summary: `Collaboration session completed with ${session.participants.length} participants`,
      participantContributions,
      documentHistory,
      finalDocument: session.sharedDocument.content
    };
  }
}

export const realTimeCollaborationService = new RealTimeCollaborationService();