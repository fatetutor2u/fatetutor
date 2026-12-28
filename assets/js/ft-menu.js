// Fate Tutor top menu. The lists open and close without any script (<details>); this only adds
// what people expect of a menu: one list open at a time, and closing on Escape or a click elsewhere.
(function () {
  "use strict";
  const menus = Array.from(document.querySelectorAll(".topnav details.menu"));
  if (!menus.length) return;
  const closeAll = (except) => menus.forEach((m) => { if (m !== except) m.open = false; });
  menus.forEach((m) => {
    m.addEventListener("toggle", () => { if (m.open) closeAll(m); });
    // Tabbing out of a list closes it, so it never hides the page behind the keyboard user.
    m.addEventListener("focusout", (e) => { if (e.relatedTarget && !m.contains(e.relatedTarget)) m.open = false; });
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".topnav details.menu")) closeAll(null); });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const open = menus.find((m) => m.open);
    if (open) { open.open = false; open.querySelector("summary").focus(); }
  });
})();
