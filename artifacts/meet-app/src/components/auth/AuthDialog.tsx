import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { FcGoogle } from "react-icons/fc";
import { FaGithub } from "react-icons/fa";
import { Eye, EyeOff, Mail } from "lucide-react";

interface AuthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultMode?: "signin" | "signup";
  onSuccess?: () => void;
}

type Step = "choose" | "email-input" | "password" | "provider-password" | "verification-sent";
type Mode = "signin" | "signup";

const PASSWORD_REGEX = /^(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;

function getErrorMessage(code: string): string {
  switch (code) {
    case "EMAIL_EXISTS":
      return "An account with this email already exists. Please sign in.";
    case "PROVIDER_MISMATCH":
      return "Please sign in using your original sign-in method.";
    case "ACCOUNT_NOT_FOUND":
      return "Invalid email or password.";
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Invalid email or password.";
    case "auth/user-not-found":
      return "Invalid email or password.";
    case "auth/too-many-requests":
      return "Too many attempts. Please try again later.";
    case "auth/popup-closed-by-user":
      return "Sign in was cancelled.";
    case "auth/cancelled-popup-request":
      return "";
    default:
      return "Authentication failed. Please try again.";
  }
}

export function AuthDialog({ open, onOpenChange, defaultMode = "signin", onSuccess }: AuthDialogProps) {
  const [mode, setMode] = useState<Mode>(defaultMode);
  const [step, setStep] = useState<Step>("choose");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedProvider, setSelectedProvider] = useState<"google" | "github" | null>(null);

  const { signInWithGoogle, signInWithGithub, signInWithEmail, signUpWithEmail, signUpWithProvider, checkProviderForEmail } = useAuth();
  const { toast } = useToast();

  const resetState = () => {
    setStep("choose");
    setEmail("");
    setPassword("");
    setError("");
    setSelectedProvider(null);
    setShowPassword(false);
  };

  const handleOpenChange = (val: boolean) => {
    if (!val) resetState();
    onOpenChange(val);
  };

  const handleModeSwitch = () => {
    setMode(mode === "signin" ? "signup" : "signin");
    resetState();
  };

  const handleEmailContinue = async () => {
    if (!email || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    setError("");
    if (mode === "signup") {
      setStep("password");
    } else {
      const dbProvider = await checkProviderForEmail(email);
      if (dbProvider && dbProvider !== "email") {
        setError(`Please sign in using your original sign-in method (${dbProvider}).`);
        return;
      }
      setStep("password");
    }
  };

  const handleProviderClick = async (provider: "google" | "github") => {
    setError("");
    setLoading(true);
    try {
      if (mode === "signin") {
        if (provider === "google") await signInWithGoogle();
        else await signInWithGithub();
        toast({ title: "Signed in successfully!" });
        onSuccess?.();
        handleOpenChange(false);
      } else {
        setSelectedProvider(provider);
        setStep("provider-password");
      }
    } catch (err: any) {
      const msg = getErrorMessage(err.message || err.code || "");
      if (msg) setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSignIn = async () => {
    if (!password) { setError("Please enter your password."); return; }
    setError("");
    setLoading(true);
    try {
      await signInWithEmail(email, password);
      toast({ title: "Signed in successfully!" });
      onSuccess?.();
      handleOpenChange(false);
    } catch (err: any) {
      setError(getErrorMessage(err.message || err.code || ""));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSignUp = async () => {
    if (!password) { setError("Please enter a password."); return; }
    if (!PASSWORD_REGEX.test(password)) {
      setError("Password must be at least 8 characters and include at least one special character.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await signUpWithEmail(email, password);
      setStep("verification-sent");
    } catch (err: any) {
      setError(getErrorMessage(err.message || err.code || ""));
    } finally {
      setLoading(false);
    }
  };

  const handleProviderSignUp = async () => {
    if (!password) { setError("Please enter a password."); return; }
    if (!PASSWORD_REGEX.test(password)) {
      setError("Password must be at least 8 characters and include at least one special character.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await signUpWithProvider(selectedProvider!, password);
      toast({ title: "Account created!", description: "Welcome aboard!" });
      onSuccess?.();
      handleOpenChange(false);
    } catch (err: any) {
      setError(getErrorMessage(err.message || err.code || ""));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md bg-white rounded-2xl shadow-xl border border-gray-100 p-6">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-gray-900 text-center">
            {step === "verification-sent"
              ? "Check your email"
              : mode === "signin"
              ? "Sign in to Meet"
              : "Create your account"}
          </DialogTitle>
        </DialogHeader>

        <div className="mt-4 space-y-4">
          {step === "choose" && (
            <>
              <div className="space-y-3">
                <Button
                  variant="outline"
                  className="w-full flex items-center gap-3 h-11 border-gray-200 hover:bg-gray-50 text-gray-700"
                  onClick={() => handleProviderClick("google")}
                  disabled={loading}
                >
                  <FcGoogle className="w-5 h-5" />
                  {mode === "signin" ? "Continue with Google" : "Sign up with Google"}
                </Button>
                <Button
                  variant="outline"
                  className="w-full flex items-center gap-3 h-11 border-gray-200 hover:bg-gray-50 text-gray-700"
                  onClick={() => handleProviderClick("github")}
                  disabled={loading}
                >
                  <FaGithub className="w-5 h-5" />
                  {mode === "signin" ? "Continue with GitHub" : "Sign up with GitHub"}
                </Button>
              </div>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-200" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="bg-white px-3 text-gray-500">or continue with email</span>
                </div>
              </div>

              <Button
                variant="outline"
                className="w-full flex items-center gap-3 h-11 border-gray-200 hover:bg-gray-50 text-gray-700"
                onClick={() => setStep("email-input")}
                disabled={loading}
              >
                <Mail className="w-5 h-5" />
                {mode === "signin" ? "Sign in with Email" : "Sign up with Email"}
              </Button>

              {error && <p className="text-sm text-red-500 text-center">{error}</p>}

              <p className="text-center text-sm text-gray-500">
                {mode === "signin" ? "Don't have an account?" : "Already have an account?"}{" "}
                <button
                  onClick={handleModeSwitch}
                  className="text-blue-600 hover:underline font-medium"
                >
                  {mode === "signin" ? "Sign up" : "Sign in"}
                </button>
              </p>
            </>
          )}

          {step === "email-input" && (
            <>
              <div className="space-y-2">
                <Label htmlFor="email" className="text-gray-700 font-medium">Email address</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleEmailContinue()}
                  className="h-11 border-gray-200 focus:border-blue-500"
                  autoFocus
                />
              </div>
              {error && <p className="text-sm text-red-500">{error}</p>}
              <Button
                className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-medium"
                onClick={handleEmailContinue}
                disabled={loading}
              >
                Continue
              </Button>
              <Button
                variant="ghost"
                className="w-full text-gray-500 hover:text-gray-700"
                onClick={() => setStep("choose")}
              >
                ← Back
              </Button>
            </>
          )}

          {step === "password" && (
            <>
              <div className="space-y-1">
                <p className="text-sm text-gray-500">For <span className="font-medium text-gray-700">{email}</span></p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="password" className="text-gray-700 font-medium">
                  {mode === "signup" ? "Create password" : "Password"}
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder={mode === "signup" ? "Min. 8 chars + special character" : "Enter your password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && (mode === "signup" ? handleEmailSignUp() : handleEmailSignIn())}
                    className="h-11 border-gray-200 focus:border-blue-500 pr-10"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {mode === "signup" && (
                  <p className="text-xs text-gray-400">Must be at least 8 characters with one special character (!@#$%^&* etc.)</p>
                )}
              </div>
              {error && <p className="text-sm text-red-500">{error}</p>}
              <Button
                className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-medium"
                onClick={mode === "signup" ? handleEmailSignUp : handleEmailSignIn}
                disabled={loading}
              >
                {loading ? "Please wait..." : mode === "signup" ? "Create Account" : "Sign In"}
              </Button>
              <Button
                variant="ghost"
                className="w-full text-gray-500 hover:text-gray-700"
                onClick={() => setStep("email-input")}
              >
                ← Back
              </Button>
            </>
          )}

          {step === "provider-password" && (
            <>
              <div className="space-y-1">
                <p className="text-sm text-gray-500">
                  Setting up password for your{" "}
                  <span className="font-medium capitalize">{selectedProvider}</span> account
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="prov-password" className="text-gray-700 font-medium">Create password</Label>
                <div className="relative">
                  <Input
                    id="prov-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Min. 8 chars + special character"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleProviderSignUp()}
                    className="h-11 border-gray-200 focus:border-blue-500 pr-10"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-xs text-gray-400">Must be at least 8 characters with one special character (!@#$%^&* etc.)</p>
              </div>
              {error && <p className="text-sm text-red-500">{error}</p>}
              <Button
                className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-medium"
                onClick={handleProviderSignUp}
                disabled={loading}
              >
                {loading ? "Please wait..." : "Complete Sign Up"}
              </Button>
              <Button
                variant="ghost"
                className="w-full text-gray-500 hover:text-gray-700"
                onClick={() => setStep("choose")}
              >
                ← Back
              </Button>
            </>
          )}

          {step === "verification-sent" && (
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto">
                <Mail className="w-8 h-8 text-blue-600" />
              </div>
              <p className="text-gray-600">
                We sent a verification link to{" "}
                <span className="font-medium text-gray-900">{email}</span>
              </p>
              <p className="text-sm text-gray-500">
                Please check your inbox and click the link to verify your account. Once verified, you can sign in.
              </p>
              <Button
                className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-medium"
                onClick={() => {
                  resetState();
                  setMode("signin");
                }}
              >
                Go to Sign In
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
