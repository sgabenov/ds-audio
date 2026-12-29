import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { defineConfig } from "mygo-cli";

const {version, publisher} = JSON.parse(readFileSync("package.json", "utf8"));
const languages = readdirSync("locales").filter(file=>file.endsWith(".json")).map(file=>file.slice(0,-5));
const isMac = (process.env.DSAUDIO_BUILD_TARGET ?? process.platform) === "darwin";
const identifier = process.env.DSAUDIO_APP_IDENTIFIER ?? "me.stanito.DSAudio";

function signingEntitlements(): string {
  const team = process.env.DSAUDIO_MAC_TEAM_ID;
  if (!team || !/^[A-Z0-9]{10}$/.test(team)) throw new Error("Set DSAUDIO_MAC_TEAM_ID for a provisioned build.");
  const template = readFileSync("resources/DSAudio-Mac.entitlements", "utf8");
  mkdirSync("build", { recursive: true });
  const path = "build/DSAudio-Mac.entitlements";
  writeFileSync(path, template.replaceAll("$(TeamIdentifier)", team).replaceAll("$(ProductBundleIdentifier)", identifier));
  return path;
}

// 按目标平台配置桌面构建、签名与商店必需的应用分类。
export default defineConfig(() => ({
  name: "DS Audio", slug: "dsaudio", identifier, version, publisher,
  copyright: "© DS Audio contributors · "+publisher,
  updates: {
    url: "https://github.com/sgabenov/ds-audio/releases/latest/download",
    publicKey: readFileSync("update.pub", "utf8").trim(), deltas: 0,
  },
  devUrl: "http://localhost:5173", devCommand: "npm run dev:web", buildCommand: "npm run build:web",
  urlSchemes: isMac ? ["ds-audio-desktop", "ds-audio-mac"] : ["ds-audio-desktop"],
  icon: "resources/icon.png", resources: ["../LICENSE"], license: "GPL-3.0-only",
  resourcesExclude: isMac ? ["native/*.swift", "*.entitlements"] : ["native/**", "darwin/**", "*.entitlements"],
  linux: { maintainer: publisher, comment: "Music player for local libraries and media servers", categories: ["AudioVideo", "Audio", "Player"] },
  windows: { displayName: "DS Audio", installDirName: "DSAudio" },
  frontendDist: "dist", bindings: "src/mygo.ts", out: process.env.DSAUDIO_BUILD_OUT ?? "build",
  macos: {
    minimumSystemVersion: "13.0",
    signingIdentity: process.env.DSAUDIO_MAC_SIGNING_IDENTITY ?? "-",
    ...(isMac && process.env.DSAUDIO_MAC_PROFILE ? {
      entitlements: signingEntitlements(),
      provisioningProfile: process.env.DSAUDIO_MAC_PROFILE,
    } : {}),
    infoPlist: {
      CFBundleDevelopmentRegion: "en", CFBundleLocalizations: languages, DSPublisher: publisher,
      NSLocalNetworkUsageDescription: "DS Audio connects to your music servers and streams to selected Chromecast devices on your local network.",
      NSBonjourServices: ["_googlecast._tcp"],
      NSAppleEventsUsageDescription: "DS Audio requests shutdown only when you choose Shut down computer in the sleep timer.", CFBundleName: "DS Audio", CFBundleDisplayName: "DS Audio", CFBundleVersion: version, LSApplicationCategoryType: "public.app-category.music", ITSAppUsesNonExemptEncryption: false },
  },
}));
