export const RELEASES_HUB_REPO = 'Hackers-lab/releases';

export interface ReleaseAsset {
  name: string;
  size: number;
  browser_download_url: string;
  download_url?: string;
  download_count: number;
}

export interface ReleaseItemData {
  id: number;
  name: string;
  tag_name: string;
  published_at: string;
  body: string;
  assets: ReleaseAsset[];
}

export interface RepoRecord {
  id: string;
  repoName: string;
  title: string;
  description?: string;
  createdAt?: number;
  webAppUrl?: string;
}

export const DEFAULT_REPOS: RepoRecord[] = [
  {
    id: 'hackers-lab_spotimageviewer',
    repoName: 'Hackers-lab/spotimageviewer',
    title: 'Spot Image Viewer',
    description:
      'Search meter images within a fraction of a second using consumer ID, name, meter number, or mobile number. Includes utilities like a theft bill calculator.',
    createdAt: 1,
  },
  {
    id: 'hackers-lab_estimator',
    repoName: 'Hackers-lab/estimator',
    title: 'Estimator',
    description:
      'Draw electrical lines on a canvas and automatically generate estimates. Features LT/HT lines, DTR structures, and allows exporting drawings and estimates to PDF and Excel.',
    createdAt: 2,
    webAppUrl: '/estimator/',
  },
  {
    id: 'hackers-lab_xvmd',
    repoName: 'Hackers-lab/xvmd',
    title: 'XVMD Windows 11 Assistant',
    description:
      'Windows 11 compatibility utility for Vidyut Manchitra (XVMD). Installs the required WMIC compatibility shim with one click and launches XVMD directly.',
    createdAt: 3,
  },
  {
    id: 'hackers-lab_autosetup',
    repoName: 'Hackers-lab/autosetup',
    title: 'Auto Setup WBTOOLS',
    description:
      'All-in-one Windows setup assistant (Win 7–11) for installing Java 7 & 8 with CRM security exceptions, SAP GUI 7.40 & 8.0 + profiles, Microsoft Office, Vidyut Manchitra + Win 11 WMIC fix, RealVNC, and optional tools.',
    createdAt: 4,
  },
];

