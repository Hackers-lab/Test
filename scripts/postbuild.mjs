import fs from "node:fs";
import path from "node:path";

const distDir = path.resolve(process.cwd(), "dist");
const indexPath = path.join(distDir, "index.html");
const html = fs.readFileSync(indexPath, "utf8");

// Keep 404.html fallback for SPA routes
fs.copyFileSync(indexPath, path.join(distDir, "404.html"));

// Build dedicated /cdpl/index.html (200 OK + CDPL WhatsApp/OpenGraph preview)
const cdplHtml = html
  .replace(/<title>[\s\S]*?<\/title>/, "<title>CDPL 2027 Online Draw</title>")
  .replace(
    /<meta name="title" content="[^"]*"\s*\/>/,
    '<meta name="title" content="CDPL 2027 Online Draw — Chanchal Division Premier League, 2027" />'
  )
  .replace(
    /<meta name="description" content="[^"]*"\s*\/>/,
    '<meta name="description" content="Watch the live CDPL 2027 9-team group lottery draw and download official group standings." />'
  )
  .replace(
    /<meta property="og:title" content="[^"]*"\s*\/>/,
    '<meta property="og:title" content="CDPL 2027 Online Draw — Chanchal Division Premier League, 2027" />'
  )
  .replace(
    /<meta property="og:description" content="[^"]*"\s*\/>/,
    '<meta property="og:description" content="Watch the live CDPL 2027 9-team group lottery draw in real time." />'
  )
  .replace(
    /<meta property="og:image" content="[^"]*"\s*\/>/,
    '<meta property="og:image" content="/cdpl-logo.png" />'
  )
  .replace(
    /<meta property="twitter:title" content="[^"]*"\s*\/>/,
    '<meta property="twitter:title" content="CDPL 2027 Online Draw — Chanchal Division Premier League, 2027" />'
  )
  .replace(
    /<meta property="twitter:description" content="[^"]*"\s*\/>/,
    '<meta property="twitter:description" content="Watch the live CDPL 2027 9-team group lottery draw in real time." />'
  )
  .replace(
    /<meta property="twitter:image" content="[^"]*"\s*\/>/,
    '<meta property="twitter:image" content="/cdpl-logo.png" />'
  );

const cdplDir = path.join(distDir, "cdpl");
fs.mkdirSync(cdplDir, { recursive: true });
fs.writeFileSync(path.join(cdplDir, "index.html"), cdplHtml, "utf8");
fs.writeFileSync(path.join(distDir, "cdpl.html"), cdplHtml, "utf8");
