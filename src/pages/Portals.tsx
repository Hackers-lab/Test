import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Globe,
  ExternalLink,
  Search,
  Plus,
  Copy,
  Check,
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Trash2,
  Building2,
  Gauge,
  Activity,
  Headphones,
  Layers,
  X,
  LogIn,
  Loader2,
  Database,
} from 'lucide-react';
import {
  collection,
  query,
  where,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
} from 'firebase/firestore';
import { db, signInWithGoogle } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { PageTransition } from '../App';
import {
  DEFAULT_PORTALS,
  PORTAL_CATEGORIES,
  type PortalCategory,
  type PortalItem,
} from '../data/defaultPortals';
import { cn } from '../lib/utils';

const ADMIN_EMAIL = 'pramod.theroxtar@gmail.com';

const CATEGORY_STYLES: Record<
  PortalCategory,
  { badge: string; iconBg: string; iconColor: string; accent: string }
> = {
  'Core & ERP': {
    badge: 'bg-blue-50 text-blue-700 border-blue-200/70',
    iconBg: 'bg-blue-50 border-blue-200/60',
    iconColor: 'text-blue-700',
    accent: 'from-blue-600 via-indigo-500 to-cyan-500',
  },
  'Smart Metering & AMI': {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
    iconBg: 'bg-emerald-50 border-emerald-200/60',
    iconColor: 'text-emerald-700',
    accent: 'from-emerald-600 via-teal-500 to-cyan-500',
  },
  'Operations & Field': {
    badge: 'bg-amber-50 text-amber-800 border-amber-200/70',
    iconBg: 'bg-amber-50 border-amber-200/60',
    iconColor: 'text-amber-700',
    accent: 'from-amber-500 via-orange-500 to-rose-500',
  },
  'Support & Communication': {
    badge: 'bg-violet-50 text-violet-700 border-violet-200/70',
    iconBg: 'bg-violet-50 border-violet-200/60',
    iconColor: 'text-violet-700',
    accent: 'from-violet-600 via-purple-500 to-indigo-500',
  },
  'Intranet Portals': {
    badge: 'bg-cyan-50 text-cyan-800 border-cyan-200/70',
    iconBg: 'bg-cyan-50 border-cyan-200/60',
    iconColor: 'text-cyan-700',
    accent: 'from-cyan-600 via-sky-500 to-blue-600',
  },
  Other: {
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    iconBg: 'bg-slate-100 border-slate-200',
    iconColor: 'text-slate-700',
    accent: 'from-slate-600 via-slate-500 to-blue-500',
  },
};

function getCategoryIcon(category: PortalCategory) {
  switch (category) {
    case 'Core & ERP':
      return Building2;
    case 'Smart Metering & AMI':
      return Gauge;
    case 'Operations & Field':
      return Activity;
    case 'Support & Communication':
      return Headphones;
    case 'Intranet Portals':
      return Globe;
    default:
      return Globe;
  }
}

function getHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return rawUrl;
  }
}

