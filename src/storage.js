import { requireText, validateRecipientKey } from "./validation.js";

export const RECIPIENTS_STORAGE_KEY = "cryptoatelier.openpgp.recipients.v1";

export function readRecipients(storage) {
  const targetStorage = getStorage(storage);
  let raw;
  try {
    raw = targetStorage.getItem(RECIPIENTS_STORAGE_KEY);
  } catch {
    throw new Error("Не удалось прочитать локально сохранённые открытые ключи.");
  }

  if (raw === null) return [];

  let recipients;
  try {
    recipients = JSON.parse(raw);
  } catch {
    throw new Error("Список открытых ключей повреждён. Удалите данные сайта и загрузите список снова.");
  }

  if (!Array.isArray(recipients)) {
    throw new Error("Формат списка открытых ключей повреждён.");
  }

  return recipients.filter((recipient) => (
    recipient
    && typeof recipient.id === "string"
    && typeof recipient.name === "string"
    && typeof recipient.armoredKey === "string"
  ));
}

export function writeRecipient(nameValue, keyValue, storage) {
  const targetStorage = getStorage(storage);
  const name = requireText(nameValue, "имя получателя");
  const armoredKey = validateRecipientKey(keyValue);
  const recipients = readRecipients(targetStorage);
  const normalizedName = name.toLocaleLowerCase("ru");
  const existingIndex = recipients.findIndex((recipient) => recipient.name.toLocaleLowerCase("ru") === normalizedName);
  const recipient = {
    id: existingIndex === -1 ? createId() : recipients[existingIndex].id,
    name,
    armoredKey,
  };

  if (existingIndex === -1) recipients.push(recipient);
  else recipients[existingIndex] = recipient;

  try {
    targetStorage.setItem(RECIPIENTS_STORAGE_KEY, JSON.stringify(recipients));
  } catch {
    throw new Error("Не удалось сохранить ключ. Проверьте доступность локального хранилища браузера.");
  }

  return recipient;
}

export function removeRecipient(id, storage) {
  const targetStorage = getStorage(storage);
  const recipients = readRecipients(targetStorage);
  const updated = recipients.filter((recipient) => recipient.id !== id);

  if (updated.length === recipients.length) return false;

  try {
    targetStorage.setItem(RECIPIENTS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    throw new Error("Не удалось удалить ключ из локального хранилища браузера.");
  }

  return true;
}

function createId() {
  if (typeof globalThis.crypto?.randomUUID === "function") return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getStorage(storage) {
  if (storage) return storage;

  try {
    const browserStorage = globalThis.localStorage;
    if (browserStorage) return browserStorage;
  } catch {
    throw new Error("Локальное хранилище браузера недоступно.");
  }

  throw new Error("Локальное хранилище браузера недоступно.");
}
