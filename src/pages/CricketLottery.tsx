import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Sparkles,
  Download,
  Share2,
  Radio,
  Copy,
  Check,
  RotateCcw,
  Undo2,
  Users,
  Edit3,
  Lock,
  Unlock,
  ClipboardPaste,
  Eye,
  AlertCircle,
  X,
  Timer,
  KeyRound,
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
  hostKey: string;
  updatedAt: number;
}

const FIXED_ROOM_ID = "CDPL-LIVE";
const FIXED_HOST_KEY = "cdpl-official-host-2026";
const HOST_PASSWORD =
  (import.meta.env.VITE_CDPL_HOST_PASSWORD as string | undefined)?.trim() ||
  "CDPL2026";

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
  { label: "1 min", sec: 60 },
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
  }
> = {
  A: {
    name: "Group A",
    ring: "border-emerald-400/50",
    bg: "from-emerald-600/25 to-slate-950/80",
    badge: "bg-emerald-500/25 text-emerald-200 border-emerald-400/40",
    text: "text-emerald-300",
    glow: "shadow-emerald-500/25",
  },
  B: {
    name: "Group B",
    ring: "border-sky-400/50",
    bg: "from-sky-600/25 to-slate-950/80",
    badge: "bg-sky-500/25 text-sky-200 border-sky-400/40",
    text: "text-sky-300",
    glow: "shadow-sky-500/25",
  },
  C: {
    name: "Group C",
    ring: "border-amber-400/50",
    bg: "from-amber-500/25 to-slate-950/80",
    badge: "bg-amber-500/25 text-amber-200 border-amber-400/40",
    text: "text-amber-300",
    glow: "shadow-amber-500/25",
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

export function CricketLottery() {
  const [tournamentName, setTournamentName] = useState(
    "CDPL — Chanchal Division Premier League"
  );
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

  // Fireworks trigger counter
  const [fireworkKey, setFireworkKey] = useState(0);

  // Host password authentication (persisted in sessionStorage)
  const [isRoomHost, setIsRoomHost] = useState<boolean>(() => {
    return sessionStorage.getItem("cdpl_host_unlocked") === "true";
  });
  const [hostModalOpen, setHostModalOpen] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Live room status
  const [liveStatus, setLiveStatus] = useState<
    "connecting" | "live" | "waiting" | "error"
  >("connecting");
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

  // Set browser tab title to "CDPL Online Draw"
  useEffect(() => {
    const prevTitle = document.title;
    document.title = "CDPL Online Draw";
    return () => {
      document.title = prevTitle;
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4500);
  };

  // Fixed Viewer URL for the single CDPL tournament
  const viewerUrl = `${window.location.origin}/cdpl`;

  // Subscribe to fixed Firestore room CDPL-LIVE
  useEffect(() => {
    const roomRef = doc(db, "lottery_rooms", FIXED_ROOM_ID);
    const unsub = onSnapshot(
      roomRef,
      (snap) => {
        if (!snap.exists()) {
          setLiveStatus(isRoomHost ? "live" : "waiting");
          setLiveError(null);
          return;
        }
        const data = snap.data() as RoomState;
        setLiveStatus("live");
        setLiveError(null);

        // Viewers always mirror Firestore; host hydrates once on initial load
        if (!isRoomHost || !initialSyncDoneRef.current) {
          initialSyncDoneRef.current = true;
          setTournamentName(data.tournamentName);
          setTeams(data.teams);
          setGroups(data.groups);
          setHistory(data.history || []);
          setActiveGroup(data.activeGroup);
          setPhase((prev) => {
            if (
              prev === "spinning" &&
              (data.phase === "revealed" || data.phase === "completed")
            ) {
              setFireworkKey((k) => k + 1);
            }
            return data.phase;
          });
          setHighlightedTeam(data.highlightedTeam ?? null);
          setLastPicked(data.lastPicked ?? null);
          const dur =
            typeof data.spinDurationSec === "number" ? data.spinDurationSec : 10;
          setSpinDurationSec(dur);
          if (data.phase === "spinning") {
            const token = data.revealEndsAt ?? data.updatedAt;
            if (lastRemoteSpinTokenRef.current !== token) {
              lastRemoteSpinTokenRef.current = token;
              setRevealEndsAt(Date.now() + dur * 1000);
            }
          } else {
            lastRemoteSpinTokenRef.current = null;
            setRevealEndsAt(null);
          }
        }
      },
      (err) => {
        console.error("Lottery room listener error:", err);
        setLiveStatus("error");
        setLiveError(
          "Live sync unavailable (check Firestore rules). Continuing in local mode."
        );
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

  // Dynamic random-speed decelerating shuffle + countdown for both host and live viewers
  useEffect(() => {
    if (phase !== "spinning" || !revealEndsAt) {
      setRemainingMs(0);
      return;
    }

    const totalMs = Math.max(1000, spinDurationSec * 1000);
    const tick = () => {
      const left = Math.min(totalMs, Math.max(0, revealEndsAt - Date.now()));
      setRemainingMs(left);
    };
    tick();
    const countdownId = window.setInterval(tick, 100);

    let cancelled = false;
    const pool = [...remainingTeams];

    const scheduleShuffle = () => {
      if (cancelled || pool.length === 0) return;
      const now = Date.now();
      const left = Math.max(0, revealEndsAt - now);
      if (left <= 80) return;

      const nextTeam = pickRandomDifferent(pool, lastHighlightRef.current);
      lastHighlightRef.current = nextTeam;
      setHighlightedTeam(nextTeam);

      const progress = Math.min(1, Math.max(0, 1 - left / totalMs));
      const baseDelay = 45 + Math.pow(progress, 2.4) * 340;
      const jitter = (Math.random() - 0.35) * (40 + progress * 90);
      const nextDelay = Math.max(40, Math.min(left - 40, baseDelay + jitter));

      shuffleTimeoutRef.current = window.setTimeout(scheduleShuffle, nextDelay);
    };

    if (pool.length > 0) {
      scheduleShuffle();
    }

    return () => {
      cancelled = true;
      window.clearInterval(countdownId);
      if (shuffleTimeoutRef.current) {
        window.clearTimeout(shuffleTimeoutRef.current);
        shuffleTimeoutRef.current = null;
      }
    };
  }, [phase, revealEndsAt, spinDurationSec, remainingTeams]);

  useEffect(() => {
    return () => {
      if (shuffleTimeoutRef.current) window.clearTimeout(shuffleTimeoutRef.current);
      if (revealTimeoutRef.current) window.clearTimeout(revealTimeoutRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const totalDrawn = groups.A.length + groups.B.length + groups.C.length;
  const allComplete = totalDrawn === 9;

  const pushRoomState = async (next: Partial<RoomState>) => {
    if (!isRoomHost) return;

    const payload: RoomState = {
      tournamentName: next.tournamentName ?? tournamentName,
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
      hostKey: FIXED_HOST_KEY,
      updatedAt: Date.now(),
    };

    try {
      await setDoc(doc(db, "lottery_rooms", FIXED_ROOM_ID), payload);
      setLiveStatus("live");
      setLiveError(null);
    } catch (err) {
      console.error("Failed to sync lottery room:", err);
      setLiveStatus("error");
      setLiveError(
        "Live sync unavailable (check Firestore rules). Continuing in local mode."
      );
    }
  };

  const handleUnlockHost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput.trim() !== HOST_PASSWORD) {
      setPasswordError("Incorrect host password.");
      return;
    }
    sessionStorage.setItem("cdpl_host_unlocked", "true");
    setIsRoomHost(true);
    setHostModalOpen(false);
    setPasswordInput("");
    setPasswordError(null);
    showToast("Host mode unlocked!");
  };

  const handleLockHost = () => {
    sessionStorage.removeItem("cdpl_host_unlocked");
    setIsRoomHost(false);
    showToast("Switched to Viewer mode.");
  };

  const handleCopyViewerLink = async () => {
    try {
      await navigator.clipboard.writeText(viewerUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      showToast("Viewer link copied!");
    } catch {
      showToast("Copy failed — copy the URL from your address bar.");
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
      showToast(`Please enter exactly 9 team names (found ${parsed.length}).`);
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
    showToast("9 teams updated!");
  };

  const handleLockTeams = async () => {
    const cleaned = teams.map((t, i) => t.trim() || `Team ${i + 1}`);
    const unique = new Set(cleaned.map((t) => t.toLowerCase()));
    if (unique.size !== 9) {
      showToast("Team names must be unique before starting the draw.");
      return;
    }
    setTeams(cleaned);
    setPhase("ready");
    await pushRoomState({ teams: cleaned, phase: "ready" });
  };

  const handleEditTeams = async () => {
    if (totalDrawn > 0) {
      showToast("Reset the draw first to edit team names.");
      return;
    }
    setPhase("setup");
    await pushRoomState({ phase: "setup" });
  };

  const handleSelectGroup = async (g: GroupId) => {
    if (!isRoomHost || phase === "spinning") return;
    if (groups[g].length >= 3) {
      showToast(`Group ${g} already has 3 teams.`);
      return;
    }
    setActiveGroup(g);
    await pushRoomState({ activeGroup: g });
  };

  const handleDraw = async () => {
    if (!isRoomHost || phase === "spinning" || remainingTeams.length === 0) {
      return;
    }
    const targetGroup = getNextAvailableGroup(groups, activeGroup);
    if (groups[targetGroup].length >= 3) {
      showToast("All groups are full!");
      return;
    }

    if (targetGroup !== activeGroup) {
      setActiveGroup(targetGroup);
    }

    const durationSec = Math.max(1, Math.min(300, spinDurationSec));
    const endsAt = Date.now() + durationSec * 1000;
    const pool = [...remainingTeams];

    // Seed initial highlight so lastHighlightRef is always valid
    const initialPick = pickCryptoRandom(pool);
    lastHighlightRef.current = initialPick;
    setHighlightedTeam(initialPick);

    setPhase("spinning");
    setLastPicked(null);
    setRevealEndsAt(endsAt);

    await pushRoomState({
      activeGroup: targetGroup,
      phase: "spinning",
      lastPicked: null,
      revealEndsAt: endsAt,
      spinDurationSec: durationSec,
    });

    if (revealTimeoutRef.current) window.clearTimeout(revealTimeoutRef.current);

    revealTimeoutRef.current = window.setTimeout(() => {
      // Stop shuffling and select the exact team that was last shown
      if (shuffleTimeoutRef.current) {
        window.clearTimeout(shuffleTimeoutRef.current);
        shuffleTimeoutRef.current = null;
      }

      const candidate = lastHighlightRef.current;
      const winner =
        candidate && pool.includes(candidate)
          ? candidate
          : pickCryptoRandom(pool);

      const nextGroups: LotteryGroups = {
        A: [...groups.A],
        B: [...groups.B],
        C: [...groups.C],
      };
      nextGroups[targetGroup].push(winner);

      const pick: PickRecord = { team: winner, group: targetGroup };
      const nextHistory = [...history, pick];
      const nextTotal =
        nextGroups.A.length + nextGroups.B.length + nextGroups.C.length;
      const nextPhase: DrawPhase = nextTotal === 9 ? "completed" : "revealed";
      const nextActive = getNextAvailableGroup(nextGroups, targetGroup);

      setHighlightedTeam(winner);
      setGroups(nextGroups);
      setHistory(nextHistory);
      setLastPicked(pick);
      setRevealEndsAt(null);
      setPhase(nextPhase);
      setActiveGroup(nextActive);
      setFireworkKey((k) => k + 1);

      void pushRoomState({
        groups: nextGroups,
        history: nextHistory,
        lastPicked: pick,
        highlightedTeam: winner,
        revealEndsAt: null,
        phase: nextPhase,
        activeGroup: nextActive,
      });
    }, durationSec * 1000);
  };

  const handleUndo = async () => {
    if (!isRoomHost || phase === "spinning" || history.length === 0) return;
    const last = history[history.length - 1];
    const nextHistory = history.slice(0, -1);
    const nextGroups: LotteryGroups = {
      A: groups.A.filter((t) => !(last.group === "A" && t === last.team)),
      B: groups.B.filter((t) => !(last.group === "B" && t === last.team)),
      C: groups.C.filter((t) => !(last.group === "C" && t === last.team)),
    };
    const nextLast = nextHistory[nextHistory.length - 1] ?? null;

    setGroups(nextGroups);
    setHistory(nextHistory);
    setLastPicked(nextLast);
    setHighlightedTeam(null);
    setRevealEndsAt(null);
    setActiveGroup(last.group);
    setPhase("ready");

    await pushRoomState({
      groups: nextGroups,
      history: nextHistory,
      lastPicked: nextLast,
      highlightedTeam: null,
      revealEndsAt: null,
      activeGroup: last.group,
      phase: "ready",
    });
    showToast(`Undid ${last.team} from Group ${last.group}`);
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
    showToast("Draw reset! All 9 teams are back in the pool.");
  };

  const handleDownloadJpg = async () => {
    try {
      setIsExporting(true);
      await downloadLotteryPosterJpg({
        tournamentName,
        groups,
      });
      showToast("Downloaded cdpl-group-draw.jpg!");
    } catch {
      showToast("Could not generate JPG poster.");
    } finally {
      setIsExporting(false);
    }
  };

  const handlePreviewPoster = async () => {
    try {
      setIsExporting(true);
      const blob = await generatePosterJpgBlob({
        tournamentName,
        groups,
      });
      if (posterPreviewUrl) URL.revokeObjectURL(posterPreviewUrl);
      setPosterPreviewUrl(URL.createObjectURL(blob));
    } catch {
      showToast("Could not render poster preview.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleShareWhatsApp = async () => {
    try {
      setIsExporting(true);
      const result = await shareLotteryToWhatsApp(
        { tournamentName, groups },
        viewerUrl
      );
      if (result === "native-share") {
        showToast("Shared JPG & group draw!");
      } else if (result === "wa-link-clipboard") {
        showToast(
          "WhatsApp opened & poster copied to clipboard — press Ctrl+V in your group!"
        );
      } else if (result === "wa-link-download") {
        showToast(
          "WhatsApp opened & JPG downloaded — attach the JPG in your group!"
        );
      }
    } catch {
      showToast("Failed to prepare WhatsApp share.");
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
    <div className="min-h-screen text-slate-100 relative overflow-x-hidden selection:bg-emerald-500/30">
      {/* Real-Life Night Cricket Stadium Background + Dark Overlay Scrim */}
      <div
        className="pointer-events-none fixed inset-0 bg-cover bg-center bg-no-repeat scale-105"
        style={{ backgroundImage: `url(${stadiumBg})` }}
      />
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(2,10,18,0.72) 0%, rgba(4,24,16,0.58) 45%, rgba(2,12,10,0.86) 100%)",
        }}
      />

      {/* Fireworks Celebration Canvas */}
      <FireworksOverlay triggerKey={fireworkKey} grandFinale={allComplete} />

      {/* Toast notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="fixed top-3 left-3 right-3 sm:left-auto sm:right-4 z-50 sm:max-w-sm bg-slate-950/95 border border-emerald-400/50 text-emerald-100 px-4 py-3 rounded-xl shadow-2xl backdrop-blur-md text-xs sm:text-sm font-medium flex items-center gap-2.5"
          >
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative z-10 max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-7 space-y-4 sm:space-y-6">
        {/* Clean Top Header Bar (Logo + Title + Status + Host Lock/Unlock) */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-950/70 border border-white/15 rounded-2xl p-3.5 sm:p-5 backdrop-blur-xl shadow-2xl">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full p-0.5 bg-gradient-to-br from-amber-300 via-amber-500 to-emerald-500 shadow-lg shadow-amber-500/25 shrink-0">
              <img
                src={cdplLogo}
                alt="CDPL Official Logo"
                className="w-full h-full rounded-full object-cover bg-slate-950"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider px-2 sm:px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40">
                  CDPL Official Draw
                </span>
                {liveStatus === "live" && (
                  <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-2 sm:px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-400/35">
                    <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
                    Live
                  </span>
                )}
                {!isRoomHost ? (
                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/30">
                    <Eye className="w-3 h-3" />
                    Viewer Mode
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                    <Unlock className="w-3 h-3" />
                    Host Active
                  </span>
                )}
              </div>

              {isRoomHost && phase === "setup" ? (
                <input
                  type="text"
                  value={tournamentName}
                  onChange={(e) => setTournamentName(e.target.value)}
                  maxLength={80}
                  className="mt-1.5 w-full max-w-lg bg-white/5 border border-white/20 focus:border-amber-400 rounded-lg px-2.5 py-1 text-base sm:text-2xl font-extrabold text-white outline-none"
                  placeholder="CDPL — Chanchal Division Premier League"
                />
              ) : (
                <h1 className="mt-1 text-base sm:text-2xl font-extrabold text-white tracking-tight truncate">
                  {tournamentName}
                </h1>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end shrink-0">
            {isRoomHost ? (
              <button
                onClick={handleLockHost}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 border border-white/15 text-xs sm:text-sm font-semibold transition cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 text-amber-300" />
                Lock Host
              </button>
            ) : (
              <button
                onClick={() => {
                  setPasswordError(null);
                  setPasswordInput("");
                  setHostModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/40 text-xs sm:text-sm font-bold transition cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Host Login
              </button>
            )}
          </div>
        </header>

        {liveError && (
          <div className="flex items-center gap-2.5 bg-amber-500/15 border border-amber-400/40 text-amber-100 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm backdrop-blur-md">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-300" />
            <span>{liveError}</span>
          </div>
        )}

        {/* Motion Graphics Suspense & Reveal Stage */}
        <AnimatePresence mode="wait">
          {phase === "spinning" && (
            <motion.div
              key="spinning"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative overflow-hidden bg-slate-950/85 border-2 border-amber-400/70 rounded-2xl p-4 sm:p-6 text-center shadow-2xl shadow-amber-500/20 backdrop-blur-xl"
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

              <div className="relative z-10 flex flex-col items-center gap-2.5 sm:gap-3">
                <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{
                      repeat: Infinity,
                      duration: 0.75,
                      ease: "linear",
                    }}
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-rose-500 to-red-800 border-2 border-rose-200/70 flex items-center justify-center shadow-lg shadow-rose-500/40"
                  >
                    <div className="w-full h-0.5 border-t-2 border-dashed border-white/85 rotate-45" />
                  </motion.div>

                  <span className="text-xs sm:text-sm font-extrabold uppercase tracking-widest text-amber-300">
                    Drawing for {GROUP_META[activeGroup].name}
                  </span>

                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/25 border border-rose-400/50 text-rose-200 font-mono text-xs sm:text-sm font-extrabold">
                    <Timer className="w-3.5 h-3.5" />
                    {formatCountdown(remainingMs)}
                  </span>
                </div>

                <motion.p
                  key={highlightedTeam}
                  initial={{ scale: 0.9, opacity: 0.65, y: 4 }}
                  animate={{ scale: 1.05, opacity: 1, y: 0 }}
                  transition={{ duration: 0.08 }}
                  className="text-xl sm:text-4xl font-black tracking-tight text-white drop-shadow-lg px-2"
                >
                  {highlightedTeam || "Shuffling Teams..."}
                </motion.p>

                <div className="w-full max-w-md h-2 rounded-full bg-white/10 overflow-hidden mt-1">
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
              initial={{ opacity: 0, y: -14, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 280, damping: 18 }}
              className="relative overflow-hidden bg-gradient-to-r from-emerald-950/90 via-slate-950/90 to-amber-950/90 border-2 border-amber-400/70 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xl backdrop-blur-xl"
            >
              <motion.div
                aria-hidden
                initial={{ scale: 0.3, opacity: 0.8 }}
                animate={{ scale: 2.2, opacity: 0 }}
                transition={{ duration: 1.1, ease: "easeOut" }}
                className="pointer-events-none absolute left-10 top-1/2 -translate-y-1/2 w-24 h-24 rounded-full border-2 border-amber-300"
              />

              <div className="relative z-10 flex items-center gap-3.5 w-full sm:w-auto">
                <motion.div
                  initial={{ rotate: -35, scale: 0.5 }}
                  animate={{ rotate: 0, scale: 1 }}
                  transition={{ type: "spring", stiffness: 320, damping: 12 }}
                  className="w-11 h-11 rounded-full bg-amber-400/25 border border-amber-300/60 flex items-center justify-center shrink-0 shadow-lg shadow-amber-400/20"
                >
                  <Sparkles className="w-5 h-5 text-amber-300" />
                </motion.div>
                <div className="min-w-0">
                  <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-emerald-300">
                    {allComplete
                      ? "Final Pick — All 3 Groups Complete!"
                      : "Official Draw Reveal"}
                  </p>
                  <p className="text-base sm:text-2xl font-black text-white break-words whitespace-normal leading-snug">
                    {lastPicked.team}{" "}
                    <span className="text-slate-400 font-normal">→</span>{" "}
                    <span className={GROUP_META[lastPicked.group].text}>
                      {GROUP_META[lastPicked.group].name}
                    </span>
                  </p>
                </div>
              </div>
              {allComplete && (
                <button
                  onClick={handleShareWhatsApp}
                  className="relative z-10 w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#22c35e] text-slate-950 text-xs sm:text-sm font-extrabold transition cursor-pointer shadow-lg"
                >
                  <Share2 className="w-4 h-4" />
                  Send Final Draw to WhatsApp
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main 2-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
          {/* Left: 9 Teams Pool & Host Controls */}
          <section className="lg:col-span-5 bg-slate-950/70 border border-white/15 rounded-2xl p-4 sm:p-5 flex flex-col gap-4 sm:gap-5 backdrop-blur-xl shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-400 shrink-0" />
                <h2 className="text-base sm:text-lg font-bold text-white">
                  Teams Pool ({remainingTeams.length}/9 left)
                </h2>
              </div>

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
                  Edit Teams
                </button>
              )}
            </div>

            {/* 9 Teams Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-2 gap-2">
              {teams.map((team, idx) => {
                const pickedGroup = assignedMap.get(team);
                const isHighlighted =
                  phase === "spinning" && highlightedTeam === team;

                if (isRoomHost && phase === "setup") {
                  return (
                    <div key={idx} className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-500">
                        {idx + 1}.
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
                    animate={isHighlighted ? { scale: 1.05 } : { scale: 1 }}
                    className={`rounded-xl px-2.5 sm:px-3 py-2.5 border transition flex items-center justify-between gap-1.5 ${
                      isHighlighted
                        ? "bg-amber-400 text-slate-950 border-amber-200 shadow-lg shadow-amber-400/50 font-black"
                        : pickedGroup
                        ? "bg-white/[0.03] border-white/5 text-slate-500 opacity-50"
                        : "bg-slate-900/80 border-white/15 text-white font-bold"
                    }`}
                  >
                    <span className="text-[11px] sm:text-xs font-bold break-words whitespace-normal leading-snug">
                      {team}
                    </span>
                    {pickedGroup && (
                      <span
                        className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded border shrink-0 ${GROUP_META[pickedGroup].badge}`}
                      >
                        {pickedGroup}
                      </span>
                    )}
                  </motion.div>
                );
              })}
            </div>

            {/* Host Draw Controls */}
            {isRoomHost ? (
              phase === "setup" ? (
                <button
                  onClick={handleLockTeams}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  Lock Teams & Open Draw
                </button>
              ) : (
                <div className="space-y-4 pt-2 border-t border-white/10">
                  <div>
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                      1. Select Group for Next Draw
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {(["A", "B", "C"] as GroupId[]).map((g) => {
                        const count = groups[g].length;
                        const isFull = count >= 3;
                        const isSelected = activeGroup === g && !isFull;
                        return (
                          <button
                            key={g}
                            onClick={() => handleSelectGroup(g)}
                            disabled={isFull || phase === "spinning"}
                            className={`py-2.5 px-2 sm:px-3 rounded-xl border text-xs sm:text-sm font-bold transition flex flex-col items-center gap-0.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                              isSelected
                                ? `bg-gradient-to-b ${GROUP_META[g].bg} ${GROUP_META[g].ring} text-white shadow-lg ${GROUP_META[g].glow}`
                                : "bg-slate-900/70 border-white/10 text-slate-300 hover:border-white/25"
                            }`}
                          >
                            <span>Group {g}</span>
                            <span className="text-[11px] font-medium opacity-80">
                              {isFull ? "Full (3/3)" : `${count}/3`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <Timer className="w-3.5 h-3.5 text-amber-400" />
                        2. Set Time to Reveal
                      </p>
                      <span className="text-xs font-mono font-bold text-amber-300">
                        {spinDurationSec}s
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      {TIMER_PRESETS.map((preset) => (
                        <button
                          key={preset.sec}
                          type="button"
                          disabled={phase === "spinning"}
                          onClick={() => setSpinDurationSec(preset.sec)}
                          className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer disabled:opacity-40 ${
                            spinDurationSec === preset.sec
                              ? "bg-amber-400 text-slate-950 border-amber-300"
                              : "bg-slate-900/70 text-slate-300 border-white/10 hover:border-white/25"
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                      <div className="flex items-center gap-1 ml-auto">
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
                          className="w-14 sm:w-16 bg-slate-900/90 border border-white/15 focus:border-amber-400 rounded-lg px-2 py-1.5 text-xs font-bold text-white text-center outline-none"
                        />
                        <span className="text-[11px] text-slate-400">sec</span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={handleDraw}
                    disabled={allComplete || phase === "spinning"}
                    className="w-full py-4 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 hover:from-amber-300 hover:to-orange-400 disabled:from-slate-700 disabled:to-slate-700 disabled:text-slate-400 text-slate-950 font-black text-sm sm:text-base tracking-wide flex items-center justify-center gap-2 shadow-xl shadow-amber-500/25 transition cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Sparkles className="w-5 h-5" />
                    {allComplete
                      ? "All 9 Teams Drawn!"
                      : phase === "spinning"
                      ? `Revealing in ${formatCountdown(remainingMs)}...`
                      : `Draw Team for Group ${activeGroup}`}
                  </button>

                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={handleUndo}
                      disabled={history.length === 0 || phase === "spinning"}
                      className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 transition cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      Undo Last
                    </button>
                    <button
                      onClick={handleResetDraw}
                      disabled={totalDrawn === 0 || phase === "spinning"}
                      className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-rose-500/15 disabled:opacity-40 border border-white/10 hover:border-rose-400/30 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 transition cursor-pointer disabled:cursor-not-allowed"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset Draw
                    </button>
                  </div>
                </div>
              )
            ) : (
              <div className="pt-3 border-t border-white/10 text-xs text-slate-300 flex items-center gap-2">
                <Radio className="w-4 h-4 text-rose-400 animate-pulse shrink-0" />
                <span>
                  {liveStatus === "waiting"
                    ? "Waiting for host to start the CDPL draw..."
                    : "Watching live draw — groups update automatically as the host picks each team."}
                </span>
              </div>
            )}
          </section>

          {/* Right: Group A, B, C Cards */}
          <section className="lg:col-span-7 grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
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
                  } backdrop-blur-xl flex flex-col justify-between transition shadow-2xl`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3 sm:mb-4">
                      <h3 className={`text-base sm:text-lg font-black tracking-tight ${meta.text}`}>
                        {meta.name}
                      </h3>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${meta.badge}`}
                      >
                        {groupTeams.length}/3
                      </span>
                    </div>

                    <div className="space-y-2.5 sm:space-y-3">
                      {[0, 1, 2].map((slot) => {
                        const teamName = groupTeams[slot];
                        return (
                          <div
                            key={slot}
                            className={`rounded-xl px-3 py-3 sm:py-3.5 border flex items-center gap-2.5 sm:gap-3 min-h-[48px] sm:min-h-[54px] transition ${
                              teamName
                                ? "bg-slate-950/75 border-white/20 shadow-sm"
                                : "bg-slate-950/35 border-dashed border-white/15"
                            }`}
                          >
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                                teamName ? meta.badge : "bg-white/5 text-slate-500"
                              }`}
                            >
                              {slot + 1}
                            </span>
                            {teamName ? (
                              <motion.span
                                initial={{ opacity: 0, x: -10, scale: 0.92 }}
                                animate={{ opacity: 1, x: 0, scale: 1 }}
                                transition={{ type: "spring", stiffness: 260, damping: 18 }}
                                className="font-extrabold text-xs sm:text-sm text-white break-words whitespace-normal leading-snug"
                              >
                                {teamName}
                              </motion.span>
                            ) : (
                              <span className="text-xs font-medium text-slate-400/70">
                                Empty slot
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {isTarget && (
                    <div className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-white/10 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-center text-amber-200">
                      Active Draw Target
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        </div>

        {/* Bottom Action Bar (Share, Poster JPG, Fixed Viewer Link) */}
        <footer className="bg-slate-950/75 border border-white/15 rounded-2xl p-3.5 sm:p-4 backdrop-blur-xl shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-400 flex items-center gap-2">
            <Radio className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">
              Fixed Viewer Link:{" "}
              <strong className="text-slate-200 font-mono">
                {viewerUrl}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button
              onClick={handleCopyViewerLink}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 border border-white/15 text-xs sm:text-sm font-semibold transition cursor-pointer"
            >
              {copiedLink ? (
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <Copy className="w-4 h-4 shrink-0" />
              )}
              <span>{copiedLink ? "Copied Link" : "Copy Viewer Link"}</span>
            </button>

            <button
              onClick={handlePreviewPoster}
              disabled={isExporting}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 border border-white/15 text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-50"
            >
              <Eye className="w-4 h-4 shrink-0" />
              <span>Preview JPG</span>
            </button>

            <button
              onClick={handleDownloadJpg}
              disabled={isExporting}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-bold transition shadow-lg shadow-amber-500/25 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Download JPG</span>
            </button>

            <button
              onClick={handleShareWhatsApp}
              disabled={isExporting}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 rounded-xl bg-[#25D366] hover:bg-[#22c35e] text-slate-950 text-xs sm:text-sm font-extrabold transition shadow-lg shadow-emerald-500/25 cursor-pointer disabled:opacity-50"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>Share to WhatsApp</span>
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
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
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
              <p className="text-xs text-slate-400">
                Enter the CDPL host password to control the live draw.
              </p>
              <input
                type="password"
                autoFocus
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  setPasswordError(null);
                }}
                placeholder="Enter host password"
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
                  Unlock Host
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
                <h3 className="text-lg font-bold text-white">Paste 9 Team Names</h3>
                <button
                  onClick={() => setBulkModalOpen(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-xs text-slate-400">
                Enter one team name per line (exactly 9 unique teams).
              </p>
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
                  Apply Teams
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
                <h3 className="text-sm sm:text-base font-bold text-white">
                  CDPL Cricket Poster JPG Preview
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
                  Share to WhatsApp
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
