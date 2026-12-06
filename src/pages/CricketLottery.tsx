import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Sparkles,
  Download,
  Share2,
  Copy,
  Check,
  RotateCcw,
  Undo2,
  Edit3,
  Lock,
  ClipboardPaste,
  Eye,
  AlertCircle,
  X,
  Timer,
  KeyRound,
  CalendarClock,
} from "lucide-react";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import cdplLogo from "../assets/cdpl-logo.png";
import stadiumBg from "../assets/cdpl-stadium-bg.jpg";
import { FireworksOverlay } from "../components/FireworksOverlay";
import {
  downloadLotteryPosterJpg,
  generatePosterJpgBlob,
  shareLotteryToWhatsApp,
  type GroupId,
  type LotteryGroups,
} from "../lib/lotteryCanvas";

type DrawPhase = "setup" | "ready" | "spinning" | "revealed" | "completed";

interface PickRecord {
  team: string;
  group: GroupId;
  auto?: boolean;
}

interface SpinStep {
  team: string;
  atMs: number;
}

interface RoomState {
  tournamentName: string;
  teams: string[];
  groups: LotteryGroups;
  history: PickRecord[];
  activeGroup: GroupId;
  phase: DrawPhase;
  highlightedTeam: string | null;
  lastPicked: PickRecord | null;
  revealEndsAt: number | null;
  spinDurationSec: number;
  spinPlan?: SpinStep[] | null;
  scheduledAt?: number | null;
  hostKey: string;
  updatedAt: number;
}

const FIXED_ROOM_ID = "CDPL-LIVE";
const FIXED_HOST_KEY = "cdpl-official-host-2026";
const HOST_PASSWORD =
  (import.meta.env.VITE_CDPL_HOST_PASSWORD as string | undefined)?.trim() ||
  "CDPL2027";

const TOURNAMENT_TITLE = "CHANCHAL DIVISION PREMIER LEAGUE, 2027";

const DEFAULT_TEAMS = [
  "CHANCHAL DIVISION",
  "CHANCHAL TECH",
  "KUSHIDA CCC",
  "HARISHCHANDRAPUR CCC",
  "CHANCHAL CCC",
  "BHALUKA CCC",
  "MALATIPUR CCC",
  "PARANPUR CCC",
  "SAMSI CCC",
];

const TIMER_PRESETS = [
  { label: "3s", sec: 3 },
  { label: "10s", sec: 10 },
  { label: "30s", sec: 30 },
  { label: "1m", sec: 60 },
];

const GROUP_META: Record<
  GroupId,
  {
    name: string;
    ring: string;
    bg: string;
    badge: string;
    text: string;
    glow: string;
    dot: string;
  }
> = {
  A: {
    name: "Group A",
    ring: "border-emerald-400/45",
    bg: "from-emerald-950/75 via-slate-950/80 to-slate-950/90",
    badge: "bg-emerald-500/20 text-emerald-300 border-emerald-400/35",
    text: "text-emerald-300",
    glow: "shadow-emerald-500/25",
    dot: "bg-emerald-400",
  },
  B: {
    name: "Group B",
    ring: "border-sky-400/45",
    bg: "from-sky-950/75 via-slate-950/80 to-slate-950/90",
    badge: "bg-sky-500/20 text-sky-300 border-sky-400/35",
    text: "text-sky-300",
    glow: "shadow-sky-500/25",
    dot: "bg-sky-400",
  },
  C: {
    name: "Group C",
    ring: "border-amber-400/45",
    bg: "from-amber-950/70 via-slate-950/80 to-slate-950/90",
    badge: "bg-amber-500/20 text-amber-300 border-amber-400/35",
    text: "text-amber-300",
    glow: "shadow-amber-500/25",
    dot: "bg-amber-400",
  },
};

function pickCryptoRandom<T>(items: T[]): T {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return items[arr[0] % items.length];
}

function pickRandomDifferent(pool: string[], current: string | null): string {
  if (pool.length <= 1) return pool[0] ?? "";
  const candidates = current ? pool.filter((t) => t !== current) : pool;
  const source = candidates.length > 0 ? candidates : pool;
  return pickCryptoRandom(source);
}

function buildSpinPlan(
  pool: string[],
  durationMs: number
): { winner: string; plan: SpinStep[] } {
  const winner = pickCryptoRandom(pool);
  const plan: SpinStep[] = [];
  let atMs = 0;
  let prev: string | null = null;
  const cutoff = Math.max(0, durationMs - 320);

  while (atMs < cutoff) {
    const team = pickRandomDifferent(pool, prev);
    plan.push({ team, atMs });
    prev = team;
    const progress = Math.min(1, Math.max(0, atMs / Math.max(1, durationMs)));
    const baseDelay = 135 + Math.pow(progress, 2.2) * 300;
    const jitter = (Math.random() - 0.3) * 140;
    atMs += Math.max(95, Math.round(baseDelay + jitter));
  }

  // Guarantee the final highlighted team in the plan is the exact selected winner
  if (plan.length === 0 || plan[plan.length - 1].team !== winner) {
    plan.push({ team: winner, atMs: Math.max(0, durationMs - 260) });
  }

  return { winner, plan };
}

function getNextAvailableGroup(
  groups: LotteryGroups,
  preferred: GroupId
): GroupId {
  if (groups[preferred].length < 3) return preferred;
  const order: GroupId[] = ["A", "B", "C"];
  return order.find((g) => groups[g].length < 3) ?? preferred;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatScheduleCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const hms = `${String(hrs).padStart(2, "0")}:${String(mins).padStart(
    2,
    "0"
  )}:${String(secs).padStart(2, "0")}`;
  return days > 0 ? `${days}d ${hms}` : hms;
}

