import assert from "node:assert/strict";
import test from "node:test";
import {
  ValidationError,
  requireText,
  validateArmoredMessage,
  validateGeneratedKeyDetails,
  validatePlaintext,
  validatePrivateKey,
  validateRecipientKey,
} from "../src/validation.js";

const publicKey = "-----BEGIN PGP PUBLIC KEY BLOCK-----\nexample\n-----END PGP PUBLIC KEY BLOCK-----";
const privateKey = "-----BEGIN PGP PRIVATE KEY BLOCK-----\nexample\n-----END PGP PRIVATE KEY BLOCK-----";
const message = "-----BEGIN PGP MESSAGE-----\nexample\n-----END PGP MESSAGE-----";

test("requireText trims values and rejects empty input", () => {
  assert.equal(requireText("  hello  ", "текст"), "hello");
  assert.throws(() => requireText("  ", "текст"), ValidationError);
});

test("armored validators accept matching OpenPGP block markers", () => {
  assert.equal(validateRecipientKey(publicKey), publicKey);
  assert.equal(validatePrivateKey(privateKey), privateKey);
  assert.equal(validateArmoredMessage(message), message);
});

test("armored validators reject the wrong block type", () => {
  assert.throws(() => validateRecipientKey(privateKey), /открытый ключ/);
  assert.throws(() => validatePrivateKey(publicKey), /приватный ключ/);
  assert.throws(() => validateArmoredMessage(publicKey), /PGP MESSAGE/);
});

test("key generation requires a valid user identity and a 12 character passphrase", () => {
  assert.deepEqual(validateGeneratedKeyDetails("Роман", "roman@example.org", "very long secret"), {
    name: "Роман",
    email: "roman@example.org",
    passphrase: "very long secret",
  });
  assert.throws(() => validateGeneratedKeyDetails("Роман", "bad-email", "very long secret"), /электронной почты/);
  assert.throws(() => validateGeneratedKeyDetails("Роман", "roman@example.org", "short"), /12 символов/);
  assert.equal(
    validateGeneratedKeyDetails("Роман", "roman@example.org", " a long secret ").passphrase,
    " a long secret ",
  );
});

test("plaintext and key identity reject blank values", () => {
  assert.equal(validatePlaintext("  message with spaces  \n"), "  message with spaces  \n");
  assert.throws(() => validatePlaintext(""), /текст сообщения/);
  assert.throws(() => validateGeneratedKeyDetails("", "roman@example.org", "very long secret"), /имя/);
});
