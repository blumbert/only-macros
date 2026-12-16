#!/usr/bin/env node
/**
 * Publish an over-the-air update to our own update server (server/updates).
 *
 *   npm run update:preview      export the app, send it to phones on the test channel
 *   npm run update:promote      give everyone exactly what's on the test channel
 *   npm run update:production   export the app and send it straight to everyone
 *
 * Add --no-deploy to write the files without deploying the Worker.
 *
 * An update reaches only builds with the same runtime version, which follows
 * app.json's "version" (the appVersion policy). Anything native (a new package,
 * permission or plugin) still needs a new build with a new version number.
 *
 * The manifest is signed here with .keys/private-key.pem; the app refuses any
 * update not signed by it. Keep a backup of that key: without it, no further
 * updates can be published until a new build ships with a new certificate.
 *
 * Any computer with a copy of the repo and that key can publish. A deploy
 * replaces everything the server hosts with server/updates/public, so the
 * script first downloads every update that's live into public/ (checking each
 * one against certs/certificate.pem) and stops if it can't, rather than deploy
 * a copy that would leave out what phones are getting now.
 */
const { execFileSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SERVER = path.join(ROOT, 'server', 'updates');
const PUBLIC = path.join(SERVER, 'public');
const BASE_URL = 'https://only-macros-updates.williamjaylumbert.workers.dev';
const KEY = process.env.UPDATES_PRIVATE_KEY || path.join(ROOT, '.keys', 'private-key.pem');
const CERT = path.join(ROOT, 'certs', 'certificate.pem');
// The channels the Worker answers for (server/updates/src/index.ts).
const CHANNELS = ['production', 'preview'];
// public/m/index.json lists every published manifest, so another computer can
// find them all without guessing at runtime versions.
const INDEX = path.join(PUBLIC, 'm', 'index.json');
const MANIFEST_NAME = /^(production|preview)\/[a-zA-Z\d][a-zA-Z\d._+()-]{0,254}\.json$/;

const CONTENT_TYPES = {
  ttf: 'font/ttf',
  otf: 'font/otf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  json: 'application/json',
};

const args = process.argv.slice(2);
const mode = args[0];
const deploy = !args.includes('--no-deploy');
if (!['preview', 'production', 'promote'].includes(mode)) {
  console.error('Usage: node scripts/publish-update.cjs preview|production|promote [--no-deploy]');
  process.exit(1);
}

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const run = (cmd, cmdArgs, cwd = ROOT) =>
  execFileSync(cmd, cmdArgs, { cwd, stdio: ['ignore', 'pipe', 'inherit'], shell: process.platform === 'win32' }).toString();

const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
const runtimeVersion = appJson.expo.version;
const manifestPath = (channel) => path.join(PUBLIC, 'm', channel, `${runtimeVersion}.json`);

const sha256url = (buf) => crypto.createHash('sha256').update(buf).digest('base64url');
const md5 = (buf) => crypto.createHash('md5').update(buf).digest('hex');
const certKey = () => new crypto.X509Certificate(fs.readFileSync(CERT)).publicKey;

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value));
}

/** True if the app (which holds certs/certificate.pem) would accept this signature. */
function signedByUs(manifest, signature) {
  return crypto.createVerify('RSA-SHA256').update(manifest, 'utf8').verify(certKey(), signature, 'base64');
}

/** Stop before doing any work if the key is missing, or isn't the one the app trusts. */
function checkKey() {
  if (!fs.existsSync(KEY)) {
    throw new Error(
      `No signing key at ${KEY}.\nCopy .keys/private-key.pem from the computer you last published from (or from your backup).`,
    );
  }
  const probe = 'only-macros-key-check';
  const signature = crypto.createSign('RSA-SHA256').update(probe, 'utf8').sign(fs.readFileSync(KEY), 'base64');
  if (!signedByUs(probe, signature)) {
    throw new Error(
      `The key at ${KEY} doesn't match certs/certificate.pem, so phones would refuse anything it signs.`,
    );
  }
}