// Offline fallback releases pointing to the central releases hub
export const REAL_FALLBACK_RELEASES: Record<string, ReleaseItemData[]> = {
  'Hackers-lab/spotimageviewer': [
    {
      id: 2072,
      name: 'Spot Image Viewer v20.72',
      tag_name: 'v20.72',
      published_at: '2026-11-19T08:08:23Z',
      body: '### Spot Image Viewer v20.72\n- Network folder addition validation and UNC accessibility fix.\n- Custom Excel report with Master record date range filters.\n- Verified Open DC/RC Fee detection and fee classification.',
      assets: [
        {
          name: 'SpotImageViewer_Setup_v20.72.exe',
          size: 53 * 1024 * 1024,
          browser_download_url:
            'https://github.com/Hackers-lab/releases/releases/download/spotimageviewer-v20.72/SpotImageViewer_Setup_v20.72.exe',
          download_count: 0,
        },
      ],
    },
    {
      id: 2071,
      name: 'Spot Image Viewer v20.71',
      tag_name: 'v20.71',
      published_at: '2026-10-09T09:51:16Z',
      body: '### Spot Image Viewer v20.71\n- Add Open DC/RC Fee detection, smart classification, and Master record date filters.',
      assets: [
        {
          name: 'SpotImageViewer_Setup_v20.71.exe',
          size: 53 * 1024 * 1024,
          browser_download_url:
            'https://github.com/Hackers-lab/releases/releases/download/spotimageviewer-v20.71/SpotImageViewer_Setup_v20.71.exe',
          download_count: 0,
        },
      ],
    },
  ],
  'Hackers-lab/estimator': [
    {
      id: 940,
      name: 'Estimator v9.4',
      tag_name: 'v9.4',
      published_at: '2026-03-18T00:00:00Z',
      body: '### Estimator Suite v9.4\n- Electrical distribution canvas tool for LT/HT line rendering.\n- Automatic bill of materials & export to PDF/Excel format.\n- DTR structure & hardware calculation module.',
      assets: [
        {
          name: 'ERP_Estimate_Setup_v9.4.exe',
          size: 56 * 1024 * 1024,
          browser_download_url:
            'https://github.com/Hackers-lab/releases/releases/download/estimator-v9.4/ERP_Estimate_Setup_v9.4.exe',
          download_count: 0,
        },
      ],
    },
  ],
  'Hackers-lab/xvmd': [
    {
      id: 2800,
      name: 'XVMD Windows 11 Assistant v2.8',
      tag_name: 'v2.8',
      published_at: '2026-11-25T07:13:00Z',
      body: '### XVMD Windows 11 Assistant v2.8\n- Removed full-screen / resizable window option.\n- Improved UI with live compatibility status card and DPI awareness.\n- Added official XVMD application icon.',
      assets: [
        {
          name: 'XVMD_Windows11_Manager_v2.8.exe',
          size: 137728,
          browser_download_url:
            'https://github.com/Hackers-lab/releases/releases/download/xvmd-v2.8/XVMD_Windows11_Manager_v2.8.exe',
          download_count: 0,
        },
      ],
    },
  ],
  'Hackers-lab/autosetup': [
    {
      id: 1008,
      name: 'Auto Setup WBTOOLS v1.0.8',
      tag_name: 'v1.0.8',
      published_at: '2026-12-01T14:16:00Z',
      body: '### Auto Setup WBTOOLS v1.0.8\n- Removed Ethernet IP setup to prevent overwriting working network configs.\n- Fixed XVMD installation to run the `xvmd.exe` Inno Setup installer silently instead of copying it.\n- Added optional **Apply XVMD Windows 11 Fix** checkbox (WMIC shim for Win 11 24H2+, unchecked by default, with Revert).',
      assets: [
        {
          name: 'Auto_Setup_WBTOOLS_v1.0.8.exe',
          size: 83968,
          browser_download_url:
            'https://github.com/Hackers-lab/releases/releases/download/autosetup-v1.0.8/Auto_Setup_WBTOOLS_v1.0.8.exe',
          download_count: 0,
        },
      ],
    },
    {
      id: 1007,
      name: 'Auto Setup WBTOOLS v1.0.7',
      tag_name: 'v1.0.7',
      published_at: '2026-12-01T10:30:00Z',
      body: '### Auto Setup WBTOOLS v1.0.7\n- Added startup no-internet detection and clear Online-mode internet-required warning.\n- Includes IPv4 auto-config, Java 7 & 8 + CRM security, SAP GUI 7.40 & 8.0 + profiles, Microsoft Office options, XVMD, RealVNC Viewer & Server (5.3.1), Optional Tools, Installed version badges, and inline Uninstall.',
      assets: [
        {
          name: 'Auto_Setup_WBTOOLS_v1.0.7.exe',
          size: 87040,
          browser_download_url:
            'https://github.com/Hackers-lab/releases/releases/download/autosetup-v1.0.7/Auto_Setup_WBTOOLS_v1.0.7.exe',
          download_count: 0,
        },
      ],
    },
    {
      id: 1006,
      name: 'Auto Setup WBTOOLS v1.0.6',
      tag_name: 'v1.0.6',
      published_at: '2026-12-01T08:56:00Z',
      body: '### Auto Setup WBTOOLS v1.0.6\n- Updated status badges to display both **Installed** and the version (e.g. `Installed v1.8`, `Installed v8.0`, `Installed v20.74`).',
      assets: [
        {
          name: 'Auto_Setup_WBTOOLS_v1.0.6.exe',
          size: 86016,
          browser_download_url:
            'https://github.com/Hackers-lab/releases/releases/download/autosetup-v1.0.6/Auto_Setup_WBTOOLS_v1.0.6.exe',
          download_count: 0,
        },
      ],
    },
    {
      id: 1005,
      name: 'Auto Setup WBTOOLS v1.0.5',
      tag_name: 'v1.0.5',
      published_at: '2026-12-01T08:53:00Z',
      body: '### Auto Setup WBTOOLS v1.0.5\n- Shows installed version badges (`[v1.8]`, `[v8.0]`, `[v20.74]`, `[v5.3.1]`, etc.) next to detected apps.\n- Added an **Uninstall** button beside installed apps so users can uninstall and update directly.\n- Marked file version `1.0.5.0` (`Auto_Setup_WBTOOLS_v1.0.5.exe`).',
      assets: [
        {
          name: 'Auto_Setup_WBTOOLS_v1.0.5.exe',
          size: 86016,
          browser_download_url:
            'https://github.com/Hackers-lab/releases/releases/download/autosetup-v1.0.5/Auto_Setup_WBTOOLS_v1.0.5.exe',
          download_count: 0,
        },
      ],
    },
    {
      id: 1004,
      name: 'Auto Setup WBTOOLS v1.0.4',
      tag_name: 'v1.0.4',
      published_at: '2026-12-01T08:48:00Z',
      body: '### Auto Setup WBTOOLS v1.0.4\n- Already-installed/configured items (including IPv4 when compliant) are now unchecked and greyed out.\n- Embedded file version `1.0.4.0` and versioned executable (`Auto_Setup_WBTOOLS_v1.0.4.exe`).',
      assets: [
        {
          name: 'Auto_Setup_WBTOOLS_v1.0.4.exe',
          size: 79360,
          browser_download_url:
            'https://github.com/Hackers-lab/releases/releases/download/autosetup-v1.0.4/Auto_Setup_WBTOOLS_v1.0.4.exe',
          download_count: 0,
        },
      ],
    },
    {
      id: 1003,
      name: 'Auto Setup WBTOOLS v1.0.3',
      tag_name: 'v1.0.3',
      published_at: '2026-12-01T08:19:00Z',
      body: '### Auto Setup WBTOOLS v1.0.3\n- Added RealVNC Server (5.3.1) silent server-only installation with Online/Offline support.\n- Added smart IPv4 compliance detection: greys out and displays the current IP if already configured.\n- Fixed Optional Tools installed-app detection across both HKLM and HKCU Uninstall registry keys.\n- Single .NET 4.0 binary (`Auto_Setup_WBTOOLS.exe`).',
      assets: [
        {
          name: 'Auto_Setup_WBTOOLS.exe',
          size: 79360,
          browser_download_url:
            'https://github.com/Hackers-lab/releases/releases/download/autosetup-v1.0.3/Auto_Setup_WBTOOLS.exe',
          download_count: 0,
        },
      ],
    },
    {
      id: 1002,
      name: 'Auto Setup WBTOOLS v1.0.2',
      tag_name: 'v1.0.2',
      published_at: '2026-12-01T05:44:00Z',
      body: '### Auto Setup WBTOOLS v1.0.2\n- Built primary `Auto_Setup_WBTOOLS.exe` targeting .NET Framework 4.0 so Windows 10/11 PCs launch immediately without prompting to install .NET Framework 3.5.\n- Added `Auto_Setup_WBTOOLS_Win7.exe` (.NET 3.5) for bare Windows 7 PCs without .NET 4.x.',
      assets: [
        {
          name: 'Auto_Setup_WBTOOLS.exe',
          size: 74240,
          browser_download_url:
            'https://github.com/Hackers-lab/releases/releases/download/autosetup-v1.0.2/Auto_Setup_WBTOOLS.exe',
          download_count: 0,
        },
        {
          name: 'Auto_Setup_WBTOOLS_Win7.exe',
          size: 81920,
          browser_download_url:
            'https://github.com/Hackers-lab/releases/releases/download/autosetup-v1.0.2/Auto_Setup_WBTOOLS_Win7.exe',
          download_count: 0,
        },
      ],
    },
    {
      id: 1001,
      name: 'Auto Setup WBTOOLS v1.0.1',
      tag_name: 'v1.0.1',
      published_at: '2026-11-30T18:00:00Z',
      body: '### Auto Setup WBTOOLS v1.0.1\n- Added SAP GUI 8.0 (64-bit) support alongside SAP GUI 7.40 with mutually exclusive version selection.\n- Uses `SAPGUI64` product ID for SAP 8.0 unattended installation.',
      assets: [
        {
          name: 'Auto_Setup_WBTOOLS.exe',
          size: 81920,
          browser_download_url:
            'https://github.com/Hackers-lab/releases/releases/download/autosetup-v1.0.1/Auto_Setup_WBTOOLS.exe',
          download_count: 0,
        },
      ],
    },
    {
      id: 1000,
      name: 'Auto Setup WBTOOLS v1.0.0',
      tag_name: 'v1.0.0',
      published_at: '2026-11-30T15:09:00Z',
      body: '### Auto Setup WBTOOLS v1.0.0\n- All-in-one Windows 7–11 client setup assistant.\n- Configures Ethernet static IPv4 (auto Gateway, Mask & DNS).\n- Installs Java 7 & 8 with automatic CRM security exception.\n- Installs SAP GUI 7.40 and deploys ERP/ISU profiles + Enjoy theme.\n- Supports Microsoft Office (custom version & app selection), Vidyut Manchitra (XVMD), RealVNC Viewer, and Optional Tools.',
      assets: [
        {
          name: 'Auto_Setup_WBTOOLS.exe',
          size: 81920,
          browser_download_url:
            'https://github.com/Hackers-lab/releases/releases/download/autosetup-v1.0.0/Auto_Setup_WBTOOLS.exe',
          download_count: 0,
        },
      ],
    },
  ],
};

