import { spawnSync } from "node:child_process";
import { binaryPath } from "mygo-cli";

const host = process.platform === "win32" ? "windows" : process.platform;
const flags = process.argv.slice(2);
const target = flags.length && !flags[0].startsWith("-") ? flags.shift() : host;
const platforms = new Map([
  ["darwin", "darwin/universal"],
  ["windows", "windows/amd64,windows/arm64"],
  ["linux", "linux/amd64,linux/arm64"],
]);
if (!platforms.has(target)) throw new Error(`Unsupported desktop platform: ${target}`);

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: new URL(".", import.meta.url),
    stdio: "inherit",
    env: { ...process.env, DSAUDIO_BUILD_TARGET: target },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (target === "darwin") {
  if (host !== "darwin") throw new Error("Building the native toolbar and CloudKit bridge requires macOS.");
  run("bash", ["scripts-build-native.sh"]);
}
if (target === "windows" && host !== "windows" && !flags.includes("-skip-installer")) {
  if (spawnSync("makensis", ["-VERSION"], { stdio: "ignore" }).status !== 0) {
    console.warn("NSIS unavailable. Building portable Windows executables only.");
    flags.push("-skip-installer");
  }
}

// MyGo still builds and signs the application. Package it with the DS Audio artwork.
const skip = { darwin: "-skip-dmg", windows: "-skip-installer" }[target];
const packageApp = skip && !flags.includes(skip);
if (packageApp) flags.push(skip);
run(binaryPath(), ["build", "-platform", platforms.get(target), ...flags]);
if (packageApp) run(process.execPath, ["installers/package.mjs", target]);
