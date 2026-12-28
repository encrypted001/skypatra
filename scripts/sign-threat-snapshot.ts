import {
  createHash,
  createPrivateKey,
  createPublicKey,
  sign,
} from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { emptyDatabase, updateDatabase } from "../extension/src/siteDatabase";

const [input, keyFile, output] = process.argv.slice(2);
if (!input || !keyFile || !output)
  throw Error(
    "Usage: node --import tsx scripts/sign-threat-snapshot.ts <list.json> <private.pem> <output.json>",
  );

const bytes = await readFile(input);
if (bytes.length > 32768) throw Error("Snapshot exceeds 32 KiB.");
const data = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
updateDatabase(emptyDatabase, JSON.parse(data), "Signed Render snapshot");

const key = createPrivateKey(await readFile(keyFile));
if (
  key.asymmetricKeyType !== "ec" ||
  key.asymmetricKeyDetails?.namedCurve !== "prime256v1"
)
  throw Error("Expected a P-256 private key.");
const signature = sign("sha256", Buffer.from(data), {
  key,
  dsaEncoding: "ieee-p1363",
}).toString("hex");
const digest = createHash("sha256").update(data).digest("hex");
const artifact = JSON.stringify({ data, digest, signature });
if (Buffer.byteLength(artifact) > 65536)
  throw Error("Signed envelope exceeds 64 KiB.");
await writeFile(output, artifact, { flag: "wx" });

const { x, y } = createPublicKey(key).export({ format: "jwk" });
if (!x || !y) throw Error("Public key could not be exported.");
console.log(
  "04" +
    Buffer.from(x, "base64url").toString("hex") +
    Buffer.from(y, "base64url").toString("hex"),
);
