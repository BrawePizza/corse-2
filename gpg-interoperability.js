import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, chmod, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import * as openpgp from "openpgp";
import { createCryptoService } from "./src/crypto.js";

const passphrase = "test-only passphrase 2026";
const email = "interop@example.org";
const originalText = "GnuPG и OpenPGP.js обмениваются сообщениями.";
const gpgHome = await mkdtemp(path.join(os.tmpdir(), "cryptoatelier-gpg-"));
await chmod(gpgHome, 0o700);

function runGpg(args, input = "") {
  const result = spawnSync("gpg", ["--batch", "--yes", "--homedir", gpgHome, ...args], {
    encoding: "utf8",
    input,
    maxBuffer: 1024 * 1024,
  });

  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

try {
  const service = createCryptoService(openpgp);
  const keyPair = await service.generateKeyPair("OpenPGP interop test", email, passphrase);
  runGpg(["--import"], keyPair.privateKey);

  const openPgpCiphertext = await service.encryptText(originalText, keyPair.publicKey);
  const gpgPlaintext = runGpg(["--pinentry-mode", "loopback", "--passphrase", passphrase, "--decrypt"], openPgpCiphertext);
  assert.equal(gpgPlaintext, originalText);

  const gpgCiphertext = runGpg(["--trust-model", "always", "--armor", "--recipient", email, "--encrypt"], originalText);
  const openPgpPlaintext = await service.decryptText(gpgCiphertext, keyPair.privateKey, passphrase);
  assert.equal(openPgpPlaintext, originalText);

  console.log("GnuPG and OpenPGP.js encrypt/decrypt interoperability passed.");
} finally {
  await rm(gpgHome, { recursive: true, force: true });
}
