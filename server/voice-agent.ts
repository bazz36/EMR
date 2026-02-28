import type { Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import twilio from "twilio";
import { storage } from "./storage";
import { auditLogger } from "./security/audit-logger";
import { ORTHOPAL_VOICE_AGENT_PROMPT } from "./prompts/voice-agent-prompt";
import { PATIENT_HISTORY_INTAKE_PROMPT } from "./prompts/patient-history-intake-prompt";

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

export type VoiceAgentMode = "scheduling" | "history_intake";

function getSystemPrompt(mode: VoiceAgentMode): string {
  switch (mode) {
    case "history_intake":
      return PATIENT_HISTORY_INTAKE_PROMPT;
    case "scheduling":
    default:
      return ORTHOPAL_VOICE_AGENT_PROMPT;
  }
}

const SYSTEM_MESSAGE = ORTHOPAL_VOICE_AGENT_PROMPT;

// Voice agent configuration
const VOICE = "alloy";
const PORT = process.env.PORT || 5050;

// Real-time API event types
const LOG_EVENT_TYPES = [
  "response.content.done",
  "rate_limits.updated",
  "response.done",
  "input_audio_buffer.committed",
  "input_audio_buffer.speech_stopped",
  "input_audio_buffer.speech_started",
  "session.created"
];

export class VoiceAgent {
  private wss: WebSocketServer | null = null;
  private openAiWsConnections = new Map<string, WebSocket>();
  private streamSidToUserId = new Map<string, number>();
  private callModes = new Map<string, VoiceAgentMode>();
  
  public setCallMode(callSid: string, mode: VoiceAgentMode) {
    this.callModes.set(callSid, mode);
  }
  
  public getCallMode(callSid: string): VoiceAgentMode {
    return this.callModes.get(callSid) || "scheduling";
  }
  
  public setupWebSocket(server: Server) {
    this.wss = new WebSocketServer({ noServer: true });

    server.on("upgrade", (request, socket, head) => {
      const pathname = new URL(request.url || "", "http://localhost").pathname;
      if (pathname === "/media-stream" && this.wss) {
        this.wss.handleUpgrade(request, socket, head, (ws) => {
          this.wss!.emit("connection", ws, request);
        });
      }
    });
    
    this.wss.on("connection", (ws, req) => {
      console.log("📞 [VoiceAgent] New Twilio media stream connection");
      
      const urlParams = new URL(req.url || "", "http://localhost").searchParams;
      let agentMode: VoiceAgentMode = (urlParams.get("mode") as VoiceAgentMode) || "scheduling";
      
      let streamSid: string | null = null;
      let callSid: string | null = null;
      let callerNumber: string | null = null;
      let calleeNumber: string | null = null;
      let openAiWs: WebSocket | null = null;
      let callStartTime = new Date();
      let patientName = "";
      let chiefComplaint = "";
      let appointmentBooked = false;
      let callTranscript: string[] = [];

      const url = "wss://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview-2024-10-01";
      openAiWs = new WebSocket(url, {
        headers: {
          Authorization: `Bearer ${OPENAI_API_KEY}`,
          "OpenAI-Beta": "realtime=v1"
        }
      });

      openAiWs.on("open", () => {
        console.log("✅ [VoiceAgent] Connected to OpenAI Realtime API");
        console.log(`📋 [VoiceAgent] Agent mode: ${agentMode}`);
        
        const systemPrompt = getSystemPrompt(agentMode);
        
        const sessionUpdate = {
          type: "session.update",
          session: {
            turn_detection: { type: "server_vad" },
            input_audio_format: "g711_ulaw",
            output_audio_format: "g711_ulaw",
            voice: VOICE,
            instructions: systemPrompt,
            modalities: ["text", "audio"],
            temperature: 0.8,
          }
        };
        
        openAiWs?.send(JSON.stringify(sessionUpdate));
        console.log("📤 [VoiceAgent] Sent session configuration to OpenAI");
      });

      // Handle OpenAI messages
      openAiWs.on("message", (data) => {
        try {
          const response = JSON.parse(data.toString());

          // Log important events
          if (LOG_EVENT_TYPES.includes(response.type)) {
            console.log(`📊 [OpenAI Event] ${response.type}`, JSON.stringify(response, null, 2));
          }

          // Send audio back to Twilio
          if (response.type === "response.audio.delta" && response.delta) {
            const audioDelta = {
              event: "media",
              streamSid: streamSid,
              media: { payload: Buffer.from(response.delta, "base64").toString("base64") }
            };
            ws.send(JSON.stringify(audioDelta));
          }

          // Handle transcripts for logging
          if (response.type === "conversation.item.input_audio_transcription.completed") {
            const userMessage = response.transcript;
            console.log(`🗣️  [User said]: ${userMessage}`);
            callTranscript.push(`Patient: ${userMessage}`);
            
            // Extract patient info from conversation
            if (userMessage.toLowerCase().includes("my name is")) {
              const nameMatch = userMessage.match(/my name is (\w+\s?\w*)/i);
              if (nameMatch) patientName = nameMatch[1];
            }
            
            // Extract chief complaint
            if (userMessage.toLowerCase().includes("knee") || 
                userMessage.toLowerCase().includes("shoulder") ||
                userMessage.toLowerCase().includes("back") ||
                userMessage.toLowerCase().includes("pain")) {
              chiefComplaint = userMessage;
            }
          }

          // Log AI responses
          if (response.type === "response.audio_transcript.done") {
            console.log(`🤖 [Sofia said]: ${response.transcript}`);
            callTranscript.push(`Sofia: ${response.transcript}`);
          }

          // Detect function calls for appointment booking
          if (response.type === "response.function_call_arguments.done") {
            console.log("🔧 [Function Call]", response);
            appointmentBooked = true;
          }

          // When speech stops, commit the buffer and request a response
          if (response.type === "input_audio_buffer.speech_stopped") {
            console.log("🎤 [Speech stopped - requesting AI response]");
            
            // Commit the audio buffer
            if (openAiWs?.readyState === WebSocket.OPEN) {
              openAiWs.send(JSON.stringify({ type: "input_audio_buffer.commit" }));
              
              // Request a response from GPT-4o
              openAiWs.send(JSON.stringify({ type: "response.create" }));
            }
          }

        } catch (error) {
          console.error("❌ [VoiceAgent] Error processing OpenAI message:", error);
        }
      });

      // Handle OpenAI errors
      openAiWs.on("error", (error) => {
        console.error("❌ [VoiceAgent] OpenAI WebSocket error:", error);
      });

      // Handle OpenAI close
      openAiWs.on("close", () => {
        console.log("🔌 [VoiceAgent] OpenAI WebSocket connection closed");
      });

      // Handle Twilio media stream events
      ws.on("message", (message) => {
        try {
          const msg = JSON.parse(message.toString());

          switch (msg.event) {
            case "start":
              streamSid = msg.start.streamSid;
              callSid = msg.start.callSid;
              callerNumber = msg.start.customParameters?.From || "Unknown";
              calleeNumber = msg.start.customParameters?.To || "Unknown";
              
              console.log(`📞 [Call Started]`, {
                streamSid,
                callSid,
                from: callerNumber,
                to: calleeNumber
              });
              
              callStartTime = new Date();
              
              // Store the connection
              if (streamSid) {
                this.openAiWsConnections.set(streamSid, openAiWs!);
              }
              break;

            case "media":
              // Forward audio from Twilio to OpenAI
              if (openAiWs?.readyState === WebSocket.OPEN) {
                const audioAppend = {
                  type: "input_audio_buffer.append",
                  audio: msg.media.payload
                };
                openAiWs.send(JSON.stringify(audioAppend));
              }
              break;
            
            case "mark":
              // Mark event - can be used for synchronization if needed
              break;

            case "stop":
              console.log(`📞 [Call Ended] StreamSid: ${streamSid}`);
              
              // Calculate call duration
              const callEndTime = new Date();
              const durationSeconds = Math.floor((callEndTime.getTime() - callStartTime.getTime()) / 1000);
              
              // Log the call to database with proper Twilio call info
              this.logCall(
                callSid || streamSid!,
                callerNumber || "Unknown",
                patientName,
                chiefComplaint,
                durationSeconds,
                appointmentBooked,
                callTranscript.join("\n")
              ).catch(err => console.error("Failed to log call:", err));
              
              // Clean up
              if (streamSid) {
                this.openAiWsConnections.delete(streamSid);
              }
              if (openAiWs?.readyState === WebSocket.OPEN) {
                openAiWs.close();
              }
              break;
          }
        } catch (error) {
          console.error("❌ [VoiceAgent] Error processing Twilio message:", error);
        }
      });

      // Handle Twilio WebSocket close
      ws.on("close", () => {
        console.log("🔌 [VoiceAgent] Twilio media stream connection closed");
        if (openAiWs?.readyState === WebSocket.OPEN) {
          openAiWs.close();
        }
      });

      // Handle errors
      ws.on("error", (error) => {
        console.error("❌ [VoiceAgent] Twilio WebSocket error:", error);
      });
    });

    console.log(`✅ [VoiceAgent] WebSocket server listening on /media-stream`);
  }

  private async logCall(
    callSid: string,
    callerPhoneNumber: string,
    patientName: string,
    chiefComplaint: string,
    durationSeconds: number,
    appointmentBooked: boolean,
    transcript: string
  ) {
    try {
      // For now, log to system user - in production, this would map to the practice
      const userId = "system";
      
      await storage.createVoiceCallLog({
        userId,
        callSid,
        callerNumber: callerPhoneNumber || "Unknown",
        callStatus: "completed",
        callDuration: durationSeconds,
        appointmentScheduled: appointmentBooked,
        aiConfidence: appointmentBooked ? 0.85 : 0.5,
        escalatedToStaff: false,
        callTranscript: transcript || "No transcript available",
        callSummary: `Patient: ${patientName || "Unknown"}, Chief Complaint: ${chiefComplaint || "Not captured"}`,
        metadata: {
          patientName: patientName || "Unknown",
          chiefComplaint: chiefComplaint || "Not captured"
        }
      });

      // Audit log
      await auditLogger.logAction({
        action: "CREATE",
        resourceType: "system",
        resourceId: callSid,
        ipAddress: "system",
        userAgent: "VoiceAgent",
        details: {
          patientName,
          chiefComplaint,
          durationSeconds,
          appointmentBooked,
          source: "voice_call"
        }
      });

      console.log(`✅ [VoiceAgent] Call logged: ${callSid}`);
    } catch (error) {
      console.error("❌ [VoiceAgent] Failed to log call:", error);
    }
  }

  public close() {
    if (this.wss) {
      this.wss.close();
      console.log("🔌 [VoiceAgent] WebSocket server closed");
    }
  }
}

export const voiceAgent = new VoiceAgent();