/** GET a file the update server hosts; null if it isn't there. */
async function getLive(urlPath) {
  const res = await fetch(`${BASE_URL}${urlPath}`);
  const body = Buffer.from(await res.arrayBuffer());
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${BASE_URL}${urlPath} answered HTTP ${res.status}`);
  return body;
}

/** Runtime versions to look for on a server that predates index.json: every patch up to this one. */
function guessRuntimes() {
  const found = new Set([runtimeVersion]);
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(runtimeVersion);
  if (m) for (let p = 0; p <= Number(m[3]); p++) found.add(`${m[1]}.${m[2]}.${p}`);
  return [...found];
}

/**
 * Download every published manifest, and the files it points at, from the live
 * server into public/, replacing any local copy of the same manifest: what's
 * live is what phones get. Returns how many manifests the server has.
 */
async function pullLive() {
  const index = await getLive('/m/index.json');
  const names = index
    ? JSON.parse(index.toString('utf8')).manifests
    : CHANNELS.flatMap((channel) => guessRuntimes().map((v) => `${channel}/${v}.json`));
  const pulled = new Set();
  for (const name of names) {
    if (!MANIFEST_NAME.test(name)) throw new Error(`The server's m/index.json lists an odd name: ${name}`);
    const buf = await getLive(`/m/${name}`);
    if (!buf) {
      if (index) throw new Error(`The server's m/index.json lists m/${name}, but the server doesn't have it`);
      continue;
    }
    const published = JSON.parse(buf.toString('utf8'));
    if (!signedByUs(published.manifest, published.signature)) {
      throw new Error(`m/${name} on the server isn't signed by the key that matches certs/certificate.pem`);
    }
    const manifest = JSON.parse(published.manifest);
    for (const asset of [manifest.launchAsset, ...manifest.assets]) {
      const file = path.basename(new URL(asset.url).pathname);
      const dest = path.join(PUBLIC, 'u', file);
      if (fs.existsSync(dest)) continue;
      const data = await getLive(`/u/${file}`);
      if (!data) throw new Error(`m/${name} uses u/${file}, which is missing on the server`);
      if (sha256url(data) !== asset.hash) throw new Error(`u/${file} on the server doesn't match its hash`);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, data);
    }
    const dest = path.join(PUBLIC, 'm', ...name.split('/'));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buf);
    pulled.add(name);
  }
  // Ask the way a phone does, too: if phones on this version get an update
  // that wasn't found above, the files weren't reachable and a deploy would
  // drop it.
  for (const channel of CHANNELS) {
    const name = `${channel}/${runtimeVersion}.json`;
    if (!pulled.has(name) && (await phonesGetUpdate(channel, runtimeVersion))) {
      throw new Error(`Phones on ${channel} running ${runtimeVersion} get an update, but m/${name} couldn't be downloaded`);
    }
  }
  return pulled.size;
}

/** Whether the server gives phones on this channel and runtime an update (200) or not (204). */
async function phonesGetUpdate(channel, runtime) {
  const res = await fetch(`${BASE_URL}/manifest`, {
    headers: {
      'expo-protocol-version': '1',
      'expo-platform': 'ios',
      'expo-runtime-version': runtime,
      'expo-channel-name': channel,
    },
  });
  await res.arrayBuffer();
  if (res.status === 200) return true;
  if (res.status === 204) return false;
  throw new Error(`${BASE_URL}/manifest answered HTTP ${res.status}`);
}

/** Copy one exported file to public/u/ and describe it for the manifest. */
function storeAsset(file, ext, contentType) {
  const buf = fs.readFileSync(file);
  const hash = sha256url(buf);
  const name = `${hash}.${ext}`;
  fs.mkdirSync(path.join(PUBLIC, 'u'), { recursive: true });
  fs.writeFileSync(path.join(PUBLIC, 'u', name), buf);
  return { hash, key: md5(buf), contentType, url: `${BASE_URL}/u/${name}` };
}