export function CricketLottery() {
  const [teams, setTeams] = useState<string[]>(DEFAULT_TEAMS);
  const [groups, setGroups] = useState<LotteryGroups>({ A: [], B: [], C: [] });
  const [history, setHistory] = useState<PickRecord[]>([]);
  const [activeGroup, setActiveGroup] = useState<GroupId>("A");
  const [phase, setPhase] = useState<DrawPhase>("setup");
  const [highlightedTeam, setHighlightedTeam] = useState<string | null>(null);
  const [lastPicked, setLastPicked] = useState<PickRecord | null>(null);

  // Suspense timer state
  const [spinDurationSec, setSpinDurationSec] = useState<number>(10);
  const [revealEndsAt, setRevealEndsAt] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(0);
  const [spinPlan, setSpinPlan] = useState<SpinStep[] | null>(null);

  // Scheduled draw start state
  const [scheduledAt, setScheduledAt] = useState<number | null>(null);
  const [scheduleInput, setScheduleInput] = useState<string>("");
  const [scheduleLeftMs, setScheduleLeftMs] = useState<number>(0);

  // Fireworks trigger counter
  const [fireworkKey, setFireworkKey] = useState(0);

  // Host password authentication
  const [isRoomHost, setIsRoomHost] = useState<boolean>(() => {
    return sessionStorage.getItem("cdpl_host_unlocked") === "true";
  });
  const [hostModalOpen, setHostModalOpen] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Live room error (only shown if Firestore fails)
  const [liveError, setLiveError] = useState<string | null>(null);

  // UI helpers
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const shuffleTimeoutRef = useRef<number | null>(null);
  const revealTimeoutRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastHighlightRef = useRef<string | null>(null);
  const initialSyncDoneRef = useRef(false);
  const lastRemoteSpinTokenRef = useRef<number | null>(null);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = "CDPL 2027 Online Draw";
    return () => {
      document.title = prevTitle;
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
  };

  const viewerUrl = `${window.location.origin}/cdpl`;

  // Subscribe to fixed Firestore room CDPL-LIVE
  useEffect(() => {
    const roomRef = doc(db, "lottery_rooms", FIXED_ROOM_ID);
    const unsub = onSnapshot(
      roomRef,
      (snap) => {
        if (!snap.exists()) {
          setLiveError(null);
          return;
        }
        const data = snap.data() as RoomState;
        setLiveError(null);

        if (!isRoomHost || !initialSyncDoneRef.current) {
          initialSyncDoneRef.current = true;
          setTeams(data.teams);
          setGroups(data.groups);
          setHistory(data.history || []);
          setActiveGroup(data.activeGroup);
          setHighlightedTeam(data.highlightedTeam ?? null);
          setLastPicked(data.lastPicked ?? null);
          setScheduledAt(data.scheduledAt ?? null);
          setSpinPlan(data.spinPlan ?? null);
          const dur =
            typeof data.spinDurationSec === "number" ? data.spinDurationSec : 10;
          setSpinDurationSec(dur);

          // Host recovering from a refreshed/closed tab mid-spin: reset orphaned spin
          if (isRoomHost && data.phase === "spinning") {
            lastRemoteSpinTokenRef.current = null;
            setPhase("ready");
            setRevealEndsAt(null);
            setSpinPlan(null);
            setHighlightedTeam(null);
            void setDoc(doc(db, "lottery_rooms", FIXED_ROOM_ID), {
              ...data,
              phase: "ready",
              revealEndsAt: null,
              spinPlan: null,
              highlightedTeam: null,
              updatedAt: Date.now(),
            });
            return;
          }

          if (data.phase === "spinning") {
            const token = data.revealEndsAt ?? data.updatedAt;
            const expiredKey = `cdpl_spin_expired_${token}`;
            if (sessionStorage.getItem(expiredKey) === "1") {
              setPhase("ready");
              setRevealEndsAt(null);
              return;
            }
            setPhase("spinning");
            if (lastRemoteSpinTokenRef.current !== token) {
              lastRemoteSpinTokenRef.current = token;
              const now = Date.now();
              const durMs = dur * 1000;
              // If device clocks are within 90s, fast-forward elapsed time so late/woken tabs don't restart a full countdown
              const elapsed =
                Math.abs(now - data.updatedAt) < 90000
                  ? Math.max(0, Math.min(durMs - 300, now - data.updatedAt))
                  : 0;
              setRevealEndsAt(now + (durMs - elapsed));
            }
          } else {
            lastRemoteSpinTokenRef.current = null;
            setRevealEndsAt(null);
            setSpinPlan(null);
            setPhase((prev) => {
              if (
                prev === "spinning" &&
                (data.phase === "revealed" || data.phase === "completed")
              ) {
                setFireworkKey((k) => k + 1);
              }
              return data.phase;
            });
          }
        }
      },
      (err) => {
        console.error("Lottery room listener error:", err);
        setLiveError("Live sync unavailable. Running locally.");
      }
    );

    return () => unsub();
  }, [isRoomHost]);

  const assignedMap = useMemo(() => {
    const map = new Map<string, GroupId>();
    (["A", "B", "C"] as GroupId[]).forEach((g) => {
      groups[g].forEach((t) => map.set(t, g));
    });
    return map;
  }, [groups]);

  const remainingTeams = useMemo(
    () => teams.filter((t) => !assignedMap.has(t)),
    [teams, assignedMap]
  );

  // Synchronized shuffle playback + countdown across Host and all Viewers
  useEffect(() => {
    if (phase !== "spinning" || !revealEndsAt) {
      setRemainingMs(0);
      return;
    }

    const totalMs = Math.max(1000, spinDurationSec * 1000);
    const tick = () => {
      const now = Date.now();
      const left = Math.min(totalMs, Math.max(0, revealEndsAt - now));
      setRemainingMs(left);

      if (spinPlan && spinPlan.length > 0) {
        const elapsed = totalMs - left;
        let currentStep = spinPlan[0];
        for (let i = 0; i < spinPlan.length; i++) {
          if (spinPlan[i].atMs <= elapsed) {
            currentStep = spinPlan[i];
          } else {
            break;
          }
        }
        if (currentStep && lastHighlightRef.current !== currentStep.team) {
          lastHighlightRef.current = currentStep.team;
          setHighlightedTeam(currentStep.team);
        }
      }

      // Guard: if a viewer's countdown finished >5s ago and host never resolved, exit spin cleanly
      if (!isRoomHost && now - revealEndsAt > 5000) {
        if (lastRemoteSpinTokenRef.current !== null) {
          sessionStorage.setItem(
            `cdpl_spin_expired_${lastRemoteSpinTokenRef.current}`,
            "1"
          );
        }
        setPhase("ready");
        setRevealEndsAt(null);
      }
    };
    tick();
    const countdownId = window.setInterval(tick, 60);

    return () => {
      window.clearInterval(countdownId);
    };
  }, [phase, revealEndsAt, spinDurationSec, spinPlan, isRoomHost]);

  useEffect(() => {
    return () => {
      if (shuffleTimeoutRef.current) window.clearTimeout(shuffleTimeoutRef.current);
      if (revealTimeoutRef.current) window.clearTimeout(revealTimeoutRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const totalDrawn = groups.A.length + groups.B.length + groups.C.length;
  const allComplete = totalDrawn === 9;

  // Tick scheduled draw countdown when scheduledAt is set and draw hasn't started
  useEffect(() => {
    if (!scheduledAt || totalDrawn > 0 || phase === "spinning") {
      setScheduleLeftMs(0);
      return;
    }
    const update = () => {
      setScheduleLeftMs(Math.max(0, scheduledAt - Date.now()));
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [scheduledAt, totalDrawn, phase]);

  const pushRoomState = async (next: Partial<RoomState>) => {
    if (!isRoomHost) return;

    const payload: RoomState = {
      tournamentName: TOURNAMENT_TITLE,
      teams: next.teams ?? teams,
      groups: next.groups ?? groups,
      history: next.history ?? history,
      activeGroup: next.activeGroup ?? activeGroup,
      phase: next.phase ?? phase,
      highlightedTeam:
        next.highlightedTeam !== undefined
          ? next.highlightedTeam
          : highlightedTeam,
      lastPicked: next.lastPicked !== undefined ? next.lastPicked : lastPicked,
      revealEndsAt:
        next.revealEndsAt !== undefined ? next.revealEndsAt : revealEndsAt,
      spinDurationSec: next.spinDurationSec ?? spinDurationSec,
      spinPlan: next.spinPlan !== undefined ? next.spinPlan : spinPlan,
      scheduledAt:
        next.scheduledAt !== undefined ? next.scheduledAt : scheduledAt,
      hostKey: FIXED_HOST_KEY,
      updatedAt: Date.now(),
    };

    try {
      await setDoc(doc(db, "lottery_rooms", FIXED_ROOM_ID), payload);
      setLiveError(null);
    } catch (err) {
      console.error("Failed to sync lottery room:", err);
      setLiveError("Live sync unavailable. Running locally.");
    }
  };

  const handleUnlockHost = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput.trim() !== HOST_PASSWORD) {
      setPasswordError("Incorrect password.");
      return;
    }
    sessionStorage.setItem("cdpl_host_unlocked", "true");
    setIsRoomHost(true);
    setHostModalOpen(false);
    setPasswordInput("");
    setPasswordError(null);

    if (phase === "spinning") {
      setPhase("ready");
      setRevealEndsAt(null);
      setHighlightedTeam(null);
      void setDoc(doc(db, "lottery_rooms", FIXED_ROOM_ID), {
        tournamentName: TOURNAMENT_TITLE,
        teams,
        groups,
        history,
        activeGroup,
        phase: "ready",
        highlightedTeam: null,
        lastPicked,
        revealEndsAt: null,
        spinDurationSec,
        hostKey: FIXED_HOST_KEY,
        updatedAt: Date.now(),
      });
    }
  };

  const handleLockHost = () => {
    sessionStorage.removeItem("cdpl_host_unlocked");
    setIsRoomHost(false);
  };

  const handleSetSchedule = async () => {
    if (!scheduleInput) {
      showToast("Pick a date & time first.");
      return;
    }
    const ts = new Date(scheduleInput).getTime();
    if (Number.isNaN(ts) || ts <= Date.now()) {
      showToast("Please choose a future date & time.");
      return;
    }
    setScheduledAt(ts);
    await pushRoomState({ scheduledAt: ts });
    showToast("Draw start time scheduled!");
  };

  const handleClearSchedule = async () => {
    setScheduledAt(null);
    setScheduleInput("");
    await pushRoomState({ scheduledAt: null });
    showToast("Schedule cleared.");
  };

  const handleCopyViewerLink = async () => {
    try {
      await navigator.clipboard.writeText(viewerUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      showToast("Link copied!");
    } catch {
      showToast("Copy failed.");
    }
  };

  const handleTeamChange = (index: number, value: string) => {
    if (!isRoomHost || phase !== "setup") return;
    const next = [...teams];
    next[index] = value;
    setTeams(next);
  };

  const handleApplyBulkTeams = () => {
    const parsed = bulkText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parsed.length !== 9) {
      showToast(`Enter 9 team names (found ${parsed.length}).`);
      return;
    }
    const unique = new Set(parsed.map((t) => t.toLowerCase()));
    if (unique.size !== 9) {
      showToast("All 9 team names must be unique.");
      return;
    }
    setTeams(parsed);
    setBulkModalOpen(false);
    setBulkText("");
  };

  const handleLockTeams = async () => {
    const cleaned = teams.map((t, i) => t.trim() || `Team ${i + 1}`);
    const unique = new Set(cleaned.map((t) => t.toLowerCase()));
    if (unique.size !== 9) {
      showToast("All 9 team names must be unique.");
      return;
    }
    setTeams(cleaned);
    setPhase("ready");
    await pushRoomState({ teams: cleaned, phase: "ready" });
  };

  const handleEditTeams = async () => {
    if (totalDrawn > 0) return;
    setPhase("setup");
    await pushRoomState({ phase: "setup" });
  };

  const handleSelectGroup = async (g: GroupId) => {
    if (!isRoomHost || phase === "spinning" || groups[g].length >= 3) return;
    setActiveGroup(g);
    await pushRoomState({ activeGroup: g });
  };

  const handleDraw = async () => {
    if (!isRoomHost || phase === "spinning" || remainingTeams.length === 0) {
      return;
    }
    const targetGroup = getNextAvailableGroup(groups, activeGroup);
    if (groups[targetGroup].length >= 3) return;

    if (targetGroup !== activeGroup) {
      setActiveGroup(targetGroup);
    }

    const durationSec = Math.max(1, Math.min(300, spinDurationSec));
    const endsAt = Date.now() + durationSec * 1000;
    const pool = [...remainingTeams];

    const { winner, plan } = buildSpinPlan(pool, durationSec * 1000);
    lastHighlightRef.current = plan[0]?.team ?? winner;
    setHighlightedTeam(plan[0]?.team ?? winner);
    setSpinPlan(plan);

    setPhase("spinning");
    setLastPicked(null);
    setRevealEndsAt(endsAt);

    await pushRoomState({
      activeGroup: targetGroup,
      phase: "spinning",
      lastPicked: null,
      revealEndsAt: endsAt,
      spinDurationSec: durationSec,
      spinPlan: plan,
    });

    if (revealTimeoutRef.current) window.clearTimeout(revealTimeoutRef.current);

    revealTimeoutRef.current = window.setTimeout(async () => {
      if (shuffleTimeoutRef.current) {
        window.clearTimeout(shuffleTimeoutRef.current);
        shuffleTimeoutRef.current = null;
      }

      const nextGroups: LotteryGroups = {
        A: [...groups.A],
        B: [...groups.B],
        C: [...groups.C],
      };
      nextGroups[targetGroup].push(winner);

      const pick: PickRecord = { team: winner, group: targetGroup };
      const nextHistory: PickRecord[] = [...history, pick];

      // Auto-fill rule:
      // Host draws teams 1 through 8; once 8 teams are drawn, auto-fill the 9th team into the last open slot.
      const order: GroupId[] = ["A", "B", "C"];
      const stillLeft = pool.filter((t) => t !== winner);

      if (stillLeft.length === 1) {
        const finalGroup = order.find((g) => nextGroups[g].length < 3);
        if (finalGroup) {
          const ninthTeam = stillLeft[0];
          nextGroups[finalGroup].push(ninthTeam);
          nextHistory.push({ team: ninthTeam, group: finalGroup, auto: true });
        }
      }

      const nextTotal =
        nextGroups.A.length + nextGroups.B.length + nextGroups.C.length;
      const nextPhase: DrawPhase = nextTotal === 9 ? "completed" : "revealed";
      const nextActive = getNextAvailableGroup(nextGroups, targetGroup);

      setHighlightedTeam(winner);
      setGroups(nextGroups);
      setHistory(nextHistory);
      setLastPicked(pick);
      setRevealEndsAt(null);
      setSpinPlan(null);
      setPhase(nextPhase);
      setActiveGroup(nextActive);
      setFireworkKey((k) => k + 1);

      await pushRoomState({
        groups: nextGroups,
        history: nextHistory,
        lastPicked: pick,
        highlightedTeam: winner,
        revealEndsAt: null,
        spinPlan: null,
        phase: nextPhase,
        activeGroup: nextActive,
      });
    }, durationSec * 1000);
  };

  const handleUndo = async () => {
    if (!isRoomHost || phase === "spinning" || history.length === 0) return;

    // Strip any auto-filled trailing picks together with the manual pick that triggered them
    const nextHistory = [...history];
    while (nextHistory.length > 0 && nextHistory[nextHistory.length - 1].auto) {
      nextHistory.pop();
    }
    const undoneManual = nextHistory.pop();
    if (!undoneManual) return;

    const nextGroups: LotteryGroups = { A: [], B: [], C: [] };
    nextHistory.forEach((rec) => {
      nextGroups[rec.group].push(rec.team);
    });
    const nextLast = nextHistory[nextHistory.length - 1] ?? null;

    setGroups(nextGroups);
    setHistory(nextHistory);
    setLastPicked(nextLast);
    setHighlightedTeam(null);
    setRevealEndsAt(null);
    setActiveGroup(undoneManual.group);
    setPhase("ready");

    await pushRoomState({
      groups: nextGroups,
      history: nextHistory,
      lastPicked: nextLast,
      highlightedTeam: null,
      revealEndsAt: null,
      activeGroup: undoneManual.group,
      phase: "ready",
    });
  };

  const handleResetDraw = async () => {
    if (!isRoomHost || phase === "spinning") return;
    const empty: LotteryGroups = { A: [], B: [], C: [] };
    setGroups(empty);
    setHistory([]);
    setLastPicked(null);
    setHighlightedTeam(null);
    setRevealEndsAt(null);
    setActiveGroup("A");
    setPhase("ready");

    await pushRoomState({
      groups: empty,
      history: [],
      lastPicked: null,
      highlightedTeam: null,
      revealEndsAt: null,
      activeGroup: "A",
      phase: "ready",
    });
  };

  const handleDownloadJpg = async () => {
    try {
      setIsExporting(true);
      await downloadLotteryPosterJpg({
        tournamentName: TOURNAMENT_TITLE,
        groups,
      });
      showToast("Poster JPG downloaded!");
    } catch {
      showToast("Could not generate JPG.");
    } finally {
      setIsExporting(false);
    }
  };

  const handlePreviewPoster = async () => {
    try {
      setIsExporting(true);
      const blob = await generatePosterJpgBlob({
        tournamentName: TOURNAMENT_TITLE,
        groups,
      });
      if (posterPreviewUrl) URL.revokeObjectURL(posterPreviewUrl);
      setPosterPreviewUrl(URL.createObjectURL(blob));
    } catch {
      showToast("Could not render preview.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleShareWhatsApp = async () => {
    try {
      setIsExporting(true);
      const result = await shareLotteryToWhatsApp(
        { tournamentName: TOURNAMENT_TITLE, groups },
        viewerUrl
      );
      if (result === "wa-link-clipboard") {
        showToast("Poster copied! Press Ctrl+V in WhatsApp.");
      } else if (result === "wa-link-download") {
        showToast("Poster downloaded! Attach it in WhatsApp.");
      }
    } catch {
      showToast("Share failed.");
    } finally {
      setIsExporting(false);
    }
  };

  const spinProgressPct =
    phase === "spinning" && spinDurationSec > 0
      ? Math.min(
          100,
          Math.max(
            0,
            ((spinDurationSec * 1000 - remainingMs) / (spinDurationSec * 1000)) *
              100
          )
        )
      : 0;

  return (
    <div className="min-h-screen text-slate-100 relative overflow-x-hidden selection:bg-emerald-500/30 font-sans">
      {/* Stadium Background + Sleek Contrast Scrim */}
      <div
        className="pointer-events-none fixed inset-0 bg-cover bg-center bg-no-repeat scale-105"
        style={{ backgroundImage: `url(${stadiumBg})` }}
      />
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(2,10,18,0.68) 0%, rgba(4,24,16,0.52) 45%, rgba(2,10,8,0.86) 100%)",
        }}
      />

      <FireworksOverlay triggerKey={fireworkKey} grandFinale={allComplete} />

      {/* Minimal Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="fixed top-4 right-4 z-50 bg-slate-950/95 border border-amber-400/50 text-white px-4 py-2.5 rounded-xl shadow-2xl backdrop-blur-md text-xs sm:text-sm font-semibold flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative z-10 max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-6">
        {/* Clean Header: ONLY Logo + CHANCHAL DIVISION PREMIER LEAGUE (+ subtle Host lock button) */}
        <header className="flex items-center justify-between gap-3 bg-slate-950/60 border border-white/15 rounded-2xl px-4 py-3 sm:px-6 sm:py-4 backdrop-blur-xl shadow-2xl">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-full p-0.5 bg-gradient-to-br from-amber-300 via-amber-500 to-emerald-400 shadow-lg shadow-amber-500/25 shrink-0">
              <img
                src={cdplLogo}
                alt="CDPL"
                className="w-full h-full rounded-full object-cover bg-slate-950"
              />
            </div>
            <h1 className="font-display text-sm sm:text-2xl md:text-3xl font-extrabold tracking-wide text-white uppercase truncate">
              {TOURNAMENT_TITLE}
            </h1>
          </div>

          {isRoomHost ? (
            <button
              onClick={handleLockHost}
              title="Lock Host"
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-amber-300 border border-white/15 transition cursor-pointer shrink-0"
            >
              <Lock className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={() => {
                setPasswordError(null);
                setPasswordInput("");
                setHostModalOpen(true);
              }}
              title="Host Login"
              className="p-2.5 rounded-xl bg-white/5 hover:bg-amber-500/20 text-slate-300 hover:text-amber-300 border border-white/10 hover:border-amber-400/40 transition cursor-pointer shrink-0"
            >
              <KeyRound className="w-4 h-4" />
            </button>
          )}
        </header>

        {liveError && (
          <div className="flex items-center gap-2 bg-amber-500/15 border border-amber-400/40 text-amber-100 px-3.5 py-2 rounded-xl text-xs backdrop-blur-md">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-300" />
            <span>{liveError}</span>
          </div>
        )}

        {/* Center Broadcast Stage (Spinning / Reveal) */}
        <AnimatePresence mode="wait">
          {phase === "spinning" && (
            <motion.div
              key="spinning"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative overflow-hidden bg-gradient-to-br from-slate-950/90 via-emerald-950/80 to-slate-950/90 border-2 border-amber-400/75 rounded-2xl p-5 sm:p-7 min-h-[176px] sm:min-h-[208px] flex flex-col items-center justify-center text-center shadow-2xl shadow-amber-500/20 backdrop-blur-xl"
            >
              <motion.div
                aria-hidden
                animate={{ x: ["-40%", "140%"] }}
                transition={{
                  repeat: Infinity,
                  duration: 1.4,
                  ease: "easeInOut",
                }}
                className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-amber-300/20 to-transparent skew-x-12"
              />

              <div className="relative z-10 flex flex-col items-center gap-3">
                <div className="flex items-center gap-3">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{
                      repeat: Infinity,
                      duration: 0.75,
                      ease: "linear",
                    }}
                    className="w-8 h-8 rounded-full bg-gradient-to-br from-rose-500 to-red-800 border-2 border-rose-200/70 flex items-center justify-center shadow-lg"
                  >
                    <div className="w-full h-0.5 border-t-2 border-dashed border-white/85 rotate-45" />
                  </motion.div>

                  <span
                    className={`font-display text-xs sm:text-sm font-extrabold uppercase tracking-widest ${GROUP_META[activeGroup].text}`}
                  >
                    {GROUP_META[activeGroup].name}
                  </span>

                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/25 border border-rose-400/50 text-rose-200 font-mono text-xs sm:text-sm font-bold">
                    <Timer className="w-3.5 h-3.5" />
                    {formatCountdown(remainingMs)}
                  </span>
                </div>

                <motion.p
                  key={highlightedTeam}
                  initial={{ scale: 0.92, opacity: 0.7 }}
                  animate={{ scale: 1.05, opacity: 1 }}
                  transition={{ duration: 0.08 }}
                  className="font-display text-2xl sm:text-5xl font-extrabold tracking-tight text-white drop-shadow-lg px-2"
                >
                  {highlightedTeam}
                </motion.p>

                <div className="w-full max-w-md h-1.5 rounded-full bg-white/10 overflow-hidden mt-1">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500 transition-all duration-100"
                    style={{ width: `${spinProgressPct}%` }}
                  />
                </div>
              </div>
            </motion.div>
          )}

          {(phase === "revealed" || phase === "completed") && lastPicked && (
            <motion.div
              key={`revealed-${lastPicked.team}-${lastPicked.group}`}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 260, damping: 18 }}
              className={`relative overflow-hidden bg-gradient-to-br ${GROUP_META[lastPicked.group].bg} border-2 ${GROUP_META[lastPicked.group].ring} rounded-2xl p-5 sm:p-7 min-h-[176px] sm:min-h-[208px] flex flex-col items-center justify-center text-center shadow-2xl ${GROUP_META[lastPicked.group].glow} backdrop-blur-xl`}
            >
              {/* Dual expanding celebration shockwave rings */}
              <motion.div
                aria-hidden
                initial={{ scale: 0.25, opacity: 0.85 }}
                animate={{ scale: 2.6, opacity: 0 }}
                transition={{ duration: 1.2, ease: "easeOut" }}
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border-2 border-amber-300"
              />
              <motion.div
                aria-hidden
                initial={{ scale: 0.2, opacity: 0.7 }}
                animate={{ scale: 3.1, opacity: 0 }}
                transition={{ duration: 1.5, delay: 0.12, ease: "easeOut" }}
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border border-white/50"
              />

              {/* Subtle stadium shimmer sweep */}
              <motion.div
                aria-hidden
                animate={{ x: ["-40%", "140%"] }}
                transition={{
                  repeat: Infinity,
                  duration: 2.8,
                  ease: "easeInOut",
                }}
                className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/10 to-transparent skew-x-12"
              />

              <div className="relative z-10 flex flex-col items-center gap-3 w-full">
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <motion.div
                    initial={{ rotate: -35, scale: 0.5 }}
                    animate={{ rotate: 0, scale: 1 }}
                    transition={{ type: "spring", stiffness: 320, damping: 12 }}
                    className="w-8 h-8 rounded-full bg-amber-400/25 border border-amber-300/60 flex items-center justify-center shadow-lg shadow-amber-400/25"
                  >
                    <Sparkles className="w-4 h-4 text-amber-300" />
                  </motion.div>

                  <span
                    className={`font-display text-xs sm:text-sm font-extrabold uppercase tracking-widest px-3.5 py-1 rounded-full border ${GROUP_META[lastPicked.group].badge}`}
                  >
                    {GROUP_META[lastPicked.group].name}
                  </span>

                  {allComplete && (
                    <span className="font-mono text-[11px] sm:text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/40">
                      Final Standings Complete
                    </span>
                  )}
                </div>

                <motion.p
                  initial={{ scale: 0.86, opacity: 0, y: 8 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  transition={{
                    type: "spring",
                    stiffness: 280,
                    damping: 16,
                    delay: 0.05,
                  }}
                  className="font-display text-2xl sm:text-5xl font-extrabold tracking-tight text-white drop-shadow-lg break-words whitespace-normal leading-tight px-2"
                >
                  {lastPicked.team}
                </motion.p>

                {allComplete && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.18 }}
                    className="flex flex-wrap items-center justify-center gap-2.5 pt-1"
                  >
                    <button
                      onClick={handleDownloadJpg}
                      disabled={isExporting}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-bold transition shadow-lg cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-4 h-4" />
                      Download JPG
                    </button>
                    <button
                      onClick={handleShareWhatsApp}
                      disabled={isExporting}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#25D366] hover:bg-[#22c35e] text-slate-950 text-xs sm:text-sm font-extrabold transition shadow-lg cursor-pointer disabled:opacity-50"
                    >
                      <Share2 className="w-4 h-4" />
                      WhatsApp
                    </button>
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scheduled Draw Countdown Banner (Visible to Viewers & Host before draw starts) */}
        {scheduledAt && totalDrawn === 0 && phase !== "spinning" && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-slate-950/80 border border-amber-400/50 rounded-2xl px-4 py-3.5 sm:px-6 sm:py-4 backdrop-blur-xl shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                <CalendarClock className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-amber-300">
                  Draw Scheduled
                </p>
                <p className="font-display text-sm sm:text-base font-bold text-white">
                  {new Date(scheduledAt).toLocaleString(undefined, {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>
            </div>

            <div className="px-4 py-2 rounded-xl bg-amber-400/15 border border-amber-400/40 font-mono text-lg sm:text-2xl font-extrabold text-amber-300 tracking-wider">
              {scheduleLeftMs > 0
                ? formatScheduleCountdown(scheduleLeftMs)
                : "STARTING NOW"}
            </div>
          </motion.div>
        )}

        {/* Teams Pool + Groups Board (Auto-promotes Groups to top when draw concludes) */}
        <div className="flex flex-col gap-4 sm:gap-6">
        <section
          className={`${
            allComplete ? "order-2" : "order-1"
          } bg-slate-950/65 border border-white/15 rounded-2xl p-4 sm:p-5 backdrop-blur-xl shadow-2xl space-y-4`}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm sm:text-base font-bold text-slate-200 uppercase tracking-wider">
              Teams ({remainingTeams.length}/9)
            </h3>

            {isRoomHost && phase === "setup" && (
              <button
                onClick={() => {
                  setBulkText(teams.join("\n"));
                  setBulkModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                Paste 9
              </button>
            )}

            {isRoomHost && phase !== "setup" && totalDrawn === 0 && (
              <button
                onClick={handleEditTeams}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-2">
            {teams.map((team, idx) => {
              const pickedGroup = assignedMap.get(team);
              const isHighlighted =
                phase === "spinning" && highlightedTeam === team;

              if (isRoomHost && phase === "setup") {
                return (
                  <div key={idx} className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-[11px] font-bold text-slate-500">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={team}
                      onChange={(e) => handleTeamChange(idx, e.target.value)}
                      maxLength={32}
                      className="w-full bg-slate-900/90 border border-white/15 focus:border-amber-400 rounded-xl pl-7 pr-2 py-2.5 text-xs sm:text-sm font-bold text-white outline-none transition"
                      placeholder={`Team ${idx + 1}`}
                    />
                  </div>
                );
              }

              return (
                <motion.div
                  key={`${idx}-${team}`}
                  layout
                  animate={isHighlighted ? { scale: 1.04 } : { scale: 1 }}
                  className={`rounded-xl px-3 py-2.5 border transition flex items-center justify-between gap-2 ${
                    isHighlighted
                      ? "bg-amber-400 text-slate-950 border-amber-200 shadow-lg shadow-amber-400/50 font-extrabold"
                      : pickedGroup
                      ? "bg-white/[0.02] border-white/5 text-slate-500 opacity-45"
                      : "bg-slate-900/75 border-white/15 text-white font-semibold"
                  }`}
                >
                  <span className="font-display text-[11px] sm:text-xs font-bold break-words whitespace-normal leading-snug">
                    {team}
                  </span>
                  {pickedGroup && (
                    <span
                      className={`font-mono text-[10px] font-extrabold px-1.5 py-0.5 rounded border shrink-0 ${GROUP_META[pickedGroup].badge}`}
                    >
                      {pickedGroup}
                    </span>
                  )}
                </motion.div>
              );
            })}
          </div>

          {/* Host Controls */}
          {isRoomHost && (
            <div className="pt-3 border-t border-white/10 space-y-3.5">
              {/* Schedule Draw Start (Available before first pick) */}
              {totalDrawn === 0 && phase !== "spinning" && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-white/[0.03] border border-white/10 rounded-xl p-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-300 px-1 shrink-0">
                    <CalendarClock className="w-4 h-4" />
                    <span>Schedule</span>
                  </div>
                  <input
                    type="datetime-local"
                    value={scheduleInput}
                    onChange={(e) => setScheduleInput(e.target.value)}
                    className="flex-1 bg-slate-900/90 border border-white/15 focus:border-amber-400 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none [color-scheme:dark]"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleSetSchedule}
                      className="flex-1 sm:flex-none px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer transition"
                    >
                      Set Time
                    </button>
                    {scheduledAt && (
                      <button
                        type="button"
                        onClick={handleClearSchedule}
                        className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-rose-500/20 text-slate-200 text-xs font-semibold cursor-pointer transition"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              )}

              {phase === "setup" ? (
                <button
                  onClick={handleLockTeams}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-display font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  Start Draw
                </button>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row gap-3">
                    {/* Group Pills */}
                    <div className="grid grid-cols-3 gap-2 flex-1">
                      {(["A", "B", "C"] as GroupId[]).map((g) => {
                        const count = groups[g].length;
                        const isFull = count >= 3;
                        const isSelected = activeGroup === g && !isFull;
                        return (
                          <button
                            key={g}
                            onClick={() => handleSelectGroup(g)}
                            disabled={isFull || phase === "spinning"}
                            className={`py-2.5 px-2 rounded-xl border text-xs sm:text-sm font-display font-bold transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                              isSelected
                                ? `bg-gradient-to-b ${GROUP_META[g].bg} ${GROUP_META[g].ring} text-white shadow-lg ${GROUP_META[g].glow}`
                                : "bg-slate-900/70 border-white/10 text-slate-300 hover:border-white/25"
                            }`}
                          >
                            <span>Group {g}</span>
                            <span className="font-mono text-[11px] opacity-75">
                              {count}/3
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Timer Pills */}
                    <div className="flex items-center gap-1.5">
                      {TIMER_PRESETS.map((preset) => (
                        <button
                          key={preset.sec}
                          type="button"
                          disabled={phase === "spinning"}
                          onClick={() => setSpinDurationSec(preset.sec)}
                          className={`px-2.5 py-2 rounded-xl text-xs font-mono font-bold border transition cursor-pointer disabled:opacity-40 ${
                            spinDurationSec === preset.sec
                              ? "bg-amber-400 text-slate-950 border-amber-300"
                              : "bg-slate-900/70 text-slate-300 border-white/10 hover:border-white/25"
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                      <input
                        type="number"
                        min={1}
                        max={300}
                        disabled={phase === "spinning"}
                        value={spinDurationSec}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          if (!Number.isNaN(val)) {
                            setSpinDurationSec(Math.max(1, Math.min(300, val)));
                          }
                        }}
                        className="w-14 bg-slate-900/90 border border-white/15 focus:border-amber-400 rounded-xl px-2 py-2 text-xs font-mono font-bold text-white text-center outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      onClick={handleDraw}
                      disabled={allComplete || phase === "spinning"}
                      className="flex-1 py-3.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 hover:from-amber-300 hover:to-orange-400 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-slate-950 font-display font-extrabold text-sm sm:text-base tracking-wide flex items-center justify-center gap-2 shadow-xl shadow-amber-500/25 transition cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Sparkles className="w-5 h-5" />
                      {allComplete
                        ? "Draw Complete"
                        : phase === "spinning"
                        ? formatCountdown(remainingMs)
                        : `Draw for Group ${activeGroup}`}
                    </button>

                    <div className="flex gap-2">
                      <button
                        onClick={handleUndo}
                        disabled={history.length === 0 || phase === "spinning"}
                        className="flex-1 sm:flex-none px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-35 border border-white/10 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 transition cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Undo2 className="w-4 h-4" />
                        Undo
                      </button>
                      <button
                        onClick={handleResetDraw}
                        disabled={totalDrawn === 0 || phase === "spinning"}
                        className="flex-1 sm:flex-none px-4 py-3 rounded-xl bg-white/5 hover:bg-rose-500/15 disabled:opacity-35 border border-white/10 hover:border-rose-400/30 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 transition cursor-pointer disabled:cursor-not-allowed"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Reset
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* Groups Board (Moves to top automatically once all 9 teams are drawn) */}
        <section
          className={`${
            allComplete ? "order-1" : "order-2"
          } grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-5`}
        >
          {(["A", "B", "C"] as GroupId[]).map((g) => {
            const meta = GROUP_META[g];
            const groupTeams = groups[g];
            const isTarget =
              !allComplete && activeGroup === g && phase !== "setup";

            return (
              <div
                key={g}
                className={`rounded-2xl p-4 sm:p-5 bg-gradient-to-b ${meta.bg} border ${
                  isTarget ? `${meta.ring} ring-2 ring-amber-300/50` : meta.ring
                } backdrop-blur-xl shadow-2xl transition`}
              >
                <div className="flex items-center justify-between mb-3.5">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${meta.dot}`} />
                    <h2
                      className={`font-display text-lg sm:text-xl font-extrabold tracking-tight ${meta.text}`}
                    >
                      {meta.name}
                    </h2>
                  </div>
                  <span
                    className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded-full border ${meta.badge}`}
                  >
                    {groupTeams.length}/3
                  </span>
                </div>

                <div className="space-y-2.5">
                  {[0, 1, 2].map((slot) => {
                    const teamName = groupTeams[slot];
                    return (
                      <div
                        key={slot}
                        className={`rounded-xl px-3.5 py-3 border flex items-center gap-3 min-h-[52px] transition ${
                          teamName
                            ? "bg-slate-950/75 border-white/20 shadow-sm"
                            : "bg-slate-950/30 border-dashed border-white/10"
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                            teamName ? meta.badge : "bg-white/5 text-slate-600"
                          }`}
                        >
                          {slot + 1}
                        </span>
                        {teamName ? (
                          <motion.span
                            initial={{ opacity: 0, x: -8 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{
                              type: "spring",
                              stiffness: 260,
                              damping: 18,
                            }}
                            className="font-display font-bold text-xs sm:text-sm text-white break-words whitespace-normal leading-snug"
                          >
                            {teamName}
                          </motion.span>
                        ) : (
                          <span className="text-xs text-slate-600">—</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
        </div>

        {/* Clean Bottom Action Bar */}
        <footer className="bg-slate-950/70 border border-white/15 rounded-2xl p-3 sm:p-4 backdrop-blur-xl shadow-2xl">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2.5">
            <button
              onClick={handleCopyViewerLink}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 border border-white/15 text-xs sm:text-sm font-semibold transition cursor-pointer"
            >
              {copiedLink ? (
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <Copy className="w-4 h-4 shrink-0" />
              )}
              <span>{copiedLink ? "Copied" : "Copy Link"}</span>
            </button>

            <button
              onClick={handlePreviewPoster}
              disabled={isExporting}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 border border-white/15 text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-50"
            >
              <Eye className="w-4 h-4 shrink-0" />
              <span>Preview JPG</span>
            </button>

            <button
              onClick={handleDownloadJpg}
              disabled={isExporting}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-bold transition shadow-lg shadow-amber-500/20 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Download JPG</span>
            </button>

            <button
              onClick={handleShareWhatsApp}
              disabled={isExporting}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#22c35e] text-slate-950 text-xs sm:text-sm font-extrabold transition shadow-lg shadow-emerald-500/25 cursor-pointer disabled:opacity-50"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>WhatsApp</span>
            </button>
          </div>
        </footer>
      </div>

      {/* Host Password Modal */}
      <AnimatePresence>
        {hostModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setHostModalOpen(false)}
          >
            <form
              onSubmit={handleUnlockHost}
              onClick={(e) => e.stopPropagation()}
              className="bg-slate-900 border border-white/15 rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-amber-400" />
                  Host Login
                </h3>
                <button
                  type="button"
                  onClick={() => setHostModalOpen(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <input
                type="password"
                autoFocus
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  setPasswordError(null);
                }}
                placeholder="Host password"
                className="w-full bg-slate-950 border border-white/15 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
              />
              {passwordError && (
                <p className="text-xs font-semibold text-rose-400">
                  {passwordError}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setHostModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Unlock
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bulk Paste 9 Teams Modal */}
      <AnimatePresence>
        {bulkModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div className="bg-slate-900 border border-white/15 rounded-2xl max-w-md w-full p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-white">
                  Paste 9 Teams
                </h3>
                <button
                  onClick={() => setBulkModalOpen(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <textarea
                rows={9}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                className="w-full bg-slate-950 border border-white/15 focus:border-emerald-400 rounded-xl p-3 text-sm text-white outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setBulkModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleApplyBulkTeams}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Apply
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Visual JPG Poster Preview Modal */}
      <AnimatePresence>
        {posterPreviewUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
            onClick={() => {
              URL.revokeObjectURL(posterPreviewUrl);
              setPosterPreviewUrl(null);
            }}
          >
            <div
              className="bg-slate-900 border border-white/15 rounded-2xl max-w-4xl w-full p-3.5 sm:p-4 space-y-3.5 sm:space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm sm:text-base font-bold text-white">
                  CDPL Poster Preview
                </h3>
                <button
                  onClick={() => {
                    URL.revokeObjectURL(posterPreviewUrl);
                    setPosterPreviewUrl(null);
                  }}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <img
                src={posterPreviewUrl}
                alt="CDPL Group Draw Poster"
                className="w-full rounded-xl border border-white/10"
              />
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  onClick={handleDownloadJpg}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-bold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Download JPG
                </button>
                <button
                  onClick={handleShareWhatsApp}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#25D366] hover:bg-[#22c35e] text-slate-950 text-xs sm:text-sm font-bold cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  WhatsApp
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
