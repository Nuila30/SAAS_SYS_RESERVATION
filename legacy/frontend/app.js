/* =========================
   CONSTANTES (DÍAS / MESES)
========================= */
const daysOfWeek = [
  "DOMINGO",
  "LUNES",
  "MARTES",
  "MIÉRCOLES",
  "JUEVES",
  "VIERNES",
  "SÁBADO",
];

const months = [
  "ENERO",
  "FEBRERO",
  "MARZO",
  "ABRIL",
  "MAYO",
  "JUNIO",
  "JULIO",
  "AGOSTO",
  "SEPTIEMBRE",
  "OCTUBRE",
  "NOVIEMBRE",
  "DICIEMBRE",
];

/* =========================
   ✅ FECHA SEGURA (medianoche local)
========================= */
function toLocalMidnight(date) {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    0,
    0,
    0,
    0
  );
}

function fromYMDToLocalDate(ymd) {
  const [y, m, d] = String(ymd).split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

function formatYMD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

let currentDate = fromYMDToLocalDate(getTodayStrSV());
let currentView = "day";
let searchQuery = "";

/* =========================
   ✅ RENDER CONTROL / HELPERS DE RENDIMIENTO
========================= */
let __renderTimer = null;
let __isRendering = false;
let __lastRenderKey = "";
let __pendingRender = false;

function setupViewSwitcher() {
  const buttons = document.querySelectorAll(".view-btn");
  if (!buttons.length) return;

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const view = btn.dataset.view;
      if (!view || view === currentView) return;

      currentView = view;

      buttons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      __lastRenderKey = "";
      scheduleGenerateCalendar(0);
    });
  });
}

function setupReservationSearch() {
  const input = document.getElementById("reservationSearch");
  const clearBtn = document.getElementById("clearReservationSearch");

  if (!input) return;

  input.addEventListener("input", () => {
    searchQuery = (input.value || "").trim();
    __lastRenderKey = "";
    scheduleGenerateCalendar(0);
  });

  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      input.value = "";
      searchQuery = "";
      __lastRenderKey = "";
      scheduleGenerateCalendar(0);
      input.focus();
    });
  }
}

