import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowRight, BookOpen, Code2, Compass, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { allMissions, getMissionsForWorld, worlds } from "@/lib/missions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Code Quest Academy — Learn by doing" },
      {
        name: "description",
        content:
          "Learn Python and programming through 50 real coding missions across eight worlds, with an in-browser editor and Cipher, your AI mentor.",
      },
      { property: "og:title", content: "Code Quest Academy — Learn by doing" },
      {
        property: "og:description",
        content: "Eight worlds. Fifty real coding missions. One academy built for curious minds.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EntryPage,
});

const worldAccent: Record<(typeof worlds)[number]["accent"], string> = {
  cyan: "text-primary",
  purple: "text-secondary",
  gold: "text-accent",
  red: "text-destructive",
  green: "text-success",
};

function EntryPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (session) {
        void navigate({ to: "/dashboard", replace: true });
      } else {
        setReady(true);
      }
    });

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        if (data.session) {
          void navigate({ to: "/dashboard", replace: true });
        } else {
          setReady(true);
        }
      })
      .catch(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [navigate]);

  if (!ready) return <EntryBoot />;

  return (
    <main className="min-h-screen bg-background">
      <section className="academy-hero relative isolate min-h-[min(800px,88svh)] overflow-hidden border-b border-border">
        <img
          src="/codequest-academy-world.webp"
          alt="A coder approaches a luminous academy above a blue planet"
          fetchPriority="high"
          className="absolute inset-0 size-full object-cover object-[center_55%]"
        />
        <div className="absolute inset-0 bg-background/25" aria-hidden="true" />
        <div className="relative mx-auto flex min-h-[min(800px,88svh)] max-w-7xl flex-col px-5 sm:px-8">
          <header className="flex items-center justify-between border-b border-foreground/15 py-5">
            <Link to="/" className="inline-flex items-center gap-3 text-foreground" aria-label="Code Quest Academy home">
              <span className="grid size-10 place-items-center border border-primary/60 bg-background/70 text-primary">
                <Code2 className="size-5" />
              </span>
              <span className="font-display text-sm sm:text-base">CODE QUEST ACADEMY</span>
            </Link>
            <nav className="flex items-center gap-3 sm:gap-6" aria-label="Main navigation">
              <a href="#worlds" className="hidden text-sm text-foreground/80 transition hover:text-primary sm:inline">
                Worlds
              </a>
              <Button asChild variant="ghost" className="btn-ghost-neon h-10 px-4 text-sm">
                <Link to="/auth">Sign in</Link>
              </Button>
            </nav>
          </header>

          <div className="flex flex-1 items-center py-16 sm:py-20">
            <div className="max-w-2xl">
              <div className="mb-6 inline-flex items-center gap-2 border-l-2 border-primary pl-3 text-sm text-primary">
                <Sparkles className="size-4" /> A coding academy built like an RPG
              </div>
              <h1 className="max-w-xl font-display text-5xl leading-[1.05] text-foreground sm:text-7xl">
                CODE QUEST
                <span className="mt-2 block text-primary">ACADEMY</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-foreground/85 sm:text-xl">
                Learn Python by solving real problems, clearing missions, and earning every level.
                Your next world is waiting.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button asChild variant="ghost" className="btn-hero h-12 px-6 text-sm">
                  <Link to="/auth">
                    Start your quest <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <Button asChild variant="ghost" className="btn-ghost-neon h-12 px-5 text-sm">
                  <Link to="/play/$world/$mission" params={{ world: "logic-land", mission: "awakening-sequence" }}>
                    Try a mission
                  </Link>
                </Button>
              </div>
              <div className="mt-10 flex flex-wrap gap-x-7 gap-y-3 border-t border-foreground/20 pt-5 text-sm text-foreground/75">
                <span className="inline-flex items-center gap-2"><Compass className="size-4 text-primary" />{worlds.length} worlds</span>
                <span className="inline-flex items-center gap-2"><BookOpen className="size-4 text-accent" />{allMissions.length} missions</span>
                <span className="inline-flex items-center gap-2"><Code2 className="size-4 text-secondary" />Real Python in your browser</span>
              </div>
            </div>
          </div>

          <a href="#worlds" className="mb-6 inline-flex w-fit items-center gap-2 text-xs text-foreground/70 transition hover:text-primary">
            Explore the worlds <ArrowDown className="size-4" />
          </a>
        </div>
      </section>

      <section id="worlds" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20" aria-labelledby="worlds-title">
        <div className="grid gap-8 border-b border-border pb-8 md:grid-cols-[minmax(0,1fr)_minmax(240px,380px)] md:items-end">
          <div>
            <div className="mb-3 text-sm text-primary">THE ACADEMY · {String(worlds.length).padStart(2, "0")} WORLDS</div>
            <h2 id="worlds-title" className="font-display text-3xl sm:text-4xl">Pick a world. Find your edge.</h2>
          </div>
          <p className="max-w-lg text-sm leading-relaxed text-muted-foreground">
            Move from first principles to algorithms, web development, AI, and interview practice—one hands-on mission at a time.
          </p>
        </div>

        <div className="mt-3 border-t border-border">
          {worlds.map((world) => {
            const missions = getMissionsForWorld(world.slug);
            const firstMission = missions[0];
            return (
              <div key={world.slug} className="academy-world-row grid gap-3 border-b border-border py-5 sm:grid-cols-[64px_minmax(0,1fr)_auto] sm:items-center sm:gap-6">
                <div className={`font-display text-2xl ${worldAccent[world.accent]}`}>{String(world.order).padStart(2, "0")}</div>
                <div className="min-w-0">
                  <h3 className="font-display text-xl">{world.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{world.tagline} <span className="mx-2 text-border">/</span>{missions.length} missions</p>
                </div>
                {firstMission && world.status === "available" ? (
                  <Link
                    to="/play/$world/$mission"
                    params={{ world: world.slug, mission: firstMission.slug }}
                    className="inline-flex w-fit items-center gap-2 text-sm text-foreground/80 transition hover:text-primary"
                  >
                    Explore <ArrowRight className="size-4" />
                  </Link>
                ) : (
                  <span className="text-sm text-muted-foreground">Coming soon</span>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-12 flex flex-col gap-5 border-t border-border pt-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-2xl">Your first line starts here.</h2>
            <p className="mt-2 text-sm text-muted-foreground">Create an account to keep your progress, XP, and achievements.</p>
          </div>
          <Button asChild variant="ghost" className="btn-hero h-12 px-6 text-sm">
            <Link to="/auth">Create your account <ArrowRight className="size-4" /></Link>
          </Button>
        </div>
      </section>

      <footer className="border-t border-border px-5 py-6 text-sm text-muted-foreground sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <span className="font-display text-foreground/80">CODE QUEST ACADEMY</span>
          <span>Practice makes the warrior.</span>
        </div>
      </footer>
    </main>
  );
}

function EntryBoot() {
  return (
    <div className="grid min-h-screen place-items-center bg-background">
      <div className="flex items-center gap-3 text-primary" aria-label="Checking your account">
        <Compass className="size-5 animate-pulse" />
        <span className="font-display text-sm">CODE QUEST</span>
      </div>
    </div>
  );
}