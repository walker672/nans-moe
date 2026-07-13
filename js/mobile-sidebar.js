document.addEventListener("DOMContentLoaded", function () {
  var sidebar = document.querySelector(".left-col");
  if (!sidebar) return;

  var button = null;
  var backdrop = null;

  function isPhoneLayout() {
    return window.innerWidth < 768;
  }

  function setOpen(open) {
    document.body.classList.toggle("mobile-sidebar-open", open);
    if (button) {
      button.setAttribute("aria-expanded", open ? "true" : "false");
      button.textContent = open ? "×" : "☰";
    }
  }

  function ensureControls() {
    if (!isPhoneLayout()) {
      setOpen(false);
      if (button) button.remove();
      if (backdrop) backdrop.remove();
      button = null;
      backdrop = null;
      return;
    }

    if (button && backdrop) return;

    button = document.createElement("button");
    button.className = "mobile-sidebar-toggle";
    button.type = "button";
    button.setAttribute("aria-label", "Open profile sidebar");
    button.setAttribute("aria-expanded", "false");
    button.textContent = "☰";

    backdrop = document.createElement("div");
    backdrop.className = "mobile-sidebar-backdrop";

    button.addEventListener("click", function () {
      setOpen(!document.body.classList.contains("mobile-sidebar-open"));
    });

    backdrop.addEventListener("click", function () {
      setOpen(false);
    });

    document.body.appendChild(button);
    document.body.appendChild(backdrop);
  }

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") setOpen(false);
  });

  window.addEventListener("resize", ensureControls);

  ensureControls();
});
