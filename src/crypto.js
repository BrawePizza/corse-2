import { validateArmoredMessage, validateGeneratedKeyDetails, validatePlaintext, validatePrivateKey, validateRecipientKey } from "./validation.js";

export function createCryptoService(openpgp) {
  if (!openpgp || typeof openpgp.encrypt !== "function" || typeof openpgp.decrypt !== "function") {
    throw new TypeError("Не удалось загрузить криптографический модуль OpenPGP.");
  }

  return {
    async encryptText(plaintextValue, publicKeyValue) {
      const plaintext = validatePlaintext(plaintextValue);
      const armoredKey = validateRecipientKey(publicKeyValue);
      const publicKey = await openpgp.readKey({ armoredKey });

      try {
        await publicKey.getEncryptionKey();
      } catch {
        throw new Error("В открытом ключе нет действующего ключа шифрования.");
      }

      return openpgp.encrypt({
        message: await openpgp.createMessage({ text: plaintext }),
        encryptionKeys: publicKey,
      });
    },

    async decryptText(messageValue, privateKeyValue, passphraseValue) {
      const armoredMessage = validateArmoredMessage(messageValue);
      const armoredKey = validatePrivateKey(privateKeyValue);
      const privateKey = await openpgp.readPrivateKey({ armoredKey });
      const unlockedKey = privateKey.isDecrypted()
        ? privateKey
        : await openpgp.decryptKey({ privateKey, passphrase: passphraseValue });
      const message = await openpgp.readMessage({ armoredMessage });
      const { data } = await openpgp.decrypt({ message, decryptionKeys: unlockedKey });

      return data;
    },

    async generateKeyPair(nameValue, emailValue, passphraseValue) {
      const { name, email, passphrase } = validateGeneratedKeyDetails(nameValue, emailValue, passphraseValue);

      return openpgp.generateKey({
        type: "ecc",
        curve: "curve25519",
        userIDs: [{ name, email }],
        passphrase,
        format: "armored",
      });
    },
  };
}
