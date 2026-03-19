import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { meetingApi } from "@/lib/api";
import { getStoredToken } from "@/lib/token";
import { useToast } from "@/hooks/use-toast";
import { io, Socket } from "socket.io-client";
import {
  Mic, MicOff, Video, VideoOff, PhoneOff,
  MessageSquare, Users, Copy, Send, Loader2,
  X, ScreenShare, MoreVertical, CheckCircle,
} from "lucide-react";

interface ChatMessage {
  id: string;
  sender_id: string;
  content: string;
  time: string;
}

interface RemotePeer {
  userId: string;
  socketId: string;
  stream: MediaStream | null;
}

type Stage = "lobby" | "meeting" | "error";

const BACKEND_URL =
  (import.meta.env.VITE_BACKEND_URL as string) ||
  "https://nyfk9tpdmr.ap-northeast-1.awsapprunner.com";

const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

export default function Meeting() {
  const params = useParams<{ token: string }>();
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();

  const [stage, setStage] = useState<Stage>("lobby");
  const [errorMsg, setErrorMsg] = useState("");
  const [meetingTitle, setMeetingTitle] = useState("Meeting");
  const [meetingId, setMeetingId] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [joining, setJoining] = useState(false);
  const [copied, setCopied] = useState(false);

  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [participantsOpen, setParticipantsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [peers, setPeers] = useState<RemotePeer[]>([]);
  const [ending, setEnding] = useState(false);

  const lobbyVideoRef = useRef<HTMLVideoElement>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());

  const joinToken = params.token;
  const displayName = user?.displayName || user?.email?.split("@")[0] || "Guest";

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get("title");
    const h = sp.get("host");
    const id = sp.get("meetingId");
    if (t) setMeetingTitle(decodeURIComponent(t));
    if (h === "true") setIsHost(true);
    if (id) setMeetingId(id);
  }, []);

  // Lobby: start camera preview
  useEffect(() => {
    if (stage !== "lobby") return;
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: true, audio: true })
      .then((stream) => {
        if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
        localStreamRef.current = stream;
        if (lobbyVideoRef.current) lobbyVideoRef.current.srcObject = stream;
        const audioTrack = stream.getAudioTracks()[0];
        const videoTrack = stream.getVideoTracks()[0];
        if (audioTrack) audioTrack.enabled = micOn;
        if (videoTrack) videoTrack.enabled = camOn;
      })
      .catch(() => {
        toast({ title: "Camera/mic unavailable", description: "You'll join without video/audio.", variant: "destructive" });
      });
    return () => { cancelled = true; };
  }, [stage]);

  const toggleLobbyMic = () => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (track) { track.enabled = !track.enabled; setMicOn(track.enabled); }
  };

  const toggleLobbyCam = () => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setCamOn(track.enabled);
      if (lobbyVideoRef.current) {
        lobbyVideoRef.current.style.visibility = track.enabled ? "visible" : "hidden";
      }
    }
  };

  const createPeerConnection = useCallback((targetSocketId: string): RTCPeerConnection => {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    localStreamRef.current?.getTracks().forEach((track) => {
      pc.addTrack(track, localStreamRef.current!);
    });
    pc.ontrack = (event) => {
      const stream = event.streams[0];
      setPeers((prev) =>
        prev.map((p) => p.socketId === targetSocketId ? { ...p, stream } : p)
      );
    };
    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current) {
        socketRef.current.emit("webrtc-ice-candidate", {
          targetSocketId,
          candidate: event.candidate,
        });
      }
    };
    peerConnectionsRef.current.set(targetSocketId, pc);
    return pc;
  }, []);

  const removePeer = useCallback((socketId: string) => {
    peerConnectionsRef.current.get(socketId)?.close();
    peerConnectionsRef.current.delete(socketId);
    setPeers((prev) => prev.filter((p) => p.socketId !== socketId));
  }, []);

  const joinMeeting = async () => {
    const backendToken = getStoredToken();
    if (!backendToken) {
      setErrorMsg("No auth token found. Please go back to dashboard and try again.");
      setStage("error");
      return;
    }

    setJoining(true);

    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }

    const socket = io(BACKEND_URL, {
      auth: { token: backendToken },
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("join-meeting", { joinToken, micState: micOn, camState: camOn });
      setStage("meeting");
      setJoining(false);
    });

    socket.on("connect_error", (err) => {
      setErrorMsg(`Connection failed: ${err.message}`);
      setStage("error");
      setJoining(false);
    });

    socket.on("error", ({ message }: { message: string }) => {
      setErrorMsg(message);
      setStage("error");
      setJoining(false);
    });

    socket.on("user-joined", async ({ userId, socketId }: { userId: string; socketId: string }) => {
      setPeers((prev) => {
        if (prev.some((p) => p.socketId === socketId)) return prev;
        return [...prev, { userId, socketId, stream: null }];
      });
      const pc = createPeerConnection(socketId);
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit("webrtc-offer", { targetSocketId: socketId, offer });
      } catch {}
    });

    socket.on("user-left", ({ socketId }: { socketId: string }) => removePeer(socketId));

    socket.on("webrtc-offer", async ({ senderSocketId, offer }: { senderSocketId: string; offer: RTCSessionDescriptionInit }) => {
      let pc = peerConnectionsRef.current.get(senderSocketId);
      if (!pc) pc = createPeerConnection(senderSocketId);
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit("webrtc-answer", { targetSocketId: senderSocketId, answer });
      } catch {}
    });

    socket.on("webrtc-answer", async ({ senderSocketId, answer }: { senderSocketId: string; answer: RTCSessionDescriptionInit }) => {
      const pc = peerConnectionsRef.current.get(senderSocketId);
      if (pc) {
        try { await pc.setRemoteDescription(new RTCSessionDescription(answer)); } catch {}
      }
    });

    socket.on("webrtc-ice-candidate", async ({ senderSocketId, candidate }: { senderSocketId: string; candidate: RTCIceCandidateInit }) => {
      const pc = peerConnectionsRef.current.get(senderSocketId);
      if (pc) {
        try { await pc.addIceCandidate(new RTCIceCandidate(candidate)); } catch {}
      }
    });

    socket.on("chat-message", (msg: { id: string; sender_id: string; content: string; created_at: string }) => {
      setMessages((prev) => [
        ...prev,
        {
          id: msg.id ?? Math.random().toString(),
          sender_id: msg.sender_id,
          content: msg.content,
          time: new Date(msg.created_at ?? Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    });

    socket.on("meeting-ended", () => {
      toast({ title: "Meeting ended by the host." });
      cleanupAndLeave(false);
    });
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const cleanupAndLeave = useCallback((navigate_: boolean = true) => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    peerConnectionsRef.current.forEach((pc) => pc.close());
    socketRef.current?.disconnect();
    if (navigate_) navigate("/dashboard");
  }, []);

  useEffect(() => () => cleanupAndLeave(false), []);

  const toggleMic = () => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (track) { track.enabled = !track.enabled; setMicOn(track.enabled); }
  };

  const toggleCam = () => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (track) { track.enabled = !track.enabled; setCamOn(track.enabled); }
  };

  const sendChat = () => {
    const msg = chatInput.trim();
    if (!msg || !socketRef.current) return;
    socketRef.current.emit("send-message", { content: msg });
    setMessages((prev) => [
      ...prev,
      { id: Math.random().toString(), sender_id: "You", content: msg, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) },
    ]);
    setChatInput("");
  };

  const handleLeave = async () => {
    if (isHost && meetingId) {
      setEnding(true);
      try { await meetingApi.end(meetingId); } catch {}
      setEnding(false);
    }
    cleanupAndLeave(true);
  };

  const copyCode = () => {
    navigator.clipboard.writeText(joinToken);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // ── LOBBY ────────────────────────────────────────────────────────────────────
  if (stage === "lobby") {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
        <div className="w-full max-w-4xl grid md:grid-cols-2 gap-6">
          {/* Camera Preview */}
          <div className="relative bg-gray-900 rounded-2xl overflow-hidden aspect-video flex items-center justify-center">
            <video
              ref={lobbyVideoRef}
              autoPlay
              muted
              playsInline
              className={`w-full h-full object-cover ${!camOn ? "opacity-0" : ""}`}
            />
            {!camOn && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-20 h-20 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-3xl">
                  {displayName[0].toUpperCase()}
                </div>
              </div>
            )}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-3">
              <button
                onClick={toggleLobbyMic}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${micOn ? "bg-gray-700 text-white hover:bg-gray-600" : "bg-red-600 text-white hover:bg-red-700"}`}
              >
                {micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
              </button>
              <button
                onClick={toggleLobbyCam}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${camOn ? "bg-gray-700 text-white hover:bg-gray-600" : "bg-red-600 text-white hover:bg-red-700"}`}
              >
                {camOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Join Panel */}
          <div className="flex flex-col justify-center gap-5">
            <div>
              <p className="text-gray-400 text-sm font-medium mb-1">You're about to join</p>
              <h1 className="text-white text-2xl font-bold">{meetingTitle}</h1>
            </div>

            <div className="space-y-2">
              <p className="text-gray-400 text-xs font-medium uppercase tracking-wider">
                Meeting Code — share this with participants
              </p>
              <div className="flex items-center gap-2 bg-gray-800 border border-gray-700 rounded-xl px-4 py-3">
                <code className="flex-1 text-sm font-mono text-blue-300 break-all">{joinToken}</code>
                <button
                  onClick={copyCode}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-700 transition-colors flex-shrink-0"
                >
                  {copied ? <CheckCircle className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-gray-500 text-xs">Others use this code to join.</p>
            </div>

            <div className="flex items-center gap-3 p-3 bg-gray-800/60 rounded-xl border border-gray-700">
              <div className="w-9 h-9 bg-blue-600 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                {displayName[0].toUpperCase()}
              </div>
              <div>
                <p className="text-white text-sm font-medium">{displayName}</p>
                <p className="text-gray-400 text-xs">{micOn ? "Mic on" : "Mic off"} · {camOn ? "Camera on" : "Camera off"}</p>
              </div>
            </div>

            <Button
              onClick={joinMeeting}
              disabled={joining}
              className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-base rounded-xl"
            >
              {joining ? (
                <><Loader2 className="w-5 h-5 animate-spin mr-2" /> Joining...</>
              ) : (
                "Join Now"
              )}
            </Button>

            <button
              onClick={() => { cleanupAndLeave(false); navigate("/dashboard"); }}
              className="text-gray-500 hover:text-gray-300 text-sm text-center transition-colors"
            >
              ← Back to dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── ERROR ─────────────────────────────────────────────────────────────────────
  if (stage === "error") {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="bg-gray-800 rounded-2xl p-8 max-w-sm w-full text-center">
          <div className="w-14 h-14 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <X className="w-7 h-7 text-red-400" />
          </div>
          <h2 className="text-white text-xl font-semibold mb-2">Couldn't join meeting</h2>
          <p className="text-gray-400 text-sm mb-6">{errorMsg}</p>
          <Button onClick={() => navigate("/dashboard")} className="w-full bg-blue-600 hover:bg-blue-700 text-white">
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  // ── MEETING ROOM ──────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gray-900 flex flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between px-5 py-3 bg-gray-900 border-b border-gray-800">
        <div>
          <h1 className="text-white font-semibold text-sm">{meetingTitle}</h1>
          <button
            onClick={copyCode}
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300 transition-colors mt-0.5"
          >
            <code className="font-mono truncate max-w-[260px] text-blue-400">{joinToken}</code>
            {copied ? <CheckCircle className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
          </button>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 text-xs text-gray-400">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            Live · {peers.length + 1} participant{peers.length !== 0 ? "s" : ""}
          </span>
          <button className="text-gray-400 hover:text-white">
            <MoreVertical className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Video Grid */}
        <div className="flex-1 p-4 overflow-y-auto">
          <div className={`w-full h-full grid gap-3 ${peers.length === 0 ? "grid-cols-1 md:grid-cols-2" : peers.length < 4 ? "grid-cols-2" : "grid-cols-2 md:grid-cols-3"}`}>
            {/* Local */}
            <div className="relative bg-gray-800 rounded-2xl overflow-hidden aspect-video">
              <video ref={localVideoRef} autoPlay muted playsInline className={`w-full h-full object-cover ${!camOn ? "opacity-0" : ""}`} />
              {!camOn && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-16 h-16 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-xl">
                    {displayName[0].toUpperCase()}
                  </div>
                </div>
              )}
              <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
                <span className="text-xs text-white bg-black/50 px-2 py-0.5 rounded-full">{displayName} (You)</span>
                {!micOn && <MicOff className="w-3.5 h-3.5 text-red-400" />}
              </div>
              {isHost && (
                <div className="absolute top-3 right-3 bg-blue-600 text-white text-xs px-2 py-0.5 rounded-full">Host</div>
              )}
            </div>

            {/* Waiting slot */}
            {peers.length === 0 && (
              <div className="bg-gray-800/50 rounded-2xl aspect-video border-2 border-dashed border-gray-700 flex flex-col items-center justify-center gap-3 p-4">
                <Users className="w-8 h-8 text-gray-600" />
                <p className="text-gray-500 text-sm text-center">Waiting for others to join...</p>
                <button onClick={copyCode} className="flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300">
                  {copied ? <CheckCircle className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copied ? "Copied!" : "Copy invite code"}
                </button>
              </div>
            )}

            {peers.map((peer) => <RemoteVideo key={peer.socketId} peer={peer} />)}
          </div>
        </div>

        {/* Chat Panel */}
        {chatOpen && (
          <div className="w-80 bg-gray-800 border-l border-gray-700 flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700">
              <h3 className="text-white font-medium text-sm">In-call messages</h3>
              <button onClick={() => setChatOpen(false)} className="text-gray-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 && <p className="text-gray-500 text-xs text-center py-8">No messages yet</p>}
              {messages.map((m) => (
                <div key={m.id}>
                  <div className="flex items-baseline gap-2 mb-0.5">
                    <span className="text-xs font-medium text-blue-400 truncate max-w-[120px]">
                      {m.sender_id === "You" ? "You" : m.sender_id.slice(0, 8) + "…"}
                    </span>
                    <span className="text-xs text-gray-600">{m.time}</span>
                  </div>
                  <p className="text-gray-300 text-sm leading-relaxed">{m.content}</p>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <div className="p-3 border-t border-gray-700">
              <div className="flex gap-2">
                <Input value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sendChat()} placeholder="Send a message..." className="bg-gray-700 border-gray-600 text-white placeholder:text-gray-500 text-sm h-9" />
                <Button size="sm" onClick={sendChat} className="bg-blue-600 hover:bg-blue-700 px-2.5 h-9"><Send className="w-4 h-4" /></Button>
              </div>
            </div>
          </div>
        )}

        {/* Participants Panel */}
        {participantsOpen && (
          <div className="w-72 bg-gray-800 border-l border-gray-700 flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700">
              <h3 className="text-white font-medium text-sm">Participants ({peers.length + 1})</h3>
              <button onClick={() => setParticipantsOpen(false)} className="text-gray-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              <div className="flex items-center gap-3 p-2 rounded-lg">
                <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white text-xs font-bold">{displayName[0].toUpperCase()}</div>
                <div>
                  <p className="text-white text-sm">{displayName} (You)</p>
                  {isHost && <p className="text-xs text-blue-400">Host</p>}
                </div>
              </div>
              {peers.map((p) => (
                <div key={p.socketId} className="flex items-center gap-3 p-2 rounded-lg">
                  <div className="w-8 h-8 bg-indigo-600 rounded-full flex items-center justify-center text-white text-xs font-bold">{(p.userId[0] ?? "?").toUpperCase()}</div>
                  <p className="text-white text-sm truncate">{p.userId.slice(0, 20)}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="bg-gray-900 border-t border-gray-800 py-4 px-6">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-4">
          <div className="hidden sm:block text-sm text-gray-400 tabular-nums min-w-[60px]"><LiveClock /></div>

          <div className="flex items-center gap-3">
            <ControlBtn active={micOn} onClick={toggleMic} activeIcon={<Mic className="w-5 h-5" />} inactiveIcon={<MicOff className="w-5 h-5" />} label={micOn ? "Mute" : "Unmute"} danger={!micOn} />
            <ControlBtn active={camOn} onClick={toggleCam} activeIcon={<Video className="w-5 h-5" />} inactiveIcon={<VideoOff className="w-5 h-5" />} label={camOn ? "Stop Video" : "Start Video"} danger={!camOn} />
            <button className="flex flex-col items-center gap-1 text-gray-400 hover:text-white transition-colors">
              <div className="w-11 h-11 bg-gray-800 hover:bg-gray-700 rounded-full flex items-center justify-center transition-colors"><ScreenShare className="w-5 h-5" /></div>
              <span className="text-xs">Share</span>
            </button>
            <button onClick={handleLeave} disabled={ending} className="flex flex-col items-center gap-1">
              <div className="w-12 h-12 bg-red-600 hover:bg-red-700 rounded-full flex items-center justify-center transition-colors">
                {ending ? <Loader2 className="w-5 h-5 text-white animate-spin" /> : <PhoneOff className="w-5 h-5 text-white" />}
              </div>
              <span className="text-xs text-gray-400">{isHost ? "End" : "Leave"}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={() => { setChatOpen(!chatOpen); setParticipantsOpen(false); }} className={`flex flex-col items-center gap-1 transition-colors ${chatOpen ? "text-blue-400" : "text-gray-400 hover:text-white"}`}>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${chatOpen ? "bg-blue-600" : "bg-gray-800 hover:bg-gray-700"}`}><MessageSquare className="w-4 h-4" /></div>
              <span className="text-xs hidden sm:block">Chat</span>
            </button>
            <button onClick={() => { setParticipantsOpen(!participantsOpen); setChatOpen(false); }} className={`flex flex-col items-center gap-1 transition-colors ${participantsOpen ? "text-blue-400" : "text-gray-400 hover:text-white"}`}>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${participantsOpen ? "bg-blue-600" : "bg-gray-800 hover:bg-gray-700"}`}><Users className="w-4 h-4" /></div>
              <span className="text-xs hidden sm:block">People</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function RemoteVideo({ peer }: { peer: RemotePeer }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (videoRef.current && peer.stream) videoRef.current.srcObject = peer.stream;
  }, [peer.stream]);
  return (
    <div className="relative bg-gray-800 rounded-2xl overflow-hidden aspect-video">
      {peer.stream ? (
        <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <div className="w-14 h-14 bg-indigo-600 rounded-full flex items-center justify-center text-white font-bold text-lg mx-auto">
              {(peer.userId[0] ?? "?").toUpperCase()}
            </div>
            <p className="text-gray-400 text-xs mt-2">{peer.userId.slice(0, 16)}</p>
          </div>
        </div>
      )}
      <div className="absolute bottom-3 left-3">
        <span className="text-xs text-white bg-black/50 px-2 py-0.5 rounded-full">{peer.userId.slice(0, 8)}…</span>
      </div>
    </div>
  );
}

function ControlBtn({ active, onClick, activeIcon, inactiveIcon, label, danger }: {
  active: boolean; onClick: () => void;
  activeIcon: React.ReactNode; inactiveIcon: React.ReactNode;
  label: string; danger?: boolean;
}) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1 transition-colors">
      <div className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${danger ? "bg-red-600/20 text-red-400 hover:bg-red-600/30" : "bg-gray-800 text-white hover:bg-gray-700"}`}>
        {active ? activeIcon : inactiveIcon}
      </div>
      <span className="text-xs text-gray-400 hidden sm:block">{label}</span>
    </button>
  );
}

function LiveClock() {
  const [time, setTime] = useState(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
  useEffect(() => {
    const id = setInterval(() => setTime(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })), 1000);
    return () => clearInterval(id);
  }, []);
  return <span>{time}</span>;
}
