import { createCryptoService } from "./crypto.js";
import { removeRecipient, readRecipients, writeRecipient } from "./storage.js";
import { validateGeneratedKeyDetails } from "./validation.js";

const elements = {
  tabs: [...document.querySelectorAll("[data-tab]")],
  panels: [...document.querySelectorAll("[data-panel]")],
  toast: document.querySelector("#toast"),
  recipientKey: document.querySelector("#recipient-key"),
  recipientName: document.querySelector("#recipient-name"),
  savedRecipient: document.querySelector("#saved-recipient"),
  deleteRecipient: document.querySelector("#delete-recipient"),
  message: document.querySelector("#plain-message"),
  messageCount: document.querySelector("#message-count"),
  encryptButton: document.querySelector("#encrypt-button"),
  encryptResultBox: document.querySelector("#encrypt-result-box"),
  encryptedOutput: document.querySelector("#encrypted-output"),
  encryptedMessage: document.querySelector("#encrypted-message"),
  privateKey: document.querySelector("#private-key"),
  privatePassphrase: document.querySelector("#private-passphrase"),
  decryptButton: document.querySelector("#decrypt-button"),
  decryptResultBox: document.querySelector("#decrypt-result-box"),
  decryptedOutput: document.querySelector("#decrypted-output"),
  keyName: document.querySelector("#key-name"),
  keyEmail: document.querySelector("#key-email"),
  newPassphrase: document.querySelector("#new-passphrase"),
  generateButton: document.querySelector("#generate-button"),
  generatedKeys: document.querySelector("#generated-keys"),
  generatedPublicKey: document.querySelector("#generated-public-key"),
  generatedPrivateKey: document.querySelector("#generated-private-key"),
  revocationCertificate: document.querySelector("#revocation-certificate"),
  saveGeneratedKey: document.querySelector("#save-generated-key"),
};

let cryptoServicePromise;
let toastTimer;

for (const tab of elements.tabs) {
  tab.addEventListener("click", () => showPanel(tab.dataset.tab));
}

elements.message.addEventListener("input", () => {
  elements.messageCount.textContent = String(elements.message.value.length);
  elements.encryptResultBox.hidden = true;
});
elements.recipientKey.addEventListener("input", () => {
  elements.encryptResultBox.hidden = true;
});
for (const field of [elements.encryptedMessage, elements.privateKey, elements.privatePassphrase]) {
  field.addEventListener("input", () => {
    elements.decryptResultBox.hidden = true;
  });
}
for (const field of [elements.keyName, elements.keyEmail, elements.newPassphrase]) {
  field.addEventListener("input", () => {
    elements.generatedKeys.hidden = true;
  });
}

document.querySelector("#save-recipient").addEventListener("click", () => {
  try {
    const recipient = writeRecipient(elements.recipientName.value, elements.recipientKey.value);
    renderRecipients(recipient.id);
    showToast("Открытый ключ сохранён в этом браузере.");
  } catch (error) {
    showToast(error.message, "error");
  }
});

elements.savedRecipient.addEventListener("change", () => {
  try {
    const recipient = readRecipients().find((item) => item.id === elements.savedRecipient.value);
    if (!recipient) {
      elements.deleteRecipient.disabled = true;
      return;
    }

    elements.recipientName.value = recipient.name;
    elements.recipientKey.value = recipient.armoredKey;
    elements.deleteRecipient.disabled = false;
    elements.encryptResultBox.hidden = true;
  } catch (error) {
    showToast(error.message, "error");
  }
});

elements.deleteRecipient.addEventListener("click", () => {
  const selectedId = elements.savedRecipient.value;
  if (!selectedId) return;

  try {
    removeRecipient(selectedId);
    elements.savedRecipient.value = "";
    elements.recipientName.value = "";
    elements.recipientKey.value = "";
    elements.deleteRecipient.disabled = true;
    renderRecipients();
    showToast("Открытый ключ удалён из списка.");
  } catch (error) {
    showToast(error.message, "error");
  }
});

elements.encryptButton.addEventListener("click", async () => {
  await runButton(elements.encryptButton, "Шифруем…", async () => {
    const service = await getCryptoService();
    const result = await service.encryptText(elements.message.value, elements.recipientKey.value);
    elements.encryptedOutput.value = result;
    elements.encryptResultBox.hidden = false;
    showToast("Сообщение зашифровано. Скопируйте PGP текст и передайте получателю.");
  });
});

