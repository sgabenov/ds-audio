// Run separately from npm, the compilers and installer tooling.
import {createHash,createPrivateKey,createPublicKey,sign,verify} from "node:crypto";
import {readFileSync,writeFileSync} from "node:fs";

const {version} = JSON.parse(readFileSync("desktop/package.json","utf8"));
const key = Buffer.from(process.env.MYGO_UPDATER_PRIVATE_KEY || "", "base64");
if (key.length !== 64) throw new Error("An Ed25519 update signing key is required");
const privateKey = createPrivateKey({
  key: Buffer.concat([Buffer.from("302e020100300506032b657004220420","hex"),key.subarray(0,32)]),
  format:"der", type:"pkcs8",
});
const publicKey = createPublicKey(privateKey);
const pinned = readFileSync("desktop/update.pub","utf8").trim();
if (publicKey.export({format:"jwk"}).x !== Buffer.from(pinned,"base64").toString("base64url")) {
  throw new Error("The signing key does not match DS Audio");
}

function signature(data) {
  const sig = sign(null,data,privateKey);
  if (!verify(null,data,publicKey,sig)) throw new Error("Signature verification failed");
  return sig.toString("base64");
}
function file(name) {
  const bytes = readFileSync("packages/"+name);
  if (!bytes.length) throw new Error("Empty package: "+name);
  return {
    // Clients through 0.3.12 require this exact prefix, even if they skip
    // the bridge. GitHub redirects it to SynoApps. Never reuse the old slug.
    url:"https://github.com/sgabenov/ds-audio/releases/download/"+version+"/"+name,
    size:bytes.length,
    hash:createHash("sha256").update(bytes).digest(),
  };
}
const targets = {"darwin-universal":"dsaudio-"+version+".dmg"};
for (const arch of ["amd64","arm64"]) {
  targets["windows-"+arch]="dsaudio-setup-"+version+"-"+arch+".exe";
  targets["linux-"+arch]="dsaudio_"+version+"_"+arch+".deb";
}
for (const [target,installerName] of Object.entries(targets)) {
  const archive=file("dsaudio-"+version+"-"+target+".tar.gz");
  const installer=file(installerName);
  const payload=JSON.stringify({
    generation:2,version,target,url:archive.url,size:archive.size,signature:signature(archive.hash),
    installer:installer.url,installerSize:installer.size,installerHash:installer.hash.toString("hex"),
  });
  const envelope={payload,signature:signature(Buffer.from(payload))};
  writeFileSync("packages/update-"+target+".json",JSON.stringify(envelope)+"\n");
}
