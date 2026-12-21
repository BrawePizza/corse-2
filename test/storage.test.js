import assert from "node:assert/strict";
import test from "node:test";
import { RECIPIENTS_STORAGE_KEY, readRecipients, removeRecipient, writeRecipient } from "../src/storage.js";

const publicKey = "-----BEGIN PGP PUBLIC KEY BLOCK-----\nexample\n-----END PGP PUBLIC KEY BLOCK-----";

class MemoryStorage {
  values = new Map();

  getItem(key) {
    return this.values.has(key) ? this.values.get(key) : null;
  }

  setItem(key, value) {
    this.values.set(key, String(value));
  }
}

test("recipient list starts empty and saves only public keys", () => {
  const storage = new MemoryStorage();
  assert.deepEqual(readRecipients(storage), []);

  const recipient = writeRecipient("Роман", publicKey, storage);
  assert.equal(recipient.name, "Роман");
  assert.equal(recipient.armoredKey, publicKey);
  assert.deepEqual(Object.keys(recipient), ["id", "name", "armoredKey"]);
  assert.deepEqual(readRecipients(storage), [recipient]);
});

test("saving a matching name updates the existing recipient", () => {
  const storage = new MemoryStorage();
  const first = writeRecipient("Роман", publicKey, storage);
  const updatedKey = `${publicKey}\n`;
  const second = writeRecipient("РОМАН", updatedKey, storage);

  assert.equal(second.id, first.id);
  assert.equal(readRecipients(storage).length, 1);
  assert.equal(readRecipients(storage)[0].armoredKey, updatedKey.trim());
});

test("recipient can be removed by its id", () => {
  const storage = new MemoryStorage();
  const recipient = writeRecipient("Роман", publicKey, storage);

  assert.equal(removeRecipient(recipient.id, storage), true);
  assert.deepEqual(readRecipients(storage), []);
  assert.equal(removeRecipient(recipient.id, storage), false);
});

test("invalid stored JSON and storage failures are reported", () => {
  const brokenJson = new MemoryStorage();
  brokenJson.setItem(RECIPIENTS_STORAGE_KEY, "{");
  assert.throws(() => readRecipients(brokenJson), /повреждён/);

  const blockedStorage = {
    getItem() { throw new Error("blocked"); },
    setItem() { throw new Error("blocked"); },
  };
  assert.throws(() => readRecipients(blockedStorage), /прочитать/);
  assert.throws(() => writeRecipient("Роман", publicKey, blockedStorage), /прочитать/);

  const fullStorage = {
    getItem() { return null; },
    setItem() { throw new Error("quota"); },
  };
  assert.throws(() => writeRecipient("Роман", publicKey, fullStorage), /сохранить/);
});
