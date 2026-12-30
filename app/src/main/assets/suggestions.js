// Catálogo editable. Cada registro contiene el texto a guardar y sus variantes de búsqueda.
const catalogoCF = {
  2: [
    ["BancoEstado", "estado banco estado cuenta rut bech"],
    ["Banco de Chile", "chile edwards fan"],
    ["Banco Santander", "santander life"],
    ["Banco BCI", "bci crédito e inversiones"],
    ["Banco Falabella", "falabella"],
    ["Banco Itaú", "itau corpbanca"],
    ["Scotiabank", "scotia"],
    ["Banco Ripley", "ripley"],
    ["Banco BICE", "bice"],
    ["Banco Security", "security"],
    ["Banco Internacional", "internacional"],
    ["Banco Consorcio", "consorcio"],
    ["Banco BTG Pactual", "btg"],
    ["Coopeuch", "coopeuch"],
    ["Mercado Pago", "mercadopago"],
    ["Tenpo", "tenpo"],
    ["MACH", "mach"],
    ["Prepago Los Héroes", "heroes"],
    ["Tapp", "caja los andes"],
  ],
  3: [
    ["Cuenta Vista", "vista cta vista cuentavista"],
    ["Cuenta Corriente", "corriente cta cte cuenta cte cta corriente"],
    ["CuentaRUT", "rut cuenta rut cta rut"],
    ["Cuenta de Ahorro", "ahorro cuenta ahorro ahorros"],
    ["Cuenta de Provisión de Fondos", "prepago provision fondos"],
  ],
};
function claveCF(s) {
  return s
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[^a-z0-9]/g, "");
}
function listaCF(id, query) {
  const q = claveCF(query);
  return catalogoCF[id].filter((entry) =>
    entry.some((v) => claveCF(v).includes(q)),
  );
}
function activarSugerencias(id) {
  const input = document.getElementById("f" + id),
    label = input.parentElement;
  const wrap = document.createElement("div"),
    toggle = document.createElement("button"),
    box = document.createElement("div"),
    help = document.createElement("span");
  wrap.className = "suggest";
  label.before(wrap);
  wrap.append(label, toggle, box, help);
  label.htmlFor = input.id;
  input.placeholder =
    id === 2 ? "Buscar o elegir banco" : "Buscar o elegir tipo";
  input.autocomplete = "off";
  input.spellcheck = false;
  box.id = "choices" + id;
  box.className = "choices";
  box.hidden = true;
  box.setAttribute("role", "listbox");
  box.setAttribute("aria-label", fields[id]);
  toggle.type = "button";
  toggle.textContent = "⌄";
  toggle.className = "drop";
  toggle.setAttribute("aria-label", "Ver opciones de " + fields[id]);
  toggle.setAttribute("aria-controls", box.id);
  help.setAttribute("role", "status");
  help.className = "cf-status";
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-controls", box.id);
  let pos = -1;
  function state(show) {
    box.hidden = !show;
    for (const element of [input, toggle])
      element.setAttribute("aria-expanded", String(show));
    toggle.textContent = show ? "⌃" : "⌄";
    input.removeAttribute("aria-activedescendant");
    pos = -1;
    if (!show) help.textContent = "";
  }
  function choose(value) {
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    if (
      id === 3 &&
      value === "CuentaRUT" &&
      !document.getElementById("f2").value.trim()
    ) {
      document.getElementById("f2").value = "BancoEstado";
    }
    state(false);
    input.blur();
  }
  function render(q) {
    const matches = listaCF(id, q);
    box.replaceChildren();
    state(true);
    help.textContent = matches.length
      ? ""
      : "Puedes dejar el texto que escribiste.";
    box.hidden = !matches.length;
    if (!matches.length) {
      input.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-expanded", "false");
      toggle.textContent = "⌄";
    }
    for (const [name] of matches) {
      const b = document.createElement("button");
      b.type = "button";
      b.tabIndex = -1;
      b.textContent = name;
      b.id = box.id + "-" + box.children.length;
      b.setAttribute("role", "option");
      b.setAttribute("aria-selected", "false");
      b.onmousedown = (e) => e.preventDefault();
      b.onclick = () => choose(name);
      box.appendChild(b);
    }
    box.scrollTop = 0;
  }
  input.onfocus = () => {
    render("");
    input.select();
  };
  input.onclick = () => {
    if (box.hidden) render("");
  };
  input.oninput = () => render(input.value);
  toggle.onmousedown = (e) => e.preventDefault();
  toggle.onclick = () => {
    if (box.hidden) render("");
    else state(false);
  };
  input.onkeydown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      state(false);
      return;
    }
    if (e.key === "Enter" && !box.hidden) {
      e.preventDefault();
      if (pos >= 0 || box.children.length === 1)
        choose(box.children[Math.max(0, pos)].textContent);
      else state(false);
      return;
    }
    if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    if (box.hidden) render("");
    pos =
      (pos + (e.key === "ArrowDown" ? 1 : -1) + box.children.length) %
      box.children.length;
    for (const option of box.children)
      option.setAttribute(
        "aria-selected",
        String(option === box.children[pos]),
      );
    input.setAttribute("aria-activedescendant", box.children[pos].id);
    box.children[pos].scrollIntoView({ block: "nearest" });
  };
  wrap.addEventListener("focusout", () =>
    setTimeout(() => {
      if (!wrap.contains(document.activeElement)) state(false);
    }, 180),
  );
  const form = input.form;
  form.addEventListener("pointerdown", (e) => {
    if (!wrap.contains(e.target)) state(false);
  });
  state(false);
}
