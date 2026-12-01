const interiors = [
  { id: "light", name: "Светлый", alt: "Кухня-гостиная в молочных оттенках со светлым дубом", description: "Молочные оттенки, светлый дуб и спокойный бежевый текстиль. Мягкая палитра для светлого повседневного интерьера.", colors: ["#eee8da", "#c5ad8d", "#9d866c"] },
  { id: "graphite", name: "Графит", alt: "Кухня-гостиная с графитовыми фасадами и акцентами", description: "Графитовые фасады, серо-бежевые стены и натуральное дерево. Чёткие линии и спокойный контраст.", colors: ["#4b4a43", "#aaa395", "#8b7055"] },
  { id: "nature", name: "Природный", alt: "Кухня-гостиная с оливковыми фасадами и тёплым деревом", description: "Приглушённый оливковый, песочный текстиль и тёплое дерево. Мягкие фактуры и естественные оттенки.", colors: ["#6e7353", "#d4c3a9", "#a37c55"] },
];
const packages = [
  { id: "finish", name: "Отделка", alt: "Пустая квартира после чистовой отделки", description: "Чистовая отделка, электрика, сантехника, двери и базовое освещение в согласованном объёме." },
  { id: "move", name: "Заселение", alt: "Квартира с кухней, техникой и мебелью", description: "Всё из «Отделки» плюс кухня, мебель и бытовая техника." },
  { id: "home", name: "Готовый дом", alt: "Меблированная квартира со шторами, ковром и декором", description: "Всё из «Заселения» плюс шторы, текстиль и декор." },
];

const query = new URLSearchParams(location.search);
const config = window.REMFABRIKA;
const headline = config.headlines[query.get("offer")];
if (typeof headline === "string") document.querySelector("#headline").textContent = headline;

const form = document.querySelector("#request-form");
const fields = form.elements;
const status = document.querySelector("#form-status");
const submit = document.querySelector("#request-button");
const interiorImage = document.querySelector("#interior-image");
const summary = document.querySelector("#configuration-summary");
const areaFormatter = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 10 });
const storageKey = "remfabrika-selection-v1";

function readSelection() {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey)) || {};
  } catch {
    return {};
  }
}

function saveSelection() {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({
      interior: fields.interior.value,
      package: fields.package.value,
    }));
  } catch {
    // Конфигуратор также работает при отключённом хранилище.
  }
}

function fillChoices(items, select, container, render, savedId) {
  items.forEach(item => {
    select.add(new Option(item.name, item.id));
    const label = document.createElement("label");
    label.className = select.name === "interior" ? "choice" : "package";
    label.innerHTML = '<input type="radio" name="' + select.name + '-card" value="' + item.id + '" aria-label="' + item.name + '">' + render(item);
    const radio = label.firstElementChild;
    radio.addEventListener("change", () => {
      select.value = item.id;
      update();
    });
    container.append(label);
  });
  if (items.some(item => item.id === savedId)) select.value = savedId;
  select.addEventListener("change", update);
}

function update() {
  const design = interiors.find(item => item.id === fields.interior.value);
  const pack = packages.find(item => item.id === fields.package.value);
  document.querySelectorAll('input[name$="-card"]').forEach(radio => {
    const field = fields[radio.name.replace("-card", "")];
    radio.checked = radio.value === field.value;
    const caption = radio.parentElement.querySelector(".package-select");
    if (caption) caption.textContent = radio.checked ? "Выбрано" : "Выбрать";
  });
  const imagePath = "assets/" + design.id + ".webp";
  if (interiorImage.getAttribute("src") !== imagePath) {
    interiorImage.src = imagePath;
    interiorImage.alt = design.alt;
  }
  document.querySelector("#interior-name").textContent = design.name;
  document.querySelector("#interior-description").textContent = design.description;
  document.querySelector("#swatches").replaceChildren(...design.colors.map(color => {
    const swatch = document.createElement("span");
    swatch.style.backgroundColor = color;
    return swatch;
  }));
  const area = fields.area.valueAsNumber;
  const formattedArea = Number.isFinite(area) && area > 0 ? areaFormatter.format(area) + " м²" : "";
  fields.area.setCustomValidity(fields.area.value && !(area > 0) ? "Укажите площадь больше нуля." : "");
  summary.textContent = [design.name, pack.name, formattedArea, fields.type.value, fields.condition.value].filter(Boolean).join(" · ");
  saveSelection();
}

const saved = readSelection();
fillChoices(interiors, fields.interior, document.querySelector("#interior-choices"), item => '<span>' + item.name + '</span>', saved.interior);
fillChoices(packages, fields.package, document.querySelector("#package-choices"), item =>
  '<span class="package-content"><img src="assets/' + item.id + '.webp" alt="' + item.alt + '" width="720" height="720" loading="lazy">' +
  '<span class="package-copy"><strong class="package-title">' + item.name + '</strong><span>' + item.description + '</span><span class="package-select"></span></span></span>', saved.package);
form.addEventListener("input", update);
form.addEventListener("change", update);
update();

const liveMode = Boolean(config.requestEndpoint && config.privacyUrl);
if (liveMode) {
  document.querySelector("#contact-fields").hidden = false;
  document.querySelector("#privacy-link").href = config.privacyUrl;
  fields.contact.required = true;
  fields.consent.required = true;
  document.querySelector("#form-note").textContent = "Контакт нужен, чтобы ответить на запрос.";
  submit.textContent = "Отправить заявку";
}

function downloadConfiguration(payload) {
  const lines = [
    "Ремфабрика — конфигурация для предварительного расчёта",
    "Дизайн: " + interiors.find(item => item.id === payload.interior).name,
    "Комплектация: " + packages.find(item => item.id === payload.package).name,
    "Площадь: " + areaFormatter.format(payload.area) + " м²",
    "Тип квартиры: " + payload.type,
    "Исходное состояние: " + payload.condition,
    payload.location && ("Город или ЖК: " + payload.location),
  ];
  const url = URL.createObjectURL(new Blob(["\ufeff" + lines.filter(Boolean).join("\r\n")], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "remfabrika-configuration.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  update();
  if (!form.reportValidity()) return;
  const utm = Object.fromEntries(["source", "medium", "campaign", "content", "term"]
    .filter(key => query.has("utm_" + key)).map(key => ["utm_" + key, query.get("utm_" + key).slice(0, 200)]));
  const payload = {
    interior: fields.interior.value, package: fields.package.value, area: fields.area.valueAsNumber,
    type: fields.type.value, condition: fields.condition.value, location: fields.location.value.trim(),
    offer: typeof headline === "string" ? query.get("offer") : "default", utm,
  };
  if (!liveMode) {
    downloadConfiguration(payload);
    status.textContent = "Конфигурация скачивается. Данные не отправлялись.";
    return;
  }
  const contact = fields.contact.value.trim();
  if (!contact) {
    status.textContent = "Укажите контакт для связи.";
    fields.contact.focus();
    return;
  }
  submit.disabled = true;
  status.textContent = "Отправляем заявку…";
  try {
    const response = await fetch(config.requestEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, contact, consent: fields.consent.checked }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok || (await response.json()).accepted !== true) throw new Error("Request not accepted");
    status.textContent = "Заявка принята.";
    fields.contact.value = "";
    fields.consent.checked = false;
  } catch {
    status.textContent = "Не удалось подтвердить отправку. Попробуйте ещё раз.";
  } finally {
    submit.disabled = false;
  }
});