const HUB_RELEASES_STORAGE_KEY = 'wbtools_hub_releases_v2';
const REPOS_STORAGE_KEY = 'wbtools_repos_v2';
const DOC_STORAGE_PREFIX = 'wbtools_doc_v2_';

function hasBackendProxy(): boolean {
  return (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.includes('run.app'))
  );
}

/**
 * Returns a same-origin download URL when running with the WBTools backend so
 * external repository URLs are not exposed in the UI.
 */
export function getAssetDownloadUrl(rawUrl: string, fileName?: string): string {
  if (!rawUrl) return '#';
  if (hasBackendProxy()) {
    const params = new URLSearchParams({ url: rawUrl });
    if (fileName) params.set('name', fileName);
    return `/api/download?${params.toString()}`;
  }
  return rawUrl;
}

// --- Instant Repos Cache (avoids waiting on Firestore cold start) ---
let memoryRepos: RepoRecord[] | null = null;

export function getCachedRepos(): RepoRecord[] {
  if (memoryRepos && memoryRepos.length > 0) return mergeWithDefaultRepos(memoryRepos);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = localStorage.getItem(REPOS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          memoryRepos = mergeWithDefaultRepos(parsed);
          return memoryRepos;
        }
      }
    } catch {
      // ignore
    }
  }
  return DEFAULT_REPOS;
}

