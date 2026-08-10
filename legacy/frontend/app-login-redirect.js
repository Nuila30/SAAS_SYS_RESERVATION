// app-login-redirect.js

(function () {
  const isLoggedIn = localStorage.getItem("isLoggedIn");
  const username = localStorage.getItem("username");

  // 🔐 Si no hay sesión válida → redirigir
  if (!isLoggedIn || !username) {
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("username");
    localStorage.removeItem("full_name");
    window.location.href = "login.html";
  }
})();
