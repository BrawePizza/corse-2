export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValidationError";
  }
}

export function requireText(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new ValidationError(`Заполните поле «${label}».`);
  }

  return value.trim();
}

export function validateRecipientKey(value) {
  const key = requireText(value, "открытый ключ");
  if (!key.includes("-----BEGIN PGP PUBLIC KEY BLOCK-----") || !key.includes("-----END PGP PUBLIC KEY BLOCK-----")) {
    throw new ValidationError("Вставьте открытый ключ в формате PGP PUBLIC KEY BLOCK.");
  }

  return key;
}

export function validatePrivateKey(value) {
  const key = requireText(value, "приватный ключ");
  if (!key.includes("-----BEGIN PGP PRIVATE KEY BLOCK-----") || !key.includes("-----END PGP PRIVATE KEY BLOCK-----")) {
    throw new ValidationError("Вставьте приватный ключ в формате PGP PRIVATE KEY BLOCK.");
  }

  return key;
}

export function validateArmoredMessage(value) {
  const message = requireText(value, "зашифрованное сообщение");
  if (!message.includes("-----BEGIN PGP MESSAGE-----") || !message.includes("-----END PGP MESSAGE-----")) {
    throw new ValidationError("Вставьте сообщение в формате PGP MESSAGE.");
  }

  return message;
}

export function validateGeneratedKeyDetails(nameValue, emailValue, passphraseValue) {
  const name = requireText(nameValue, "имя");
  const email = requireText(emailValue, "электронная почта");
  if (typeof passphraseValue !== "string" || !passphraseValue.trim()) {
    throw new ValidationError("Заполните поле «парольная фраза».");
  }
  const passphrase = passphraseValue;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ValidationError("Введите корректный адрес электронной почты.");
  }

  if (passphrase.length < 12) {
    throw new ValidationError("Парольная фраза должна содержать не менее 12 символов.");
  }

  return { name, email, passphrase };
}

export function validatePlaintext(value) {
  if (typeof value !== "string" || value.length === 0) {
    throw new ValidationError("Заполните поле «текст сообщения».");
  }

  return value;
}
