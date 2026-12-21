import assert from "node:assert/strict";
import test from "node:test";
import * as openpgp from "openpgp";
import { createCryptoService } from "../src/crypto.js";

const publicKey = "-----BEGIN PGP PUBLIC KEY BLOCK-----\nexample\n-----END PGP PUBLIC KEY BLOCK-----";
const privateKeyArmored = "-----BEGIN PGP PRIVATE KEY BLOCK-----\nexample\n-----END PGP PRIVATE KEY BLOCK-----";
const encryptedMessage = "-----BEGIN PGP MESSAGE-----\nexample\n-----END PGP MESSAGE-----";

test("encryptText parses recipient key and preserves plaintext whitespace", async () => {
  const calls = [];
  const publicKeyObject = { async getEncryptionKey() { return {}; } };
  const openpgp = {
    async encrypt() {},
    async decrypt() {},
    async readKey(options) {
      calls.push(["readKey", options]);
      return publicKeyObject;
    },
    async createMessage(options) {
      calls.push(["createMessage", options]);
      return options;
    },
    async encrypt(options) {
      calls.push(["encrypt", options]);
      return encryptedMessage;
    },
  };
  const service = createCryptoService(openpgp);

  assert.equal(await service.encryptText("  secret text  \n", publicKey), encryptedMessage);
  assert.deepEqual(calls[0], ["readKey", { armoredKey: publicKey }]);
  assert.deepEqual(calls[1], ["createMessage", { text: "  secret text  \n" }]);
  assert.equal(calls[2][1].message.text, "  secret text  \n");
  assert.equal(calls[2][1].encryptionKeys, publicKeyObject);
});

test("encryptText reports a key without encryption capability", async () => {
  const openpgp = {
    async encrypt() {},
    async decrypt() {},
    async readKey() {
      return { async getEncryptionKey() { throw new Error("No encryption subkey"); } };
    },
  };
  const service = createCryptoService(openpgp);

  await assert.rejects(service.encryptText("text", publicKey), /нет действующего ключа шифрования/);
});

test("decryptText unlocks encrypted private keys and returns decoded text", async () => {
  const calls = [];
  const lockedPrivateKey = { isDecrypted: () => false };
  const unlockedKey = { key: "unlocked" };
  const openpgp = {
    async encrypt() {},
    async readPrivateKey(options) {
      calls.push(["readPrivateKey", options]);
      return lockedPrivateKey;
    },
    async decryptKey(options) {
      calls.push(["decryptKey", options]);
      return unlockedKey;
    },
    async readMessage(options) {
      calls.push(["readMessage", options]);
      return { armored: true };
    },
    async decrypt(options) {
      calls.push(["decrypt", options]);
      return { data: "  original text  " };
    },
  };
  const service = createCryptoService(openpgp);

  assert.equal(await service.decryptText(encryptedMessage, privateKeyArmored, "correct horse"), "  original text  ");
  assert.deepEqual(calls[1], ["decryptKey", { privateKey: lockedPrivateKey, passphrase: "correct horse" }]);
  assert.equal(calls[3][1].decryptionKeys, unlockedKey);
});

test("generateKeyPair validates identity and passes the passphrase unchanged", async () => {
  const calls = [];
  const keyPair = { privateKey: privateKeyArmored, publicKey, revocationCertificate: "certificate" };
  const openpgp = {
    async encrypt() {},
    async decrypt() {},
    async generateKey(options) {
      calls.push(options);
      return keyPair;
    },
  };
  const service = createCryptoService(openpgp);

  assert.equal(await service.generateKeyPair("Роман", "roman@example.org", " passphrase "), keyPair);
  assert.deepEqual(calls[0], {
    type: "ecc",
    curve: "curve25519",
    userIDs: [{ name: "Роман", email: "roman@example.org" }],
    passphrase: " passphrase ",
    format: "armored",
  });
});

test("OpenPGP.js encrypts and decrypts a message with a generated key pair", async () => {
  const service = createCryptoService(openpgp);
  const passphrase = "correct horse battery staple";
  const plaintext = "  Секретное сообщение сохраняет пробелы.\n";
  const keyPair = await service.generateKeyPair("Роман Воланд", "roman@example.org", passphrase);
  const ciphertext = await service.encryptText(plaintext, keyPair.publicKey);

  assert.match(ciphertext, /-----BEGIN PGP MESSAGE-----/);
  assert.equal(await service.decryptText(ciphertext, keyPair.privateKey, passphrase), plaintext);
  await assert.rejects(service.decryptText(ciphertext, keyPair.privateKey, "incorrect passphrase"));
  assert.match(keyPair.revocationCertificate, /-----BEGIN PGP PUBLIC KEY BLOCK-----/);
});