function setupExclusiveMobileDropdowns() {
  if (window.__exclusiveMobileDropdownsBound) return;
  window.__exclusiveMobileDropdownsBound = true;

  const mobileTools = document.querySelector(".mobile-tools");
  if (!mobileTools) return;

  const dropdowns = Array.from(
    mobileTools.querySelectorAll("details.control-dropdown")
  );

  if (!dropdowns.length) return;

  dropdowns.forEach((dropdown) => {
    dropdown.addEventListener("toggle", () => {
      if (!dropdown.open) return;

      dropdowns.forEach((otherDropdown) => {
        if (otherDropdown !== dropdown) {
          otherDropdown.removeAttribute("open");
        }
      });
    });
  });

  document.addEventListener("click", (event) => {
    if (mobileTools.contains(event.target)) return;

    dropdowns.forEach((dropdown) => {
      dropdown.removeAttribute("open");
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;

    dropdowns.forEach((dropdown) => {
      dropdown.removeAttribute("open");
    });
  });
}

function buildRenderKey() {
  return [
    currentView,
    formatYMD(currentDate),
    __reservationsCacheAt,
    __reservationsCache.length,
    __receptionistsCache ? "rec-ok" : "rec-empty",
    normalizeSearchText(searchQuery),
  ].join("|");
}

function scheduleGenerateCalendar(delay = 0) {
  clearTimeout(__renderTimer);
  __renderTimer = setTimeout(() => {
    if (__isRendering) {
      __pendingRender = true;
      return;
    }
    generateCalendar();
  }, delay);
}
/* =========================
   ✅ CACHE (mejora velocidad al cambiar día)
========================= */
let __reservationsCache = [];
let __reservationsCacheAt = 0;
let __receptionistsCache = null;

// Ajusta a tu gusto (30s suele ir perfecto)
const RES_CACHE_MS = 30 * 1000;

async function getReservationsCached({ force = false } = {}) {
  const now = Date.now();
  if (
    !force &&
    __reservationsCache.length &&
    now - __reservationsCacheAt < RES_CACHE_MS
  ) {
    return __reservationsCache;
  }
  const data = await getReservations();
  __reservationsCache = Array.isArray(data) ? data : [];
  __reservationsCacheAt = now;
  return __reservationsCache;
}

async function getReceptionistsMapCached({ force = false } = {}) {
  if (!force && __receptionistsCache) return __receptionistsCache;
  __receptionistsCache = await getReceptionistsMap();
  return __receptionistsCache;
}

/* =========================
   ✅ SESIÓN / ROLES
========================= */
function getSessionUser() {
  return {
    id: localStorage.getItem("user_id") || "",
    username: localStorage.getItem("username") || "",
    full_name: localStorage.getItem("full_name") || "",
    role: (localStorage.getItem("role") || "").toLowerCase(),
    status: (localStorage.getItem("status") || "").toLowerCase(),
  };
}

function isActiveSession() {
  const s = getSessionUser();
  return !!s.username && s.status === "active";
}

function hasRole(...allowedRoles) {
  const { role } = getSessionUser();
  return allowedRoles.map((r) => String(r).toLowerCase()).includes(role);
}

const ROLE_CONFIG = {
  admin: {
    labelWhenFree: "Administrador",
    labelWhenReserved: "Recepcionista",
    canCreate: true,
    canEdit: true,
    canDelete: true,
    canSeeActions: true,
  },
  receptionist: {
    labelWhenFree: "Recepcionista",
    labelWhenReserved: "Recepcionista",
    canCreate: true,
    canEdit: true,
    canDelete: true,
    canSeeActions: true,
  },
  recamarera: {
    labelWhenFree: "Recamarera",
    labelWhenReserved: "Recepcionista",
    canCreate: false,
    canEdit: false,
    canDelete: false,
    canSeeActions: false,
  },
};

const DEFAULT_ROLE_CONFIG = {
  labelWhenFree: "Usuario",
  labelWhenReserved: "Recepcionista",
  canCreate: false,
  canEdit: false,
  canDelete: false,
  canSeeActions: false,
};

function getRoleConfig(roleName = "") {
  const key = String(roleName || "")
    .toLowerCase()
    .trim();
  return ROLE_CONFIG[key] || DEFAULT_ROLE_CONFIG;
}

function getCurrentRoleConfig() {
  const { role } = getSessionUser();
  return getRoleConfig(role);
}

// Ajusta aquí la política del sistema
function canCreateReservation() {
  return isActiveSession() && getCurrentRoleConfig().canCreate;
}

function canEditReservation() {
  return isActiveSession() && getCurrentRoleConfig().canEdit;
}

function canDeleteReservation() {
  return isActiveSession() && getCurrentRoleConfig().canDelete;
}

function canViewOnly() {
  const cfg = getCurrentRoleConfig();
  return isActiveSession() && !cfg.canCreate && !cfg.canEdit && !cfg.canDelete;
}

/* =========================
   ✅ TELÉFONO: validación + limpieza
========================= */
function sanitizePhoneUIValue(v) {
  let s = String(v || "").trim();

  // ✅ permitir vacío
  if (!s) return "";

  // ✅ permitir solo "-"
  if (s === "-") return "-";

  // deja solo dígitos y +
  s = s.replace(/[^\d+]/g, "");

  // si hay +, que sea solo uno y al inicio
  if (s.includes("+")) {
    s = "+" + s.replace(/\+/g, "").replace(/[^\d]/g, "");
  }

  return s;
}

function validatePhoneWithITI(iti, inputEl) {
  const original = String(inputEl.value || "").trim();

  if (original === "") {
    return { ok: true, e164: "", ui: "" };
  }

  if (original === "-") {
    return { ok: true, e164: "-", ui: "-" };
  }

  const raw = sanitizePhoneUIValue(original);
  const digits = raw.replace(/\D/g, "");

  if (!digits) {
    return { ok: false, msg: "Teléfono inválido. Revisa el número." };
  }

  try {
    const e164 = iti.getNumber();
    if (e164) {
      return { ok: true, e164, ui: digits };
    }
  } catch (_) {}

  if (digits.length < 8) {
    return { ok: false, msg: "Teléfono inválido. Revisa el número." };
  }

  return { ok: true, e164: digits, ui: digits };
}

/* =========================
   ✅ TELÉFONO: setup estable (sin bugs de borrar/pegar/cursor)
========================= */
function setValueDigitsKeepingCursor(input, nextValue) {
  const start = input.selectionStart ?? input.value.length;
  const prev = input.value;

  input.value = nextValue;

  const delta = prev.length - nextValue.length;
  const nextPos = Math.max(0, start - delta);
  try {
    input.setSelectionRange(nextPos, nextPos);
  } catch (_) {}
}

function applyPhoneRules(iti, input) {
  input.inputMode = "tel";
  input.autocomplete = "tel";

  // ✅ Sin límite agresivo (internacionales)
  input.removeAttribute("maxLength");
  input.maxLength = 25;
}

function setupPhoneInput(input) {
  const iti = window.intlTelInput(input, {
    preferredCountries: ["sv", "mx", "gt", "us", "ar", "bo"],
    separateDialCode: true,
    initialCountry: "sv",
    nationalMode: true,
    utilsScript:
      "https://cdn.jsdelivr.net/npm/intl-tel-input@18.2.1/build/js/utils.js",
  });

  applyPhoneRules(iti, input);

  // 0 = nacional (solo dígitos), 1 = escribiendo internacional con +
  input.dataset.intlMode = "0";

  input.addEventListener("countrychange", () => {
    applyPhoneRules(iti, input);
  });

  // ✅ beforeinput: permite borrar/pegar, y si presionan "+" reinicia SIEMPRE
  input.addEventListener("beforeinput", (e) => {
    const t = e.inputType || "";

    if (
      t.startsWith("delete") ||
      t === "insertFromPaste" ||
      t === "insertFromDrop"
    )
      return;

    const data = e.data ?? "";

    // ✅ "+" reinicia el campo (aunque el cursor no esté al inicio)
    if (data === "+") {
      e.preventDefault();
      input.dataset.intlMode = "1";
      input.value = "+";
      try {
        input.setSelectionRange(1, 1);
      } catch (_) {}
      return;
    }

    // En modo internacional: solo dígitos después del +
    if (input.dataset.intlMode === "1") {
      if (data && !/^\d+$/.test(data)) e.preventDefault();
      return;
    }

    // ✅ Modo nacional: permitir dígitos o "-"
    if (data && !/^[\d-]+$/.test(data)) e.preventDefault();
  });

  // ✅ input: internacional con autodetección suave / nacional limpio
  input.addEventListener("input", () => {
    const raw = String(input.value || "");

    // Si empieza con + o el usuario está en modo internacional
    if (raw.startsWith("+") || input.dataset.intlMode === "1") {
      input.dataset.intlMode = "1";

      const e164Like = sanitizePhoneUIValue(raw);

      // Mantener el + visible mientras escribe
      if (input.value !== e164Like) {
        input.value = e164Like;
        try {
          input.setSelectionRange(input.value.length, input.value.length);
        } catch (_) {}
      }

      const digitsAfterPlus = e164Like.replace(/\D/g, "");

      // ⛔ No autodetectar aún si hay pocos dígitos (evita “cortes”)
      if (digitsAfterPlus.length < 4) return;

      // ✅ Ya hay suficientes: detecta país
      try {
        iti.setNumber(e164Like);
      } catch (_) {
        return;
      }

      // ✅ Convertir a modo nacional (solo dígitos) para edición fácil
      const cleaned = String(input.value || "").replace(/[^\d]/g, "");
      setValueDigitsKeepingCursor(input, cleaned);

      input.dataset.intlMode = "0";
      return;
    }

    // ✅ permitir solo "-" como valor especial
    if (raw.trim() === "-") {
      if (input.value !== "-") input.value = "-";
      return;
    }

    // ✅ Modo nacional: solo dígitos
    const cleaned = raw.replace(/[^\d]/g, "");
    if (input.value !== cleaned) setValueDigitsKeepingCursor(input, cleaned);
  });

  // ✅ paste: si trae + en cualquier parte => internacional
  input.addEventListener("paste", (e) => {
    const text =
      (e.clipboardData || window.clipboardData)?.getData("text") || "";
    const raw = String(text || "").trim();
    if (!raw) return;

    if (raw.includes("+")) {
      e.preventDefault();

      input.dataset.intlMode = "1";
      const e164Like = sanitizePhoneUIValue(raw);

      input.value = e164Like;

      // deja que el listener input haga setNumber cuando corresponda
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });

  // ✅ blur ultra suave: solo acomoda, SIN recortar a 8 y sin alertas
  input.addEventListener("blur", () => {
    const original = String(input.value || "").trim();

    // ✅ permitir vacío o "-"
    if (!original || original === "-") {
      input.value = original;
      return;
    }

    const raw = sanitizePhoneUIValue(original);

    if (raw.startsWith("+")) {
      const digits = raw.replace(/\D/g, "");
      if (digits.length < 4) return;

      try {
        iti.setNumber(raw);
        applyPhoneRules(iti, input);

        const cleaned = String(input.value || "").replace(/[^\d]/g, "");
        input.value = cleaned;
        input.dataset.intlMode = "0";
      } catch (_) {}
      return;
    }

    const cleaned = String(input.value || "").replace(/[^\d]/g, "");
    if (input.value !== cleaned) input.value = cleaned;
  });

  return iti;
}

/* =========================
   ✅ SWEETALERT SIEMPRE ARRIBA DEL MODAL
========================= */
function ensureSwalOnTop() {
  const container = Swal.getContainer?.();
  if (container) container.style.zIndex = "250000";

  const popup = Swal.getPopup?.();
  if (popup) popup.style.zIndex = "250001";
}

/* ✅ FIX: evita “dash/shift” y padding-right automático */
const SwalTop = Swal.mixin({
  target: document.body,
  allowOutsideClick: true,
  allowEscapeKey: true,

  // ✅ CLAVE: SweetAlert2 no intentará compensar scrollbar
  scrollbarPadding: false,
  heightAuto: false,

  didOpen: () => {
    ensureSwalOnTop();
    requestAnimationFrame(ensureSwalOnTop);
    setTimeout(ensureSwalOnTop, 0);
  },
});

/* =========================
   HABITACIONES
========================= */
const ROOMS = [
  { num: 2, name: "Doble estándar" },
  { num: 3, name: "Doble estándar" },
  { num: 4, name: "Sencilla estándar" },
  { num: 5, name: "Doble estándar" },
  { num: 6, name: "Sencilla estándar" },
  { num: 7, name: "Doble estándar" },
  { num: 8, name: "Sencilla estándar" },
  { num: 9, name: "Sencilla estándar" },
  { num: 10, name: "Doble estándar o Triple" },
  { num: 11, name: "Doble estándar o Triple" },
  { num: 20, name: "Sencilla superior" },
  { num: 21, name: "Doble superior" },
  { num: 22, name: "Sencilla superior" },
  { num: 23, name: "Doble superior" },
  { num: 24, name: "Sencilla superior" },
  { num: 25, name: "Doble superior" },
  { num: 26, name: "Sencilla superior" },
  { num: 27, name: "Sencilla superior" },
  { num: 28, name: "Sencilla superior" },
];

/* =========================
   ✅ CONSTANTES ESTÁTICAS DE UI
========================= */
const ROOM_TYPE_MAP = {
  "sencilla estandar": "Sencilla Estándar",
  "sencilla estándar": "Sencilla Estándar",
  sencilla: "Sencilla Estándar",

  "sencilla superior": "Sencilla Superior",

  "doble estandar": "Doble Estándar",
  "doble estándar": "Doble Estándar",
  doble: "Doble Estándar",

  "doble superior": "Doble Superior",

  "matrimonial estandar": "Matrimonial Estándar",
  "matrimonial estándar": "Matrimonial Estándar",
  matrimonial: "Matrimonial Estándar",

  "matrimonial superior": "Matrimonial Superior",

  triple: "Triple",
};

const TARIFAS_DATA = {
  "%20": [102, 118, 150, 128.01],
  Corporativos: [75, 90, 110, 85, 99],
  Rack: [85, 99, 125, 108],
};

const TIPOS_HABITACION = [
  "Seleccione tipo de habitación",
  "Sencilla Estándar",
  "Sencilla Superior",
  "Doble Estándar",
  "Doble Superior",
  "Matrimonial Estándar",
  "Matrimonial Superior",
  "Triple",
];

function normalizeRoomType(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

function normalizeSearchText(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

function reservationMatchesSearch(reservation, room, query) {
  const q = normalizeSearchText(query);
  if (!q) return true;

  const guestName = normalizeSearchText(reservation?.guest_name || "");
  const roomNumber = normalizeSearchText(String(room?.num || ""));
  const phone = String(reservation?.phone || "").replace(/[^\d]/g, "");
  const roomType = normalizeSearchText(
    reservation?.room_type || room?.name || ""
  );

  const digitsOnly = String(query || "").replace(/[^\d]/g, "");
  const isNumericQuery = /^\d+$/.test(digitsOnly) && digitsOnly.length > 0;

  // ✅ Si parece teléfono (4+ dígitos), priorizar teléfono
  if (isNumericQuery && digitsOnly.length >= 4) {
    return phone.includes(digitsOnly);
  }

  // ✅ Si parece número de habitación (1 a 3 dígitos), buscar habitación exacta/parcial
  if (isNumericQuery && digitsOnly.length <= 3) {
    return roomNumber.includes(digitsOnly);
  }

  // ✅ Texto normal: nombre o tipo
  return guestName.includes(q) || roomType.includes(q);
}

function roomMatchesSearch(room, reservation, query) {
  const q = normalizeSearchText(query);
  if (!q) return true;

  const digitsOnly = String(query || "").replace(/[^\d]/g, "");
  const isNumericQuery = /^\d+$/.test(digitsOnly) && digitsOnly.length > 0;

  // ✅ Si hay reserva, buscar sobre datos reales
  if (reservation) {
    return reservationMatchesSearch(reservation, room, query);
  }

  // ✅ Si NO hay reserva, solo permitir coincidencia por número de habitación
  // para evitar que aparezcan cards vacías cuando busquen nombre, teléfono o texto
  if (isNumericQuery && digitsOnly.length <= 3) {
    const roomNumber = normalizeSearchText(String(room?.num || ""));
    return roomNumber.includes(digitsOnly);
  }

  return false;
}

function dateMatchesSearch(reservationsByRoom, dateStr, query) {
  const q = normalizeSearchText(query);
  if (!q) return true;

  for (const room of ROOMS) {
    const roomNum = String(room.num);
    const roomRes = reservationsByRoom.get(roomNum) || [];
    const r = roomRes.find((x) => dateStr >= x.inStr && dateStr < x.outStr);

    if (roomMatchesSearch(room, r, query)) {
      return true;
    }
  }

  return false;
}
/* =========================
   HELPERS UI
========================= */
function createInput(labelText, value, type = "text") {
  const wrapper = document.createElement("div");
  wrapper.className = "form-field";

  const label = document.createElement("label");
  label.textContent = labelText;

  const input = document.createElement("input");
  input.type = type;
  input.value = value || "";

  wrapper.appendChild(label);
  wrapper.appendChild(input);

  return { wrapper, input };
}

function createTextarea(labelText, value) {
  const wrapper = document.createElement("div");
  wrapper.className = "form-field";

  const label = document.createElement("label");
  label.textContent = labelText;

  const textarea = document.createElement("textarea");
  textarea.value = value || "";

  wrapper.appendChild(label);
  wrapper.appendChild(textarea);

  return { wrapper, input: textarea };
}

function createDateInput(labelText, value, { minDate = null } = {}) {
  const { wrapper, input } = createInput(labelText, value, "text");

  // Para que no aparezca el datepicker nativo raro
  input.inputMode = "none";
  input.autocomplete = "off";
  input.placeholder = "YYYY-MM-DD";

  // Flatpickr estable en móviles
  let fp = null;
  if (window.flatpickr) {
    fp = flatpickr(input, {
      dateFormat: "Y-m-d",
      disableMobile: true,
      allowInput: false,
      defaultDate: value || null,
      minDate: minDate || null,
      locale: window.flatpickr.l10ns.es,
    });

    fp.set("locale", {
      ...window.flatpickr.l10ns.es,
      firstDayOfWeek: 0,
      weekdays: {
        shorthand: ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"],
        longhand: [
          "Domingo",
          "Lunes",
          "Martes",
          "Miércoles",
          "Jueves",
          "Viernes",
          "Sábado",
        ],
      },
    });
  }

  return { wrapper, input, fp };
}

function normalizeGuests(value) {
  const n = Number.parseInt(value, 10);

  if (!Number.isInteger(n) || n < 1 || n > 4) {
    return null;
  }

  return n;
}

/* =========================
   FECHAS
========================= */
function parseDate(input) {
  // YYYY-MM-DD -> Date a medianoche local
  return fromYMDToLocalDate(input);
}

function setDateInputLocal(date) {
  if (__fp) {
    __fp.setDate(toLocalMidnight(date), false);
    return;
  }
  const input = document.getElementById("dateInput");
  if (!input) return;
  input.value = formatYMD(date);
}

function getTodayStrSV() {
  const sv = new Date(
    new Date().toLocaleString("en-US", { timeZone: "America/El_Salvador" })
  );
  return formatYMD(sv);
}

/* =========================
   WhatsApp TOP BUTTON
========================= */
function setupWhatsappTopButton(reservations, currentStr, todayStr) {
  const whatsappButtons = [
    document.getElementById("btnWhatsappTop"),
    document.getElementById("btnWhatsappMobile"),
  ].filter(Boolean);

  if (!whatsappButtons.length) return;

  const isMobile = window.matchMedia("(max-width: 560px)").matches;

  const setButtonLabel = (btn) => {
    if (btn.id === "btnWhatsappTop") {
      btn.textContent = "Enviar WhatsApp";
      return;
    }

    if (btn.id === "btnWhatsappMobile") {
      btn.innerHTML = `
      <i class="fa-brands fa-whatsapp"></i>
      <span>WhatsApp</span>
    `;
    }
  };

  const showButtons = () => {
    whatsappButtons.forEach((btn) => {
      setButtonLabel(btn);
      btn.style.display = "inline-flex";
    });
  };

  const setDisabled = (msgTooltip = "") => {
    showButtons();

    whatsappButtons.forEach((btn) => {
      btn.disabled = true;
      btn.classList.add("is-disabled");
      btn.onclick = null;
      btn.title = msgTooltip || "No disponible";
      btn.setAttribute("aria-disabled", "true");
    });
  };

  const setEnabled = (onClick, msgTooltip = "") => {
    showButtons();

    whatsappButtons.forEach((btn) => {
      btn.disabled = false;
      btn.classList.remove("is-disabled");
      btn.title = msgTooltip || "Enviar WhatsApp";
      btn.setAttribute("aria-disabled", "false");

      btn.onclick = () => {
        onClick();
        btn.closest("details.control-dropdown")?.removeAttribute("open");
      };
    });
  };

  if (currentStr !== todayStr) {
    setDisabled("Disponible solo cuando estés viendo HOY.");
    return;
  }

  const svNow = new Date(
    new Date().toLocaleString("en-US", { timeZone: "America/El_Salvador" })
  );

  const minutesNow = svNow.getHours() * 60 + svNow.getMinutes();
  const startMin = 7 * 60;

  if (minutesNow < startMin) {
    setDisabled("Disponible desde las 7:00 AM (hora El Salvador).");
    return;
  }

  const normalize = (s) =>
    String(s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim()
      .replace(/\s+/g, " ");

  const classifyRoomType = (roomType) => {
    const t = normalize(roomType);
    const normalized = ROOM_TYPE_MAP[t] || roomType || "";
    const final = normalize(normalized);

    if (final.includes("doble")) return "Dobles";
    if (final.includes("sencilla")) return "Sencillas";
    if (final.includes("matrimonial")) return "Matrimoniales";
    if (final.includes("triple")) return "Triples";

    return "Otras";
  };

  const checkinsHoy = (reservations || [])
    .map((r) => ({
      ...r,
      inStr: String(r.check_in).split("T")[0],
      statusNorm: String(r.status || "preassigned")
        .toLowerCase()
        .trim(),
    }))
    .filter((r) => r.inStr === todayStr && r.statusNorm === "preassigned")
    .sort((a, b) => Number(a.room_number) - Number(b.room_number));

  if (!checkinsHoy.length) {
    setDisabled("No hay pre-asignadas para HOY.");
    return;
  }

  const groups = {
    Dobles: [],
    Sencillas: [],
    Matrimoniales: [],
    Triples: [],
    Otras: [],
  };

  checkinsHoy.forEach((r) => {
    const key = classifyRoomType(r.room_type);
    groups[key].push(String(r.room_number));
  });

  Object.keys(groups).forEach((k) => {
    groups[k].sort((a, b) => Number(a) - Number(b));
  });

  const lines = [];
  lines.push(`Pre-asignadas para HOY (${todayStr})`);

  if (groups.Dobles.length) lines.push(`• Dobles: ${groups.Dobles.join(", ")}`);
  if (groups.Sencillas.length)
    lines.push(`• Sencillas: ${groups.Sencillas.join(", ")}`);
  if (groups.Triples.length)
    lines.push(`• Triples: ${groups.Triples.join(", ")}`);
  if (groups.Matrimoniales.length)
    lines.push(`• Matrimoniales: ${groups.Matrimoniales.join(", ")}`);
  if (groups.Otras.length) lines.push(`• Otras: ${groups.Otras.join(", ")}`);

  const msg = lines.join("\n");

  const tooltipRooms = [
    groups.Dobles.length ? `D:${groups.Dobles.join(",")}` : "",
    groups.Sencillas.length ? `S:${groups.Sencillas.join(",")}` : "",
    groups.Triples.length ? `T:${groups.Triples.join(",")}` : "",
    groups.Otras.length ? `O:${groups.Otras.join(",")}` : "",
  ]
    .filter(Boolean)
    .join(" | ");

  setEnabled(() => {
    const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }, `Enviar WhatsApp: ${tooltipRooms}`);
}

/* =========================
   API BASE PARA NETLIFY DEV / PRODUCCIÓN
========================= */
const API_BASE = "/.netlify/functions";

async function apiFetch(functionName, options = {}) {
  return fetch(`${API_BASE}/${functionName}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.headers || {}),
    },
  });
}

/* =========================
   API (con cookie token)
=========================
async function getReservations() {
  try {
    const res = await fetch("/.netlify/functions/getReservations", {
      credentials: "include",
    });
    const data = await res.json();
    if (Array.isArray(data)) return data;
    return data.reservations || [];
  } catch (err) {
    console.error("Error cargando reservas:", err);
    return [];
  }
}
*/

async function getReservations() {
  try {
    const res = await apiFetch("getReservations");

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      console.error("Error HTTP cargando reservas:", res.status, data);
      return [];
    }

    if (Array.isArray(data)) return data;

    return Array.isArray(data.reservations) ? data.reservations : [];
  } catch (err) {
    console.error("Error cargando reservas:", err);
    return [];
  }
}

/* 
async function getReceptionistsMap() {
  try {
    const res = await fetch("/.netlify/functions/getReceptionists", {
      credentials: "include",
    });
    const data = await res.json();
    const lista = Array.isArray(data) ? data : data.receptionists || [];

    const map = new Map();

    lista.forEach((u) => {
      if (u && u.username) {
        map.set(String(u.username), {
          id: u.id ?? "",
          username: String(u.username),
          full_name: String(u.full_name || u.username),
          status: String(u.status || "").toLowerCase(),
          role: String(u.role || "").toLowerCase(),
        });
      }
    });

    return map;
  } catch (err) {
    console.error("Error cargando recepcionistas:", err);
    return new Map();
  }
}
*/

async function getReceptionistsMap() {
  try {
    const res = await apiFetch("getReceptionists");

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      console.error("Error HTTP cargando recepcionistas:", res.status, data);
      return new Map();
    }

    const lista = Array.isArray(data) ? data : data.receptionists || [];

    const map = new Map();

    lista.forEach((u) => {
      if (u && u.username) {
        map.set(String(u.username), {
          id: u.id ?? "",
          username: String(u.username),
          full_name: String(u.full_name || u.username),
          status: String(u.status || "").toLowerCase(),
          role: String(u.role || "").toLowerCase(),
        });
      }
    });

    return map;
  } catch (err) {
    console.error("Error cargando recepcionistas:", err);
    return new Map();
  }
}

/* =========================
   GUARDAR RESERVA
========================= */
async function saveData(
  num,
  room_type,
  nombre,
  entrada,
  salida,
  telefono,
  observacion,
  recepcionista,
  rate,
  rate_type,
  guests
) {
  const isEmpty = (v) => !String(v ?? "").trim();

  if (isEmpty(nombre)) {
    SwalTop.fire(
      "Campos incompletos",
      "Falta el nombre del huésped.",
      "warning"
    );
    return false;
  }

  if (isEmpty(entrada)) {
    SwalTop.fire("Campos incompletos", "Falta la fecha de entrada.", "warning");
    return false;
  }

  if (isEmpty(salida)) {
    SwalTop.fire("Campos incompletos", "Falta la fecha de salida.", "warning");
    return false;
  }

  if (isEmpty(room_type)) {
    SwalTop.fire(
      "Campos incompletos",
      "Falta seleccionar el tipo de habitación.",
      "warning"
    );
    return false;
  }

  if (isEmpty(recepcionista)) {
    SwalTop.fire("Campos incompletos", "Falta el recepcionista.", "warning");
    return false;
  }

  const guestsValue = normalizeGuests(guests);
  if (guestsValue === null) {
    SwalTop.fire(
      "Huéspedes inválidos",
      "La cantidad de huéspedes debe ser entre 1 y 4.",
      "warning"
    );
    return false;
  }

  const rateIsMissing = isEmpty(rate);
  const typeIsMissing = isEmpty(rate_type);

  if (rateIsMissing || typeIsMissing) {
    SwalTop.fire(
      "Campos incompletos",
      "Falta seleccionar la tarifa.",
      "warning"
    );
    return false;
  }

  const rateValue = parseFloat(rate);
  if (isNaN(rateValue) || rateValue < 0) {
    SwalTop.fire("Tarifa inválida", "Selecciona una tarifa válida.", "warning");
    return false;
  }

  const start = parseDate(entrada);
  const end = parseDate(salida);
  const today = fromYMDToLocalDate(getTodayStrSV());

  if (start < today) {
    SwalTop.fire(
      "Fecha inválida",
      "No puedes seleccionar fechas pasadas",
      "warning"
    );
    return false;
  }

  if (end <= start) {
    SwalTop.fire(
      "Fechas incorrectas",
      "La fecha de salida debe ser posterior a la de entrada",
      "warning"
    );
    return false;
  }

  try {
    const reservations = await getReservationsCached();
    const startStr = entrada;
    const endStr = salida;

    const hayChoque = reservations.some((r) => {
      if (Number(r.room_number) !== Number(num)) return false;
      const rIn = String(r.check_in).split("T")[0];
      const rOut = String(r.check_out).split("T")[0];
      return startStr < rOut && endStr > rIn;
    });

    if (hayChoque) {
      SwalTop.fire(
        "Fechas ocupadas",
        "La habitación ya está reservada en parte de ese rango de fechas.",
        "error"
      );
      return false;
    }
  } catch (err) {
    console.error("Error comprobando solapamiento:", err);
    SwalTop.fire(
      "Error",
      "No se pudo verificar disponibilidad, inténtalo de nuevo.",
      "error"
    );
    return false;
  }

  try {
    /*const res = await fetch("/.netlify/functions/saveReservation", { */
    const res = await apiFetch("saveReservation", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        room_number: Number(num),
        room_type,
        guest_name: nombre,
        check_in: entrada,
        check_out: salida,
        phone: telefono,
        notes: observacion,
        receptionist: recepcionista,
        rate: rateValue,
        rate_type,
        guests: guestsValue,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        data.message || `Error al guardar la reserva (HTTP ${res.status})`
      );
    }

    SwalTop.fire({
      icon: "success",
      title: "Reserva pre-asignada",
      text: `${nombre} - del ${entrada} al ${salida}`,
      timer: 2000,
      showConfirmButton: false,
    });

    await getReservationsCached({ force: true });
    __lastRenderKey = "";
    scheduleGenerateCalendar(0);

    return true;
  } catch (err) {
    SwalTop.fire("Error", err.message, "error");
    return false;
  }
}
/* =========================
   ACTUALIZAR RESERVA
========================= */
async function updateData(
  num,
  roomType,
  nombre,
  entrada,
  salida,
  telefono,
  observacion,
  recepcionista,
  rate,
  rate_type,
  originalCheckIn,
  guests
) {
  const rateIsMissing = rate === null || rate === undefined || rate === "";
  const typeIsMissing =
    rate_type === null || rate_type === undefined || rate_type === "";

  if (
    !nombre ||
    !entrada ||
    !salida ||
    !recepcionista ||
    rateIsMissing ||
    typeIsMissing
  ) {
    SwalTop.fire(
      "Campos incompletos",
      "Rellena todos los campos requeridos (incluye tarifa y tipo de tarifa)",
      "warning"
    );
    return;
  }

  const guestsValue = normalizeGuests(guests);
  if (guestsValue === null) {
    SwalTop.fire(
      "Huéspedes inválidos",
      "La cantidad de huéspedes debe ser entre 1 y 4.",
      "warning"
    );
    return;
  }

  if (!originalCheckIn) {
    SwalTop.fire(
      "Error",
      "No se pudo identificar la reserva original (original_check_in).",
      "error"
    );
    return;
  }

  const rateValue = parseFloat(rate);
  if (isNaN(rateValue) || rateValue < 0) {
    SwalTop.fire("Tarifa inválida", "Selecciona una tarifa válida.", "warning");
    return;
  }

  try {
    const reservations = await getReservationsCached();
    const startStr = entrada;
    const endStr = salida;

    const hayChoque = reservations.some((r) => {
      if (Number(r.room_number) !== Number(num)) return false;

      const rIn = String(r.check_in).split("T")[0];
      const rOut = String(r.check_out).split("T")[0];

      if (originalCheckIn && rIn === originalCheckIn) return false;

      return startStr < rOut && endStr > rIn;
    });

    if (hayChoque) {
      SwalTop.fire(
        "Fechas ocupadas",
        "La habitación ya está reservada en parte de ese rango de fechas.",
        "error"
      );
      return;
    }
  } catch (err) {
    console.error("Error comprobando solapamiento (update):", err);
    SwalTop.fire(
      "Error",
      "No se pudo verificar disponibilidad, inténtalo de nuevo.",
      "error"
    );
    return;
  }

  try {
    /*const res = await fetch("/.netlify/functions/updateReservation", {*/
    const res = await apiFetch("updateReservation", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        room_number: num,
        room_type: roomType,
        guest_name: nombre,
        check_in: entrada,
        check_out: salida,
        phone: telefono,
        notes: observacion,
        receptionist: recepcionista,
        rate: rateValue,
        rate_type: rate_type,
        original_check_in: originalCheckIn,
        guests: guestsValue,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Error al actualizar reserva");

    SwalTop.fire({
      icon: "success",
      title: "Reserva actualizada correctamente ✅",
      timer: 2000,
      showConfirmButton: false,
    });

    await getReservationsCached({ force: true });
    __lastRenderKey = "";
    scheduleGenerateCalendar(0);
  } catch (err) {
    SwalTop.fire("Error", err.message, "error");
  }
}

/* =========================
   BORRAR RESERVA
========================= */
async function deleteReservation(room_number, date) {
  const confirm = await SwalTop.fire({
    title: "¿Eliminar reserva?",
    text: `¿Seguro que deseas eliminar la reserva de la habitación ${room_number}?`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonText: "Sí, borrar",
    cancelButtonText: "Cancelar",
  });

  if (!confirm.isConfirmed) return;

  try {
    /*const res = await fetch("/.netlify/functions/deleteReservation", {*/
    const res = await apiFetch("deleteReservation", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ room_number, date }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok)
      throw new Error(data.message || "No se pudo eliminar la reserva");

    SwalTop.fire({
      icon: "success",
      title: "Reserva eliminada",
      timer: 1500,
      showConfirmButton: false,
    });

    await getReservationsCached({ force: true });
    __lastRenderKey = "";
    scheduleGenerateCalendar(0);
  } catch (err) {
    SwalTop.fire(
      "Error",
      err.message || "No se pudo eliminar la reserva",
      "error"
    );
  }
}

/* =========================
   📌 Días con reservas (para pintar datepicker)
========================= */
function buildReservedDaysMap(reservations) {
  const map = new Map(); // dateStr => Set(room_numbers)

  (reservations || []).forEach((r) => {
    const inStr = String(r.check_in).split("T")[0];
    const outStr = String(r.check_out).split("T")[0];
    if (!inStr || !outStr) return;

    let d = fromYMDToLocalDate(inStr);
    const out = fromYMDToLocalDate(outStr);

    while (d < out) {
      const key = formatYMD(d);
      if (!map.has(key)) map.set(key, new Set());
      map.get(key).add(String(r.room_number));
      d.setDate(d.getDate() + 1);
      d = toLocalMidnight(d);
    }
  });

  return map;
}

/* =========================
   ✅ Flatpickr con marcadores + sync real
========================= */
let __fp = null;
let __reservedDaysMap = null;
let __lastReservationsLen = -1;

function initOrUpdateDatePicker(reservations) {
  const input = document.getElementById("dateInput");
  if (!input || !window.flatpickr) return;

  __reservedDaysMap = buildReservedDaysMap(reservations);

  if (__fp) {
    __fp.redraw();
    return;
  }

  __fp = flatpickr(input, {
    dateFormat: "Y-m-d",
    defaultDate: formatYMD(currentDate),
    disableMobile: true,
    locale: window.flatpickr.l10ns.es,

    onReady: (selectedDates, dateStr, fp) => {
      fp.set("locale", {
        ...window.flatpickr.l10ns.es,
        firstDayOfWeek: 0,
        weekdays: {
          shorthand: ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"],
          longhand: [
            "Domingo",
            "Lunes",
            "Martes",
            "Miércoles",
            "Jueves",
            "Viernes",
            "Sábado",
          ],
        },
      });
      addTodayButton(fp, { label: "Hoy" });
    },

    onOpen: (selectedDates, dateStr, fp) => {
      fp.set("locale", {
        ...window.flatpickr.l10ns.es,
        firstDayOfWeek: 0,
        weekdays: {
          shorthand: ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"],
          longhand: [
            "Domingo",
            "Lunes",
            "Martes",
            "Miércoles",
            "Jueves",
            "Viernes",
            "Sábado",
          ],
        },
      });
      addTodayButton(fp, { label: "Hoy" });
      syncDatePickerToCurrentDate();
    },

    onChange: (selectedDates) => {
      if (!selectedDates || !selectedDates[0]) return;
      currentDate = toLocalMidnight(selectedDates[0]);
      __lastRenderKey = "";
      scheduleGenerateCalendar(0);
    },

    onDayCreate: (_dObj, _dStr, _fp, dayElem) => {
      const d = toLocalMidnight(dayElem.dateObj);
      const key = formatYMD(d);
      const setRooms = __reservedDaysMap?.get(key);
      if (setRooms && setRooms.size) {
        dayElem.classList.add("fp-has-res");
        dayElem.title = `${setRooms.size} habitación(es): ${Array.from(setRooms)
          .sort((a, b) => Number(a) - Number(b))
          .join(", ")}`;
      }
    },
  });
}

function addTodayButton(fp, { label = "Hoy" } = {}) {
  if (!fp || !fp.calendarContainer) return;

  if (fp.calendarContainer.querySelector(".fp-today-btn")) return;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "fp-today-btn";
  btn.textContent = label;

  btn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();

    const today = fromYMDToLocalDate(getTodayStrSV());
    fp.setDate(today, true);
    fp.jumpToDate(today, true);
    fp.close();
  });

  fp.calendarContainer.appendChild(btn);
}
function syncDatePickerToCurrentDate() {
  if (!__fp) return;

  const local = toLocalMidnight(currentDate);
  __fp.setDate(local, false);
  __fp.jumpToDate(local);
}

/* =========================
   INDEXAR RESERVAS (optimiza render)
========================= */
function indexReservationsByRoom(reservations) {
  const map = new Map();
  (reservations || []).forEach((r) => {
    const key = String(r.room_number);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push({
      ...r,
      inStr: String(r.check_in).split("T")[0],
      outStr: String(r.check_out).split("T")[0],
      statusNorm: String(r.status || "preassigned")
        .toLowerCase()
        .trim(),
    });
  });

  for (const arr of map.values()) {
    arr.sort((a, b) => String(a.inStr).localeCompare(String(b.inStr)));
  }

  return map;
}

const RECEPTIONIST_NAME_MAP = {
  "G.A": "Gerardo Amaya",
  "R.M": "Rosalía Meléndez",
  "A.M": "Abdul Montúfar",
  "C.B": "Carolina Baíz",
  "A.A": "Andrea Alvarado",
  "G.R": "Gerardo Rosales",
  "A.P": "Arquimides Palacio",
  "F.Z": "Fatima Zelada",
};

/* =========================
   DRAG & DROP: CAMBIO DE HABITACIÓN
========================= */
let __dragRoomPayload = null;
let __lastDragEndedAt = 0;

function canMoveReservationByDrag() {
  return currentView === "day" && isActiveSession() && canEditReservation();
}

function getReservationYMD(value, fallback = "") {
  return String(value || fallback || "").split("T")[0];
}

function getRoomLabelByNumber(roomNumber) {
  const found = ROOMS.find((r) => Number(r.num) === Number(roomNumber));
  return found ? `${found.num} - ${found.name}` : String(roomNumber);
}

function reservationOverlapsRoom(
  reservations,
  targetRoomNumber,
  startStr,
  endStr,
  ignoreRoomNumber,
  ignoreCheckIn,
  ignoreId = null
) {
  return (reservations || []).some((r) => {
    if (Number(r.room_number) !== Number(targetRoomNumber)) return false;

    const rIn = getReservationYMD(r.check_in);
    const rOut = getReservationYMD(r.check_out);

    if (ignoreId && String(r.id) === String(ignoreId)) {
      return false;
    }

    if (
      Number(r.room_number) === Number(ignoreRoomNumber) &&
      rIn === ignoreCheckIn
    ) {
      return false;
    }

    return startStr < rOut && endStr > rIn;
  });
}

function clearRoomDragUI() {
  document
    .querySelectorAll(".room-card.is-drop-ok, .room-card.is-drop-bad")
    .forEach((el) => {
      el.classList.remove("is-drop-ok", "is-drop-bad");
    });
}

async function moveReservationToRoom({
  reservation,
  fromRoomNumber,
  toRoomNumber,
}) {
  if (!canMoveReservationByDrag()) {
    SwalTop.fire({
      icon: "warning",
      title: "Sin permisos",
      text: "Tu usuario no tiene permisos para mover reservas.",
    });
    return false;
  }

  if (!reservation) return false;

  const inStr = getReservationYMD(reservation.inStr || reservation.check_in);
  const outStr = getReservationYMD(reservation.outStr || reservation.check_out);

  if (!inStr || !outStr) {
    SwalTop.fire(
      "Error",
      "No se pudieron leer las fechas de la reserva.",
      "error"
    );
    return false;
  }

  if (Number(fromRoomNumber) === Number(toRoomNumber)) {
    return false;
  }

  const reservations = await getReservationsCached();

  const hasOverlap = reservationOverlapsRoom(
    reservations,
    toRoomNumber,
    inStr,
    outStr,
    fromRoomNumber,
    inStr,
    reservation.id
  );

  if (hasOverlap) {
    SwalTop.fire({
      icon: "error",
      title: "Habitación ocupada",
      text: `La habitación ${toRoomNumber} ya tiene una reserva en ese rango de fechas.`,
    });
    return false;
  }

  const confirm = await SwalTop.fire({
    icon: "question",
    title: "Cambiar habitación",
    html: `
      <div style="text-align:left;line-height:1.5">
        <p><strong>Huésped:</strong> ${
          reservation.guest_name || "Sin nombre"
        }</p>
        <p><strong>Desde:</strong> Habitación ${getRoomLabelByNumber(
          fromRoomNumber
        )}</p>
        <p><strong>Hacia:</strong> Habitación ${getRoomLabelByNumber(
          toRoomNumber
        )}</p>
        <p><strong>Fechas:</strong> ${inStr} → ${outStr}</p>
      </div>
    `,
    showCancelButton: true,
    confirmButtonText: "Sí, cambiar",
    cancelButtonText: "Cancelar",
  });

  if (!confirm.isConfirmed) return false;

  const rawStatus = String(
    reservation.status || reservation.statusNorm || "preassigned"
  )
    .toLowerCase()
    .trim();

  const allowedStatus = ["preassigned", "blocked", "occupied", "cancelled"];
  const safeStatus = allowedStatus.includes(rawStatus)
    ? rawStatus
    : "preassigned";

  try {
    /*const res = await fetch("/.netlify/functions/updateReservation", { */
    const res = await apiFetch("updateReservation", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        room_number: Number(toRoomNumber),

        // Importante para que el backend encuentre la reserva original
        original_room_number: Number(fromRoomNumber),
        original_check_in: inStr,

        // Datos originales de la reserva
        room_type: reservation.room_type || null,
        guest_name: reservation.guest_name || "",
        check_in: inStr,
        check_out: outStr,
        phone: reservation.phone || null,
        notes: reservation.notes || null,
        receptionist: reservation.receptionist || getSessionUser().username,
        rate: reservation.rate ?? null,
        rate_type: reservation.rate_type || null,
        guests: Number(reservation.guests || 1),
        status: safeStatus,
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data.message || "No se pudo cambiar la habitación.");
    }

    SwalTop.fire({
      icon: "success",
      title: "Habitación actualizada",
      text: `La reserva pasó de habitación ${fromRoomNumber} a habitación ${toRoomNumber}.`,
      timer: 1800,
      showConfirmButton: false,
    });

    await getReservationsCached({ force: true });
    __lastRenderKey = "";
    scheduleGenerateCalendar(0);

    return true;
  } catch (err) {
    SwalTop.fire(
      "Error",
      err.message || "No se pudo cambiar la habitación.",
      "error"
    );
    return false;
  }
}

function setupRoomDragAndDrop({ card, room, reservation, reservations }) {
  card.dataset.roomNumber = String(room.num);

  if (!canMoveReservationByDrag()) return;

  // En móvil/tablet pequeña no usamos drag nativo.
  // Ahí usamos botón "Cambiar habitación".
  if (isCompactMoveUI()) {
    if (reservation) {
      addResponsiveMoveButton({
        card,
        room,
        reservation,
        reservations,
      });
    }

    return;
  }

  // Card con reserva: se puede arrastrar
  if (reservation) {
    card.draggable = true;
    card.classList.add("room-card--draggable");
    card.title = "Arrastra esta reserva a una habitación libre";

    card.addEventListener("dragstart", (e) => {
      if (
        card.classList.contains("editing") ||
        card.classList.contains("in-modal")
      ) {
        e.preventDefault();
        return;
      }

      __dragRoomPayload = {
        reservation,
        fromRoomNumber: Number(room.num),
      };

      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(room.num));

      card.classList.add("is-dragging");
      document.body.classList.add("is-dragging-room");
    });

    card.addEventListener("dragend", () => {
      __lastDragEndedAt = Date.now();
      __dragRoomPayload = null;

      card.classList.remove("is-dragging");
      document.body.classList.remove("is-dragging-room");
      clearRoomDragUI();
    });

    return;
  }

  // Card libre: puede recibir una reserva
  card.classList.add("room-card--drop-target");

  card.addEventListener("dragover", (e) => {
    if (!__dragRoomPayload) return;

    const movingReservation = __dragRoomPayload.reservation;
    const fromRoomNumber = __dragRoomPayload.fromRoomNumber;

    const inStr = getReservationYMD(
      movingReservation.inStr || movingReservation.check_in
    );
    const outStr = getReservationYMD(
      movingReservation.outStr || movingReservation.check_out
    );

    const blocked = reservationOverlapsRoom(
      reservations,
      room.num,
      inStr,
      outStr,
      fromRoomNumber,
      inStr,
      movingReservation.id
    );

    card.classList.toggle("is-drop-bad", blocked);
    card.classList.toggle("is-drop-ok", !blocked);

    if (blocked) {
      e.dataTransfer.dropEffect = "none";
      return;
    }

    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  });

  card.addEventListener("dragleave", () => {
    card.classList.remove("is-drop-ok", "is-drop-bad");
  });

  card.addEventListener("drop", async (e) => {
    e.preventDefault();

    const payload = __dragRoomPayload;
    if (!payload) return;

    __dragRoomPayload = null;
    document.body.classList.remove("is-dragging-room");
    clearRoomDragUI();

    await moveReservationToRoom({
      reservation: payload.reservation,
      fromRoomNumber: payload.fromRoomNumber,
      toRoomNumber: Number(room.num),
    });
  });
}

/* =========================
   UX RESPONSIVE: CAMBIO DE HABITACIÓN
========================= */
function isCompactMoveUI() {
  return (
    window.matchMedia("(max-width: 760px)").matches ||
    window.matchMedia("(pointer: coarse)").matches
  );
}

function isNativeDragEnabled() {
  return canMoveReservationByDrag() && !isCompactMoveUI();
}

function escapeHTML(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getAvailableRoomsForMove(reservation, fromRoomNumber, reservations) {
  const inStr = getReservationYMD(reservation.inStr || reservation.check_in);
  const outStr = getReservationYMD(reservation.outStr || reservation.check_out);

  return ROOMS.filter((room) => {
    if (Number(room.num) === Number(fromRoomNumber)) return false;

    const hasOverlap = reservationOverlapsRoom(
      reservations,
      room.num,
      inStr,
      outStr,
      fromRoomNumber,
      inStr,
      reservation.id
    );

    return !hasOverlap;
  });
}

async function openMoveReservationSheet({
  reservation,
  fromRoomNumber,
  reservations,
}) {
  if (!canMoveReservationByDrag()) {
    SwalTop.fire({
      icon: "warning",
      title: "Sin permisos",
      text: "Tu usuario no tiene permisos para mover reservas.",
    });
    return;
  }

  const availableRooms = getAvailableRoomsForMove(
    reservation,
    fromRoomNumber,
    reservations
  );

  const inStr = getReservationYMD(reservation.inStr || reservation.check_in);
  const outStr = getReservationYMD(reservation.outStr || reservation.check_out);

  if (!availableRooms.length) {
    SwalTop.fire({
      icon: "info",
      title: "Sin habitaciones disponibles",
      text: "No hay habitaciones libres para ese rango de fechas.",
    });
    return;
  }

  const roomsHTML = availableRooms
    .map(
      (room) => `
        <button
          type="button"
          class="move-room-option"
          data-room="${room.num}"
        >
          <span class="move-room-option__num">${room.num}</span>
          <span class="move-room-option__name">${escapeHTML(room.name)}</span>
        </button>
      `
    )
    .join("");

  const result = await SwalTop.fire({
    title: "Cambiar habitación",
    html: `
      <div class="move-room-sheet">
        <div class="move-room-sheet__guest">
          <strong>${escapeHTML(reservation.guest_name || "Sin nombre")}</strong>
          <span>${escapeHTML(inStr)} → ${escapeHTML(outStr)}</span>
        </div>

        <div class="move-room-sheet__from">
          Habitación actual: <strong>${escapeHTML(fromRoomNumber)}</strong>
        </div>

        <div class="move-room-sheet__hint">
          Selecciona la habitación destino:
        </div>

        <div class="move-room-sheet__grid">
          ${roomsHTML}
        </div>
      </div>
    `,
    showConfirmButton: false,
    showCancelButton: true,
    cancelButtonText: "Cancelar",
    customClass: {
      popup: "swal-move-room-popup",
    },
    didOpen: () => {
      ensureSwalOnTop();

      const popup = Swal.getPopup();
      if (!popup) return;

      popup.querySelectorAll(".move-room-option").forEach((btn) => {
        btn.addEventListener("click", () => {
          const toRoomNumber = Number(btn.dataset.room);
          Swal.close({ toRoomNumber });
        });
      });
    },
  });

  const toRoomNumber = result?.value?.toRoomNumber;

  if (!toRoomNumber) return;

  await moveReservationToRoom({
    reservation,
    fromRoomNumber,
    toRoomNumber,
  });
}

function addResponsiveMoveButton({ card, room, reservation, reservations }) {
  if (!reservation) return;
  if (!canMoveReservationByDrag()) return;

  const summary = card.querySelector(".room-card-summary");
  if (!summary) return;

  const existing = summary.querySelector(".btn-move-room");
  if (existing) existing.remove();

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn-move-room";
  btn.innerHTML = `
    <span class="btn-move-room__icon">⇄</span>
    <span class="btn-move-room__text">Cambiar habitación</span>
  `;

  btn.addEventListener("click", async (e) => {
    e.preventDefault();
    e.stopPropagation();

    await openMoveReservationSheet({
      reservation,
      fromRoomNumber: Number(room.num),
      reservations,
    });
  });

  summary.appendChild(btn);
}
/* =========================
   GENERAR CALENDARIO
========================= */
async function generateCalendar({ force = false } = {}) {
  if (__isRendering) {
    __pendingRender = true;
    return;
  }

  __isRendering = true;
  __pendingRender = false;

  try {
    const [reservations, receptionistsMap] = await Promise.all([
      getReservationsCached({ force }),
      getReceptionistsMapCached(),
    ]);

    if (!__fp) {
      initOrUpdateDatePicker(reservations);
      __lastReservationsLen = reservations.length;
    } else if (__lastReservationsLen !== reservations.length) {
      initOrUpdateDatePicker(reservations);
      __lastReservationsLen = reservations.length;
    }

    syncDatePickerToCurrentDate();

    const modal = document.getElementById("roomModal");
    if (modal && modal.classList.contains("is-open")) {
      closeRoomModal({ discardCard: true });
    }

    const nextRenderKey = buildRenderKey();
    if (!force && __lastRenderKey === nextRenderKey) {
      return;
    }

    __lastRenderKey = nextRenderKey;

    // Labels
    const dayLabel = document.getElementById("dayLabel");
    const monthYearLabel = document.getElementById("monthYearLabel");

    const todayStr = getTodayStrSV();
    const currentStr = formatYMD(currentDate);

    setupWhatsappTopButton(reservations, currentStr, todayStr);

    const reservationsByRoom = indexReservationsByRoom(reservations);
    const totalGuestsToday = countGuestsForDate(reservationsByRoom, currentStr);

    if (currentView === "day") {
      if (dayLabel) {
        dayLabel.textContent = `${daysOfWeek[currentDate.getDay()]} ${String(
          currentDate.getDate()
        ).padStart(2, "0")}`;
      }

      if (monthYearLabel) {
        monthYearLabel.textContent = `${
          months[currentDate.getMonth()]
        } ${currentDate.getFullYear()} • ${totalGuestsToday} huésped${
          totalGuestsToday === 1 ? "" : "es"
        }`;
      }
    } else {
      if (dayLabel) {
        dayLabel.textContent = `${daysOfWeek[currentDate.getDay()]} ${String(
          currentDate.getDate()
        ).padStart(2, "0")}`;
      }

      if (monthYearLabel) {
        monthYearLabel.textContent = `${
          months[currentDate.getMonth()]
        } ${currentDate.getFullYear()}`;
      }
    }

    const grid = document.getElementById("grid");
    if (!grid) return;

    const frag = document.createDocumentFragment();

    if (currentView === "week") {
      grid.className = "calendar-grid calendar-grid--week";

      if (dayLabel) {
        const start = getStartOfWeek(currentDate);
        const end = getEndOfWeek(currentDate);
        dayLabel.textContent = `SEMANA DEL ${String(start.getDate()).padStart(
          2,
          "0"
        )} AL ${String(end.getDate()).padStart(2, "0")}`;
      }

      if (monthYearLabel) {
        monthYearLabel.textContent = `${
          months[currentDate.getMonth()]
        } ${currentDate.getFullYear()}`;
      }

      renderWeekView({ grid, reservationsByRoom, todayStr });
      return;
    }

    if (currentView === "month") {
      grid.className = "calendar-grid calendar-grid--month";

      if (dayLabel) {
        dayLabel.textContent = "VISTA MENSUAL";
      }

      if (monthYearLabel) {
        monthYearLabel.textContent = `${
          months[currentDate.getMonth()]
        } ${currentDate.getFullYear()}`;
      }

      renderMonthView({ grid, reservationsByRoom, todayStr });
      return;
    }

    /* ✅ Día = como siempre */
    grid.className = "calendar-grid";

    ROOMS.forEach((room) => {
      // =========================
      // ✅ Tarifa especial
      // =========================
      const tipoTarifaWrapper = document.createElement("div");
      tipoTarifaWrapper.className = "form-field field-tarifa-especial";

      const tipoTarifaLabel = document.createElement("label");
      tipoTarifaLabel.textContent = "Tarifa especial";

      const tipoTarifaSelect = document.createElement("select");
      tipoTarifaSelect.className = "tipo-tarifa-select";

      [
        { value: "", text: "Sin tarifa especial" },
        { value: "Booking", text: "Booking" },
        { value: "Expedia", text: "Expedia" },
      ].forEach((item) => {
        const opt = document.createElement("option");
        opt.value = item.value;
        opt.textContent = item.text;
        tipoTarifaSelect.appendChild(opt);
      });

      tipoTarifaWrapper.append(tipoTarifaLabel, tipoTarifaSelect);

      // =========================
      // ✅ Cortesía (switch bonito)
      // =========================
      const cortesiaWrapper = document.createElement("div");
      cortesiaWrapper.className = "form-field field-cortesia";

      const cortesiaLabel = document.createElement("label");
      cortesiaLabel.textContent = "Cortesía";

      // 🔥 CAMBIO CLAVE: ya NO es label
      const cortesiaSwitch = document.createElement("div");
      cortesiaSwitch.className = "switch-cortesia";

      const cortesiaCheckbox = document.createElement("input");
      cortesiaCheckbox.type = "checkbox";
      cortesiaCheckbox.className = "cortesia-checkbox";

      // 🔥 botón real (solo este activa)
      const cortesiaButton = document.createElement("button");
      cortesiaButton.type = "button";
      cortesiaButton.className = "switch-cortesia__button";

      const cortesiaSlider = document.createElement("span");
      cortesiaSlider.className = "switch-cortesia__slider";

      const cortesiaText = document.createElement("span");
      cortesiaText.className = "switch-cortesia__text";
      cortesiaText.textContent = "No";

      // 👉 SOLO el botón activa el switch
      cortesiaButton.onclick = (e) => {
        e.stopPropagation();
        cortesiaCheckbox.checked = !cortesiaCheckbox.checked;
        cortesiaCheckbox.dispatchEvent(new Event("change"));
      };

      cortesiaButton.appendChild(cortesiaSlider);

      cortesiaSwitch.append(cortesiaCheckbox, cortesiaButton, cortesiaText);

      cortesiaWrapper.append(cortesiaLabel, cortesiaSwitch);

      // 🔁 TU LÓGICA ORIGINAL (se mantiene igual)
      cortesiaCheckbox.addEventListener("change", () => {
        const isChecked = cortesiaCheckbox.checked;

        tarifaSelect.disabled = isChecked;
        tipoTarifaSelect.disabled = isChecked;
        cortesiaText.textContent = isChecked ? "Sí" : "No";

        if (isChecked) {
          tarifaSelect.value = "";
          tipoTarifaSelect.value = "";
        }
      });

      const card = document.createElement("div");
      card.className = "room-card";
      const cardSummary = document.createElement("div");
      cardSummary.className = "room-card-summary";
      cardSummary.innerHTML = `
      <div class="room-card-summary__guest">Libre</div>
      <div class="room-card-summary__dates">Sin reserva</div>
      <div class="room-card-summary__meta">Disponible</div>
`;

      // Header
      const header = document.createElement("div");
      header.className = "room-header";

      const num = document.createElement("div");
      num.className = "room-number";
      num.textContent = room.num;

      header.append(num);
      card.append(header, cardSummary);

      // Details
      const details = document.createElement("div");
      details.className = "room-details";

      // Campos básicos
      const nombre = createInput("Nombre");
      const entrada = createDateInput("Entrada", currentStr, {
        minDate: todayStr,
      });
      const salida = createDateInput("Salida", "", { minDate: todayStr });

      if (salida.fp && salida.fp.calendarContainer) {
        salida.fp.calendarContainer.classList.add("flatpickr-checkout");
      }
      const telefono = createInput("Teléfono", "", "tel");
      const guests = createInput("Huéspedes", "1", "number");
      const observacion = createTextarea("Observación");

      function syncSalidaMinDate() {
        const inV = entrada.input.value || "";

        if (!inV) {
          if (salida.fp) {
            salida.fp.set("minDate", todayStr);

            salida.fp.calendarContainer
              ?.querySelectorAll(".checkout-min")
              .forEach((el) => el.classList.remove("checkout-min"));
          } else {
            salida.input.min = todayStr;
          }
          return;
        }

        const nextDay = fromYMDToLocalDate(inV);
        nextDay.setDate(nextDay.getDate() + 1);

        if (salida.fp) {
          salida.fp.set("minDate", nextDay);
        } else {
          salida.input.min = formatYMD(nextDay);
        }

        const outV = salida.input.value || "";
        if (outV && outV <= inV) {
          salida.input.value = "";
          if (salida.fp) salida.fp.clear();
        }

        // ✅ mover estilo visual al primer día válido de salida
        if (salida.fp?.calendarContainer) {
          salida.fp.calendarContainer
            .querySelectorAll(".checkout-min")
            .forEach((el) => el.classList.remove("checkout-min"));

          const minStr = formatYMD(nextDay);

          salida.fp.calendarContainer
            .querySelectorAll(".flatpickr-day")
            .forEach((day) => {
              if (!day.dateObj) return;

              const dStr = formatYMD(toLocalMidnight(day.dateObj));
              if (dStr === minStr) {
                day.classList.add("checkout-min");
              }
            });
        }
      }

      // ✅ ejecutar al crear la tarjeta
      syncSalidaMinDate();

      guests.input.min = "1";
      guests.input.max = "4";
      guests.input.step = "1";
      guests.input.inputMode = "numeric";

      // Bloquear fechas pasadas (nuevas reservas)
      function setMinDate(field, ymd) {
        if (field.fp) field.fp.set("minDate", ymd || null);
        // fallback si flatpickr no cargó
        field.input.min = ymd || "";
      }

      entrada.input.addEventListener("change", () => {
        syncSalidaMinDate();

        if (salida.fp) {
          setTimeout(() => {
            salida.fp.open();
          }, 120);
        } else {
          salida.input.focus();
        }
      });

      salida.input.addEventListener("change", () => {
        const inV = entrada.input.value || "";
        const outV = salida.input.value || "";

        if (inV && outV && outV <= inV) {
          SwalTop.fire({
            icon: "warning",
            title: "Fecha no válida",
            text: "La fecha de salida debe ser posterior a la de entrada",
          });

          salida.input.value = "";
          if (salida.fp) salida.fp.clear();
        }
      });
      // =========================
      // ✅ Tipo habitación (placeholder real)
      // =========================
      const roomTypeWrapper = document.createElement("div");
      roomTypeWrapper.className = "form-field";

      const roomTypeLabel = document.createElement("label");
      roomTypeLabel.textContent = "Tipo de habitación";

      const typeField = document.createElement("div");
      typeField.className = "room-type-select";

      const iconSmall = document.createElement("i");
      iconSmall.className = "fa-solid fa-person room-icon";

      const select = document.createElement("select");

      TIPOS_HABITACION.forEach((tipo, index) => {
        const opt = document.createElement("option");
        opt.value = index === 0 ? "" : tipo;
        opt.textContent = tipo;

        // ✅ placeholder real
        if (index === 0) {
          opt.disabled = true;
          opt.selected = true;
          opt.hidden = true; // opcional
        }

        select.appendChild(opt);
      });

      // ✅ dejar placeholder activo
      select.value = "";

      select.addEventListener("change", () => {
        const v = String(select.value || "").toLowerCase();
        iconSmall.className =
          v.includes("doble") ||
          v.includes("triple") ||
          v.includes("matrimonial")
            ? "fa-solid fa-people-group room-icon"
            : "fa-solid fa-person room-icon";
      });

      typeField.append(iconSmall, select);
      roomTypeWrapper.append(roomTypeLabel, typeField);

      // =========================
      // ✅ Tarifa (placeholder real + validable)
      // =========================
      const tarifaWrapper = document.createElement("div");
      tarifaWrapper.className = "form-field";

      const tarifaLabel = document.createElement("label");
      tarifaLabel.textContent = "Tarifa";

      const tarifaSelect = document.createElement("select");
      tarifaSelect.className = "tarifa-select";

      // ✅ placeholder para validar
      const tarifaPlaceholder = document.createElement("option");
      tarifaPlaceholder.value = "";
      tarifaPlaceholder.textContent = "Sin tarifa";
      tarifaSelect.appendChild(tarifaPlaceholder);

      for (const tipo in TARIFAS_DATA) {
        const group = document.createElement("optgroup");
        group.label = tipo;

        TARIFAS_DATA[tipo].forEach((valor) => {
          const opt = document.createElement("option");
          opt.dataset.valor = String(valor);
          opt.dataset.tipo = tipo;
          opt.value = `${tipo}|${valor}`;
          opt.textContent = `${tipo} - $${valor}`;
          group.appendChild(opt);
        });

        tarifaSelect.appendChild(group);
      }

      // ✅ dejar placeholder activo
      tarifaSelect.value = "";

      tarifaWrapper.append(tarifaLabel, tarifaSelect);

      // 🔥 RELACIÓN ENTRE TARIFAS (CORRECTO)
      tarifaSelect.addEventListener("change", () => {
        if (tarifaSelect.value) {
          tipoTarifaSelect.value = "";
        }
      });

      tipoTarifaSelect.addEventListener("change", () => {
        if (tipoTarifaSelect.value) {
          tarifaSelect.value = "";
        }
      });

      // ✅ TELÉFONO (setup estable)
      const iti = setupPhoneInput(telefono.input);

      // Recepcionista -  Rol dinámico
      const recepcionistaWrapper = document.createElement("div");
      recepcionistaWrapper.className = "form-field";

      const recepcionistaLabel = document.createElement("label");

      const recepcionistaSelect = document.createElement("select");
      recepcionistaSelect.className = "recepcionista-select";

      const sessionUser = getSessionUser();
      const loggedUsername = sessionUser.username || "";
      const roleConfig = getRoleConfig(sessionUser.role);
      const readOnlyByRole = !roleConfig.canSeeActions;

      recepcionistaSelect.innerHTML = "";

      const loggedUserData = receptionistsMap.get(loggedUsername);

      const selfOpt = document.createElement("option");
      selfOpt.value = loggedUsername || "";
      selfOpt.textContent =
        loggedUserData?.full_name ||
        sessionUser.full_name ||
        loggedUsername ||
        "Usuario no encontrado";

      recepcionistaSelect.appendChild(selfOpt);
      recepcionistaSelect.disabled = true;

      recepcionistaWrapper.append(recepcionistaLabel, recepcionistaSelect);

      nombre.wrapper.classList.add("field-nombre");
      entrada.wrapper.classList.add("field-entrada");
      salida.wrapper.classList.add("field-salida");
      telefono.wrapper.classList.add("field-telefono");
      guests.wrapper.classList.add("field-guests");

      roomTypeWrapper.classList.add("field-tipo");
      tarifaWrapper.classList.add("field-tarifa");

      observacion.wrapper.classList.add("field-observacion");
      recepcionistaWrapper.classList.add("field-recepcionista");

      // Añadir campos
      [nombre, entrada, salida, telefono, guests].forEach((f) =>
        details.appendChild(f.wrapper)
      );

      details.append(
        roomTypeWrapper,
        tarifaWrapper,
        tipoTarifaWrapper,
        cortesiaWrapper,
        observacion.wrapper,
        recepcionistaWrapper
      );

      // Botones
      const actionBtns = document.createElement("div");
      actionBtns.className = "action-buttons details-buttons";

      const saveBtn = document.createElement("button");
      saveBtn.textContent = "Guardar";
      saveBtn.className = "btn btn-guardar";

      const editBtn = document.createElement("button");
      editBtn.textContent = "Editar";
      editBtn.className = "btn btn-editar";
      editBtn.style.display = "none";

      const updateBtn = document.createElement("button");
      updateBtn.textContent = "Actualizar";
      updateBtn.className = "btn btn-actualizar";
      updateBtn.style.display = "none";

      const deleteBtn = document.createElement("button");
      deleteBtn.textContent = "Borrar";
      deleteBtn.className = "btn btn-borrar";
      deleteBtn.style.display = "none";

      const cancelBtn = document.createElement("button");
      cancelBtn.textContent = "Cancelar";
      cancelBtn.className = "btn btn-cancelar";
      cancelBtn.style.display = "none";

      saveBtn.onclick = async () => {
        if (!canCreateReservation()) {
          SwalTop.fire({
            icon: "warning",
            title: "Sin permisos",
            text: "Tu usuario no tiene permisos para guardar reservas.",
          });
          return;
        }

        if (!String(nombre.input.value || "").trim()) {
          SwalTop.fire({
            icon: "warning",
            title: "Falta nombre",
            text: "Ingresa el nombre del huésped.",
          });
          nombre.input.focus();
          return;
        }

        if (!String(select.value || "").trim()) {
          SwalTop.fire({
            icon: "warning",
            title: "Falta tipo de habitación",
            text: "Selecciona un tipo de habitación.",
          });
          select.focus();
          return;
        }

        const selected = tarifaSelect.selectedOptions[0];
        const hasMainRate = String(tarifaSelect.value || "").trim();
        const hasSpecialRate = String(tipoTarifaSelect.value || "").trim();

        let rate = "";
        let rate_type = "";

        if (cortesiaCheckbox.checked) {
          rate = "0";
          rate_type = "Cortesía";
        } else {
          if (!hasMainRate && !hasSpecialRate) {
            SwalTop.fire({
              icon: "warning",
              title: "Falta tarifa",
              text: "Selecciona una tarifa principal o una tarifa especial.",
            });
            tarifaSelect.focus();
            return;
          }

          if (hasMainRate) {
            rate = selected?.dataset?.valor ?? "";
            rate_type = selected?.dataset?.tipo ?? "";
          } else {
            rate = "0";
            rate_type = tipoTarifaSelect.value;
          }
        }

        const phoneCheck = validatePhoneWithITI(iti, telefono.input);
        if (!phoneCheck.ok) {
          SwalTop.fire("Teléfono inválido", phoneCheck.msg, "warning");
          return;
        }

        const ok = await saveData(
          room.num,
          select.value,
          nombre.input.value,
          entrada.input.value,
          salida.input.value,
          phoneCheck.e164,
          observacion.input.value,
          recepcionistaSelect.value,
          rate,
          rate_type,
          guests.input.value
        );

        if (ok && card.classList.contains("in-modal")) {
          closeRoomModal({ discardCard: true, keepPlaceholder: false });
        }
      };

      editBtn.onclick = () => {
        if (!canEditReservation()) {
          SwalTop.fire({
            icon: "warning",
            title: "Sin permisos",
            text: "Tu usuario no tiene permisos para editar reservas.",
          });
          return;
        }

        card.classList.add("editing");

        card.querySelectorAll("input, textarea, select").forEach((el) => {
          el.disabled = false;
        });

        recepcionistaSelect.disabled = true;

        // Si ya era cortesía, mantener bloqueadas tarifa y tarifa especial
        if (cortesiaCheckbox.checked) {
          tarifaSelect.disabled = true;
          tipoTarifaSelect.disabled = true;
        }

        updateBtn.style.display = "inline-block";
        cancelBtn.style.display = "inline-block";
        editBtn.style.display = "none";
        deleteBtn.style.display = "none";
      };

      updateBtn.onclick = async (e) => {
        e.stopPropagation();

        if (!canEditReservation()) {
          SwalTop.fire({
            icon: "warning",
            title: "Sin permisos",
            text: "Tu usuario no tiene permisos para actualizar reservas.",
          });
          return;
        }

        if (!String(nombre.input.value || "").trim()) {
          SwalTop.fire({
            icon: "warning",
            title: "Falta nombre",
            text: "Ingresa el nombre del huésped.",
          });
          nombre.input.focus();
          return;
        }

        if (!String(select.value || "").trim()) {
          SwalTop.fire({
            icon: "warning",
            title: "Falta tipo de habitación",
            text: "Selecciona un tipo de habitación.",
          });
          select.focus();
          return;
        }

        const selected = tarifaSelect.selectedOptions[0];
        const hasMainRate = String(tarifaSelect.value || "").trim();
        const hasSpecialRate = String(tipoTarifaSelect.value || "").trim();

        let rate = "";
        let rate_type = "";

        if (cortesiaCheckbox.checked) {
          rate = "0";
          rate_type = "Cortesía";
        } else {
          if (!hasMainRate && !hasSpecialRate) {
            SwalTop.fire({
              icon: "warning",
              title: "Falta tarifa",
              text: "Selecciona una tarifa principal o una tarifa especial.",
            });
            tarifaSelect.focus();
            return;
          }

          if (hasMainRate) {
            rate = selected?.dataset?.valor ?? "";
            rate_type = selected?.dataset?.tipo ?? "";
          } else {
            rate = "0";
            rate_type = tipoTarifaSelect.value;
          }
        }

        const originalCheckIn = card.originalData
          ? card.originalData.check_in
          : null;

        const phoneCheck = validatePhoneWithITI(iti, telefono.input);
        if (!phoneCheck.ok) {
          SwalTop.fire("Teléfono inválido", phoneCheck.msg, "warning");
          return;
        }

        if (card.classList.contains("in-modal")) {
          closeRoomModal({ discardCard: true, keepPlaceholder: true });
        }

        await updateData(
          room.num,
          select.value,
          nombre.input.value,
          entrada.input.value,
          salida.input.value,
          phoneCheck.e164,
          observacion.input.value,
          recepcionistaSelect.value,
          rate,
          rate_type,
          originalCheckIn,
          guests.input.value
        );

        card.querySelectorAll("input, textarea, select").forEach((el) => {
          el.disabled = true;
        });
        recepcionistaSelect.disabled = true;

        updateBtn.style.display = "none";
        cancelBtn.style.display = "none";
        editBtn.style.display = "inline-block";
        deleteBtn.style.display = "inline-block";
      };

      cancelBtn.onclick = (e) => {
        e.stopPropagation();
        card.classList.remove("editing");

        const r = card.originalData;
        if (!r) return;

        // Restaurar básicos
        nombre.input.value = r.guest_name ?? "";
        entrada.input.value = r.check_in ?? "";
        salida.input.value = r.check_out ?? "";
        guests.input.value = String(Number(r.guests ?? 1));

        if (entrada.fp && r.check_in) entrada.fp.setDate(r.check_in, false);
        if (salida.fp && r.check_out) salida.fp.setDate(r.check_out, false);

        if (iti) {
          try {
            iti.setNumber(r.phone ?? "");
          } catch (_) {
            telefono.input.value = r.phone ?? "";
          }
        } else {
          telefono.input.value = r.phone ?? "";
        }

        observacion.input.value = r.notes ?? "";
        recepcionistaSelect.value = r.receptionist ?? "";

        const valueFinal = (() => {
          if (!r.room_type) return "";
          const rtNorm = normalizeRoomType(r.room_type);
          return ROOM_TYPE_MAP[rtNorm] || r.room_type || "";
        })();

        select.value = valueFinal || "";
        const v = String(valueFinal || "").toLowerCase();
        iconSmall.className =
          v.includes("doble") || v.includes("triple")
            ? "fa-solid fa-people-group room-icon"
            : "fa-solid fa-person room-icon";

        // Restaurar tarifa / especial / cortesía
        tarifaSelect.value = "";
        tipoTarifaSelect.value = "";
        cortesiaCheckbox.checked = false;
        cortesiaText.textContent = "No";
        tarifaSelect.disabled = false;
        tipoTarifaSelect.disabled = false;

        const rateTypeNorm = String(r.rate_type || "")
          .trim()
          .toLowerCase();

        if (rateTypeNorm === "cortesía") {
          cortesiaCheckbox.checked = true;
          cortesiaText.textContent = "Sí";
          tarifaSelect.disabled = true;
          tipoTarifaSelect.disabled = true;
        } else {
          const rateStr = String(parseFloat(r.rate ?? 0)).trim();

          const opcion = Array.from(tarifaSelect.options).find((opt) => {
            const valOpt = String(opt.dataset.valor || "").trim();
            const tipoOpt = String(opt.dataset.tipo || "")
              .trim()
              .toLowerCase();
            return valOpt === rateStr && tipoOpt === rateTypeNorm;
          });

          if (opcion) {
            tarifaSelect.value = opcion.value;
          } else if (["booking", "expedia"].includes(rateTypeNorm)) {
            tipoTarifaSelect.value =
              rateTypeNorm === "booking" ? "Booking" : "Expedia";
          }
        }
        // Deshabilitar otra vez
        card.querySelectorAll("input, textarea, select").forEach((el) => {
          el.disabled = true;
        });
        recepcionistaSelect.disabled = true;

        updateBtn.style.display = "none";
        cancelBtn.style.display = "none";
        editBtn.style.display = "inline-block";
        deleteBtn.style.display = "inline-block";
      };
      deleteBtn.onclick = () => {
        if (!canDeleteReservation()) {
          SwalTop.fire({
            icon: "warning",
            title: "Sin permisos",
            text: "Tu usuario no tiene permisos para borrar reservas.",
          });
          return;
        }
        deleteReservation(room.num, entrada.input.value);
      };

      actionBtns.append(saveBtn, editBtn, updateBtn, deleteBtn, cancelBtn);

      if (roleConfig.canSeeActions) {
        details.append(actionBtns);
      }
      card.append(details);

      header.onclick = (e) => {
        e.stopPropagation();

        // Evita que al terminar de arrastrar se abra el modal por accidente
        if (Date.now() - __lastDragEndedAt < 350) return;

        openRoomModal(card);
      };

      // Estado SOLO si currentStr cae dentro del rango
      const roomNum = String(room.num);
      const roomRes = reservationsByRoom.get(roomNum) || [];
      const r = roomRes.find(
        (x) => currentStr >= x.inStr && currentStr < x.outStr
      );

      if (!roomMatchesSearch(room, r, searchQuery)) {
        return;
      }

      card.classList.remove("occupied", "preassigned", "has-reservation");

      if (!r) {
        if (!r) {
          setMinDate(entrada, todayStr);

          card.originalData = null;
          card.classList.remove("has-reservation");

          cardSummary.innerHTML = "";
          cardSummary.style.display = "none";

          recepcionistaWrapper.style.display = "";
          recepcionistaLabel.textContent = roleConfig.labelWhenFree;

          recepcionistaSelect.innerHTML = "";
          const freeRoleOpt = document.createElement("option");
          freeRoleOpt.value = loggedUsername || "";
          freeRoleOpt.textContent =
            loggedUserData?.full_name ||
            sessionUser.full_name ||
            loggedUsername ||
            "Usuario no encontrado";
          recepcionistaSelect.appendChild(freeRoleOpt);
          recepcionistaSelect.disabled = true;

          if (!card.classList.contains("editing")) {
            if (readOnlyByRole) {
              card.querySelectorAll("input, textarea, select").forEach((el) => {
                el.disabled = true;
              });
              recepcionistaSelect.disabled = true;

              saveBtn.style.display = "none";
              editBtn.style.display = "none";
              deleteBtn.style.display = "none";
              updateBtn.style.display = "none";
              cancelBtn.style.display = "none";
            } else {
              card.querySelectorAll("input, textarea, select").forEach((el) => {
                el.disabled = false;
              });
              recepcionistaSelect.disabled = true;

              saveBtn.style.display = "inline-block";
              editBtn.style.display = "none";
              deleteBtn.style.display = "none";
              updateBtn.style.display = "none";
              cancelBtn.style.display = "none";
            }
          }

          entrada.input.value = currentStr;
          salida.input.value = "";

          if (entrada.fp) entrada.fp.setDate(currentStr, false);
          if (salida.fp) salida.fp.clear();

          syncSalidaMinDate();

          tipoTarifaSelect.value = "";
          cortesiaCheckbox.checked = false;
          cortesiaText.textContent = "No";
          tarifaSelect.disabled = false;
          tipoTarifaSelect.disabled = false;
          select.value = "";
          tarifaSelect.value = "";
          guests.input.value = "1";
          iconSmall.className = "fa-solid fa-person room-icon";
        }
      } else {
        // ✅ RESERVA EXISTENTE → permitir mostrar fechas pasadas
        setMinDate(entrada, null);
        setMinDate(salida, null);

        card.classList.add("has-reservation");

        const arrivedTodayOrBefore = todayStr >= r.inStr;
        card.classList.add(arrivedTodayOrBefore ? "occupied" : "preassigned");

        const roomStateText = arrivedTodayOrBefore
          ? "Bloqueada"
          : "Pre-asignada";
        const guestsText = `${Number(r.guests || 0)} huésped${
          Number(r.guests || 0) === 1 ? "" : "es"
        }`;

        cardSummary.style.display = "";
        cardSummary.innerHTML = `
            <div class="room-card-summary__guest">${
              r.guest_name || "Sin nombre"
            }</div>
            <div class="room-card-summary__dates">${r.inStr || ""} → ${
          r.outStr || ""
        }</div>
            <div class="room-card-summary__meta">${guestsText} • ${roomStateText}</div>
          `;

        nombre.input.value = r.guest_name || "";
        entrada.input.value = r.inStr || "";
        salida.input.value = r.outStr || "";
        guests.input.value = String(Number(r.guests ?? 1));

        if (entrada.fp && r.inStr) entrada.fp.setDate(r.inStr, false);
        if (salida.fp && r.outStr) salida.fp.setDate(r.outStr, false);

        const itiInstance = window.intlTelInputGlobals.getInstance(
          telefono.input
        );

        const phoneStored = String(r.phone || "").trim();

        if (itiInstance && phoneStored.startsWith("+")) {
          try {
            itiInstance.setNumber(phoneStored);
            telefono.input.value = telefono.input.value.replace(/[^\d]/g, "");
          } catch (_) {
            telefono.input.value = phoneStored.replace(/[^\d]/g, "");
          }
        } else {
          telefono.input.value = phoneStored.replace(/[^\d]/g, "");
        }

        observacion.input.value = r.notes || "";

        const valueFinal = (() => {
          if (!r.room_type) return "";
          const rtNorm = normalizeRoomType(r.room_type);
          return ROOM_TYPE_MAP[rtNorm] || r.room_type || "";
        })();

        select.value = valueFinal || "";
        const v = String(valueFinal || "").toLowerCase();
        iconSmall.className =
          v.includes("doble") || v.includes("triple")
            ? "fa-solid fa-people-group room-icon"
            : "fa-solid fa-person room-icon";

        // ✅ set tarifa si existe, si no -> placeholder
        tarifaSelect.value = "";
        tipoTarifaSelect.value = "";
        cortesiaCheckbox.checked = false;
        tarifaSelect.disabled = false;
        tipoTarifaSelect.disabled = false;

        const typeStr = String(r.rate_type || "")
          .trim()
          .toLowerCase();

        if (typeStr === "cortesía") {
          cortesiaCheckbox.checked = true;
          cortesiaText.textContent = "Sí";
          tarifaSelect.disabled = true;
          tipoTarifaSelect.disabled = true;
        } else {
          const rateStr = String(parseFloat(r.rate ?? 0)).trim();

          const opcion = Array.from(tarifaSelect.options).find((opt) => {
            const valOpt = String(opt.dataset.valor || "").trim();
            const tipoOpt = String(opt.dataset.tipo || "")
              .trim()
              .toLowerCase();
            return valOpt === rateStr && tipoOpt === typeStr;
          });

          if (opcion) {
            tarifaSelect.value = opcion.value;
          } else if (["booking", "expedia"].includes(typeStr)) {
            tipoTarifaSelect.value =
              typeStr === "booking" ? "Booking" : "Expedia";
          }
        }

        recepcionistaWrapper.style.display = "";
        recepcionistaLabel.textContent = "Recepcionista";

        const recVal = String(r.receptionist || "")
          .trim()
          .toUpperCase();

        const labelFromMap = RECEPTIONIST_NAME_MAP[recVal];

        const foundByUsername = receptionistsMap.get(recVal);

        const label =
          labelFromMap || // 👈 prioridad 1 (manual)
          foundByUsername?.full_name || // 👈 prioridad 2 (mapa backend)
          recVal || // 👈 fallback
          "Usuario no encontrado";

        recepcionistaSelect.innerHTML = "";
        const opt = document.createElement("option");
        opt.value = recVal;
        opt.textContent = label;
        recepcionistaSelect.appendChild(opt);
        recepcionistaSelect.disabled = true;
        const readOnlyByRole = !roleConfig.canSeeActions;

        card.originalData = {
          guest_name: r.guest_name || "",
          check_in: r.inStr,
          check_out: r.outStr,
          phone: r.phone || "",
          room_type: r.room_type || "",
          rate: r.rate,
          rate_type: r.rate_type,
          guests: r.guests ?? 1,
          notes: r.notes || "",
          receptionist: r.receptionist || "",
          status: r.statusNorm || "",
        };

        if (!card.classList.contains("editing")) {
          card.querySelectorAll("input, textarea, select").forEach((el) => {
            el.disabled = true;
          });
          recepcionistaSelect.disabled = true;
        }

        // ✅ mostrar botones correctos cuando sí existe reserva
        if (roleConfig.canSeeActions) {
          saveBtn.style.display = "none";
          editBtn.style.display = "inline-block";
          deleteBtn.style.display = "inline-block";
          updateBtn.style.display = "none";
          cancelBtn.style.display = "none";
        } else {
          saveBtn.style.display = "none";
          editBtn.style.display = "none";
          updateBtn.style.display = "none";
          deleteBtn.style.display = "none";
          cancelBtn.style.display = "none";

          card.querySelectorAll("input, textarea, select").forEach((el) => {
            el.disabled = true;
          });
        }
      }

      setupRoomDragAndDrop({
        card,
        room,
        reservation: r,
        reservations,
      });

      frag.appendChild(card);
    });

    const hasCards = frag.childNodes.length > 0;

    grid
      .querySelectorAll(".room-card--placeholder")
      .forEach((el) => el.remove());

    if (!hasCards) {
      const empty = document.createElement("div");
      empty.className = "calendar-empty-search";
      empty.innerHTML = `
    <div class="calendar-empty-search__title">Sin resultados</div>
    <div class="calendar-empty-search__text">
      No encontramos coincidencias para "<strong>${searchQuery}</strong>"
    </div>
  `;
      grid.replaceChildren(empty);
      return;
    }

    grid.replaceChildren(frag);
  } finally {
    __isRendering = false;
    if (__pendingRender) {
      __pendingRender = false;
      scheduleGenerateCalendar(0);
    }
  }
}

setInterval(() => {
  const todayStr = getTodayStrSV();
  const currentStr = formatYMD(currentDate);
  setupWhatsappTopButton(__reservationsCache, currentStr, todayStr);
}, 60 * 1000);

/* =========================
   MODAL / OVERLAY (Habitaciones)
========================= */
function openRoomModal(card) {
  const modal = document.getElementById("roomModal");
  const slot = document.getElementById("roomModalSlot");

  if (!modal || !slot) return;

  const current = slot.querySelector(".room-card");
  if (current) closeRoomModal();

  const placeholder = document.createElement("div");
  placeholder.className = "room-card room-card--placeholder";

  placeholder.style.height = `${card.offsetHeight || 240}px`;

  const numEl = card.querySelector(".room-number");
  const roomNum = numEl ? numEl.textContent.trim() : "";
  placeholder.innerHTML = `
    <div class="room-header room-header--placeholder">
      <div class="room-number room-number--placeholder">${roomNum}</div>
    </div>
  `;

  card.parentNode.insertBefore(placeholder, card);
  card.__placeholder = placeholder;

  slot.appendChild(card);
  card.classList.add("in-modal");

  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
}

function closeRoomModal({ discardCard = false, keepPlaceholder = false } = {}) {
  const modal = document.getElementById("roomModal");
  const slot = document.getElementById("roomModalSlot");
  const grid = document.getElementById("grid");
  if (!modal || !slot) return;

  const card = slot.querySelector(".room-card");

  if (card) {
    const ph = card.__placeholder;

    if (discardCard) {
      card.__placeholder = null;
      card.remove();

      if (!keepPlaceholder && ph && ph.parentNode) {
        ph.remove();
      }
    } else {
      if (ph && ph.parentNode) {
        ph.parentNode.insertBefore(card, ph);
        ph.remove();
      } else if (grid) {
        grid.appendChild(card);
      }
      card.__placeholder = null;
      card.classList.remove("in-modal");
    }
  }

  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
}

(function bindRoomModalCloseOnce() {
  if (window.__roomModalBound) return;
  window.__roomModalBound = true;

  const modal = document.getElementById("roomModal");
  if (!modal) return;

  modal.addEventListener("click", (e) => {
    if (e.target && e.target.dataset && e.target.dataset.close === "true") {
      closeRoomModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal.classList.contains("is-open")) {
      closeRoomModal();
    }
  });
})();

/* =========================
   EXPORTAR PDF (tu código original)
   (lo dejo igual como lo pegaste, no cambia el tema teléfono)
========================= */

// 1) Helpers para sacar estado por habitación en el día actual
function getReservationForDateByRoom(roomResList, currentStr) {
  return (roomResList || []).find(
    (x) => currentStr >= x.inStr && currentStr < x.outStr
  );
}

function computeDayStats(reservationsByRoom, currentStr, todayStr) {
  let occupied = 0;
  let preassigned = 0;
  let free = 0;

  ROOMS.forEach((room) => {
    const roomNum = String(room.num);
    const roomRes = reservationsByRoom.get(roomNum) || [];
    const r = getReservationForDateByRoom(roomRes, currentStr);

    if (!r) {
      free++;
      return;
    }

    const arrivedTodayOrBefore = todayStr >= r.inStr;
    if (arrivedTodayOrBefore) occupied++;
    else preassigned++;
  });

  return { occupied, preassigned, free, total: ROOMS.length };
}

function pdfVal(v) {
  if (v === null || v === undefined) return "—";
  const s = String(v).trim();
  return s === "" ? "—" : s;
}

// 2) Crea un “DOM limpio” solo para el PDF (sin inputs ni botones)
function buildPdfReportNode({
  currentStr,
  todayStr,
  reservations,
  receptionistsMap,
}) {
  const reservationsByRoom = indexReservationsByRoom(reservations);

  const aggregatesKey = `${__reservationsCacheAt}|${reservations.length}`;
  if (__statsCacheKey !== aggregatesKey) {
    const { statsByDate, guestsByDate } = buildDateAggregates(reservations);
    __statsByDateCache = statsByDate;
    __guestsByDateCache = guestsByDate;
    __statsCacheKey = aggregatesKey;
  }

  const dayName = daysOfWeek[currentDate.getDay()];
  const monthName = months[currentDate.getMonth()];
  const dayNum = String(currentDate.getDate()).padStart(2, "0");
  const year = currentDate.getFullYear();

  const svNow = new Date(
    new Date().toLocaleString("en-US", { timeZone: "America/El_Salvador" })
  );
  const exportedAt = `${formatYMD(
    new Date(svNow.getFullYear(), svNow.getMonth(), svNow.getDate())
  )} ${String(svNow.getHours()).padStart(2, "0")}:${String(
    svNow.getMinutes()
  ).padStart(2, "0")}`;

  const stats = computeDayStats(reservationsByRoom, currentStr, todayStr);

  const wrap = document.createElement("div");
  wrap.style.fontFamily = "Arial, sans-serif";
  wrap.style.padding = "10px";

  const header = document.createElement("div");
  header.style.display = "flex";
  header.style.justifyContent = "space-between";
  header.style.alignItems = "flex-start";
  header.style.gap = "12px";
  header.style.marginBottom = "10px";

  const left = document.createElement("div");
  left.innerHTML = `
    <div style="font-size:18px;font-weight:700;">Calendario HAF — Reporte Diario</div>
    <div style="font-size:12px;">Fecha vista: <b>${dayName} ${dayNum} ${monthName} ${year}</b> (${currentStr})</div>
    <div style="font-size:12px;">Exportado: <b>${exportedAt}</b> (SV)</div>
  `;

  const right = document.createElement("div");
  right.style.textAlign = "right";
  right.innerHTML = `
    <div style="font-size:12px;">Resumen</div>
    <div style="font-size:12px;">Ocupadas: <b>${stats.occupied}</b></div>
    <div style="font-size:12px;">Pre-asignadas: <b>${stats.preassigned}</b></div>
    <div style="font-size:12px;">Libres: <b>${stats.free}</b> / ${stats.total}</div>
  `;

  header.append(left, right);
  wrap.appendChild(header);

  const legend = document.createElement("div");
  legend.style.fontSize = "11px";
  legend.style.marginBottom = "10px";
  legend.innerHTML = `
    <span style="display:inline-block;margin-right:10px;">
      <span style="display:inline-block;width:10px;height:10px;border:1px solid #333;background:#fff;margin-right:6px;"></span>
      Libre
    </span>
    <span style="display:inline-block;margin-right:10px;">
      <span style="display:inline-block;width:10px;height:10px;border:1px solid #333;background:#eee;margin-right:6px;"></span>
      Pre-asignada
    </span>
    <span style="display:inline-block;">
      <span style="display:inline-block;width:10px;height:10px;border:1px solid #333;background:#ddd;margin-right:6px;"></span>
      Ocupada
    </span>
  `;
  wrap.appendChild(legend);

  const table = document.createElement("table");
  table.style.width = "100%";
  table.style.borderCollapse = "collapse";
  table.style.fontSize = "11px";

  const thead = document.createElement("thead");
  thead.innerHTML = `
    <tr>
      <th style="border:1px solid #999;padding:6px;text-align:left;">Hab.</th>
      <th style="border:1px solid #999;padding:6px;text-align:left;">Estado</th>
      <th style="border:1px solid #999;padding:6px;text-align:left;">Huésped</th>
      <th style="border:1px solid #999;padding:6px;text-align:left;">Huéspedes</th>
      <th style="border:1px solid #999;padding:6px;text-align:left;">Entrada</th>
      <th style="border:1px solid #999;padding:6px;text-align:left;">Salida</th>
      <th style="border:1px solid #999;padding:6px;text-align:left;">Teléfono</th>
      <th style="border:1px solid #999;padding:6px;text-align:left;">Tipo</th>
      <th style="border:1px solid #999;padding:6px;text-align:left;">Tarifa</th>
      <th style="border:1px solid #999;padding:6px;text-align:left;">Recep.</th>
      <th style="border:1px solid #999;padding:6px;text-align:left;">Obs.</th>
    </tr>
  `;
  table.appendChild(thead);

  const tbody = document.createElement("tbody");

  const getRecName = (u) => receptionistsMap?.get(u)?.full_name || u || "";

  ROOMS.forEach((room) => {
    const roomNum = String(room.num);
    const roomRes = reservationsByRoom.get(roomNum) || [];
    const r = getReservationForDateByRoom(roomRes, currentStr);

    let estado = "LIBRE";
    let bg = "#fff";

    if (r) {
      const arrivedTodayOrBefore = todayStr >= r.inStr;
      estado = arrivedTodayOrBefore ? "OCUPADA" : "PRE-ASIGNADA";
      bg = arrivedTodayOrBefore ? "#ddd" : "#eee";
    }

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td style="border:1px solid #999;padding:6px;background:${bg};"><b>${roomNum}</b></td>
      <td style="border:1px solid #999;padding:6px;background:${bg};">${estado}</td>

      <td style="border:1px solid #999;padding:6px;">${pdfVal(
        r?.guest_name
      )}</td>
      <td style="border:1px solid #999;padding:6px;">${pdfVal(r?.guests)}</td>
      <td style="border:1px solid #999;padding:6px;">${pdfVal(r?.inStr)}</td>
      <td style="border:1px solid #999;padding:6px;">${pdfVal(r?.outStr)}</td>
      <td style="border:1px solid #999;padding:6px;">${pdfVal(r?.phone)}</td>
      <td style="border:1px solid #999;padding:6px;">${pdfVal(
        r?.room_type
      )}</td>

      <td style="border:1px solid #999;padding:6px;">
        ${
          r?.rate != null && r?.rate_type
            ? `${r.rate_type} - $${parseFloat(r.rate)}`
            : "—"
        }
      </td>

      <td style="border:1px solid #999;padding:6px;">${pdfVal(
        getRecName(r?.receptionist)
      )}</td>

      <td style="border:1px solid #999;padding:6px;">${pdfVal(r?.notes)}</td>
    `;

    tbody.appendChild(tr);
  });

  table.appendChild(tbody);
  wrap.appendChild(table);

  const footer = document.createElement("div");
  footer.style.marginTop = "10px";
  footer.style.fontSize = "10px";
  footer.style.color = "#444";
  footer.innerHTML = `Generado por Calendario HAF • ${exportedAt} (SV)`;
  wrap.appendChild(footer);

  return wrap;
}

async function exportPDF() {
  // ✅ 1) Detectar si es teléfono (solo móviles chicos)
  // - pointer:coarse suele ser móvil/tablet, pero aquí lo combinamos con ancho
  // - Si quieres que tablet también sea “preview”, NO la contamos como teléfono.
  const isPhone =
    window.matchMedia("(max-width: 640px)").matches &&
    window.matchMedia("(pointer: coarse)").matches;

  // ✅ 2) Solo abrir preview en tablet/PC, nunca en teléfono
  let previewWin = null;
  let canPreview = false;

  if (!isPhone) {
    // IMPORTANTE: sin noopener/noreferrer para mantener referencia y poder escribir UI
    previewWin = window.open("about:blank", "_blank");
    canPreview = !!previewWin;
  }

  // =========================
  // UI bonita para tablet/PC
  // =========================
  if (canPreview) {
    try {
      previewWin.opener = null; // seguridad similar a noopener sin romper referencia
    } catch (_) {}

    previewWin.document.title = "Generando PDF…";
    previewWin.document.documentElement.style.height = "100%";
    previewWin.document.body.style.margin = "0";
    previewWin.document.body.style.height = "100%";
    previewWin.document.body.innerHTML = `
      <style>
        :root{
          --verde-hoja:#3b7a57;
          --verde-salvia:#9caf88;
          --beige:#f4f1ea;
        }
        body{
          font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif;
          background: linear-gradient(180deg, #dfece6 0%, #f6f3ec 100%);
          color: #1f2a24;
          display:flex;
          align-items:center;
          justify-content:center;
          height:100%;
        }
        .card{
          width:min(720px, calc(100% - 32px));
          background: rgba(255,255,255,.88);
          border: 1px solid rgba(0,0,0,.06);
          border-radius: 18px;
          box-shadow: 0 18px 48px rgba(0,0,0,.12);
          overflow:hidden;
        }
        .top{
          padding: 18px 22px;
          background: linear-gradient(90deg, rgba(59,122,87,.12), rgba(156,175,136,.12));
          border-bottom: 1px solid rgba(0,0,0,.06);
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap: 12px;
        }
        .brand{ display:flex; align-items:center; gap:10px; }
        .dot{
          width: 12px; height: 12px;
          border-radius: 999px;
          background: var(--verde-hoja);
          box-shadow: 0 0 0 6px rgba(59,122,87,.15);
        }
        h2{ font-size: 16px; margin: 0; }
        .sub{ margin: 0; font-size: 12px; color: rgba(31,42,36,.7); }
        .status{ font-weight: 800; color: rgba(59,122,87,.95); }
        .content{
          padding: 22px;
          display:grid;
          grid-template-columns: 56px 1fr;
          gap: 16px;
          align-items:start;
        }
        .spinner{
          width: 48px; height: 48px;
          border-radius: 50%;
          border: 4px solid rgba(59,122,87,.20);
          border-top-color: var(--verde-hoja);
          animation: spin .9s linear infinite;
          margin-top: 2px;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        .big{ font-size: 18px; margin: 0; font-weight: 900; }
        .small{ margin: 0; color: rgba(31,42,36,.75); font-size: 13px; line-height: 1.45; }
        .bar{
          margin-top: 10px;
          height: 10px;
          background: rgba(0,0,0,.06);
          border-radius: 999px;
          overflow:hidden;
        }
        .fill{
          height: 100%;
          width: 6%;
          background: linear-gradient(90deg, var(--verde-hoja), var(--verde-salvia));
          border-radius: 999px;
          transition: width .35s ease;
        }
        .foot{
          padding: 14px 22px;
          border-top: 1px solid rgba(0,0,0,.06);
          background: rgba(244,241,234,.6);
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap: 12px;
          font-size: 12px;
          color: rgba(31,42,36,.65);
        }
      </style>

      <div class="card">
        <div class="top">
          <div class="brand">
            <div class="dot"></div>
            <div>
              <h2>Calendario HAF — Reporte Diario</h2>
              <p class="sub" id="hafSub">Preparando el PDF…</p>
            </div>
          </div>
          <div class="status" id="hafStatus">0%</div>
        </div>

        <div class="content">
          <div class="spinner" aria-label="Cargando"></div>
          <div>
            <p class="big">Generando reporte…</p>
            <p class="small">Esto puede tardar unos segundos. No cierres esta pestaña.</p>

            <div class="bar">
              <div class="fill" id="hafFill"></div>
            </div>
          </div>
        </div>

        <div class="foot">
          <span>Si el navegador bloquea la vista previa, el PDF se descargará.</span>
          <span id="hafClock"></span>
        </div>
      </div>

      <script>
        (function(){
          const clock = document.getElementById('hafClock');
          const tick = () => {
            const d = new Date();
            clock.textContent =
              String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0');
          };
          tick(); setInterval(tick, 1000);
        })();
      </script>
    `;

    previewWin.__hafSetProgress = (pct, label) => {
      const fill = previewWin.document.getElementById("hafFill");
      const status = previewWin.document.getElementById("hafStatus");
      const sub = previewWin.document.getElementById("hafSub");
      const v = Math.max(6, Math.min(100, pct));
      if (fill) fill.style.width = v + "%";
      if (status) status.textContent = Math.round(v) + "%";
      if (sub && label) sub.textContent = label;
    };
  }

  let blobUrl = null;
  let temp = null;

  try {
    if (canPreview && previewWin.__hafSetProgress)
      previewWin.__hafSetProgress(10, "Cargando reservas…");

    const reservations = await getReservationsCached();

    if (canPreview && previewWin.__hafSetProgress)
      previewWin.__hafSetProgress(25, "Cargando recepcionistas…");

    const receptionistsMap = await getReceptionistsMapCached();

    const todayStr = getTodayStrSV();
    const currentStr = formatYMD(currentDate);

    if (canPreview && previewWin.__hafSetProgress)
      previewWin.__hafSetProgress(45, "Armando reporte…");

    const reportNode = buildPdfReportNode({
      currentStr,
      todayStr,
      reservations,
      receptionistsMap,
    });

    temp = document.createElement("div");
    temp.style.position = "fixed";
    temp.style.left = "-99999px";
    temp.style.top = "0";
    temp.style.width = "1200px";
    temp.appendChild(reportNode);
    document.body.appendChild(temp);

    const opt = {
      margin: [0.35, 0.35, 0.35, 0.35],
      filename: `reporte_reservas_${currentStr}.pdf`,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        scrollY: 0,
        windowWidth: 1200,
      },
      jsPDF: { unit: "in", format: "a4", orientation: "landscape" },
      pagebreak: { mode: ["css", "legacy"] },
    };

    if (canPreview && previewWin.__hafSetProgress)
      previewWin.__hafSetProgress(70, "Renderizando PDF…");

    const worker = html2pdf().set(opt).from(reportNode);
    const pdfBlob = await worker.outputPdf("blob");

    blobUrl = URL.createObjectURL(pdfBlob);

    // ✅ 3) Teléfono => descarga directa SIEMPRE
    if (isPhone) {
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `reporte_reservas_${currentStr}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();

      SwalTop.fire({
        icon: "info",
        title: "Reporte descargado",
        text: "En teléfono el reporte se descarga automáticamente.",
        timer: 2600,
        showConfirmButton: false,
      });

      return;
    }

    // ✅ 4) Tablet/PC => vista previa si se pudo abrir ventana
    if (canPreview) {
      if (previewWin.__hafSetProgress)
        previewWin.__hafSetProgress(95, "Abriendo vista previa…");
      previewWin.location.replace(blobUrl);
      try {
        previewWin.focus();
      } catch (_) {}
    } else {
      // ✅ fallback: descarga (si el navegador bloqueó)
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `reporte_reservas_${currentStr}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();

      SwalTop.fire({
        icon: "info",
        title: "Reporte descargado",
        text:
          "El navegador no permitió abrir una pestaña nueva, así que descargamos el PDF automáticamente.",
        timer: 3200,
        showConfirmButton: false,
      });
    }
  } catch (err) {
    console.error(err);

    if (canPreview) {
      previewWin.document.title = "Error";
      previewWin.document.body.innerHTML = `
        <div style="font-family:system-ui,Arial;padding:24px">
          <h2 style="margin:0 0 8px;color:#b5543c">No se pudo generar el PDF</h2>
          <p style="margin:0;opacity:.85">Cierra esta pestaña e inténtalo de nuevo.</p>
        </div>
      `;
    }

    SwalTop.fire("Error", "No se pudo generar el PDF.", "error");
  } finally {
    if (temp) temp.remove();
    if (blobUrl) setTimeout(() => URL.revokeObjectURL(blobUrl), 60 * 1000);
  }
}

/* =========================
   NAVEGACIÓN
========================= */
function changeDay(offset) {
  const base = toLocalMidnight(currentDate);

  if (currentView === "day") {
    base.setDate(base.getDate() + offset);
  } else if (currentView === "week") {
    base.setDate(base.getDate() + offset * 7);
  } else if (currentView === "month") {
    base.setMonth(base.getMonth() + offset);
  }

  currentDate = toLocalMidnight(base);
  syncDatePickerToCurrentDate();
  __lastRenderKey = "";
  scheduleGenerateCalendar(0);
}

function goToday() {
  currentDate = fromYMDToLocalDate(getTodayStrSV());
  syncDatePickerToCurrentDate();
  __lastRenderKey = "";
  scheduleGenerateCalendar(0);
}

function getStartOfWeek(date) {
  const d = toLocalMidnight(date);
  let day = d.getDay();

  // Convertir: domingo (0) → 6, lunes (1) → 0
  day = day === 0 ? 6 : day - 1;

  d.setDate(d.getDate() - day);
  return toLocalMidnight(d);
}

function getEndOfWeek(date) {
  const start = getStartOfWeek(date);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return toLocalMidnight(end);
}

function isSameMonth(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

let __statsCacheKey = "";
let __statsByDateCache = new Map();
let __guestsByDateCache = new Map();

function buildDateAggregates(reservations) {
  const statsByDate = new Map();
  const guestsByDate = new Map();

  (reservations || []).forEach((r) => {
    const inStr = String(r.check_in).split("T")[0];
    const outStr = String(r.check_out).split("T")[0];
    const guests = Number(r.guests || 0);

    if (!inStr || !outStr) return;

    let d = fromYMDToLocalDate(inStr);
    const out = fromYMDToLocalDate(outStr);

    while (d < out) {
      const key = formatYMD(d);
      guestsByDate.set(key, (guestsByDate.get(key) || 0) + guests);
      d.setDate(d.getDate() + 1);
      d = toLocalMidnight(d);
    }
  });

  return { statsByDate, guestsByDate };
}

function countStatsForDate(reservationsByRoom, dateStr, todayStr) {
  let occupied = 0;
  let preassigned = 0;
  let free = 0;

  ROOMS.forEach((room) => {
    const roomNum = String(room.num);
    const roomRes = reservationsByRoom.get(roomNum) || [];
    const r = roomRes.find((x) => dateStr >= x.inStr && dateStr < x.outStr);

    if (!r) {
      free++;
      return;
    }

    const arrivedTodayOrBefore = todayStr >= r.inStr;
    if (arrivedTodayOrBefore) occupied++;
    else preassigned++;
  });

  return { occupied, preassigned, free, total: ROOMS.length };
}

function countGuestsForDate(reservationsByRoom, dateStr) {
  if (__guestsByDateCache.has(dateStr)) {
    return __guestsByDateCache.get(dateStr) || 0;
  }

  let totalGuests = 0;

  ROOMS.forEach((room) => {
    const roomNum = String(room.num);
    const roomRes = reservationsByRoom.get(roomNum) || [];

    const r = roomRes.find((x) => dateStr >= x.inStr && dateStr < x.outStr);

    if (r) {
      totalGuests += Number(r.guests || 0);
    }
  });

  return totalGuests;
}

function renderWeekView({ grid, reservationsByRoom, todayStr }) {
  const start = getStartOfWeek(currentDate);
  const frag = document.createDocumentFragment();

  grid.className = "calendar-grid";
  grid.className = "calendar-grid calendar-grid--week";

  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);

    const dateStr = formatYMD(d);

    if (!dateMatchesSearch(reservationsByRoom, dateStr, searchQuery)) {
      continue;
    }
    const stats = countStatsForDate(reservationsByRoom, dateStr, todayStr);
    const totalGuests = countGuestsForDate(reservationsByRoom, dateStr);

    const card = document.createElement("div");
    card.className = "calendar-day-card";

    const isToday = dateStr === todayStr;
    if (isToday) card.classList.add("is-today");

    card.innerHTML = `
  <div class="calendar-day-card__head">
    <div class="calendar-day-card__name">${daysOfWeek[d.getDay()]}</div>
    <div class="calendar-day-card__date">${String(d.getDate()).padStart(
      2,
      "0"
    )}</div>
  </div>

  <div class="calendar-day-card__body">
    <div><strong>Ocupadas:</strong> ${stats.occupied}</div>
    <div><strong>Pre-asignadas:</strong> ${stats.preassigned}</div>
    <div><strong>Libres:</strong> ${stats.free}</div>
    <div><strong>Huéspedes:</strong> ${totalGuests}</div>
  </div>
`;

    card.addEventListener("click", () => {
      currentView = "day";
      currentDate = toLocalMidnight(d);

      document.querySelectorAll(".view-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.view === "day");
      });

      __lastRenderKey = "";
      scheduleGenerateCalendar(0);
    });

    frag.appendChild(card);
  }

  grid.replaceChildren(frag);
}

function renderMonthView({ grid, reservationsByRoom, todayStr }) {
  const frag = document.createDocumentFragment();
  grid.className = "calendar-grid calendar-grid--month";

  const firstDay = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    1
  );
  const lastDay = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth() + 1,
    0
  );

  const isPhone = window.matchMedia("(max-width: 560px)").matches;

  // ✅ TELÉFONO: vista mensual tipo lista compacta
  if (isPhone) {
    grid.className = "calendar-grid calendar-grid--month-list";

    let cursor = new Date(firstDay);

    while (cursor <= lastDay) {
      const cellDate = toLocalMidnight(new Date(cursor));
      const dateStr = formatYMD(cellDate);
      if (!dateMatchesSearch(reservationsByRoom, dateStr, searchQuery)) {
        cursor.setDate(cursor.getDate() + 1);
        continue;
      }
      const stats = countStatsForDate(reservationsByRoom, dateStr, todayStr);
      const totalGuests = countGuestsForDate(reservationsByRoom, dateStr);

      const item = document.createElement("div");
      item.className = "month-list-item";

      if (dateStr === todayStr) {
        item.classList.add("is-today");
      }

      item.innerHTML = `
        <div class="month-list-item__top">
          <div class="month-list-item__left">
            <div class="month-list-item__day">${
              daysOfWeek[cellDate.getDay()]
            }</div>
            <div class="month-list-item__full">${String(
              cellDate.getDate()
            ).padStart(2, "0")} ${months[cellDate.getMonth()]}</div>
          </div>
          <div class="month-list-item__num">${String(
            cellDate.getDate()
          ).padStart(2, "0")}</div>
        </div>

        <div class="month-list-item__stats">
          <div><strong>Ocupadas</strong><span>${stats.occupied}</span></div>
          <div><strong>Pre-asignadas</strong><span>${
            stats.preassigned
          }</span></div>
          <div><strong>Libres</strong><span>${stats.free}</span></div>
          <div><strong>Huéspedes</strong><span>${totalGuests}</span></div>
        </div>
      `;

      item.addEventListener("click", () => {
        currentView = "day";
        currentDate = toLocalMidnight(new Date(cellDate));

        document.querySelectorAll(".view-btn").forEach((b) => {
          b.classList.toggle("active", b.dataset.view === "day");
        });

        syncDatePickerToCurrentDate();
        __lastRenderKey = "";
        scheduleGenerateCalendar(0);
      });

      frag.appendChild(item);
      cursor.setDate(cursor.getDate() + 1);
    }

    grid.replaceChildren(frag);
    return;
  }

  // ✅ DESKTOP / TABLET: vista mensual normal
  const start = getStartOfWeek(firstDay);
  const end = getEndOfWeek(lastDay);

  const dayNames = ["LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB", "DOM"];
  dayNames.forEach((name) => {
    const hd = document.createElement("div");
    hd.className = "month-weekday";
    hd.textContent = name;
    frag.appendChild(hd);
  });

  let cursor = new Date(start);

  while (cursor <= end) {
    const cellDate = toLocalMidnight(new Date(cursor));
    const dateStr = formatYMD(cellDate);
    if (!dateMatchesSearch(reservationsByRoom, dateStr, searchQuery)) {
      cursor.setDate(cursor.getDate() + 1);
      continue;
    }
    const stats = countStatsForDate(reservationsByRoom, dateStr, todayStr);
    const totalGuests = countGuestsForDate(reservationsByRoom, dateStr);

    const cell = document.createElement("div");
    cell.className = "month-cell";

    if (!isSameMonth(cellDate, currentDate)) {
      cell.classList.add("is-outside");
    }

    if (dateStr === todayStr) {
      cell.classList.add("is-today");
    }

    cell.innerHTML = `
      <div class="month-cell__top">
        <span>${cellDate.getDate()}</span>
      </div>
      <div class="month-cell__stats">
        <small>O: ${stats.occupied}</small>
        <small>P: ${stats.preassigned}</small>
        <small>L: ${stats.free}</small>
        <small>H: ${totalGuests}</small>
      </div>
    `;

    cell.addEventListener("click", () => {
      currentView = "day";
      currentDate = toLocalMidnight(new Date(cellDate));

      document.querySelectorAll(".view-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.view === "day");
      });

      syncDatePickerToCurrentDate();
      __lastRenderKey = "";
      scheduleGenerateCalendar(0);
    });

    frag.appendChild(cell);
    cursor.setDate(cursor.getDate() + 1);
  }

  grid.replaceChildren(frag);
}
/* =========================
   CERRAR SESIÓN
========================= */
function logout() {
  SwalTop.fire({
    title: "¿Cerrar sesión?",
    text: "Tu sesión actual se cerrará.",
    icon: "warning",
    showCancelButton: true,
    confirmButtonText: "Sí, cerrar sesión",
    cancelButtonText: "Cancelar",
  }).then((result) => {
    if (result.isConfirmed) {
      localStorage.removeItem("isLoggedIn");
      localStorage.removeItem("user_id");
      localStorage.removeItem("username");
      localStorage.removeItem("full_name");
      localStorage.removeItem("role");
      localStorage.removeItem("status");

      /*fetch("/.netlify/functions/logout", {
        method: "POST",
        credentials: "include",
        */

      apiFetch("logout", {
        method: "POST",
      }).finally(() => {
        SwalTop.fire({
          icon: "success",
          title: "Sesión cerrada",
          text: "Hasta luego 👋",
          timer: 1500,
          showConfirmButton: false,
        }).then(() => (window.location.href = "login.html"));
      });
    }
  });
}

/* =========================
   CARGA INICIAL
========================= */
setDateInputLocal(currentDate);
(function validateSessionFront() {
  const s = getSessionUser();

  if (!s.username || !s.role || s.status !== "active") {
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("user_id");
    localStorage.removeItem("username");
    localStorage.removeItem("full_name");
    localStorage.removeItem("role");
    localStorage.removeItem("status");

    window.location.href = "login.html";
  }
})();

setupViewSwitcher();
setupReservationSearch();
setupExclusiveMobileDropdowns();
scheduleGenerateCalendar(0);
