import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, ChevronDown, Compass, Loader2, Lock, Trophy } from "lucide-react";
import { PlayerHUD } from "@/components/hud/PlayerHUD";
import { getMissionsForWorld, worlds, allMissions } from "@/lib/missions";
import { readGuest, type GuestProgress } from "@/lib/progress";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "World Map — Code Quest Academy" },
      { name: "description", content: "Choose your next coding world and continue your Code Quest missions." },
      { property: "og:title", content: "World Map — Code Quest Academy" },
      { property: "og:description", content: "Eight worlds, fifty missions, and a new challenge around every turn." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DashboardGate,
});

const accentClass = {
  cyan: "text-primary border-primary/45",
  purple: "text-secondary border-secondary/45",
  gold: "text-accent border-accent/45",
  red: "text-destructive border-destructive/45",
  green: "text-success border-success/45",
} as const;

function DashboardGate() {
  const navigate = useNavigate();
  const [userId, setUserId] = useState<string | null>(null);
  const [guest, setGuest] = useState<GuestProgress>(() => readGuest());
  const [cloudCompleted, setCloudCompleted] = useState<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (session) {
        setUserId(session.user.id);
      } else if (event === "SIGNED_OUT") {
        setUserId(null);
        void navigate({ to: "/auth", replace: true });
      }
    });

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        if (data.session) setUserId(data.session.user.id);
        else void navigate({ to: "/auth", replace: true });
      })
      .catch(() => {
        if (active) void navigate({ to: "/auth", replace: true });
      });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [navigate]);

  useEffect(() => {
    const onProgress = () => setGuest(readGuest());
    window.addEventListener("codequest:progress", onProgress);
    return () => window.removeEventListener("codequest:progress", onProgress);
  }, []);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void supabase
      .from("user_progress")
      .select("world_slug,mission_slug,completed")
      .eq("user_id", userId)
      .then(({ data }) => {
        if (!active) return;
        setCloudCompleted(new Set((data ?? []).filter((row) => row.completed).map((row) => `${row.world_slug}/${row.mission_slug}`)));
      });
    return () => {
      active = false;
    };
  }, [userId]);

  const completed = useMemo(
    () => new Set([...cloudCompleted, ...Object.keys(guest.completed)]),
    [cloudCompleted, guest.completed],
  );
  const clearedCount = allMissions.filter((mission) => completed.has(`${mission.worldSlug}/${mission.slug}`)).length;

  if (!userId) return <DashboardBoot />;

  return (
    <main className="min-h-screen">
      <PlayerHUD />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-7 sm:py-12">
        <section className="dashboard-intro grid gap-8 border-b border-border pb-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 text-sm text-primary">
              <Compass className="size-4" /> FLIGHT PLAN / {String(worlds.length).padStart(2, "0")} WORLDS
            </div>
            <h1 className="max-w-3xl font-display text-4xl leading-tight sm:text-5xl">Choose your next world.</h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Every world is a new way to think. Pick a mission, write real code, and build momentum one solution at a time.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:min-w-[280px]">
            <div className="border-l-2 border-primary pl-3">
              <div className="font-display text-2xl">{clearedCount}<span className="text-muted-foreground">/{allMissions.length}</span></div>
              <div className="text-xs text-muted-foreground">missions cleared</div>
            </div>
            <div className="border-l-2 border-accent pl-3">
              <div className="inline-flex items-center gap-2 font-display text-2xl"><Trophy className="size-5 text-accent" />{worlds.length}</div>
              <div className="text-xs text-muted-foreground">worlds to explore</div>
            </div>
          </div>
        </section>

        <section className="mt-8" aria-label="Available learning worlds">
          <div className="mb-3 grid grid-cols-[52px_minmax(0,1fr)] gap-4 border-b border-border pb-3 text-xs text-muted-foreground sm:grid-cols-[72px_minmax(0,1fr)_170px]">
            <span>WORLD</span>
            <span>MISSION ROUTE</span>
            <span className="hidden sm:block">PROGRESS</span>
          </div>
          <div className="world-route">
            {worlds.map((world) => {
              const missions = getMissionsForWorld(world.slug);
              const cleared = missions.filter((mission) => completed.has(`${world.slug}/${mission.slug}`)).length;
              const nextMission = missions.find((mission) => !completed.has(`${world.slug}/${mission.slug}`)) ?? missions[0];
              const available = world.status === "available" && missions.length > 0;
              const tone = accentClass[world.accent];

              return (
                <article key={world.slug} className="world-node">
                  <div className={`world-node-index ${tone.split(" ")[0]}`}>{String(world.order).padStart(2, "0")}</div>
                  <div className="min-w-0 py-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <h2 className="font-display text-xl sm:text-2xl">{world.name}</h2>
                          {!available && <Lock className="size-4 text-muted-foreground" />}
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{world.tagline}</p>
                      </div>
                      {available && nextMission ? (
                        <Link
                          to="/play/$world/$mission"
                          params={{ world: world.slug, mission: nextMission.slug }}
                          className="inline-flex shrink-0 items-center gap-2 text-sm text-foreground/85 transition hover:text-primary"
                        >
                          {cleared === 0 ? "Enter world" : cleared === missions.length ? "Replay" : "Continue"}
                          <ArrowRight className="size-4" />
                        </Link>
                      ) : (
                        <span className="text-sm text-muted-foreground">Coming next</span>
                      )}
                    </div>

                    {available && (
                      <>
                        <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_170px] sm:items-center">
                          <p className="text-sm leading-relaxed text-foreground/75">{world.description}</p>
                          <div>
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                              <span>{cleared} / {missions.length}</span>
                              <span>missions</span>
                            </div>
                            <div className="mt-2 h-1.5 overflow-hidden bg-surface-2" role="progressbar" aria-label={`${world.name} progress`} aria-valuenow={cleared} aria-valuemin={0} aria-valuemax={missions.length}>
                              <div className="h-full bg-primary transition-[width] duration-500" style={{ width: `${(cleared / missions.length) * 100}%` }} />
                            </div>
                          </div>
                        </div>
                        <details className="mt-4 border-t border-border/70 pt-3">
                          <summary className="flex w-fit cursor-pointer list-none items-center gap-2 text-xs text-muted-foreground transition hover:text-primary">
                            All {missions.length} missions <ChevronDown className="size-3.5" />
                          </summary>
                          <div className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
                            {missions.map((mission, index) => {
                              const done = completed.has(`${world.slug}/${mission.slug}`);
                              return (
                                <Link
                                  key={mission.slug}
                                  to="/play/$world/$mission"
                                  params={{ world: world.slug, mission: mission.slug }}
                                  className="flex min-w-0 items-center gap-2 border-b border-border/60 px-1 py-2 text-sm transition hover:text-primary"
                                >
                                  {done ? <Check className="size-3.5 shrink-0 text-accent" /> : <span className="w-3.5 shrink-0 text-right font-mono text-xs text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>}
                                  <span className="truncate">{mission.title}</span>
                                </Link>
                              );
                            })}
                          </div>
                        </details>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}

function DashboardBoot() {
  return (
    <div className="grid min-h-screen place-items-center bg-background">
      <Loader2 className="size-6 animate-spin text-primary" aria-label="Loading your world map" />
    </div>
  );
}