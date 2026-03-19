import { useState } from "react";
import { Button } from "@/components/ui/button";
import { AuthDialog } from "@/components/auth/AuthDialog";
import { useAuth } from "@/contexts/AuthContext";
import { Video, Users, Shield, Zap, Globe, ChevronRight, LogOut, User } from "lucide-react";
import { useLocation } from "wouter";

export default function Home() {
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const { user, logout } = useAuth();
  const [, navigate] = useLocation();

  const openSignIn = () => {
    setAuthMode("signin");
    setAuthOpen(true);
  };

  const openSignUp = () => {
    setAuthMode("signup");
    setAuthOpen(true);
  };

  const handleLogout = async () => {
    await logout();
  };

  const displayName = user?.email?.split("@")[0] || "User";

  return (
    <div className="min-h-screen bg-white font-sans">
      {/* Nav */}
      <nav className="sticky top-0 z-50 bg-white/90 backdrop-blur border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <Video className="w-4 h-4 text-white" />
            </div>
            <span className="text-xl font-bold text-gray-900">Meet</span>
          </div>

          <div className="hidden md:flex items-center gap-8 text-sm text-gray-600">
            <a href="#features" className="hover:text-gray-900 transition-colors">Features</a>
            <a href="#pricing" className="hover:text-gray-900 transition-colors">Pricing</a>
            <a href="#security" className="hover:text-gray-900 transition-colors">Security</a>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <div className="flex items-center gap-2 text-sm text-gray-700">
                  <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                    <User className="w-4 h-4 text-blue-600" />
                  </div>
                  <span className="hidden sm:block font-medium truncate max-w-[140px]">{displayName}</span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate("/dashboard")}
                  className="text-gray-700 hover:text-gray-900"
                >
                  Dashboard
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLogout}
                  className="text-gray-600 hover:text-red-600 hover:bg-red-50 gap-1"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:block">Sign out</span>
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={openSignIn}
                  className="text-gray-700 hover:text-gray-900"
                >
                  Sign in
                </Button>
                <Button
                  size="sm"
                  onClick={openSignUp}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-5"
                >
                  Sign up free
                </Button>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-blue-50 to-white pt-20 pb-28">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[600px] bg-blue-400/10 rounded-full blur-3xl" />
        </div>
        <div className="relative max-w-4xl mx-auto px-6 text-center">
          <div className="inline-flex items-center gap-2 bg-blue-50 border border-blue-100 text-blue-700 text-sm font-medium px-4 py-1.5 rounded-full mb-6">
            <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
            Now with HD video &amp; AI noise cancellation
          </div>

          <h1 className="text-5xl sm:text-6xl font-extrabold text-gray-900 leading-tight tracking-tight">
            Video meetings for{" "}
            <span className="text-blue-600">everyone</span>
          </h1>

          <p className="mt-6 text-xl text-gray-500 leading-relaxed max-w-2xl mx-auto">
            Connect with your team, clients, or friends anywhere in the world — HD video, crystal-clear audio, and real-time collaboration built in.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            {user ? (
              <Button
                size="lg"
                className="bg-blue-600 hover:bg-blue-700 text-white text-base font-semibold px-10 h-14 rounded-xl shadow-lg shadow-blue-200 transition-all hover:scale-105"
                onClick={() => navigate("/dashboard")}
              >
                <Video className="w-5 h-5 mr-2" />
                Go to Dashboard
              </Button>
            ) : (
              <>
                <Button
                  size="lg"
                  className="bg-blue-600 hover:bg-blue-700 text-white text-base font-semibold px-10 h-14 rounded-xl shadow-lg shadow-blue-200 transition-all hover:scale-105"
                  onClick={openSignUp}
                >
                  <Video className="w-5 h-5 mr-2" />
                  Start Now — It's Free
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="border-gray-200 text-gray-700 hover:bg-gray-50 h-14 px-8 rounded-xl text-base font-medium"
                  onClick={openSignIn}
                >
                  Sign In
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </>
            )}
          </div>

          <p className="mt-4 text-sm text-gray-400">No credit card required. Free forever for individuals.</p>
        </div>

        {/* Mock video UI */}
        <div className="relative max-w-4xl mx-auto mt-16 px-6">
          <div className="bg-gray-900 rounded-2xl overflow-hidden shadow-2xl border border-gray-800">
            <div className="flex items-center gap-2 px-4 py-3 bg-gray-800 border-b border-gray-700">
              <div className="w-3 h-3 rounded-full bg-red-500" />
              <div className="w-3 h-3 rounded-full bg-yellow-500" />
              <div className="w-3 h-3 rounded-full bg-green-500" />
              <span className="ml-3 text-xs text-gray-400 font-medium">Team Standup — 8 participants</span>
            </div>
            <div className="grid grid-cols-4 gap-1 p-3 bg-gray-900 h-52">
              {["Alex", "Sam", "Jordan", "Taylor"].map((name, i) => (
                <div
                  key={name}
                  className="relative rounded-lg overflow-hidden bg-gradient-to-br"
                  style={{ background: ["#1e3a5f", "#1a4a2e", "#3d1f5c", "#4a2a0e"][i] }}
                >
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-white font-bold">
                      {name[0]}
                    </div>
                    <span className="mt-1 text-xs text-white/70">{name}</span>
                  </div>
                  <div className="absolute bottom-2 left-2 flex gap-1">
                    <div className="w-4 h-4 bg-black/40 rounded flex items-center justify-center">
                      <div className="w-1.5 h-1.5 bg-green-400 rounded-full" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-center gap-4 py-4 bg-gray-800 border-t border-gray-700">
              {["Mute", "Stop Video", "Share", "Chat"].map((label) => (
                <button key={label} className="text-xs text-gray-400 flex flex-col items-center gap-1 hover:text-white transition-colors">
                  <div className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center" />
                  {label}
                </button>
              ))}
              <button className="text-xs text-white flex flex-col items-center gap-1">
                <div className="w-8 h-8 rounded-full bg-red-600 flex items-center justify-center" />
                End
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900">Everything you need to connect</h2>
            <p className="mt-4 text-lg text-gray-500">Powerful features designed for seamless collaboration</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[
              {
                icon: <Video className="w-6 h-6 text-blue-600" />,
                title: "HD Video Conferencing",
                desc: "Crystal-clear 1080p video calls with up to 500 participants and automatic quality adjustment.",
                bg: "bg-blue-50",
              },
              {
                icon: <Shield className="w-6 h-6 text-green-600" />,
                title: "Enterprise Security",
                desc: "End-to-end encryption, waiting rooms, and advanced admin controls to keep meetings safe.",
                bg: "bg-green-50",
              },
              {
                icon: <Zap className="w-6 h-6 text-yellow-600" />,
                title: "AI-Powered Features",
                desc: "Smart noise cancellation, auto-transcription, and real-time translation in 50+ languages.",
                bg: "bg-yellow-50",
              },
              {
                icon: <Users className="w-6 h-6 text-purple-600" />,
                title: "Team Collaboration",
                desc: "Breakout rooms, collaborative whiteboards, polls, and Q&A for engaging meetings.",
                bg: "bg-purple-50",
              },
              {
                icon: <Globe className="w-6 h-6 text-red-600" />,
                title: "Works Everywhere",
                desc: "Browser-based with native apps for iOS, Android, Mac, and Windows — no installs required.",
                bg: "bg-red-50",
              },
              {
                icon: <Video className="w-6 h-6 text-indigo-600" />,
                title: "Meeting Recording",
                desc: "Record and share meetings with auto-generated transcripts and highlights.",
                bg: "bg-indigo-50",
              },
            ].map((f) => (
              <div
                key={f.title}
                className="p-6 rounded-2xl border border-gray-100 hover:border-gray-200 hover:shadow-md transition-all group"
              >
                <div className={`w-12 h-12 ${f.bg} rounded-xl flex items-center justify-center mb-4`}>
                  {f.icon}
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">{f.title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="py-16 bg-blue-600">
        <div className="max-w-4xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {[
              { stat: "10M+", label: "Active users" },
              { stat: "99.9%", label: "Uptime SLA" },
              { stat: "180+", label: "Countries" },
              { stat: "4.9★", label: "App store rating" },
            ].map((s) => (
              <div key={s.label}>
                <div className="text-4xl font-extrabold text-white">{s.stat}</div>
                <div className="text-blue-200 text-sm mt-1">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 bg-white" id="pricing">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <h2 className="text-4xl font-bold text-gray-900 mb-4">Ready to get started?</h2>
          <p className="text-lg text-gray-500 mb-10">
            Join millions of teams who use Meet every day. Start for free — no credit card needed.
          </p>
          {!user && (
            <Button
              size="lg"
              className="bg-blue-600 hover:bg-blue-700 text-white text-base font-semibold px-12 h-14 rounded-xl shadow-lg shadow-blue-200 transition-all hover:scale-105"
              onClick={openSignUp}
            >
              Start Now for Free
            </Button>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-100 py-10 bg-gray-50">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-blue-600 rounded flex items-center justify-center">
              <Video className="w-3 h-3 text-white" />
            </div>
            <span className="text-sm font-semibold text-gray-700">Meet</span>
          </div>
          <p className="text-sm text-gray-400">© 2026 Meet. All rights reserved.</p>
          <div className="flex gap-6 text-sm text-gray-400">
            <a href="#" className="hover:text-gray-600">Privacy</a>
            <a href="#" className="hover:text-gray-600">Terms</a>
            <a href="#" id="security" className="hover:text-gray-600">Security</a>
          </div>
        </div>
      </footer>

      <AuthDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
        defaultMode={authMode}
        onSuccess={() => navigate("/dashboard")}
      />
    </div>
  );
}