elements.decryptButton.addEventListener("click", async () => {
  await runButton(elements.decryptButton, "Расшифровываем…", async () => {
    const service = await getCryptoService();
    const result = await service.decryptText(
      elements.encryptedMessage.value,
      elements.privateKey.value,
      elements.privatePassphrase.value,
    );
    elements.decryptedOutput.value = result;
    elements.decryptResultBox.hidden = false;
    showToast("Сообщение расшифровано.");
  });
});

elements.generateButton.addEventListener("click", async () => {
  await runButton(elements.generateButton, "Создаём ключи…", async () => {
    const { name, email, passphrase } = validateGeneratedKeyDetails(
      elements.keyName.value,
      elements.keyEmail.value,
      elements.newPassphrase.value,
    );
    const service = await getCryptoService();
    const keyPair = await service.generateKeyPair(name, email, passphrase);
    elements.generatedPublicKey.value = keyPair.publicKey;
    elements.generatedPrivateKey.value = keyPair.privateKey;
    elements.revocationCertificate.value = keyPair.revocationCertificate;
    elements.generatedKeys.hidden = false;
    showToast("Ключи созданы. Сохраните приватный ключ и сертификат отзыва отдельно.");
  });
});

elements.saveGeneratedKey.addEventListener("click", () => {
  try {
    const { name, email } = validateGeneratedKeyDetails(
      elements.keyName.value,
      elements.keyEmail.value,
      elements.newPassphrase.value,
    );
    const recipient = writeRecipient(`${name} · ${email}`, elements.generatedPublicKey.value);
    renderRecipients(recipient.id);
    showToast("Открытый ключ добавлен в список получателей.");
  } catch (error) {
    showToast(error.message, "error");
  }
});

for (const button of document.querySelectorAll("[data-copy]")) {
  button.addEventListener("click", async () => {
    const output = document.getElementById(button.dataset.copy);
    if (!output?.value) {
      showToast("Сначала создайте результат.", "error");
      return;
    }

    try {
      await navigator.clipboard.writeText(output.value);
      showToast("Скопировано в буфер обмена.");
    } catch {
      output.focus();
      output.select();
      showToast("Браузер не разрешил копирование. Текст выделен для ручного копирования.", "error");
    }
  });
}

for (const button of document.querySelectorAll("[data-toggle-password]")) {
  button.addEventListener("click", () => {
    const field = document.getElementById(button.dataset.togglePassword);
    const show = field.type === "password";
    field.type = show ? "text" : "password";
    button.textContent = show ? "Скрыть" : "Показать";
    button.setAttribute("aria-label", show ? "Скрыть парольную фразу" : "Показать парольную фразу");
  });
}

function showPanel(panelName) {
  for (const tab of elements.tabs) {
    const isActive = tab.dataset.tab === panelName;
    tab.classList.toggle("is-active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
    tab.tabIndex = isActive ? 0 : -1;
  }

  for (const panel of elements.panels) {
    panel.hidden = panel.dataset.panel !== panelName;
  }
}

function renderRecipients(selectedId = elements.savedRecipient.value) {
  const recipients = readRecipients();
  elements.savedRecipient.replaceChildren(new Option("Выбрать сохранённый ключ", ""));

  for (const recipient of recipients) {
    elements.savedRecipient.add(new Option(recipient.name, recipient.id));
  }

  elements.savedRecipient.value = recipients.some((item) => item.id === selectedId) ? selectedId : "";
  elements.deleteRecipient.disabled = !elements.savedRecipient.value;
}

async function getCryptoService() {
  if (!cryptoServicePromise) {
    cryptoServicePromise = import("/vendor/openpgp.min.mjs")
      .then((openpgp) => createCryptoService(openpgp))
      .catch((error) => {
        cryptoServicePromise = undefined;
        if (error instanceof TypeError && error.message.includes("Failed to fetch")) {
          throw new Error("Не удалось загрузить OpenPGP.js. Установите зависимости и перезапустите приложение.");
        }
        throw new Error("Не удалось загрузить OpenPGP.js. Проверьте установку зависимости и повторите попытку.");
      });
  }

  return cryptoServicePromise;
}

async function runButton(button, pendingLabel, action) {
  const originalLabel = button.innerHTML;
  button.disabled = true;
  button.textContent = pendingLabel;
  try {
    await action();
  } catch (error) {
    showToast(error.message || "Операция не выполнена.", "error");
  } finally {
    button.innerHTML = originalLabel;
    button.disabled = false;
  }
}

function showToast(message, kind = "success") {
  window.clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.toggle("is-error", kind === "error");
  elements.toast.hidden = false;
  toastTimer = window.setTimeout(() => {
    elements.toast.hidden = true;
  }, 5200);
}

try {
  renderRecipients();
} catch (error) {
  showToast(error.message, "error");
}