function slugifyId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'portal'}-${Date.now().toString(36)}`;
}

export function Portals() {
  const { user, loading: authLoading } = useAuth();
  const isAdmin = user?.email === ADMIN_EMAIL;

  const [approvedDocs, setApprovedDocs] = useState<PortalItem[]>([]);
  const [adminAllDocs, setAdminAllDocs] = useState<PortalItem[]>([]);
  const [myDocs, setMyDocs] = useState<PortalItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Suggest Portal modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formName, setFormName] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [formCategory, setFormCategory] = useState<PortalCategory>('Core & ERP');
  const [formDescription, setFormDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [seedingDefaults, setSeedingDefaults] = useState(false);

  // Subscribe to approved portals (requires sign-in per firestore.rules)
  useEffect(() => {
    if (!user) {
      setApprovedDocs([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const q = query(collection(db, 'portals'), where('status', '==', 'approved'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: PortalItem[] = [];
        snap.forEach((d) => {
          list.push({ id: d.id, ...d.data() } as PortalItem);
        });
        setApprovedDocs(list);
        setLoading(false);
      },
      (err) => {
        console.error('Error loading approved portals:', err);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [user]);

  // Subscribe to all portals for Admin moderation
  useEffect(() => {
    if (!isAdmin) {
      setAdminAllDocs([]);
      return;
    }
    const q = query(collection(db, 'portals'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: PortalItem[] = [];
        snap.forEach((d) => {
          list.push({ id: d.id, ...d.data() } as PortalItem);
        });
        setAdminAllDocs(list.sort((a, b) => b.createdAt - a.createdAt));
      },
      (err) => {
        console.error('Error loading admin portals:', err);
      }
    );
    return () => unsub();
  }, [isAdmin]);

  // Subscribe to current user's own submissions (so they can see pending/rejected status)
  useEffect(() => {
    if (!user || isAdmin) {
      setMyDocs([]);
      return;
    }
    const q = query(collection(db, 'portals'), where('submittedBy', '==', user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: PortalItem[] = [];
        snap.forEach((d) => {
          list.push({ id: d.id, ...d.data() } as PortalItem);
        });
        setMyDocs(list.sort((a, b) => b.createdAt - a.createdAt));
      },
      (err) => {
        console.error('Error loading user submissions:', err);
      }
    );
    return () => unsub();
  }, [user, isAdmin]);

  // Merge bundled defaults with Firestore approved portals (Firestore overrides defaults by ID)
  const mergedApprovedPortals = useMemo(() => {
    const map = new Map<string, PortalItem>();
    for (const item of DEFAULT_PORTALS) {
      map.set(item.id, item);
    }
    for (const item of approvedDocs) {
      map.set(item.id, item);
    }
    return Array.from(map.values()).sort((a, b) => a.createdAt - b.createdAt);
  }, [approvedDocs]);

  const pendingPortals = useMemo(
    () => adminAllDocs.filter((p) => p.status === 'pending'),
    [adminAllDocs]
  );

  const myPendingOrRejected = useMemo(
    () => myDocs.filter((p) => p.status !== 'approved'),
    [myDocs]
  );

  const filteredPortals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergedApprovedPortals.filter((portal) => {
      const matchesCategory =
        selectedCategory === 'All' || portal.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        portal.name.toLowerCase().includes(q) ||
        portal.url.toLowerCase().includes(q) ||
        portal.category.toLowerCase().includes(q) ||
        portal.description.toLowerCase().includes(q)
      );
    });
  }, [mergedApprovedPortals, searchQuery, selectedCategory]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: mergedApprovedPortals.length };
    for (const cat of PORTAL_CATEGORIES) {
      counts[cat] = mergedApprovedPortals.filter((p) => p.category === cat).length;
    }
    return counts;
  }, [mergedApprovedPortals]);

  const handleCopyUrl = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleSubmitPortal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSubmitError('');
    setSubmitSuccess('');

    const trimmedName = formName.trim();
    let trimmedUrl = formUrl.trim();
    if (!trimmedName) {
      setSubmitError('Please enter a portal name.');
      return;
    }
    if (!trimmedUrl) {
      setSubmitError('Please enter a portal URL.');
      return;
    }
    if (!/^https?:\/\//i.test(trimmedUrl)) {
      trimmedUrl = `https://${trimmedUrl}`;
    }
    try {
      new URL(trimmedUrl);
    } catch {
      setSubmitError('Please enter a valid URL (e.g. https://example.wbsedcl.in/).');
      return;
    }

    setSubmitting(true);
    try {
      const now = Date.now();
      const id = slugifyId(trimmedName);
      const payload: Omit<PortalItem, 'id' | 'isDefault'> = {
        name: trimmedName.slice(0, 100),
        url: trimmedUrl.slice(0, 500),
        category: formCategory,
        description: formDescription.trim().slice(0, 300),
        status: isAdmin ? 'approved' : 'pending',
        submittedBy: user.uid,
        submittedByName: user.displayName || user.email || 'User',
        submittedByEmail: user.email || '',
        createdAt: now,
        updatedAt: now,
      };
      await setDoc(doc(db, 'portals', id), payload);
      setFormName('');
      setFormUrl('');
      setFormDescription('');
      setSubmitSuccess(
        isAdmin
          ? 'Portal added and published immediately.'
          : 'Submitted! Your portal link is pending admin approval.'
      );
      setTimeout(() => {
        setIsModalOpen(false);
        setSubmitSuccess('');
      }, 1500);
    } catch (err: any) {
      setSubmitError(err?.message || 'Failed to submit portal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleModeration = async (
    id: string,
    nextStatus: 'approved' | 'rejected'
  ) => {
    try {
      await updateDoc(doc(db, 'portals', id), {
        status: nextStatus,
        updatedAt: Date.now(),
      });
    } catch (err) {
      console.error('Moderation update failed:', err);
    }
  };

  const handleDeletePortal = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'portals', id));
    } catch (err) {
      console.error('Delete portal failed:', err);
    }
  };

  const handleSeedDefaultsToFirestore = async () => {
    if (!isAdmin) return;
    setSeedingDefaults(true);
    try {
      const existingIds = new Set(adminAllDocs.map((d) => d.id));
      for (const item of DEFAULT_PORTALS) {
        if (!existingIds.has(item.id)) {
          const { id, isDefault: _isDefault, ...rest } = item;
          await setDoc(doc(db, 'portals', id), rest);
        }
      }
    } catch (err) {
      console.error('Error seeding defaults:', err);
    } finally {
      setSeedingDefaults(false);
    }
  };

  const unseededDefaultCount = useMemo(() => {
    if (!isAdmin) return 0;
    const existingIds = new Set(adminAllDocs.map((d) => d.id));
    return DEFAULT_PORTALS.filter((d) => !existingIds.has(d.id)).length;
  }, [isAdmin, adminAllDocs]);

  if (authLoading) {
    return (
      <PageTransition>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 flex items-center justify-center text-slate-500 gap-2 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
          Checking authentication...
        </div>
      </PageTransition>
    );
  }

  if (!user) {
    return (
      <PageTransition>
        <div className="max-w-lg mx-auto px-4 py-16">
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200/70 text-blue-700 flex items-center justify-center mx-auto mb-4">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900 mb-2">
              Sign In Required
            </h1>
            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              The Quick Access Portals directory contains internal and intranet links and is restricted to signed-in users.
            </p>
            <button
              type="button"
              onClick={() => signInWithGoogle()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors shadow-sm"
            >
              <LogIn className="w-4 h-4" />
              Sign in with Google
            </button>
          </div>
        </div>
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
        {/* Compact Header Bar */}
        <div className="relative rounded-xl bg-slate-900 text-white px-4 py-3.5 sm:px-5 sm:py-4 mb-4 overflow-hidden border border-slate-800">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(37,99,235,0.28),transparent_55%)] pointer-events-none" />
          <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-blue-500/15 border border-blue-400/30 text-blue-300 flex items-center justify-center shrink-0">
                <Globe className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-lg sm:text-xl font-extrabold tracking-tight">
                    Quick Access Portals
                  </h1>
                  <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-white/10 text-slate-200 text-[11px] font-mono">
                    {mergedApprovedPortals.length}
                  </span>
                </div>
                <p className="text-slate-300 text-xs truncate">
                  Curated directory of ERP, metering, operations &amp; intranet portals.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isAdmin && unseededDefaultCount > 0 && (
                <button
                  type="button"
                  onClick={handleSeedDefaultsToFirestore}
                  disabled={seedingDefaults}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition-colors disabled:opacity-60"
                >
                  {seedingDefaults ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Database className="w-3.5 h-3.5 text-cyan-400" />
                  )}
                  Sync {unseededDefaultCount} Defaults
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setSubmitError('');
                  setSubmitSuccess('');
                  setIsModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Suggest a Portal
              </button>
            </div>
          </div>
        </div>

        {/* Admin Moderation Queue */}
        {isAdmin && pendingPortals.length > 0 && (
          <section className="mb-8 rounded-2xl bg-amber-50/90 border border-amber-200 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-800">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Pending Admin Approvals ({pendingPortals.length})
                  </h2>
                  <p className="text-xs text-slate-600">
                    Review user-submitted portal links before publishing them to the directory.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingPortals.map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-amber-200/80 rounded-xl p-4 flex flex-col justify-between gap-3 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <h3 className="font-display font-bold text-slate-900 text-base">
                        {item.name}
                      </h3>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                        {item.category}
                      </span>
                    </div>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-700 hover:underline break-all inline-flex items-center gap-1 mb-2"
                    >
                      {item.url}
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                    {item.description && (
                      <p className="text-xs text-slate-600 mb-2">{item.description}</p>
                    )}
                    <p className="text-[11px] text-slate-500">
                      Submitted by <span className="font-medium text-slate-700">{item.submittedByName}</span>
                      {item.submittedByEmail ? ` (${item.submittedByEmail})` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleModeration(item.id, 'approved')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeration(item.id, 'rejected')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePortal(item.id)}
                      title="Delete submission"
                      className="inline-flex items-center justify-center p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* User's Own Pending / Rejected Submissions */}
        {!isAdmin && myPendingOrRejected.length > 0 && (
          <section className="mb-8 rounded-2xl bg-white border border-slate-200 p-5">
            <h2 className="font-display text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600" />
              Your Submitted Links
            </h2>
            <div className="flex flex-wrap gap-3">
              {myPendingOrRejected.map((item) => (
                <div
                  key={item.id}
                  className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                >
                  <span className="font-semibold text-slate-800">{item.name}</span>
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-full font-semibold capitalize',
                      item.status === 'pending'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-700'
                    )}
                  >
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Search & Category Filter Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
          <div className="relative w-full lg:max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search portals, domains..."
              className="w-full pl-8.5 pr-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {(['All', ...PORTAL_CATEGORIES] as const).map((cat) => {
              const count = categoryCounts[cat] ?? 0;
              if (cat !== 'All' && count === 0) return null;
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border transition-all',
                    active
                      ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
                  )}
                >
                  {cat === 'All' && <Layers className="w-3 h-3" />}
                  {cat}
                  <span
                    className={cn(
                      'px-1.5 rounded-full text-[10px] font-mono',
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Portals Card Grid */}
        {loading && mergedApprovedPortals.length === 0 ? (
          <div className="py-16 flex items-center justify-center text-slate-500 gap-2 text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
            Loading portals...
          </div>
        ) : filteredPortals.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
            <Globe className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="font-display text-lg font-bold text-slate-900 mb-1">
              No matching portals found
            </h3>
            <p className="text-sm text-slate-500 mb-4">
              Try adjusting your search or category filter, or suggest a new portal.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
              }}
              className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {filteredPortals.map((portal, index) => {
              const style = CATEGORY_STYLES[portal.category] || CATEGORY_STYLES.Other;
              const Icon = getCategoryIcon(portal.category);
              const hostname = getHostname(portal.url);
              const isCopied = copiedId === portal.id;
              const isStoredInDb = !portal.isDefault || adminAllDocs.some((d) => d.id === portal.id);

              return (
                <motion.article
                  key={portal.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.2,
                    delay: Math.min(index * 0.025, 0.2),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  whileHover={{ y: -2 }}
                  className="group relative bg-white border border-slate-200/90 hover:border-blue-300/90 hover:shadow-md hover:shadow-blue-950/5 rounded-xl p-3.5 flex flex-col overflow-hidden transition-all duration-200"
                >
                  {/* Top Gradient Accent */}
                  <div
                    className={cn(
                      'absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r opacity-0 group-hover:opacity-100 transition-opacity duration-200',
                      style.accent
                    )}
                  />

                  {/* Top Row: Icon + Category Badge */}
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div
                      className={cn(
                        'w-8 h-8 rounded-lg border flex items-center justify-center shrink-0',
                        style.iconBg
                      )}
                    >
                      <Icon className={cn('w-4 h-4', style.iconColor)} />
                    </div>

                    <div className="flex items-center gap-1 min-w-0">
                      <span
                        className={cn(
                          'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border truncate',
                          style.badge
                        )}
                      >
                        {portal.category}
                      </span>
                      {isAdmin && isStoredInDb && (
                        <button
                          type="button"
                          onClick={() => handleDeletePortal(portal.id)}
                          title="Remove portal from Firestore"
                          className="p-1 rounded-md text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Title & Hostname */}
                  <h2 className="font-display text-sm font-bold text-slate-900 tracking-tight mb-0.5 group-hover:text-blue-700 transition-colors truncate" title={portal.name}>
                    {portal.name}
                  </h2>
                  <p className="font-mono text-[11px] text-slate-400 truncate mb-1.5" title={portal.url}>
                    {hostname}
                  </p>

                  {/* Description */}
                  <p className="text-xs text-slate-600 leading-snug mb-3 flex-1 line-clamp-2">
                    {portal.description || 'Direct access link to enterprise portal.'}
                  </p>

                  {/* Action Footer */}
                  <div className="pt-2.5 border-t border-slate-100 flex items-center gap-1.5">
                    <a
                      href={portal.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-blue-700 text-white text-xs font-semibold transition-colors duration-150"
                    >
                      Open
                      <ExternalLink className="w-3 h-3" />
                    </a>

                    <button
                      type="button"
                      onClick={() => handleCopyUrl(portal.id, portal.url)}
                      title="Copy portal URL"
                      className={cn(
                        'inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors duration-150',
                        isCopied
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                      )}
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3 h-3" />
                          Copied
                        </>
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </div>

      {/* Suggest a Portal Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18 }}
              className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Suggest a Portal Link
                  </h2>
                  <p className="text-xs text-slate-500">
                    {isAdmin
                      ? 'As admin, your link will be published immediately.'
                      : 'Submissions are reviewed by the admin before appearing publicly.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6">
                {!user ? (
                  <div className="text-center py-4">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200/70 text-blue-700 flex items-center justify-center mx-auto mb-3">
                      <LogIn className="w-6 h-6" />
                    </div>
                    <h3 className="font-display font-bold text-slate-900 mb-1">
                      Sign in to suggest a portal
                    </h3>
                    <p className="text-sm text-slate-600 mb-5">
                      Please sign in with Google so we can attribute your submission and track approval.
                    </p>
                    <button
                      type="button"
                      onClick={() => signInWithGoogle()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors"
                    >
                      <LogIn className="w-4 h-4" />
                      Sign in with Google
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitPortal} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Portal Name *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={formName}
                        onChange={(e) => setFormName(e.target.value)}
                        placeholder="e.g. GIS Asset Portal"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Portal URL *
                      </label>
                      <input
                        type="url"
                        required
                        maxLength={500}
                        value={formUrl}
                        onChange={(e) => setFormUrl(e.target.value)}
                        placeholder="https://example.wbsedcl.in/"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Category
                      </label>
                      <select
                        value={formCategory}
                        onChange={(e) => setFormCategory(e.target.value as PortalCategory)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      >
                        {PORTAL_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Short Description (optional)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={300}
                        value={formDescription}
                        onChange={(e) => setFormDescription(e.target.value)}
                        placeholder="Briefly describe what this portal is used for..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-none"
                      />
                    </div>

                    {submitError && (
                      <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                        {submitError}
                      </p>
                    )}

                    {submitSuccess && (
                      <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                        {submitSuccess}
                      </p>
                    )}

                    <div className="flex items-center justify-end gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => setIsModalOpen(false)}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors disabled:opacity-60"
                      >
                        {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        {isAdmin ? 'Publish Portal' : 'Submit for Approval'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </PageTransition>
  );
}
