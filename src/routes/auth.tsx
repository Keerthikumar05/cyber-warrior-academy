import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Lock, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { syncGuestToCloud } from "@/lib/progress";
import { toast } from "sonner";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign In or Join — Code Quest Academy" },
      { name: "description", content: "Sign in or create a Code Quest Academy account to save your coding progress." },
      { property: "og:title", content: "Sign In or Join — Code Quest Academy" },
      { property: "og:description", content: "Save your missions, XP, levels, and achievements across every world." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (active && data.session) void navigate({ to: "/dashboard", replace: true });
      } catch {
        if (active) setNotice("Sign-in is temporarily unavailable. Please try again shortly.");
      } finally {
        if (active) setChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [navigate]);

  async function handleEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/`,
            data: { username: username || email.split("@")[0] },
          },
        });
        if (error) throw error;
        if (!data.session) {
          setNotice("Your account is ready. Verify your email, then sign in to continue.");
          setMode("signin");
          toast.success("Check your inbox to verify your account.");
          return;
        }
        await syncGuestToCloud();
        toast.success("Account created. Welcome to the academy.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await syncGuestToCloud();
        toast.success("Welcome back.");
      }
      void navigate({ to: "/dashboard", replace: true });
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Could not complete sign-in.");
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setBusy(true);
    setNotice(null);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        toast.error(result.error.message ?? "Google sign-in failed.");
      } else if (!result.redirected) {
        const { data } = await supabase.auth.getSession();
        if (data.session) {
          await syncGuestToCloud();
          void navigate({ to: "/dashboard", replace: true });
        }
      }
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Google sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  if (checking) {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <Sparkles className="size-6 animate-pulse text-primary" aria-label="Checking your account" />
      </div>
    );
  }

  return (
    <main className="relative grid min-h-screen overflow-hidden bg-background lg:grid-cols-[minmax(0,1fr)_minmax(390px,520px)]">
      <div className="absolute inset-0 lg:relative lg:inset-auto lg:min-h-screen">
        <img
          src="/codequest-academy-world.webp"
          alt="A coder stands before the academy among distant worlds"
          className="size-full object-cover opacity-30 lg:absolute lg:inset-0 lg:opacity-70"
        />
        <div className="absolute inset-0 bg-background/70 lg:bg-background/35" aria-hidden="true" />
        <div className="relative mx-auto flex min-h-[42vh] max-w-3xl flex-col justify-between px-5 py-7 sm:px-8 lg:min-h-screen lg:px-12 lg:py-10">
          <Link to="/" className="inline-flex w-fit items-center gap-3 text-foreground">
            <span className="grid size-10 place-items-center border border-primary/60 bg-background/70 text-primary"><CodeQuestMark /></span>
            <span className="font-display text-sm">CODE QUEST ACADEMY</span>
          </Link>
          <div className="max-w-xl pb-8 lg:pb-16">
            <div className="mb-4 text-sm text-primary">YOUR JOURNEY CONTINUES</div>
            <h1 className="font-display text-3xl leading-tight sm:text-5xl">Build skill. Earn your next level.</h1>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-foreground/80 sm:text-base">
              Your missions, code, and achievements stay with your account—ready whenever you are.
            </p>
          </div>
        </div>
      </div>

      <section className="relative flex min-h-[58vh] items-center justify-center border-t border-border bg-background px-4 py-10 sm:px-8 lg:min-h-screen lg:border-l lg:border-t-0">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-7 inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-primary">
            <ArrowLeft className="size-4" /> Academy home
          </Link>
          <div className="panel p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <span className="grid size-11 shrink-0 place-items-center border border-primary/50 bg-primary/10 text-primary">
                <ShieldCheck className="size-5" />
              </span>
              <div>
                <div className="text-xs text-primary">PLAYER ACCESS</div>
                <h2 className="mt-1 font-display text-2xl">{mode === "signup" ? "Join the academy" : "Welcome back"}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{mode === "signup" ? "Create an account to keep your progress." : "Sign in to pick up where you left off."}</p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 border border-border p-1" role="group" aria-label="Choose sign-in or sign-up">
              <Button type="button" variant={mode === "signin" ? "secondary" : "ghost"} aria-pressed={mode === "signin"} onClick={() => { setMode("signin"); setNotice(null); }} className="h-9">Sign in</Button>
              <Button type="button" variant={mode === "signup" ? "secondary" : "ghost"} aria-pressed={mode === "signup"} onClick={() => { setMode("signup"); setNotice(null); }} className="h-9">Create account</Button>
            </div>

            <Button type="button" variant="outline" disabled={busy} onClick={handleGoogle} className="mt-5 h-11 w-full justify-center gap-3 border-border bg-surface-2 hover:border-primary/60">
              <GoogleMark /> Continue with Google
            </Button>

            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" /> OR EMAIL <span className="h-px flex-1 bg-border" />
            </div>

            <form className="space-y-4" onSubmit={handleEmail}>
              {mode === "signup" && (
                <label className="block">
                  <span className="text-xs text-muted-foreground">Warrior name</span>
                  <input
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    autoComplete="nickname"
                    placeholder="Choose a name"
                    className="mt-2 h-11 w-full border border-input bg-input px-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-1 focus:ring-primary/50"
                  />
                </label>
              )}
              <label className="block">
                <span className="text-xs text-muted-foreground">Email</span>
                <span className="relative mt-2 block">
                  <Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="h-11 w-full border border-input bg-input pl-10 pr-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-1 focus:ring-primary/50"
                  />
                </span>
              </label>
              <label className="block">
                <span className="text-xs text-muted-foreground">Password</span>
                <span className="relative mt-2 block">
                  <Lock className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="h-11 w-full border border-input bg-input pl-10 pr-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-1 focus:ring-primary/50"
                  />
                </span>
              </label>
              {notice && <p role="status" className="border-l-2 border-accent pl-3 text-sm text-foreground/85">{notice}</p>}
              <Button type="submit" variant="ghost" disabled={busy} className="btn-hero h-11 w-full justify-center">
                {busy ? "Connecting…" : mode === "signup" ? "Create account" : "Sign in"}
                {!busy && <ArrowRight className="size-4" />}
              </Button>
            </form>

            <p className="mt-5 text-center text-xs text-muted-foreground">
              {mode === "signup" ? "Already have an account?" : "New to the academy?"}{" "}
              <button type="button" onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setNotice(null); }} className="text-primary transition hover:text-primary-glow">
                {mode === "signup" ? "Sign in" : "Create one"}
              </button>
            </p>
          </div>
          <p className="mt-5 text-center text-xs text-muted-foreground">Your saved progress is tied to your account.</p>
        </div>
      </section>
    </main>
  );
}

function CodeQuestMark() {
  return <Sparkles className="size-5" />;
}

function GoogleMark() {
  return (
    <svg className="size-4 text-foreground" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12.48 10.92v3.28h7.84c-.24 1.84-.85 3.18-1.73 4.1-1.05 1.05-2.69 2.2-5.42 2.2-4.16 0-7.42-3.37-7.42-7.51s3.26-7.51 7.42-7.51c2.27 0 3.91.91 5.13 2.05l2.32-2.32C18.42 1.85 15.92.6 12.48.6 6.06.6.86 5.84.86 12.27s5.2 11.67 11.62 11.67c3.43 0 6.02-1.13 8.02-3.21 2.06-2.06 2.7-4.95 2.7-7.28 0-.72-.05-1.39-.16-1.93H12.48z" />
    </svg>
  );
}