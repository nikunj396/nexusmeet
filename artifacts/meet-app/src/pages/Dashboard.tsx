import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { meetingApi, Meeting } from "@/lib/api";
import { ensureBackendToken, detectAuthProvider, clearStoredToken } from "@/lib/token";
import { useToast } from "@/hooks/use-toast";
import {
  Video,
  Plus,
  LogIn,
  LogOut,
  User,
  Copy,
  Clock,
  Users,
  Settings,
  ChevronRight,
  Loader2,
  CheckCircle,
  Shield,
} from "lucide-react";

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [meetingTitle, setMeetingTitle] = useState("");
  const [maxParticipants, setMaxParticipants] = useState(100);
  const [joinToken, setJoinToken] = useState("");
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [createdMeeting, setCreatedMeeting] = useState<Meeting | null>(null);
  const [tokenReady, setTokenReady] = useState(false);

  const displayName = user?.displayName || user?.email?.split("@")[0] || "User";
  const initials = displayName
    .split(" ")
    .map((n: string) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleLogout = async () => {
    clearStoredToken();
    await logout();
    navigate("/");
  };

  async function prepareToken(): Promise<boolean> {
    if (!user) return false;
    try {
      const authProvider = detectAuthProvider(user.providerData);
      await ensureBackendToken(user.uid, user.email ?? "", authProvider);
      setTokenReady(true);
      return true;
    } catch (err: any) {
      toast({ title: "Auth error", description: err.message, variant: "destructive" });
      return false;
    }
  }

  const handleOpenCreate = async () => {
    const ok = await prepareToken();
    if (ok) setCreateOpen(true);
  };

  const handleOpenJoin = async () => {
    const ok = await prepareToken();
    if (ok) setJoinOpen(true);
  };

  const handleCreateMeeting = async () => {
    if (!meetingTitle.trim()) {
      toast({ title: "Please enter a meeting title", variant: "destructive" });
      return;
    }
    setCreating(true);
    try {
      const meeting = await meetingApi.create({
        title: meetingTitle.trim(),
        type: "instant",
        start_time: new Date().toISOString(),
        max_participants: maxParticipants,
      });
      setCreatedMeeting(meeting);
      toast({ title: "Meeting created!", description: `"${meeting.title}" is ready.` });
    } catch (err: any) {
      toast({ title: "Failed to create meeting", description: err.message, variant: "destructive" });
    } finally {
      setCreating(false);
    }
  };

  const handleJoinMeeting = async () => {
    const token = joinToken.trim();
    if (!token) {
      toast({ title: "Please enter a meeting code", variant: "destructive" });
      return;
    }
    setJoining(true);
    try {
      setJoinOpen(false);
      navigate(`/meeting/${token}`);
    } catch (err: any) {
      toast({ title: "Failed to join meeting", description: err.message, variant: "destructive" });
      setJoining(false);
    }
  };

  const copyToken = (token: string) => {
    navigator.clipboard.writeText(token);
    toast({ title: "Meeting code copied!" });
  };

  const startCreatedMeeting = () => {
    if (!createdMeeting) return;
    navigate(
      `/meeting/${createdMeeting.join_token}?title=${encodeURIComponent(createdMeeting.title)}&host=true&meetingId=${createdMeeting.id}`
    );
  };

  const resetCreateDialog = () => {
    setCreateOpen(false);
    setCreatedMeeting(null);
    setMeetingTitle("");
    setMaxParticipants(100);
  };

  const handleInlineJoin = async () => {
    const ok = await prepareToken();
    if (!ok) return;
    await handleJoinMeeting();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <Video className="w-4 h-4 text-white" />
            </div>
            <span className="text-xl font-bold text-gray-900">Meet</span>
          </div>

          <div className="flex items-center gap-3">
            {tokenReady && (
              <span className="flex items-center gap-1 text-xs text-green-600 bg-green-50 px-2 py-1 rounded-full">
                <Shield className="w-3 h-3" /> Authenticated
              </span>
            )}
            <button className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors">
              <Settings className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2.5 pl-3 border-l border-gray-200">
              <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-sm font-semibold overflow-hidden">
                {user?.photoURL ? (
                  <img src={user.photoURL} alt="avatar" className="w-8 h-8 object-cover" />
                ) : (
                  initials
                )}
              </div>
              <div className="hidden sm:block text-right">
                <p className="text-sm font-medium text-gray-900 leading-none">{displayName}</p>
                <p className="text-xs text-gray-400 mt-0.5">{user?.email}</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                className="text-gray-400 hover:text-red-500 hover:bg-red-50 ml-1 px-2"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-7xl mx-auto px-6 py-10">
        <div className="mb-10">
          <h1 className="text-3xl font-bold text-gray-900">
            Good {getGreeting()}, {displayName.split(" ")[0]} 👋
          </h1>
          <p className="text-gray-500 mt-1">Start a meeting or join one with a code.</p>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-12">
          {/* New Meeting */}
          <button
            onClick={handleOpenCreate}
            className="group relative bg-blue-600 hover:bg-blue-700 text-white rounded-2xl p-6 text-left transition-all hover:scale-[1.02] hover:shadow-lg hover:shadow-blue-200"
          >
            <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mb-4 group-hover:bg-white/30 transition-colors">
              <Plus className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-semibold mb-1">New Meeting</h3>
            <p className="text-blue-100 text-sm">Start an instant meeting</p>
            <ChevronRight className="absolute right-5 top-1/2 -translate-y-1/2 w-5 h-5 opacity-0 group-hover:opacity-100 transition-opacity" />
          </button>

          {/* Join Meeting */}
          <button
            onClick={handleOpenJoin}
            className="group relative bg-white hover:bg-gray-50 border border-gray-200 hover:border-blue-200 text-gray-800 rounded-2xl p-6 text-left transition-all hover:scale-[1.02] hover:shadow-md"
          >
            <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center mb-4 group-hover:bg-blue-100 transition-colors">
              <LogIn className="w-6 h-6 text-blue-600" />
            </div>
            <h3 className="text-lg font-semibold mb-1 text-gray-900">Join Meeting</h3>
            <p className="text-gray-400 text-sm">Enter a meeting code</p>
            <ChevronRight className="absolute right-5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-300 opacity-0 group-hover:opacity-100 transition-opacity" />
          </button>

          {/* Schedule (coming soon) */}
          <div className="group relative bg-white border border-gray-200 text-gray-800 rounded-2xl p-6 text-left opacity-60 cursor-not-allowed">
            <div className="w-12 h-12 bg-purple-50 rounded-xl flex items-center justify-center mb-4">
              <Clock className="w-6 h-6 text-purple-600" />
            </div>
            <h3 className="text-lg font-semibold mb-1 text-gray-900">Schedule</h3>
            <p className="text-gray-400 text-sm">Coming soon</p>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
          {[
            { label: "Total Meetings", value: "—", icon: <Video className="w-5 h-5 text-blue-500" />, bg: "bg-blue-50" },
            { label: "Participants", value: "—", icon: <Users className="w-5 h-5 text-green-500" />, bg: "bg-green-50" },
            { label: "Hours", value: "—", icon: <Clock className="w-5 h-5 text-purple-500" />, bg: "bg-purple-50" },
            { label: "Account", value: user?.email ? "Active" : "—", icon: <User className="w-5 h-5 text-orange-500" />, bg: "bg-orange-50" },
          ].map((s) => (
            <div key={s.label} className="bg-white border border-gray-100 rounded-xl p-5 flex items-center gap-4">
              <div className={`w-10 h-10 ${s.bg} rounded-lg flex items-center justify-center flex-shrink-0`}>
                {s.icon}
              </div>
              <div>
                <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">{s.label}</p>
                <p className="text-xl font-bold text-gray-900 mt-0.5">{s.value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Inline Quick Join */}
        <div className="bg-white border border-gray-100 rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Join with a Code</h2>
          <div className="flex gap-3 max-w-md">
            <Input
              placeholder="Paste meeting code (UUID)..."
              value={joinToken}
              onChange={(e) => setJoinToken(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleInlineJoin()}
              className="h-11 border-gray-200 font-mono text-sm"
            />
            <Button
              onClick={handleInlineJoin}
              disabled={joining}
              className="h-11 bg-blue-600 hover:bg-blue-700 text-white px-5 whitespace-nowrap"
            >
              {joining ? <Loader2 className="w-4 h-4 animate-spin" /> : "Join"}
            </Button>
          </div>
          <p className="text-xs text-gray-400 mt-2">The host will share the meeting code with you.</p>
        </div>
      </main>

      {/* Create Meeting Dialog */}
      <Dialog open={createOpen} onOpenChange={(v) => { if (!v) resetCreateDialog(); else setCreateOpen(true); }}>
        <DialogContent className="sm:max-w-md bg-white rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-gray-900">
              {createdMeeting ? "Meeting Ready!" : "New Meeting"}
            </DialogTitle>
          </DialogHeader>

          {!createdMeeting ? (
            <>
              <div className="space-y-4 py-2">
                <div className="space-y-2">
                  <Label className="text-gray-700 font-medium">Meeting Title</Label>
                  <Input
                    placeholder="e.g. Team Standup, Product Review..."
                    value={meetingTitle}
                    onChange={(e) => setMeetingTitle(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleCreateMeeting()}
                    className="h-11 border-gray-200"
                    autoFocus
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-gray-700 font-medium">Max Participants</Label>
                  <Input
                    type="number"
                    min={2}
                    max={500}
                    value={maxParticipants}
                    onChange={(e) => setMaxParticipants(Number(e.target.value))}
                    className="h-11 border-gray-200 w-32"
                  />
                </div>
              </div>
              <DialogFooter className="gap-2">
                <Button variant="ghost" onClick={resetCreateDialog}>Cancel</Button>
                <Button
                  onClick={handleCreateMeeting}
                  disabled={creating}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {creating ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Creating...</> : "Create Meeting"}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <div className="space-y-5 py-2">
              <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-100 rounded-xl">
                <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-green-900">{createdMeeting.title}</p>
                  <p className="text-xs text-green-700 mt-0.5">Meeting created successfully</p>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-gray-500 text-xs font-medium uppercase tracking-wider">
                  Meeting Code — share this with participants
                </Label>
                <div className="flex items-center gap-2 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                  <code className="flex-1 text-sm font-mono text-gray-700 break-all">{createdMeeting.join_token}</code>
                  <button
                    onClick={() => copyToken(createdMeeting.join_token)}
                    className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={resetCreateDialog}>
                  Done
                </Button>
                <Button
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                  onClick={startCreatedMeeting}
                >
                  <Video className="w-4 h-4 mr-2" />
                  Start Meeting
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Join Meeting Dialog */}
      <Dialog open={joinOpen} onOpenChange={setJoinOpen}>
        <DialogContent className="sm:max-w-md bg-white rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-gray-900">Join a Meeting</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label className="text-gray-700 font-medium">Meeting Code</Label>
              <Input
                placeholder="Paste the meeting code here..."
                value={joinToken}
                onChange={(e) => setJoinToken(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleJoinMeeting()}
                className="h-11 border-gray-200 font-mono text-sm"
                autoFocus
              />
              <p className="text-xs text-gray-400">Ask the host for the meeting code.</p>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setJoinOpen(false)}>Cancel</Button>
            <Button
              onClick={handleJoinMeeting}
              disabled={joining}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {joining ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Joining...</> : "Join Meeting"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}
