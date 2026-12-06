import cdplLogoSrc from "../assets/cdpl-logo.png";
import stadiumBgSrc from "../assets/cdpl-stadium-bg.jpg";

export type GroupId = "A" | "B" | "C";

export interface LotteryGroups {
  A: string[];
  B: string[];
  C: string[];
}

export interface PosterOptions {
  tournamentName: string;
  subtitle?: string;
  groups: LotteryGroups;
  generatedAt?: Date;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(trimmed + "…").width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed + "…";
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawStadiumAndGround(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
) {
  // 1. Night stadium sky
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#040d1a");
  sky.addColorStop(0.32, "#071e26");
  sky.addColorStop(0.5, "#063b22");
  sky.addColorStop(1, "#032214");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // 2. Stadium bowl / stands silhouette at top-mid
  ctx.save();
  ctx.fillStyle = "rgba(10, 22, 34, 0.85)";
  ctx.beginPath();
  ctx.moveTo(0, 260);
  ctx.quadraticCurveTo(width / 2, 175, width, 260);
  ctx.lineTo(width, 340);
  ctx.lineTo(0, 340);
  ctx.closePath();
  ctx.fill();

  // Crowd lights / stadium tier dots
  for (let i = 0; i < 95; i++) {
    const cx = (i * 17 + 12) % width;
    const cy = 225 + Math.sin(i * 1.7) * 18 + (i % 3) * 10;
    ctx.fillStyle =
      i % 5 === 0 ? "rgba(251, 191, 36, 0.35)" : "rgba(255, 255, 255, 0.14)";
    ctx.beginPath();
    ctx.arc(cx, cy, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 3. Twin Stadium Floodlight Towers + Beams
  const drawFloodlight = (tx: number, dir: 1 | -1) => {
    ctx.save();
    // Tower pole
    ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(tx, 235);
    ctx.lineTo(tx + dir * 10, 72);
    ctx.stroke();

    // Light head
    ctx.fillStyle = "rgba(226, 232, 240, 0.7)";
    drawRoundedRect(ctx, tx + dir * 10 - 22, 58, 44, 18, 4);
    ctx.fill();

    // Light beam cone
    const beam = ctx.createRadialGradient(
      tx + dir * 10,
      68,
      10,
      width / 2,
      460,
      780
    );
    beam.addColorStop(0, "rgba(255, 255, 240, 0.32)");
    beam.addColorStop(0.35, "rgba(167, 243, 208, 0.09)");
    beam.addColorStop(1, "rgba(16, 185, 129, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(tx + dir * 10 - 18, 72);
    ctx.lineTo(tx + dir * 10 + 18, 72);
    ctx.lineTo(width / 2 + dir * 620, height);
    ctx.lineTo(width / 2 - dir * 240, height);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  drawFloodlight(90, 1);
  drawFloodlight(width - 90, -1);

  // 4. Lush Cricket Ground Outfield with mowed grass stripes
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(width / 2, 620, 760, 380, 0, 0, Math.PI * 2);
  ctx.clip();

  const turfGrad = ctx.createRadialGradient(
    width / 2,
    520,
    40,
    width / 2,
    560,
    720
  );
  turfGrad.addColorStop(0, "#15803d");
  turfGrad.addColorStop(0.6, "#0f5b2d");
  turfGrad.addColorStop(1, "#07361a");
  ctx.fillStyle = turfGrad;
  ctx.fillRect(0, 240, width, height - 240);

  // Mowed turf vertical stripes
  for (let x = 0; x < width; x += 64) {
    ctx.fillStyle =
      (x / 64) % 2 === 0
        ? "rgba(255, 255, 255, 0.045)"
        : "rgba(0, 0, 0, 0.06)";
    ctx.fillRect(x, 240, 64, height - 240);
  }
  ctx.restore();

  // 5. Boundary Rope & 30-yard Inner Circle
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(width / 2, 610, 620, 315, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([12, 10]);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(width / 2, 610, 380, 195, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 6. Central Clay Cricket Pitch Strip + Creases
  ctx.save();
  ctx.fillStyle = "rgba(217, 179, 130, 0.26)";
  ctx.beginPath();
  ctx.moveTo(width / 2 - 42, 460);
  ctx.lineTo(width / 2 + 42, 460);
  ctx.lineTo(width / 2 + 78, height - 40);
  ctx.lineTo(width / 2 - 78, height - 40);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 58, 520);
  ctx.lineTo(width / 2 + 58, 520);
  ctx.moveTo(width / 2 - 74, height - 85);
  ctx.lineTo(width / 2 + 74, height - 85);
  ctx.stroke();
  ctx.restore();

  // 7. Stylized Batsman Silhouette (Bottom-Right) & Stumps (Bottom-Left)
  ctx.save();
  // Stumps on left
  ctx.strokeStyle = "rgba(251, 191, 36, 0.42)";
  ctx.lineWidth = 4;
  for (let s = -1; s <= 1; s++) {
    ctx.beginPath();
    ctx.moveTo(96 + s * 10, height - 45);
    ctx.lineTo(96 + s * 10, height - 110);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(84, height - 111);
  ctx.lineTo(108, height - 111);
  ctx.stroke();

  // Batsman silhouette on right
  ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
  // Head + helmet
  ctx.beginPath();
  ctx.arc(width - 110, height - 148, 12, 0, Math.PI * 2);
  ctx.fill();
  // Torso
  ctx.beginPath();
  ctx.moveTo(width - 120, height - 134);
  ctx.lineTo(width - 96, height - 134);
  ctx.lineTo(width - 90, height - 92);
  ctx.lineTo(width - 122, height - 92);
  ctx.closePath();
  ctx.fill();
  // Legs
  ctx.lineWidth = 9;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.beginPath();
  ctx.moveTo(width - 114, height - 92);
  ctx.lineTo(width - 126, height - 45);
  ctx.moveTo(width - 98, height - 92);
  ctx.lineTo(width - 84, height - 45);
  ctx.stroke();
  // Bat raised in follow-through
  ctx.strokeStyle = "rgba(251, 191, 36, 0.35)";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(width - 116, height - 120);
  ctx.lineTo(width - 156, height - 172);
  ctx.stroke();

  // Flying cricket ball + trail
  ctx.strokeStyle = "rgba(244, 63, 94, 0.35)";
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(width - 160, height - 175);
  ctx.quadraticCurveTo(width - 240, height - 220, width - 310, height - 190);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "rgba(225, 29, 72, 0.65)";
  ctx.beginPath();
  ctx.arc(width - 310, height - 190, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

async function renderPosterCanvas(
  options: PosterOptions
): Promise<HTMLCanvasElement> {
  const width = 1280;
  const height = 860;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize 2D canvas context");
  }

  // Load real-life stadium background + Official CDPL Logo in parallel
  const [stadiumImg, logoImg] = await Promise.all([
    loadImage(stadiumBgSrc),
    loadImage(cdplLogoSrc),
  ]);

  if (stadiumImg) {
    // Cover-fit stadium background
    const imgRatio = stadiumImg.width / stadiumImg.height;
    const canvasRatio = width / height;
    let drawW = width;
    let drawH = height;
    let offsetX = 0;
    let offsetY = 0;
    if (imgRatio > canvasRatio) {
      drawW = height * imgRatio;
      offsetX = (width - drawW) / 2;
    } else {
      drawH = width / imgRatio;
      offsetY = (height - drawH) / 2;
    }
    ctx.drawImage(stadiumImg, offsetX, offsetY, drawW, drawH);

    // Rich dark emerald-navy overlay scrim so overlaid text & cards pop
    const scrim = ctx.createLinearGradient(0, 0, 0, height);
    scrim.addColorStop(0, "rgba(3, 12, 22, 0.72)");
    scrim.addColorStop(0.35, "rgba(4, 24, 18, 0.56)");
    scrim.addColorStop(1, "rgba(2, 14, 10, 0.78)");
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
  } else {
    drawStadiumAndGround(ctx, width, height);
  }

  // Outer gold-emerald stadium frame
  drawRoundedRect(ctx, 24, 24, width - 48, height - 48, 28);
  ctx.strokeStyle = "rgba(251, 191, 36, 0.42)";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Header Section: Logo + CDPL Full Details
  const headerY = 56;
  if (logoImg) {
    ctx.save();
    // Soft glow behind logo
    const logoGlow = ctx.createRadialGradient(165, 118, 10, 165, 118, 76);
    logoGlow.addColorStop(0, "rgba(251, 191, 36, 0.35)");
    logoGlow.addColorStop(1, "rgba(251, 191, 36, 0)");
    ctx.fillStyle = logoGlow;
    ctx.fillRect(80, 40, 170, 160);

    // Draw logo in circular/rounded badge
    const logoSize = 112;
    const lx = 110;
    const ly = headerY + 4;
    ctx.beginPath();
    ctx.arc(lx + logoSize / 2, ly + logoSize / 2, logoSize / 2 + 4, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
    ctx.fill();
    ctx.strokeStyle = "rgba(251, 191, 36, 0.65)";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(lx + logoSize / 2, ly + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logoImg, lx, ly, logoSize, logoSize);
    ctx.restore();
  }

  // Title Block
  const textX = logoImg ? 252 : width / 2;
  ctx.textAlign = logoImg ? "left" : "center";
  ctx.textBaseline = "middle";

  // Official Pill
  ctx.fillStyle = "#fbbf24";
  ctx.font = "800 14px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  ctx.fillText(
    "CDPL 2027 OFFICIAL GROUP LOTTERY DRAW  •  CHANCHAL DIVISION PREMIER LEAGUE, 2027",
    textX,
    headerY + 18
  );

  // Main Tournament Name
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 40px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  const safeTitle = truncateText(
    ctx,
    options.tournamentName.trim() || "CHANCHAL DIVISION PREMIER LEAGUE, 2027",
    logoImg ? width - 300 : width - 140
  );
  ctx.fillText(safeTitle, textX, headerY + 62);

  // Subtitle + Date
  const dateStr = (options.generatedAt ?? new Date()).toLocaleDateString(
    undefined,
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  );
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "600 17px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  ctx.fillText(
    options.subtitle ||
      `9 Teams  •  3 Groups (3 Teams Each)  •  Drawn on ${dateStr}  •  wbtools.co.in/cdpl`,
    textX,
    headerY + 104
  );

  // 3 Group Cards
  const cardConfigs: Array<{
    id: GroupId;
    label: string;
    accent: string;
    accentSoft: string;
    border: string;
  }> = [
    {
      id: "A",
      label: "GROUP A",
      accent: "#34d399",
      accentSoft: "rgba(16, 185, 129, 0.18)",
      border: "rgba(52, 211, 153, 0.45)",
    },
    {
      id: "B",
      label: "GROUP B",
      accent: "#38bdf8",
      accentSoft: "rgba(56, 189, 248, 0.18)",
      border: "rgba(56, 189, 248, 0.45)",
    },
    {
      id: "C",
      label: "GROUP C",
      accent: "#fbbf24",
      accentSoft: "rgba(251, 191, 36, 0.18)",
      border: "rgba(251, 191, 36, 0.45)",
    },
  ];

  const cardWidth = 372;
  const cardHeight = 490;
  const gap = 30;
  const startX = (width - (cardWidth * 3 + gap * 2)) / 2;
  const cardY = 228;

  cardConfigs.forEach((cfg, idx) => {
    const x = startX + idx * (cardWidth + gap);

    drawRoundedRect(ctx, x, cardY, cardWidth, cardHeight, 24);
    ctx.fillStyle = "rgba(6, 18, 28, 0.84)";
    ctx.fill();
    ctx.strokeStyle = cfg.border;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Header pill inside card
    drawRoundedRect(ctx, x + 22, cardY + 22, cardWidth - 44, 58, 14);
    ctx.fillStyle = cfg.accentSoft;
    ctx.fill();

    ctx.fillStyle = cfg.accent;
    ctx.font = "900 24px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(cfg.label, x + cardWidth / 2, cardY + 52);

    // 3 Team Slots
    const teams = options.groups[cfg.id] || [];
    for (let slot = 0; slot < 3; slot++) {
      const slotY = cardY + 110 + slot * 116;
      const slotH = 96;
      const teamName = teams[slot];

      drawRoundedRect(ctx, x + 22, slotY, cardWidth - 44, slotH, 16);
      if (teamName) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.09)";
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
      } else {
        ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      }
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const badgeX = x + 54;
      const badgeY = slotY + slotH / 2;
      ctx.beginPath();
      ctx.arc(badgeX, badgeY, 18, 0, Math.PI * 2);
      ctx.fillStyle = teamName ? cfg.accentSoft : "rgba(255, 255, 255, 0.06)";
      ctx.fill();

      ctx.fillStyle = teamName ? cfg.accent : "#64748b";
      ctx.font = "800 16px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(slot + 1), badgeX, badgeY + 1);

      ctx.textAlign = "left";
      if (teamName) {
        ctx.fillStyle = "#ffffff";
        const maxTeamWidth = cardWidth - 116;
        let fontSize = 20;
        while (fontSize > 12) {
          ctx.font = `800 ${fontSize}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
          if (ctx.measureText(teamName).width <= maxTeamWidth) break;
          fontSize -= 1;
        }
        ctx.fillText(teamName, x + 84, badgeY + 1);
      } else {
        ctx.fillStyle = "#64748b";
        ctx.font = "600 17px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
        ctx.fillText("Awaiting draw...", x + 86, badgeY + 1);
      }
    }
  });

  // Footer
  ctx.fillStyle = "rgba(226, 232, 240, 0.85)";
  ctx.font = "700 15px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    "CDPL 2027 • Fair Random Group Lottery • wbtools.co.in/cdpl",
    width / 2,
    height - 56
  );

  return canvas;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Failed to export poster image"));
          return;
        }
        resolve(blob);
      },
      type,
      quality
    );
  });
}

export async function generatePosterJpgBlob(options: PosterOptions): Promise<Blob> {
  const canvas = await renderPosterCanvas(options);
  return canvasToBlob(canvas, "image/jpeg", 0.94);
}

export async function downloadLotteryPosterJpg(
  options: PosterOptions,
  filename = "cdpl-group-draw.jpg"
): Promise<void> {
  const blob = await generatePosterJpgBlob(options);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildWhatsAppShareText(
  tournamentName: string,
  groups: LotteryGroups,
  viewerUrl?: string
): string {
  const formatGroup = (label: string, emoji: string, teams: string[]) => {
    const lines = [0, 1, 2].map(
      (idx) => `${idx + 1}. ${teams[idx] ? teams[idx] : "_Pending_"}`
    );
    return `${emoji} *${label}*\n${lines.join("\n")}`;
  };

  const sections = [
    `🏏 *${tournamentName.trim() || "CDPL Online Draw"} — Official Group Draw*`,
    "",
    formatGroup("Group A", "🟢", groups.A),
    "",
    formatGroup("Group B", "🔵", groups.B),
    "",
    formatGroup("Group C", "🟡", groups.C),
  ];

  if (viewerUrl) {
    sections.push("", `📺 Watch / View Live: ${viewerUrl}`);
  }

  return sections.join("\n");
}

export type WhatsAppShareResult =
  | "native-share"
  | "wa-link-clipboard"
  | "wa-link-download"
  | "cancelled";

export async function shareLotteryToWhatsApp(
  options: PosterOptions,
  viewerUrl?: string
): Promise<WhatsAppShareResult> {
  const text = buildWhatsAppShareText(
    options.tournamentName,
    options.groups,
    viewerUrl
  );
  const canvas = await renderPosterCanvas(options);
  const jpgBlob = await canvasToBlob(canvas, "image/jpeg", 0.94);
  const file = new File([jpgBlob], "cdpl-group-draw.jpg", {
    type: "image/jpeg",
  });

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: `${options.tournamentName} — Group Draw`,
        text,
        files: [file],
      });
      return "native-share";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "cancelled";
      }
    }
  }

  let copiedToClipboard = false;
  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof ClipboardItem !== "undefined"
  ) {
    try {
      const pngBlob = await canvasToBlob(canvas, "image/png");
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": pngBlob }),
      ]);
      copiedToClipboard = true;
    } catch {
      copiedToClipboard = false;
    }
  }

  if (!copiedToClipboard) {
    const url = URL.createObjectURL(jpgBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "cdpl-group-draw.jpg";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(waUrl, "_blank", "noopener,noreferrer");

  return copiedToClipboard ? "wa-link-clipboard" : "wa-link-download";
}