function exportUpdate() {
  const out = fs.mkdtempSync(path.join(require('os').tmpdir(), 'only-macros-update-'));
  console.log(`Exporting the app for iOS (runtime ${runtimeVersion})…`);
  run(npx, ['expo', 'export', '--platform', 'ios', '--output-dir', out]);
  const meta = JSON.parse(fs.readFileSync(path.join(out, 'metadata.json'), 'utf8')).fileMetadata.ios;
  const local = (p) => path.join(out, ...p.split(/[\\/]/));

  const launchAsset = storeAsset(local(meta.bundle), 'js', 'application/javascript');
  const assets = meta.assets.map((a) => {
    const ext = a.ext.toLowerCase();
    return {
      ...storeAsset(local(a.path), ext, CONTENT_TYPES[ext] || 'application/octet-stream'),
      // The app looks assets up by the name Metro gave them, which is their MD5.
      key: path.basename(a.path.split(/[\\/]/).join('/')),
      fileExtension: `.${ext}`,
    };
  });
  const expoClient = JSON.parse(run(npx, ['expo', 'config', '--type', 'public', '--json']));
  fs.rmSync(out, { recursive: true, force: true });

  const manifest = JSON.stringify({
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    runtimeVersion,
    launchAsset,
    assets,
    metadata: {},
    extra: { expoClient },
  });
  const signature = crypto.createSign('RSA-SHA256').update(manifest, 'utf8').sign(fs.readFileSync(KEY), 'base64');
  return { manifest, signature };
}

/** Every published manifest in public/m, as "<channel>/<runtime>.json". */
function localManifests() {
  const mDir = path.join(PUBLIC, 'm');
  if (!fs.existsSync(mDir)) return [];
  return fs
    .readdirSync(mDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) => fs.readdirSync(path.join(mDir, d.name)).map((f) => `${d.name}/${f}`))
    .sort();
}

/** Delete stored files no published manifest points at any more. */
function prune() {
  const used = new Set();
  for (const name of localManifests()) {
    const file = path.join(PUBLIC, 'm', ...name.split('/'));
    const m = JSON.parse(JSON.parse(fs.readFileSync(file, 'utf8')).manifest);
    for (const a of [m.launchAsset, ...m.assets]) used.add(path.basename(new URL(a.url).pathname));
  }
  const uDir = path.join(PUBLIC, 'u');
  for (const f of fs.existsSync(uDir) ? fs.readdirSync(uDir) : []) {
    if (!used.has(f)) fs.rmSync(path.join(uDir, f));
  }
}

async function main() {
  // Promote only copies what's already signed, so it doesn't need the key.
  if (mode !== 'promote') checkKey();

  console.log('Downloading what is live on the update server…');
  try {
    const live = await pullLive();
    console.log(live ? `Got ${live} live update${live === 1 ? '' : 's'}.` : 'Nothing is live yet.');
  } catch (err) {
    const reason = err.cause ? `${err.message} (${err.cause.message || err.cause})` : err.message;
    if (deploy) {
      throw new Error(
        `Couldn't download what's live on the update server, so nothing was published.\n` +
          `Deploying without it could take down the updates phones are getting now.\n${reason}`,
      );
    }
    console.warn(`Couldn't download what's live on the update server; carrying on, since --no-deploy.\n${reason}`);
  }

  let published;
  if (mode === 'promote') {
    const from = manifestPath('preview');
    if (!fs.existsSync(from)) throw new Error(`Nothing on the test channel for ${runtimeVersion}`);
    published = JSON.parse(fs.readFileSync(from, 'utf8'));
    writeJson(manifestPath('production'), published);
  } else {
    published = exportUpdate();
    writeJson(manifestPath(mode), published);
  }
  prune();
  writeJson(INDEX, { manifests: localManifests() });

  const { id } = JSON.parse(published.manifest);
  const channel = mode === 'promote' ? 'production' : mode;
  console.log(`Update ${id.slice(0, 8)} written for ${channel}, runtime ${runtimeVersion}.`);

  if (deploy) {
    console.log('Deploying the update server…');
    execFileSync(npx, ['wrangler', 'deploy'], { cwd: SERVER, stdio: 'inherit', shell: process.platform === 'win32' });
    console.log(`Live: phones on ${channel} running ${runtimeVersion} get ${id.slice(0, 8)} next time the app opens.`);
  }
}

// exitCode rather than exit(): leaving while fetch still has connections open
// trips an assertion in Node on Windows.
main().catch((err) => {
  console.error(`\n${err.message}`);
  process.exitCode = 1;
});
