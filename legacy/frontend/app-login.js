// =========================
// ✅ CONFIG GLOBAL SWEETALERT (LOGIN)
// =========================
const swalLogin = {
  scrollbarPadding: false,
  heightAuto: false,
};

// =========================
// ✅ HELPERS
// =========================
function saveSession(userData) {
  localStorage.setItem("isLoggedIn", "true");
  localStorage.setItem("user_id", userData.id ?? "");
  localStorage.setItem("username", userData.username ?? "");
  localStorage.setItem(
    "full_name",
    userData.full_name || userData.username || ""
  );
  localStorage.setItem("role", userData.role || "");
  localStorage.setItem("status", userData.status || "");
}

function clearSession() {
  localStorage.removeItem("isLoggedIn");
  localStorage.removeItem("user_id");
  localStorage.removeItem("username");
  localStorage.removeItem("full_name");
  localStorage.removeItem("role");
  localStorage.removeItem("status");
}

function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getRoleLabel(role) {
  switch ((role || "").toLowerCase()) {
    case "admin":
      return "Administrador";
    case "receptionist":
      return "Recepcionista";
    case "recamarera":
      return "Recamarera";
    default:
      return role || "Sin rol";
  }
}

function getStatusLabel(status) {
  switch ((status || "").toLowerCase()) {
    case "active":
      return "Activo";
    case "inactive":
      return "Inactivo";
    case "blocked":
      return "Bloqueado";
    default:
      return status || "Desconocido";
  }
}

// =========================
// CARGAR USUARIOS
// =========================
async function cargarUsuarios() {
  const select = document.getElementById("usuario");
  if (!select) return;

  select.innerHTML = `<option disabled selected>Cargando...</option>`;

  try {
    const res = await fetch("/.netlify/functions/getLoginUsers", {
      method: "GET",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    });

    const data = await res.json();

    if (!data.success || !Array.isArray(data.users)) {
      select.innerHTML = `<option disabled>Error al cargar usuarios</option>`;
      return;
    }

    // Solo usuarios activos
    const activeUsers = data.users.filter(
      (u) => String(u.status || "").toLowerCase() === "active"
    );

    if (activeUsers.length === 0) {
      select.innerHTML = `<option disabled selected>No hay usuarios activos</option>`;
      return;
    }

    let options = `<option value="" disabled selected>Seleccionar usuario…</option>`;

    activeUsers.forEach((u) => {
      const labelBase = (u.full_name || u.username || "").trim();

      options += `
        <option
          value="${escapeHtml(u.username)}"
          data-fullname="${escapeHtml(u.full_name || "")}"
        >
          ${escapeHtml(labelBase)}
        </option>
      `;
    });

    select.innerHTML = options;
  } catch (error) {
    console.error("Error cargando usuarios:", error);
    select.innerHTML = `<option disabled>Error de conexión</option>`;
  }
}

cargarUsuarios();

// =========================
// LOGIN
// =========================
const loginForm = document.getElementById("loginForm");

if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const user = document.getElementById("usuario")?.value?.trim();
    const pass = document.getElementById("password")?.value?.trim();

    if (!user || !pass) {
      Swal.fire({
        ...swalLogin,
        icon: "warning",
        title: "Campos incompletos",
        text: "Selecciona un usuario y escribe la contraseña.",
      });
      return;
    }

    try {
      const res = await fetch("/.netlify/functions/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user, pass }),
      });

      const data = await res.json();

      if (data.success) {
        // Seguridad extra por si el backend devolviera un usuario no activo
        const status = String(data.status || "").toLowerCase();

        if (status !== "active") {
          clearSession();

          let msg = "Este usuario no tiene acceso al sistema.";

          if (status === "inactive") {
            msg = "Este usuario está inactivo.";
          } else if (status === "blocked") {
            msg = "Este usuario está bloqueado.";
          }

          Swal.fire({
            ...swalLogin,
            icon: "error",
            title: "Acceso denegado",
            text: msg,
          });
          return;
        }

        saveSession({
          id: data.id,
          username: data.username,
          full_name: data.full_name,
          role: data.role,
          status: data.status,
        });

        Swal.fire({
          ...swalLogin,
          icon: "success",
          title: `Bienvenido ${data.full_name || data.username}`,
          text: "Acceso correcto.",
          timer: 1600,
          showConfirmButton: false,
        }).then(() => {
          window.location.href = "index.html";
        });
      } else {
        clearSession();

        Swal.fire({
          ...swalLogin,
          icon: "error",
          title: "Error",
          text: data.message || "Usuario o contraseña incorrectos.",
        });
      }
    } catch (err) {
      console.error("Error login:", err);
      clearSession();

      Swal.fire({
        ...swalLogin,
        icon: "error",
        title: "Error del servidor",
        text: "No se pudo conectar.",
      });
    }
  });
}

// =========================
// 🔐 Password toggle PRO
// =========================
(() => {
  const passwordInput = document.getElementById("password");
  const toggleBtn = document.getElementById("togglePassword");
  const eyeOpen = document.getElementById("eyeOpen");
  const eyeClosed = document.getElementById("eyeClosed");

  if (!passwordInput || !toggleBtn || !eyeOpen || !eyeClosed) return;

  let lockedVisible = false;

  const setVisible = (visible) => {
    passwordInput.type = visible ? "text" : "password";
    eyeOpen.classList.toggle("eye-hidden", visible);
    eyeClosed.classList.toggle("eye-hidden", !visible);

    toggleBtn.setAttribute("aria-pressed", visible ? "true" : "false");
    toggleBtn.setAttribute(
      "aria-label",
      visible ? "Ocultar contraseña" : "Mostrar contraseña"
    );
  };

  const updateButtonVisibility = () => {
    const hasText = passwordInput.value.trim().length > 0;
    toggleBtn.classList.toggle("is-visible", hasText);

    if (!hasText) {
      lockedVisible = false;
      setVisible(false);
    }
  };

  toggleBtn.addEventListener("click", () => {
    lockedVisible = !lockedVisible;
    setVisible(lockedVisible);
    passwordInput.focus();
  });

  const pressStart = (e) => {
    e.preventDefault();
    setVisible(true);
  };

  const pressEnd = () => {
    setVisible(lockedVisible);
  };

  toggleBtn.addEventListener("mousedown", pressStart);
  toggleBtn.addEventListener("touchstart", pressStart, { passive: false });

  window.addEventListener("mouseup", pressEnd);
  window.addEventListener("touchend", pressEnd);

  passwordInput.addEventListener("input", updateButtonVisibility);

  updateButtonVisibility();
})();