export function mergeWithDefaultRepos(repos: RepoRecord[]): RepoRecord[] {
  const existingSlugs = new Set(repos.map((r) => (r.repoName || '').toLowerCase()));
  const missing = DEFAULT_REPOS.filter((d) => !existingSlugs.has(d.repoName.toLowerCase()));
  return [...repos, ...missing].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}

export function setCachedRepos(repos: RepoRecord[]) {
  if (!Array.isArray(repos) || repos.length === 0) return;
  memoryRepos = repos;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(REPOS_STORAGE_KEY, JSON.stringify(repos));
    }
  } catch {
    // ignore
  }
}

// --- Instant Memory + localStorage + SSE Real-Time Hub Releases Store ---
let memoryHubReleases: ReleaseItemData[] | null = null;
let hubFetchPromise: Promise<ReleaseItemData[]> | null = null;
let sseSource: EventSource | null = null;
const releaseListeners = new Set<(releases: ReleaseItemData[]) => void>();

export function getCachedHubReleases(): ReleaseItemData[] | null {
  if (memoryHubReleases) return memoryHubReleases;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = localStorage.getItem(HUB_RELEASES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.releases) && parsed.releases.length > 0) {
          memoryHubReleases = parsed.releases;
          return memoryHubReleases;
        }
      }
    } catch {
      // ignore
    }
  }
  return null;
}

function updateHubReleasesState(releases: ReleaseItemData[]) {
  if (!Array.isArray(releases) || releases.length === 0) return;
  memoryHubReleases = releases;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(
        HUB_RELEASES_STORAGE_KEY,
        JSON.stringify({ releases, timestamp: Date.now() })
      );
    }
  } catch {
    // ignore
  }
  for (const listener of releaseListeners) {
    listener(releases);
  }
}

function ensureSSEConnection() {
  if (typeof window === 'undefined' || !hasBackendProxy() || sseSource) return;
  try {
    const es = new EventSource('/api/releases/stream');
    sseSource = es;

    es.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (Array.isArray(payload?.releases) && payload.releases.length > 0) {
          updateHubReleasesState(payload.releases);
        }
      } catch {
        // ignore malformed frames
      }
    };

    es.onerror = () => {
      es.close();
      if (sseSource === es) sseSource = null;
      // Reconnect quietly after 10s if listeners are still active
      if (releaseListeners.size > 0) {
        setTimeout(() => {
          if (releaseListeners.size > 0) ensureSSEConnection();
        }, 10_000);
      }
    };
  } catch {
    // ignore SSE unsupported environments
  }
}

/**
 * Fetches the centralized releases list with request deduplication.
 * Uses the ultra-fast server RAM endpoint (/api/releases) when available.
 */
