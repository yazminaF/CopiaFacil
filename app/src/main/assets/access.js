// Un solo registro cifrado. Sin PIN, la clave local se recupera automáticamente.
function record() {
  return JSON.parse(localStorage.vault || "null");
}
function protectedMode() {
  return !!localStorage.vault && record().mode !== "device";
}
function accessOptions() {
  return (
    "<h2>Acceso a la app</h2>" +
    (protectedMode()
      ? "<p>El bloqueo está activo. Se pedirá al abrir y tras un minuto fuera de la app.</p>" +
        btn("Bloquear ahora", "lock", "lock()", "soft") +
        btn("Cambiar PIN", "key-round", "pinForm('change')") +
        btn("Quitar bloqueo", "lock-open", "pinForm('remove')")
      : "<p>Sin PIN. Cualquier persona con acceso al teléfono desbloqueado puede ver las fichas.</p>" +
        btn("Activar PIN de 4 dígitos", "key-round", "pinForm('set')", "soft"))
  );
}
async function deviceKey() {
  const created = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("CopiaFacil-local", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("keys");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result,
        tx = db.transaction("keys", "readwrite"),
        store = tx.objectStore("keys"),
        get = store.get("local");
      let result;
      get.onsuccess = () => {
        result = get.result || created;
        if (!get.result) store.put(created, "local");
      };
      tx.oncomplete = () => {
        db.close();
        resolve(result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
async function derive(pin, s) {
  const k = await crypto.subtle.importKey(
    "raw",
    enc.encode(pin),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt: s },
    k,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
async function decodeRows(v, k) {
  const bytes = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: new Uint8Array(v.i) },
    k,
    new Uint8Array(v.d),
  );
  return JSON.parse(new TextDecoder().decode(bytes)).map((x) => ({
    ...x,
    a: x.a.slice(0, 6),
  }));
}
async function packRows(k, s, mode) {
  const iv = random(12),
    data = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      k,
      enc.encode(JSON.stringify(list)),
    );
  return JSON.stringify({
    mode,
    s: [...s],
    i: [...iv],
    d: [...new Uint8Array(data)],
  });
}
async function persist() {
  if (locked) throw Error("Bloqueado");
  const mode = record()?.mode || (localStorage.vault ? "legacy" : "device");
  if (!key) {
    key = await deviceKey();
    salt = random(16);
  }
  const active = key,
    payload = await packRows(active, salt, mode);
  if (locked || key !== active) throw Error("Sesión cerrada");
  localStorage.vault = payload;
}
function lock() {
  if (!protectedMode()) return;
  document
    .querySelectorAll("input[type=file]")
    .forEach((e) => (e.onchange = null));
  key = null;
  list = [];
  current = null;
  locked = true;
  pinForm("open");
}
function pinInput(id, label, legacy = false) {
  return (
    "<label>" +
    label +
    '<input id="' +
    id +
    '" type="password" required autocomplete="off" ' +
    (legacy
      ? ""
      : 'inputmode="numeric" minlength="4" maxlength="4" pattern="[0-9]{4}" placeholder="••••"') +
    "></label>"
  );
}
function pinForm(action) {
  const opening = action === "open",
    remove = action === "remove",
    previous = record(),
    legacy = previous && (!previous.mode || previous.mode === "legacy");
  draw(
    {
      open: "Desbloquear",
      remove: "Quitar bloqueo",
      change: "Cambiar PIN",
      set: "Activar PIN",
    }[action],
    "<p>" +
      (opening
        ? "Ingresa tu código para acceder a tus fichas."
        : remove
          ? "Tus fichas se conservarán y la app abrirá sin PIN."
          : "Elige cuatro números. Evita el PIN de tu banco. Si lo olvidas, no podrás recuperar las fichas.") +
      "</p><form>" +
      (action !== "set"
        ? pinInput("old", legacy ? "Contraseña anterior" : "PIN actual", legacy)
        : "") +
      (!opening && !remove
        ? pinInput("pin", "Nuevo PIN de 4 dígitos") +
          pinInput("again", "Repite el PIN")
        : "") +
      '<p id="error" role="alert"></p><button class="primary">' +
      (opening ? "Entrar" : remove ? "Quitar PIN" : "Guardar PIN") +
      "</button></form>",
    opening ? null : settings,
  );
  const form = $("form"),
    submit = form.querySelector("button"),
    error = $("#error");
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (submit.disabled) return;
    const j = job,
      now = Date.now(),
      wait = Number(localStorage.pauseUntil || 0) - now;
    if (wait > 0) {
      error.textContent =
        "Vuelve a intentar en " + Math.ceil(wait / 1000) + " segundos.";
      return;
    }
    const pin = $("#pin")?.value,
      old = $("#old")?.value;
    if (
      pin !== undefined &&
      (!/^\d{4}$/.test(pin) || pin !== $("#again").value)
    ) {
      error.textContent = "Escribe los mismos cuatro dígitos en ambos campos.";
      return;
    }
    submit.disabled = true;
    error.textContent = "Un momento…";
    let checking = false;
    try {
      if (action !== "set") {
        checking = true;
        const previousSalt = new Uint8Array(previous.s),
          oldKey = await derive(old, previousSalt),
          rows = await decodeRows(previous, oldKey);
        checking = false;
        if (job !== j) return;
        localStorage.removeItem("fails");
        localStorage.removeItem("pauseUntil");
        if (opening) {
          list = rows;
          key = oldKey;
          salt = previousSalt;
          locked = false;
          hiddenAt = 0;
          home();
          return;
        }
      }
      const s = random(16),
        next = remove ? await deviceKey() : await derive(pin, s);
      if (job !== j) return;
      const packed = await packRows(next, s, remove ? "device" : "pin");
      if (job !== j) return;
      localStorage.vault = packed;
      key = next;
      salt = s;
      settings();
      toast(remove ? "PIN desactivado" : "PIN guardado");
    } catch {
      if (j !== job) return;
      if (checking) {
        const fails = Number(localStorage.fails || 0) + 1;
        localStorage.fails = fails;
        if (fails >= 5) {
          localStorage.pauseUntil = Date.now() + 30000;
          localStorage.fails = 0;
        }
        error.textContent =
          fails >= 5
            ? "Espera 30 segundos antes de volver a intentar."
            : "Código incorrecto. Intenta otra vez.";
        $("#old").value = "";
      } else
        error.textContent = "No se pudo guardar el cambio. Intenta otra vez.";
    } finally {
      submit.disabled = false;
    }
  };
}
async function startAccess() {
  const v = record();
  if (!v) return home();
  if (protectedMode()) return lock();
  try {
    key = await deviceKey();
    salt = new Uint8Array(v.s);
    list = await decodeRows(v, key);
    home();
  } catch {
    draw(
      "No se pudieron abrir las fichas",
      btn("Reintentar", "refresh-cw", "startAccess()"),
      null,
    );
  }
}
document.addEventListener("visibilitychange", () => {
  if (!protectedMode() || locked) return;
  if (document.hidden) {
    hiddenAt = Date.now();
    setTimeout(() => {
      if (document.hidden && Date.now() - hiddenAt >= 60000 && !locked) lock();
    }, 60500);
  } else if (hiddenAt && Date.now() - hiddenAt >= 60000) lock();
});
