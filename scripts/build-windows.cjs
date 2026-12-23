"use strict";
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { createReadStream } = require("node:fs");
const fs = require("node:fs/promises");
const { version } = require("../package.json");
const { version: electronVersion } = require("electron/package.json");

async function main() {
  const { packager } = await import("@electron/packager");
  const root = path.resolve(__dirname, "..");
  const folder = path.join(root, "build", "windows");
  const output = path.join(root, "dist", `Takvimim-${version}-windows-x64.zip`);
  await fs.mkdir(path.dirname(output), { recursive: true });
  const electronZipDir = process.env.TAKVIM_ELECTRON_ZIP_DIR;
  if (electronZipDir) {
    const filename = `electron-v${electronVersion}-win32-x64.zip`;
    const checksums = await fs.readFile(path.join(electronZipDir, "SHASUMS256.txt"), "utf8");
    const checksum = checksums
      .split(/\r?\n/)
      .map((line) => line.trim().split(/\s+/))
      .find(([, name]) => name?.replace(/^\*/, "") === filename)?.[0];
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(path.join(electronZipDir, filename))) hash.update(chunk);
    if (!checksum || hash.digest("hex") !== checksum) throw new Error("Electron runtime checksum mismatch.");
  }
  const [app] = await packager({
    dir: root,
    name: "Takvimim",
    platform: "win32",
    arch: "x64",
    electronVersion,
    electronZipDir,
    icon: path.join(root, "desktop", "icon.ico"),
    out: folder,
    overwrite: true,
    asar: true,
    ignore: (name) =>
      Boolean(name && !/^\/(package\.json$|desktop(?:\/|$)|tasarim(?:\/|$)|node_modules(?:\/|$))/.test(name)),
  });
  await fs.rm(output, { force: true });
  const zip = spawnSync("zip", ["-qr", output, path.basename(app)], { cwd: path.dirname(app), stdio: "inherit" });
  if (zip.error) throw zip.error;
  if (zip.status !== 0) throw new Error("Windows ZIP packaging failed.");
  console.log(output);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
