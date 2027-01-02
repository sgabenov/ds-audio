import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";

const { version, publisher } = JSON.parse(readFileSync("package.json", "utf8"));
const out = resolve(process.env.DSAUDIO_BUILD_OUT ?? "build");
const assets = join(out, "installer-assets");
mkdirSync(assets, { recursive: true });
const art = readFileSync("installers/cover.svg", "utf8");

function run(cmd, ...args) {
  execFileSync(cmd, args, { stdio: "inherit" });
}

function render(width, height, overlay, viewBox = "0 0 550 233") {
  const svg = art.replace("<svg ", `<svg width="${width}" height="${height}" `)
    .replace("0 0 550 233", viewBox)
    .replace("</svg>", overlay + "</svg>");
  return new Resvg(svg).render();
}

function mac() {
  const dir = join(out, "darwin-universal");
  const bin = resolve("build/installer-env/bin");
  if (!existsSync(join(bin, "python"))) run("python3", "-m", "venv", resolve("build/installer-env"));
  run(join(bin, "python"), "-m", "pip", "install", "--disable-pip-version-check", "--only-binary=:all:",
    "-q", "-r", "installers/requirements.txt");

  // The cover stretches independently on both axes. Draw in Finder points at the icon midpoint.
  const arrow = `<path transform="scale(${550 / 920} ${233 / 312}) translate(460 136)"
    d="M-45 -21H-10V-54L45 0 -10 54V21H-45Z"
    stroke="#5e6062" stroke-width="2.7" stroke-dasharray="5 6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  const background = join(assets, "background.png");
  writeFileSync(background, render(920, 312, arrow).asPng());
  writeFileSync(join(assets, "background@2x.png"), render(1840, 624, arrow).asPng());
  const dmg = join(dir, `dsaudio-${version}.dmg`);
  run(join(bin, "python"), "-m", "dmgbuild", "-s", "installers/dmg.py", "-D", "app=" + join(dir, "DS Audio.app"),
    "-D", "background=" + background, "DS Audio", dmg);
  const identity = process.env.DSAUDIO_MAC_SIGNING_IDENTITY;
  if (identity && identity !== "-") run("codesign", "--force", "--timestamp", "--sign", identity, dmg);
}

// NSIS reads bottom-up, 24-bit Windows bitmaps with DWORD-aligned rows.
function bitmap({ width, height, pixels }) {
  const stride = (width * 3 + 3) & ~3;
  const bmp = Buffer.alloc(54 + height * stride);
  bmp.write("BM");
  bmp.writeUInt32LE(bmp.length, 2);
  bmp.writeUInt32LE(54, 10);
  bmp.writeUInt32LE(40, 14);
  bmp.writeUInt32LE(width, 18);
  bmp.writeUInt32LE(height, 22);
  bmp.writeUInt16LE(1, 26);
  bmp.writeUInt16LE(24, 28);
  for (let y = 0; y < height; y++) {
    let offset = 54 + (height - 1 - y) * stride;
    for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 4;
      bmp[offset++] = pixels[p + 2];
      bmp[offset++] = pixels[p + 1];
      bmp[offset++] = pixels[p];
    }
  }
  return bmp;
}

function installerIcon(image) {
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const header = Buffer.alloc(6 + sizes.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  const icons = sizes.map((size, i) => {
    const png = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${size}" height="${size}">${image(0, 0, size)}</svg>`).render().asPng();
    const entry = 6 + i * 16;
    header[entry] = header[entry + 1] = size % 256;
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
    return png;
  });
  return Buffer.concat([header, ...icons]);
}

function windows() {
  const icon = readFileSync("resources/icon.png", "base64");
  const image = (x, y, size) => `<image x="${x}" y="${y}" width="${size}" height="${size}" xlink:href="data:image/png;base64,${icon}"/>`;
  // Keep the logo square when cropping the common artwork to the wizard panels.
  const side = `<g transform="translate(187 116.5) scale(1.17 .742)">${image(-42, -42, 84)}</g>`;
  const banner = `<path d="M0 0H135L0 233Z" fill="white"/><g transform="translate(419 116.5) scale(3.667 4.088)">${image(-19, -19, 38)}</g>`;
  writeFileSync(join(assets, "wizard.bmp"), bitmap(render(328, 628, side, "91 0 192 233")));
  writeFileSync(join(assets, "header.bmp"), bitmap(render(300, 114, banner)));
  writeFileSync(join(assets, "app.ico"), installerIcon(image));
  const flag = process.platform === "win32" ? "/" : "-";
  for (const arch of ["amd64", "arm64"]) {
    const dir = join(out, "windows-" + arch);
    const installer = join(dir, `dsaudio-setup-${version}-${arch}.exe`);
    run("makensis", flag + "V3", flag + "DVERSION=" + version, flag + "DPUBLISHER=" + publisher, flag + "DASSETS=" + assets,
      flag + "DAPP_DIR=" + dir, flag + "DOUTPUT=" + installer,
      flag + "DIDENTIFIER=" + (process.env.DSAUDIO_APP_IDENTIFIER ?? "me.stanito.DSAudio"),
      "installers/windows.nsi");
  }
}

if (process.argv[2] === "darwin") mac();
else if (process.argv[2] === "windows") windows();
else throw new Error("Expected darwin or windows");
