// Bind the APT packages to the same independently signed manifests used by
// the desktop app, including the legacy URL understood by older clients.
import {createHash, createPublicKey, verify} from "node:crypto";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import assert from "node:assert/strict";

const [dir,version] = process.argv.slice(2);
assert.match(version, /^\d+\.\d+\.\d+$/);
const publicKey = createPublicKey({
  key:{kty:"OKP", crv:"Ed25519", x:Buffer.from(readFileSync("desktop/update.pub","utf8"),"base64").toString("base64url")},
  format:"jwk",
});
for (const arch of ["amd64","arm64"]) {
  const target = "linux-"+arch;
  const {payload,signature} = JSON.parse(readFileSync(join(dir,"update-"+target+".json"),"utf8"));
  assert(verify(null,Buffer.from(payload),publicKey,Buffer.from(signature,"base64")), "Invalid update signature");
  const info = JSON.parse(payload);
  assert.equal(info.generation,2);
  assert.equal(info.version,version);
  assert.equal(info.target,target);
  const name = "dsaudio_"+version+"_"+arch+".deb";
  assert(["synoapps","sgabenov"].some(owner =>
    info.installer === "https://github.com/"+owner+"/ds-audio/releases/download/"+version+"/"+name));
  const data = readFileSync(join(dir,name));
  assert.equal(data.length,info.installerSize);
  assert.equal(createHash("sha256").update(data).digest("hex"),info.installerHash);
  console.log("Verified",name);
}
