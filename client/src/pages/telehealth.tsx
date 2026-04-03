import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useSearch } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  Video, VideoOff, Mic, MicOff, Phone, PhoneOff,
  Copy, Monitor, Loader2, Clock, FileText, Users,
  Link as LinkIcon, AlertCircle
} from "lucide-react";

type CallState = "idle" | "waiting" | "connecting" | "connected" | "ended";
type Role = "doctor" | "patient";

export default function TelehealthPage() {
  const [, navigate] = useLocation();
  const searchString = useSearch();
  const { toast } = useToast();
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");
  const [callState, setCallState] = useState<CallState>("idle");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [roomCode, setRoomCode] = useState<string>("");
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [role, setRole] = useState<Role>("doctor");
  const [isPatientJoin, setIsPatientJoin] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const durationIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastSeenRef = useRef<number>(0);
  const recognitionRef = useRef<any>(null);

  const { data: patients = [] } = useQuery<any[]>({
    queryKey: ["/api/patients"],
  });

  const { data: sessions = [] } = useQuery<any[]>({
    queryKey: ["/api/telehealth/sessions"],
    refetchInterval: callState === "idle" ? 10000 : false,
  });

  const createSessionMutation = useMutation({
    mutationFn: async (patientId: string) => {
      const res = await apiRequest("POST", "/api/telehealth/sessions", { patientId });
      return res.json();
    },
    onSuccess: (data) => {
      setSessionId(data.id);
      setRoomCode(data.roomCode);
      queryClient.invalidateQueries({ queryKey: ["/api/telehealth/sessions"] });
    },
  });

  const updateSessionMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: any }) => {
      const res = await apiRequest("PATCH", `/api/telehealth/sessions/${id}`, updates);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/telehealth/sessions"] });
    },
  });

  const joinAsPatient = useCallback(async (joinRoomCode: string) => {
    try {
      setIsPatientJoin(true);
      setRole("patient");
      setRoomCode(joinRoomCode);
      setCallState("connecting");

      const roomRes = await fetch(`/api/telehealth/room/${joinRoomCode}`);
      if (!roomRes.ok) {
        toast({ title: "Room not found", description: "This video call link is invalid or has expired.", variant: "destructive" });
        setCallState("idle");
        return;
      }
      const roomSession = await roomRes.json();
      setSessionId(roomSession.id);

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;

      const pc = createPeerConnection(roomSession.id, "patient");
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      const sigRes = await fetch(`/api/telehealth/sessions/${roomSession.id}/signal?lastSeen=0`);
      const sigData = await sigRes.json();

      if (sigData.offer) {
        await pc.setRemoteDescription(new RTCSessionDescription(sigData.offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        await fetch(`/api/telehealth/sessions/${roomSession.id}/signal`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "answer", data: answer, from: "patient" }),
        });

        setCallState("connected");
        durationIntervalRef.current = setInterval(() => {
          setCallDuration((d) => d + 1);
        }, 1000);
      }

      pollIntervalRef.current = setInterval(async () => {
        try {
          const res = await fetch(
            `/api/telehealth/sessions/${roomSession.id}/signal?lastSeen=${lastSeenRef.current}`
          );
          const data = await res.json();
          if (data.iceCandidates) {
            for (const c of data.iceCandidates) {
              if (c.from !== "patient") {
                try {
                  await peerConnectionRef.current?.addIceCandidate(new RTCIceCandidate(c.data));
                  if (c.timestamp > lastSeenRef.current) lastSeenRef.current = c.timestamp;
                } catch (e) {}
              }
            }
          }
          if (data.status === "completed") {
            endCall();
          }
        } catch (e) {}
      }, 1500);

    } catch (err) {
      console.error("Failed to join call:", err);
      toast({ title: "Join Failed", description: "Could not connect to the video call.", variant: "destructive" });
      setCallState("idle");
    }
  }, [toast]);

  useEffect(() => {
    const params = new URLSearchParams(searchString);
    const joinCode = params.get("join");
    if (joinCode && callState === "idle" && !isPatientJoin) {
      joinAsPatient(joinCode);
    }
  }, [searchString]);

  const startLocalStream = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 48000,
        },
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      return stream;
    } catch (err) {
      toast({
        title: "Camera/Mic Access Required",
        description: "Please allow access to your camera and microphone for video calls.",
        variant: "destructive",
      });
      throw err;
    }
  }, [toast]);

  const startRecording = useCallback((stream: MediaStream) => {
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) return;

    const audioStream = new MediaStream(audioTracks);

    const audioContext = new AudioContext({ sampleRate: 48000 });
    const source = audioContext.createMediaStreamSource(audioStream);
    const compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -50;
    compressor.knee.value = 40;
    compressor.ratio.value = 12;
    compressor.attack.value = 0;
    compressor.release.value = 0.25;
    const gainNode = audioContext.createGain();
    gainNode.gain.value = 3.0;
    source.connect(compressor);
    compressor.connect(gainNode);
    const destination = audioContext.createMediaStreamDestination();
    gainNode.connect(destination);

    const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : "audio/webm";

    audioChunksRef.current = [];
    const recorder = new MediaRecorder(destination.stream, {
      mimeType,
      audioBitsPerSecond: 128000,
    });

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        audioChunksRef.current.push(e.data);
      }
    };

    recorder.start(1000);
    mediaRecorderRef.current = recorder;
    setIsRecording(true);
  }, []);

  const startLiveTranscription = useCallback(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    let fullTranscript = "";

    recognition.onresult = (event: any) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          fullTranscript += transcript + " ";
        } else {
          interim = transcript;
        }
      }
      setLiveTranscript(fullTranscript + interim);
    };

    recognition.onerror = (event: any) => {
      if (event.error !== "no-speech" && event.error !== "aborted") {
        console.error("Speech recognition error:", event.error);
      }
    };

    recognition.onend = () => {
      if (callState === "connected") {
        try { recognition.start(); } catch (e) {}
      }
    };

    try {
      recognition.start();
      recognitionRef.current = recognition;
    } catch (e) {
      console.error("Failed to start speech recognition:", e);
    }
  }, [callState]);

  const createPeerConnection = useCallback((sessionIdForSignal: string, role: "doctor" | "patient") => {
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
        { urls: "stun:stun2.l.google.com:19302" },
      ],
    });

    pc.onicecandidate = async (event) => {
      if (event.candidate) {
        try {
          await fetch(`/api/telehealth/sessions/${sessionIdForSignal}/signal`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "ice-candidate",
              data: event.candidate.toJSON(),
              from: role,
            }),
          });
        } catch (e) {
          console.error("Failed to send ICE candidate:", e);
        }
      }
    };

    pc.ontrack = (event) => {
      if (remoteVideoRef.current && event.streams[0]) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        setCallState("connected");
      } else if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
        toast({ title: "Connection lost", description: "The video call was disconnected.", variant: "destructive" });
      }
    };

    peerConnectionRef.current = pc;
    return pc;
  }, [toast]);

  const startCall = useCallback(async () => {
    if (!selectedPatientId) {
      toast({ title: "Select a patient", description: "Please select a patient for this telehealth visit.", variant: "destructive" });
      return;
    }

    try {
      setCallState("waiting");
      const session = await createSessionMutation.mutateAsync(selectedPatientId);
      const stream = await startLocalStream();

      const pc = createPeerConnection(session.id, "doctor");
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      await fetch(`/api/telehealth/sessions/${session.id}/signal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "offer", data: offer, from: "doctor" }),
      });

      const token = localStorage.getItem("auth_token");
      await fetch(`/api/telehealth/sessions/${session.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: "waiting" }),
      });

      startRecording(stream);
      startLiveTranscription();

      pollIntervalRef.current = setInterval(async () => {
        try {
          const res = await fetch(
            `/api/telehealth/sessions/${session.id}/signal?lastSeen=${lastSeenRef.current}`
          );
          const data = await res.json();

          if (data.answer && peerConnectionRef.current?.signalingState === "have-local-offer") {
            await peerConnectionRef.current.setRemoteDescription(
              new RTCSessionDescription(data.answer)
            );
            setCallState("connected");

            const token = localStorage.getItem("auth_token");
            await fetch(`/api/telehealth/sessions/${session.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
              body: JSON.stringify({ status: "in_progress" }),
            });

            durationIntervalRef.current = setInterval(() => {
              setCallDuration((d) => d + 1);
            }, 1000);
          }

          if (data.iceCandidates) {
            for (const c of data.iceCandidates) {
              try {
                await peerConnectionRef.current?.addIceCandidate(new RTCIceCandidate(c.data));
                if (c.timestamp > lastSeenRef.current) {
                  lastSeenRef.current = c.timestamp;
                }
              } catch (e) {}
            }
          }
        } catch (e) {}
      }, 1500);
    } catch (err) {
      console.error("Failed to start call:", err);
      setCallState("idle");
    }
  }, [selectedPatientId, createSessionMutation, startLocalStream, createPeerConnection, startRecording, startLiveTranscription, toast]);

  const endCall = useCallback(async () => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    if (durationIntervalRef.current) clearInterval(durationIntervalRef.current);
    pollIntervalRef.current = null;
    durationIntervalRef.current = null;

    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch (e) {}
      recognitionRef.current = null;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);

    peerConnectionRef.current?.close();
    peerConnectionRef.current = null;

    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;

    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;

    setCallState("ended");

    if (sessionId && role === "doctor") {
      try {
        const token = localStorage.getItem("auth_token");
        await fetch(`/api/telehealth/sessions/${sessionId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ status: "completed" }),
        });
      } catch (e) {}
    }

    if (role === "patient") {
      toast({ title: "Call Ended", description: "Thank you for your telehealth visit." });
      return;
    }

    if (audioChunksRef.current.length > 0 || liveTranscript.trim()) {
      setIsProcessing(true);
      try {
        const token = localStorage.getItem("auth_token");
        const patientName = patients.find((p: any) => p.id.toString() === selectedPatientId)?.firstName || "Patient";

        let transcriptText = liveTranscript.trim();

        if (audioChunksRef.current.length > 0) {
          const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm;codecs=opus" });

          if (audioBlob.size > 1000) {
            try {
              const audioBuffer = await audioBlob.arrayBuffer();
              const res = await fetch("/api/transcriptions/audio", {
                method: "POST",
                headers: {
                  "Content-Type": "application/octet-stream",
                  Authorization: `Bearer ${token}`,
                },
                body: audioBuffer,
              });
              if (res.ok) {
                const result = await res.json();
                if (result.transcribedText) {
                  transcriptText = result.transcribedText;
                }
              }
            } catch (e) {
              console.error("Audio transcription failed, using live transcript:", e);
            }
          }
        }

        if (transcriptText) {
          const noteRes = await fetch("/api/transcriptions/generate-note", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              transcript: transcriptText,
              procedureType: "Telehealth Visit",
            }),
          });

          if (noteRes.ok) {
            const note = await noteRes.json();

            const selectedPatient = patients.find((p: any) => p.id.toString() === selectedPatientId);

            const soapRes = await apiRequest("POST", "/api/soap-notes", {
              patientId: selectedPatientId,
              sessionId: sessionId || `telehealth-${Date.now()}`,
              subjective: note.subjective || "",
              objective: note.objective || "",
              assessment: note.assessment || "",
              plan: note.plan || "",
              icdCodes: note.icdCodes || [],
              cptCodes: note.cptCodes || [],
              procedureType: "Telehealth Visit",
              status: "draft",
              telehealthSessionId: sessionId,
            });

            if (soapRes.ok) {
              const soapNote = await soapRes.json();
              if (sessionId) {
                await fetch(`/api/telehealth/sessions/${sessionId}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                  body: JSON.stringify({ soapNoteId: soapNote.id }),
                });
              }

              toast({
                title: "SOAP Note Generated",
                description: `Visit note created for ${patientName}. Redirecting to patient chart...`,
              });

              const selectedPt = patients.find((p: any) => p.id.toString() === selectedPatientId);
              window.dispatchEvent(new CustomEvent("soapNoteCreated", {
                detail: { soapNote: soapNote, patient: selectedPt }
              }));

              queryClient.invalidateQueries({ queryKey: ["/api/telehealth/sessions"] });

              setTimeout(() => {
                navigate("/patient-summary");
              }, 2000);
            }
          }
        } else {
          toast({
            title: "Call Ended",
            description: "No audio was captured during the call. No note was generated.",
            variant: "destructive",
          });
        }
      } catch (e) {
        console.error("Post-call processing error:", e);
        toast({
          title: "Processing Error",
          description: "Failed to generate note from the call recording.",
          variant: "destructive",
        });
      } finally {
        setIsProcessing(false);
      }
    }
  }, [sessionId, liveTranscript, selectedPatientId, patients, navigate, toast]);

  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (durationIntervalRef.current) clearInterval(durationIntervalRef.current);
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      peerConnectionRef.current?.close();
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (e) {}
      }
    };
  }, []);

  const toggleMute = () => {
    const audioTracks = localStreamRef.current?.getAudioTracks();
    if (audioTracks) {
      audioTracks.forEach((t) => (t.enabled = !t.enabled));
      setIsMuted(!isMuted);
    }
  };

  const toggleVideo = () => {
    const videoTracks = localStreamRef.current?.getVideoTracks();
    if (videoTracks) {
      videoTracks.forEach((t) => (t.enabled = !t.enabled));
      setIsVideoOff(!isVideoOff);
    }
  };

  const copyJoinLink = () => {
    const link = `${window.location.origin}/telehealth?join=${roomCode}`;
    navigator.clipboard.writeText(link);
    toast({ title: "Link Copied", description: "Share this link with your patient to join the video call." });
  };

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const recentSessions = sessions.filter((s: any) => s.status === "completed").slice(0, 10);

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-slate-200 dark:border-slate-700">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Video className="h-6 w-6 text-indigo-600" />
          Telehealth
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Video visits with automatic SOAP note generation
        </p>
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-4">
        {callState === "idle" && !isProcessing && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Phone className="h-5 w-5 text-green-600" />
                  Start a Video Visit
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Select Patient
                  </label>
                  <Select value={selectedPatientId} onValueChange={setSelectedPatientId}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Choose a patient for this visit..." />
                    </SelectTrigger>
                    <SelectContent>
                      {patients.map((p: any) => (
                        <SelectItem key={p.id} value={p.id.toString()}>
                          {p.firstName} {p.lastName} {p.dateOfBirth ? `(DOB: ${p.dateOfBirth})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-4 space-y-2">
                  <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300">How it works:</h3>
                  <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-1.5">
                    <li className="flex items-start gap-2">
                      <span className="text-indigo-600 font-bold mt-0.5">1.</span>
                      Click "Start Video Call" and share the link with your patient
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-indigo-600 font-bold mt-0.5">2.</span>
                      Conduct your visit — audio is recorded and live-transcribed
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-indigo-600 font-bold mt-0.5">3.</span>
                      When you end the call, a SOAP note is automatically generated
                    </li>
                  </ul>
                </div>

                <Button
                  size="lg"
                  className="w-full bg-green-600 hover:bg-green-700 text-white"
                  onClick={startCall}
                  disabled={!selectedPatientId || createSessionMutation.isPending}
                >
                  {createSessionMutation.isPending ? (
                    <Loader2 className="h-5 w-5 animate-spin mr-2" />
                  ) : (
                    <Video className="h-5 w-5 mr-2" />
                  )}
                  Start Video Call
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Clock className="h-5 w-5 text-slate-500" />
                  Recent Visits
                </CardTitle>
              </CardHeader>
              <CardContent>
                {recentSessions.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-4">
                    No telehealth visits yet
                  </p>
                ) : (
                  <div className="space-y-2">
                    {recentSessions.map((s: any) => {
                      const patient = patients.find((p: any) => p.id.toString() === s.patientId);
                      return (
                        <div key={s.id} className="flex items-center justify-between p-2 rounded bg-slate-50 dark:bg-slate-800">
                          <div className="text-sm">
                            <p className="font-medium text-slate-700 dark:text-slate-300">
                              {patient ? `${patient.firstName} ${patient.lastName}` : "Unknown"}
                            </p>
                            <p className="text-xs text-slate-500">
                              {new Date(s.createdAt).toLocaleDateString()} · {s.duration ? `${Math.floor(s.duration / 60)}m ${s.duration % 60}s` : "N/A"}
                            </p>
                          </div>
                          {s.soapNoteId && (
                            <Badge variant="outline" className="text-xs text-green-600 border-green-300">
                              <FileText className="h-3 w-3 mr-1" />
                              Note
                            </Badge>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {(callState === "waiting" || callState === "connecting" || callState === "connected") && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 space-y-3">
                <div className="relative bg-black rounded-xl overflow-hidden aspect-video">
                  <video
                    ref={remoteVideoRef}
                    autoPlay
                    playsInline
                    className="w-full h-full object-cover"
                  />
                  {callState !== "connected" && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-white bg-slate-900/80">
                      <Users className="h-16 w-16 mb-4 opacity-50" />
                      <p className="text-lg font-medium">Waiting for patient to join...</p>
                      <p className="text-sm opacity-70 mt-1">Share the link below</p>
                    </div>
                  )}
                  {callState === "connected" && (
                    <div className="absolute top-3 left-3 flex items-center gap-2">
                      <Badge className="bg-green-600 text-white">
                        <span className="w-2 h-2 bg-white rounded-full mr-1.5 animate-pulse" />
                        Live
                      </Badge>
                      <Badge variant="outline" className="bg-black/50 text-white border-white/20">
                        <Clock className="h-3 w-3 mr-1" />
                        {formatDuration(callDuration)}
                      </Badge>
                    </div>
                  )}
                  {isRecording && (
                    <div className="absolute top-3 right-3">
                      <Badge className="bg-red-600 text-white">
                        <span className="w-2 h-2 bg-white rounded-full mr-1.5 animate-pulse" />
                        Recording
                      </Badge>
                    </div>
                  )}

                  <div className="absolute bottom-3 right-3 w-40 h-28 rounded-lg overflow-hidden border-2 border-white/30 shadow-lg">
                    <video
                      ref={localVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3">
                  <Button
                    variant={isMuted ? "destructive" : "outline"}
                    size="lg"
                    onClick={toggleMute}
                    className="rounded-full w-14 h-14"
                  >
                    {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                  </Button>
                  <Button
                    variant={isVideoOff ? "destructive" : "outline"}
                    size="lg"
                    onClick={toggleVideo}
                    className="rounded-full w-14 h-14"
                  >
                    {isVideoOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
                  </Button>
                  <Button
                    variant="destructive"
                    size="lg"
                    onClick={endCall}
                    className="rounded-full w-14 h-14"
                  >
                    <PhoneOff className="h-5 w-5" />
                  </Button>
                </div>

                {roomCode && (
                  <div className="flex items-center gap-2 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg p-3">
                    <LinkIcon className="h-4 w-4 text-indigo-600 flex-shrink-0" />
                    <span className="text-sm text-indigo-800 dark:text-indigo-300 font-mono truncate flex-1">
                      {window.location.origin}/telehealth?join={roomCode}
                    </span>
                    <Button size="sm" variant="outline" onClick={copyJoinLink}>
                      <Copy className="h-4 w-4 mr-1" />
                      Copy
                    </Button>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <Card className="h-full">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <FileText className="h-4 w-4 text-indigo-600" />
                      Live Transcript
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64 overflow-y-auto text-sm text-slate-700 dark:text-slate-300 space-y-1 bg-slate-50 dark:bg-slate-800 rounded-lg p-3">
                      {liveTranscript ? (
                        <p>{liveTranscript}</p>
                      ) : (
                        <p className="text-slate-400 dark:text-slate-500 italic">
                          Transcript will appear here as you speak...
                        </p>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      Live preview — final note uses high-accuracy AI transcription
                    </p>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        )}

        {callState === "ended" && isProcessing && (
          <Card className="max-w-lg mx-auto">
            <CardContent className="py-12 text-center space-y-4">
              <Loader2 className="h-12 w-12 animate-spin text-indigo-600 mx-auto" />
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                Generating SOAP Note
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Transcribing the visit recording and creating your clinical note...
              </p>
              <div className="flex items-center justify-center gap-4 text-sm text-slate-600 dark:text-slate-400">
                <span className="flex items-center gap-1">
                  <Mic className="h-4 w-4" /> Transcribing audio
                </span>
                <span>→</span>
                <span className="flex items-center gap-1">
                  <FileText className="h-4 w-4" /> Creating SOAP note
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        {callState === "ended" && !isProcessing && (
          <Card className="max-w-lg mx-auto">
            <CardContent className="py-12 text-center space-y-4">
              <Video className="h-12 w-12 text-green-600 mx-auto" />
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                {role === "patient" ? "Thank You" : "Call Ended"}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {role === "patient"
                  ? "Your telehealth visit has ended. Thank you for using our service."
                  : "Your telehealth visit has been completed."}
              </p>
              {role === "doctor" && (
                <div className="flex gap-3 justify-center">
                  <Button onClick={() => { setCallState("idle"); setCallDuration(0); setLiveTranscript(""); setSessionId(null); setRoomCode(""); setRole("doctor"); setIsPatientJoin(false); }}>
                    Start New Call
                  </Button>
                  <Button variant="outline" onClick={() => navigate("/patient-summary")}>
                    View Patient Chart
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
