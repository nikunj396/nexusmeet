import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { meetingApi } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { getAuth } from "firebase/auth";
import { io, Socket } from "socket.io-client";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  MessageSquare,
  Users,
  Copy,
  Send,
  Loader2,
  X,
  ScreenShare,
  MoreVertical,
} from "lucide-react";

interface ChatMessage {
  id: string;
  sender: string;
  content: string;
  time: string;
}

const BACKEND_URL =
  import.meta.env.VITE_BACKEND_URL ||
  "https://qztc3d9hpg.us-east-1.awsapprunner.com";

export default function Meeting() {
  const params = useParams<{ token: string }>();
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [meetingTitle, setMeetingTitle] = useState("Meeting");
  const [meetingId, setMeetingId] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(false);

  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [participantsOpen, setParticipantsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [participants, setParticipants] = useState<string[]>([]);
  const [ending, setEnding] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const token = params.token;
  const displayName = user?.displayName || user?.email?.split("@")[0] || "Guest";

  // Parse query params
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const t = searchParams.get("title");
    const h = searchParams.get("host");
    if (t) setMeetingTitle(decodeURIComponent(t));
    if (h === "true") setIsHost(true);
  }, []);

  // Initialize media + meeting
  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      setLoading(true);
      try {
        // Get camera/mic
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          if (!cancelled) {
            localStreamRef.current = stream;
            if (localVideoRef.current) {
              localVideoRef.current.srcObject = stream;
            }
          }
        } catch {
          toast({ title: "Camera/mic access denied", description: "You'll join without video/audio.", variant: "destructive" });
        }

        // Fetch meeting info
        const { meeting } = await meetingApi.join(token);
        if (!cancelled) {
          setMeetingId(meeting.id);
          setMeetingTitle(meeting.title);
        }

        // Connect to socket
        const auth = getAuth();
        const firebaseToken = await auth.currentUser?.getIdToken();
        if (firebaseToken && !cancelled) {
          const socket = io(BACKEND_URL, {
            auth: { token: firebaseToken },
            transports: ["websocket"],
          });
          socketRef.current = socket;

          socket.on("connect", () => {
            socket.emit("join-room", { meetingId: meeting.id });
          });

          socket.on("user-joined", ({ userId }: { userId: string }) => {
            setParticipants((prev) =>
              prev.includes(userId) ? prev : [...prev, userId]
            );
          });

          socket.on("user-left", ({ userId }: { userId: string }) => {
            setParticipants((prev) => prev.filter((p) => p !== userId));
          });

          socket.on("chat-message", (msg: { sender: string; content: string }) => {
            setMessages((prev) => [
              ...prev,
              { id: Math.random().toString(), sender: msg.sender, content: msg.content, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) },
            ]);
          });
        }

        if (!cancelled) setLoading(false);
      } catch (err: any) {
        if (!cancelled) {
          setError(err.message || "Failed to join meeting");
          setLoading(false);
        }
      }
    };

    init();
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      socketRef.current?.disconnect();
    };
  }, []);

  // Scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const toggleMic = () => {
    const audioTrack = localStreamRef.current?.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      setMicOn(audioTrack.enabled);
    }
  };

  const toggleCam = () => {
    const videoTrack = localStreamRef.current?.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      setCamOn(videoTrack.enabled);
    }
  };

  const sendChat = () => {
    const msg = chatInput.trim();
    if (!msg || !socketRef.current) return;
    socketRef.current.emit("chat-message", { content: msg });
    setMessages((prev) => [
      ...prev,
      { id: Math.random().toString(), sender: "You", content: msg, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) },
    ]);
    setChatInput("");
  };

  const handleLeave = async () => {
    if (isHost && meetingId) {
      setEnding(true);
      try {
        await meetingApi.end(meetingId);
      } catch {}
      setEnding(false);
    }
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    socketRef.current?.disconnect();
    navigate("/dashboard");
  };

  const copyMeetingCode = () => {
    navigator.clipboard.writeText(token);
    toast({ title: "Meeting code copied!" });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-blue-400 animate-spin mx-auto mb-4" />
          <p className="text-gray-300 text-lg">Joining meeting...</p>
          <p className="text-gray-500 text-sm mt-1">{meetingTitle}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="bg-gray-800 rounded-2xl p-8 max-w-sm w-full text-center">
          <div className="w-14 h-14 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <X className="w-7 h-7 text-red-400" />
          </div>
          <h2 className="text-white text-xl font-semibold mb-2">Couldn't join meeting</h2>
          <p className="text-gray-400 text-sm mb-6">{error}</p>
          <Button
            onClick={() => navigate("/dashboard")}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white"
          >
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 flex flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between px-5 py-3 bg-gray-900/80 border-b border-gray-800">
        <div>
          <h1 className="text-white font-semibold text-sm">{meetingTitle}</h1>
          <button
            onClick={copyMeetingCode}
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300 transition-colors mt-0.5"
          >
            <code className="font-mono truncate max-w-[160px]">{token}</code>
            <Copy className="w-3 h-3" />
          </button>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 text-xs text-gray-400">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            Live
          </span>
          <button className="text-gray-400 hover:text-white">
            <MoreVertical className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Video Grid + Side Panel */}
      <div className="flex flex-1 overflow-hidden">
        {/* Video Area */}
        <div className="flex-1 p-4 relative">
          <div className="w-full h-full grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Local Video */}
            <div className="relative bg-gray-800 rounded-2xl overflow-hidden aspect-video">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className={`w-full h-full object-cover ${!camOn ? "opacity-0" : ""}`}
              />
              {!camOn && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-16 h-16 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-xl">
                    {displayName[0].toUpperCase()}
                  </div>
                </div>
              )}
              <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
                <span className="text-xs text-white bg-black/50 px-2 py-0.5 rounded-full">
                  {displayName} (You)
                </span>
                {!micOn && <MicOff className="w-3.5 h-3.5 text-red-400" />}
              </div>
              {isHost && (
                <div className="absolute top-3 right-3 bg-blue-600 text-white text-xs px-2 py-0.5 rounded-full">
                  Host
                </div>
              )}
            </div>

            {/* Empty participant slot */}
            {participants.length === 0 && (
              <div className="bg-gray-800/60 rounded-2xl aspect-video border-2 border-dashed border-gray-700 flex items-center justify-center">
                <div className="text-center">
                  <Users className="w-8 h-8 text-gray-600 mx-auto mb-2" />
                  <p className="text-gray-500 text-sm">Waiting for others...</p>
                  <button
                    onClick={copyMeetingCode}
                    className="mt-2 text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 mx-auto"
                  >
                    <Copy className="w-3 h-3" /> Copy invite code
                  </button>
                </div>
              </div>
            )}

            {/* Other participants (placeholder tiles) */}
            {participants.map((p) => (
              <div key={p} className="bg-gray-800 rounded-2xl aspect-video flex items-center justify-center">
                <div className="text-center">
                  <div className="w-14 h-14 bg-indigo-600 rounded-full flex items-center justify-center text-white font-bold text-lg mx-auto">
                    {p[0]?.toUpperCase() || "?"}
                  </div>
                  <p className="text-gray-400 text-xs mt-2">{p}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Chat Panel */}
        {chatOpen && (
          <div className="w-80 bg-gray-800 border-l border-gray-700 flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700">
              <h3 className="text-white font-medium text-sm">In-call messages</h3>
              <button onClick={() => setChatOpen(false)} className="text-gray-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 && (
                <p className="text-gray-500 text-xs text-center py-8">No messages yet</p>
              )}
              {messages.map((m) => (
                <div key={m.id}>
                  <div className="flex items-baseline gap-2 mb-0.5">
                    <span className="text-xs font-medium text-blue-400">{m.sender}</span>
                    <span className="text-xs text-gray-600">{m.time}</span>
                  </div>
                  <p className="text-gray-300 text-sm leading-relaxed">{m.content}</p>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <div className="p-3 border-t border-gray-700">
              <div className="flex gap-2">
                <Input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && sendChat()}
                  placeholder="Send a message..."
                  className="bg-gray-700 border-gray-600 text-white placeholder:text-gray-500 text-sm h-9"
                />
                <Button size="sm" onClick={sendChat} className="bg-blue-600 hover:bg-blue-700 px-2.5 h-9">
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Participants Panel */}
        {participantsOpen && (
          <div className="w-72 bg-gray-800 border-l border-gray-700 flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700">
              <h3 className="text-white font-medium text-sm">
                Participants ({participants.length + 1})
              </h3>
              <button onClick={() => setParticipantsOpen(false)} className="text-gray-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              <div className="flex items-center gap-3 p-2 rounded-lg">
                <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white text-xs font-bold">
                  {displayName[0].toUpperCase()}
                </div>
                <div>
                  <p className="text-white text-sm">{displayName} (You)</p>
                  {isHost && <p className="text-xs text-blue-400">Host</p>}
                </div>
              </div>
              {participants.map((p) => (
                <div key={p} className="flex items-center gap-3 p-2 rounded-lg">
                  <div className="w-8 h-8 bg-indigo-600 rounded-full flex items-center justify-center text-white text-xs font-bold">
                    {p[0]?.toUpperCase() || "?"}
                  </div>
                  <p className="text-white text-sm">{p}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="bg-gray-900/95 border-t border-gray-800 py-4 px-6">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-4">
          {/* Left - Time */}
          <div className="hidden sm:block text-sm text-gray-400 tabular-nums min-w-[60px]">
            <LiveClock />
          </div>

          {/* Center Controls */}
          <div className="flex items-center gap-3">
            <ControlButton
              active={micOn}
              onClick={toggleMic}
              activeIcon={<Mic className="w-5 h-5" />}
              inactiveIcon={<MicOff className="w-5 h-5" />}
              label={micOn ? "Mute" : "Unmute"}
              danger={!micOn}
            />
            <ControlButton
              active={camOn}
              onClick={toggleCam}
              activeIcon={<Video className="w-5 h-5" />}
              inactiveIcon={<VideoOff className="w-5 h-5" />}
              label={camOn ? "Stop Video" : "Start Video"}
              danger={!camOn}
            />
            <button className="flex flex-col items-center gap-1 text-gray-400 hover:text-white transition-colors">
              <div className="w-11 h-11 bg-gray-800 hover:bg-gray-700 rounded-full flex items-center justify-center transition-colors">
                <ScreenShare className="w-5 h-5" />
              </div>
              <span className="text-xs">Share</span>
            </button>

            {/* Leave/End */}
            <button
              onClick={handleLeave}
              disabled={ending}
              className="flex flex-col items-center gap-1"
            >
              <div className="w-12 h-12 bg-red-600 hover:bg-red-700 rounded-full flex items-center justify-center transition-colors disabled:opacity-50">
                {ending ? <Loader2 className="w-5 h-5 text-white animate-spin" /> : <PhoneOff className="w-5 h-5 text-white" />}
              </div>
              <span className="text-xs text-gray-400">{isHost ? "End" : "Leave"}</span>
            </button>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => { setChatOpen(!chatOpen); setParticipantsOpen(false); }}
              className={`flex flex-col items-center gap-1 transition-colors ${chatOpen ? "text-blue-400" : "text-gray-400 hover:text-white"}`}
            >
              <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${chatOpen ? "bg-blue-600" : "bg-gray-800 hover:bg-gray-700"}`}>
                <MessageSquare className="w-4 h-4" />
              </div>
              <span className="text-xs hidden sm:block">Chat</span>
            </button>
            <button
              onClick={() => { setParticipantsOpen(!participantsOpen); setChatOpen(false); }}
              className={`flex flex-col items-center gap-1 transition-colors ${participantsOpen ? "text-blue-400" : "text-gray-400 hover:text-white"}`}
            >
              <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${participantsOpen ? "bg-blue-600" : "bg-gray-800 hover:bg-gray-700"}`}>
                <Users className="w-4 h-4" />
              </div>
              <span className="text-xs hidden sm:block">People</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ControlButton({
  active,
  onClick,
  activeIcon,
  inactiveIcon,
  label,
  danger,
}: {
  active: boolean;
  onClick: () => void;
  activeIcon: React.ReactNode;
  inactiveIcon: React.ReactNode;
  label: string;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-1 transition-colors"
    >
      <div
        className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
          danger
            ? "bg-red-600/20 text-red-400 hover:bg-red-600/30"
            : "bg-gray-800 text-white hover:bg-gray-700"
        }`}
      >
        {active ? activeIcon : inactiveIcon}
      </div>
      <span className="text-xs text-gray-400 hidden sm:block">{label}</span>
    </button>
  );
}

function LiveClock() {
  const [time, setTime] = useState(
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  );
  useEffect(() => {
    const id = setInterval(() => {
      setTime(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    }, 1000);
    return () => clearInterval(id);
  }, []);
  return <span>{time}</span>;
}