export async function fetchHubReleases(force = false): Promise<ReleaseItemData[]> {
  if (!force && hubFetchPromise) return hubFetchPromise;

  hubFetchPromise = (async () => {
    try {
      if (hasBackendProxy()) {
        const res = await fetch(force ? '/api/releases?refresh=1' : '/api/releases');
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json?.releases) && json.releases.length > 0) {
            updateHubReleasesState(json.releases);
            return json.releases;
          }
        }
      }

      // Direct public releases hub fallback for static hosts
      const res = await fetch(
        `https://api.github.com/repos/${RELEASES_HUB_REPO}/releases?per_page=100`,
        { headers: { Accept: 'application/vnd.github.v3+json' } }
      );
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const slimmed: ReleaseItemData[] = data.map((r: any) => ({
            id: r.id,
            name: r.name || r.tag_name || '',
            tag_name: r.tag_name || '',
            published_at: r.published_at || r.created_at || '',
            body: r.body || '',
            assets: Array.isArray(r.assets)
              ? r.assets.map((a: any) => ({
                  name: a.name || '',
                  size: typeof a.size === 'number' ? a.size : 0,
                  browser_download_url: a.browser_download_url || '',
                  download_count: typeof a.download_count === 'number' ? a.download_count : 0,
                }))
              : [],
          }));
          updateHubReleasesState(slimmed);
          return slimmed;
        }
      }
    } catch {
      // keep existing cache on transient network error
    } finally {
      hubFetchPromise = null;
    }
    return memoryHubReleases || [];
  })();

  return hubFetchPromise;
}

/**
 * Subscribe to real-time release updates (instant cache + SWR fetch + live SSE push).
 */
export function subscribeToHubReleases(
  listener: (releases: ReleaseItemData[]) => void
): () => void {
  releaseListeners.add(listener);

  const cached = getCachedHubReleases();
  if (cached) {
    listener(cached);
  }

  ensureSSEConnection();
  void fetchHubReleases(false);

  return () => {
    releaseListeners.delete(listener);
  };
}

/**
 * Warms up releases and SSE connection immediately when the app boots.
 */
export function preloadHubData() {
  ensureSSEConnection();
  void fetchHubReleases(false);
}

/**
 * Synchronously match all releases for a given repository slug from the hub list.
 */
export function matchReleasesForRepo(
  hubReleases: ReleaseItemData[] | null,
  repoName: string,
  limit = 10
): ReleaseItemData[] {
  const shortName = (repoName.split('/')[1] || repoName || '').toLowerCase();
  if (hubReleases && hubReleases.length > 0 && shortName) {
    const matched = hubReleases
      .filter((r) => r.tag_name.toLowerCase().startsWith(shortName + '-'))
      .map((r) => ({
        ...r,
        tag_name: r.tag_name.replace(new RegExp(`^${shortName}-`, 'i'), ''),
      }));
    if (matched.length > 0) {
      return matched.slice(0, limit);
    }
  }
  return REAL_FALLBACK_RELEASES[repoName]?.slice(0, limit) || [];
}

export function matchLatestReleaseForRepo(
  hubReleases: ReleaseItemData[] | null,
  repoName: string
): ReleaseItemData | null {
  const all = matchReleasesForRepo(hubReleases, repoName, 1);
  return all[0] || null;
}

// --- Instant Memory + localStorage Docs Cache ---
const memoryDocs = new Map<string, string>();
const docInFlight = new Map<string, Promise<string>>();

export function getCachedToolDoc(shortName: string): string | null {
  const key = shortName.toLowerCase();
  if (memoryDocs.has(key)) return memoryDocs.get(key) || null;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = localStorage.getItem(DOC_STORAGE_PREFIX + key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.content === 'string') {
          memoryDocs.set(key, parsed.content);
          return parsed.content;
        }
      }
    } catch {
      // ignore
    }
  }
  return null;
}

export async function fetchToolDoc(shortName: string, force = false): Promise<string> {
  const key = shortName.toLowerCase().replace(/[^a-z0-9_\-]/g, '');
  if (!key) return '';

  if (!force && docInFlight.has(key)) {
    return docInFlight.get(key)!;
  }

  const promise = (async () => {
    try {
      let content = '';
      if (hasBackendProxy()) {
        const res = await fetch(force ? `/api/docs/${key}?refresh=1` : `/api/docs/${key}`);
        if (res.ok) {
          const json = await res.json();
          content = typeof json?.content === 'string' ? json.content : '';
        }
      } else {
        const res = await fetch(
          `https://raw.githubusercontent.com/${RELEASES_HUB_REPO}/main/docs/${key}.md`
        );
        if (res.ok) {
          content = await res.text();
        }
      }

      if (content) {
        memoryDocs.set(key, content);
        try {
          if (typeof window !== 'undefined' && window.localStorage) {
            localStorage.setItem(
              DOC_STORAGE_PREFIX + key,
              JSON.stringify({ content, timestamp: Date.now() })
            );
          }
        } catch {
          // ignore
        }
      }
      return content;
    } catch {
      return memoryDocs.get(key) || '';
    } finally {
      docInFlight.delete(key);
    }
  })();

  docInFlight.set(key, promise);
  return promise;
}
