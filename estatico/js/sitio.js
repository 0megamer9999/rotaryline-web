// Rotary&Line: lo mínimo, sin dependencias. No guarda nada. Sin JavaScript la web se lee entera.
(function () {
  // Menú del móvil y sus desplegables
  var boton = document.querySelector(".boton-menu"), menu = document.getElementById("menu");
  if (boton && menu) boton.addEventListener("click", function () {
    boton.setAttribute("aria-expanded", menu.classList.toggle("abierto") ? "true" : "false");
  });
  document.querySelectorAll(".abre-sub").forEach(function (b) {
    b.addEventListener("click", function () {
      b.setAttribute("aria-expanded", b.parentNode.classList.toggle("abierto") ? "true" : "false");
    });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    document.querySelectorAll(".con-sub.abierto, .menu.abierto").forEach(function (x) { x.classList.remove("abierto"); });
    document.querySelectorAll('.abre-sub, .boton-menu').forEach(function (x) { x.setAttribute("aria-expanded", "false"); });
    document.querySelectorAll(".idiomas[open]").forEach(function (x) { x.open = false; });
  });

  // El reproductor de YouTube solo se carga al pulsar
  document.querySelectorAll("[data-marco]").forEach(function (el) {
    el.addEventListener("click", function () {
      var marco = document.createElement("iframe");
      marco.src = el.getAttribute("data-marco");
      marco.title = el.getAttribute("data-titulo") || "Vídeo";
      marco.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      marco.allowFullscreen = true;
      marco.className = "marco";
      el.replaceWith(marco);
      marco.focus();
    });
  });

  // Vídeo de fondo: se mueve solo a la vista. Con «reducir movimiento», se queda la imagen y salen los mandos.
  var video = document.querySelector("video[data-fondo]");
  if (video) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) video.controls = true;
    else new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return video.pause();
        var p = video.play();
        if (p && p.catch) p.catch(function () { video.controls = true; });
      });
    }, { threshold: 0.1 }).observe(video);
  }

  // Un evento que ya pasó deja de salir aunque la web no se haya vuelto a generar
  var hoy = new Date().toISOString().slice(0, 10), carteles = document.querySelectorAll(".cartel");
  document.querySelectorAll("[data-hasta]").forEach(function (e) {
    if (e.getAttribute("data-hasta") < hoy) (e.closest(".hueco-evento") || e).hidden = true;
  });
  var sin = document.querySelector(".sin-eventos");
  if (sin && !Array.prototype.some.call(carteles, function (c) { return !c.hidden; })) sin.hidden = false;

  // Tutoriales: al llegar con #anadir-vehiculo, se abre ese
  var abrir = function () {
    var d = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (d && d.tagName === "DETAILS") { d.open = true; d.scrollIntoView(); }
  };
  window.addEventListener("hashchange", abrir);
  abrir();
})();
