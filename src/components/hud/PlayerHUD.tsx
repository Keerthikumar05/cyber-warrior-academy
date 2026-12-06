import { useEffect, useState } from "react";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import {
  Coins,
  LogOut,
  MessageSquare,
  Sparkles,
  Star,
  Swords,
  Target,
  Trophy,
  User as UserIcon,
  Users,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { levelFromXp, readGuest, type GuestProgress } from "@/lib/progress";

interface ProfileSnap {
  xp: number;
  level: number;
  coins: number;
  username: string | null;
}

const navigation = [
  { to: "/quests", label: "Daily quests", short: "Quests", Icon: Target },
  { to: "/battle", label: "Code battle", short: "Battle", Icon: Swords },
  { to: "/leaderboard", label: "Leaderboard", short: "Ranks", Icon: Trophy },
  { to: "/guilds", label: "Guilds", short: "Guilds", Icon: Users },
  { to: "/forum", label: "Forum", short: "Forum", Icon: MessageSquare },
] as const;

export function PlayerHUD() {
  const router = useRouter();
  const navigate = useNavigate();
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<ProfileSnap | null>(null);
  const [guest, setGuest] = useState<GuestProgress>(() => readGuest());
  const [questsDoneToday, setQuestsDoneToday] = useState(0);

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    void (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (active) setUserId(data.session?.user.id ?? null);
        const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
          if (active) setUserId(session?.user.id ?? null);
        });
        unsubscribe = () => subscription.subscription.unsubscribe();
      } catch {
        if (active) setUserId(null);
      }
    })();
    const onProgress = () => setGuest(readGuest());
    window.addEventListener("codequest:progress", onProgress);
    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener("codequest:progress", onProgress);
    };
  }, []);

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setQuestsDoneToday(0);
      return;
    }
    let active = true;
    const today = new Date().toISOString().slice(0, 10);
    void (async () => {
      try {
        const [{ data: player }, { data: questProgress }] = await Promise.all([
          supabase.from("profiles").select("xp,level,coins,username").eq("id", userId).maybeSingle(),
          supabase.from("user_quest_progress").select("completed").eq("user_id", userId).eq("quest_date", today),
        ]);
        if (!active) return;
        if (player) setProfile({ xp: player.xp, level: player.level, coins: player.coins, username: player.username });
        setQuestsDoneToday((questProgress ?? []).filter((row) => row.completed).length);
      } catch {
        /* Profile data remains available through the guest fallback. */
      }
    })();

    const channel = supabase
      .channel(`hud:${userId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${userId}` }, (payload) => {
        const row = payload.new as { xp: number; level: number; coins: number; username: string | null };
        setProfile({ xp: row.xp, level: row.level, coins: row.coins, username: row.username });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "user_quest_progress", filter: `user_id=eq.${userId}` }, async () => {
        const date = new Date().toISOString().slice(0, 10);
        const { data: progress } = await supabase.from("user_quest_progress").select("completed").eq("user_id", userId).eq("quest_date", date);
        setQuestsDoneToday((progress ?? []).filter((row) => row.completed).length);
      })
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [userId]);

  const xp = profile?.xp ?? guest.xp;
  const level = profile?.level ?? levelFromXp(guest.xp);
  const coins = profile?.coins ?? guest.coins;
  const nextLevelXp = level * 100;
  const previousLevelXp = (level - 1) * 100;
  const progressPercent = Math.min(100, Math.max(0, ((xp - previousLevelXp) / (nextLevelXp - previousLevelXp)) * 100));

  async function signOut() {
    await supabase.auth.signOut();
    router.invalidate();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-3 py-3 sm:gap-4 sm:px-5">
        <Link to="/" className="group flex shrink-0 items-center gap-2.5" aria-label="Code Quest Academy home">
          <span className="grid size-9 place-items-center border border-primary/55 bg-primary/10 text-primary transition group-hover:bg-primary/15">
            <Sparkles className="size-4" />
          </span>
          <span className="font-display text-sm text-foreground sm:text-base">CODE QUEST</span>
        </Link>

        <nav className="hidden items-center gap-1 text-xs lg:flex" aria-label="Academy navigation">
          {navigation.map(({ to, label, short, Icon }) => (
            <Link key={to} to={to} title={label} className="inline-flex items-center gap-1.5 px-2 py-2 text-muted-foreground transition hover:bg-surface-2 hover:text-primary">
              <Icon className="size-3.5" /> {short.toUpperCase()}
              {to === "/quests" && questsDoneToday > 0 && <span className="ml-1 text-xs text-accent">{questsDoneToday}✓</span>}
            </Link>
          ))}
        </nav>

        <div className="flex-1" />

        <div className="hidden items-center gap-2.5 sm:flex">
          <div className="chip" title={`Level ${level}`}><Star className="size-3.5 text-primary" /><span className="text-primary">LV {level}</span></div>
          <div className="h-1.5 w-20 overflow-hidden bg-surface-2" aria-label={`${Math.round(progressPercent)} percent to next level`}>
            <div className="h-full bg-gradient-to-r from-primary to-secondary transition-all duration-500" style={{ width: `${progressPercent}%` }} />
          </div>
          <div className="chip" title={`${xp} XP`}><Zap className="size-3.5 text-accent" /><span className="text-accent">{xp} XP</span></div>
          <div className="chip" title={`${coins} coins`}><Coins className="size-3.5 text-accent" /><span className="text-accent">{coins}</span></div>
        </div>

        {userId ? (
          <>
            <Button asChild variant="ghost" className="btn-ghost-neon h-9 gap-2 px-2.5">
              <Link to="/profile"><UserIcon className="size-4" /><span className="hidden max-w-28 truncate sm:inline">{profile?.username ?? "Profile"}</span></Link>
            </Button>
            <Button type="button" variant="ghost" onClick={signOut} className="btn-ghost-neon size-9 px-0" title="Sign out" aria-label="Sign out">
              <LogOut className="size-4" />
            </Button>
          </>
        ) : (
          <Button asChild variant="ghost" className="btn-hero h-9 px-4 text-xs"><Link to="/auth">Sign in</Link></Button>
        )}
      </div>

      <nav className="border-t border-border/70 lg:hidden" aria-label="Academy sections">
        <div className="mx-auto flex max-w-7xl justify-around px-2 py-1.5">
          {navigation.map(({ to, label, Icon }) => (
            <Link key={to} to={to} title={label} aria-label={label} className="grid size-10 place-items-center text-muted-foreground transition hover:bg-surface-2 hover:text-primary">
              <Icon className="size-4" />
            </Link>
          ))}
        </div>
      </nav>
    </header>
  );
}
