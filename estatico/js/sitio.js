// Rotary&Line: lo mínimo, sin dependencias. No guarda nada. Sin JavaScript la web se lee entera.
(function () {
  var quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches, vigia = "IntersectionObserver" in window;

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

  // Lo que entra al bajar: una sola vez
  if (vigia && !quieto) {
    document.documentElement.classList.add("js");
    var entra = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("visto"); entra.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll("[data-anim]").forEach(function (e) { entra.observe(e); });
  }

  // Vídeo de fondo: se mueve solo a la vista. Con «reducir movimiento», se queda la imagen.
  var video = document.querySelector("video[data-fondo]");
  if (video && vigia && !quieto) new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return video.pause();
      var p = video.play();
      if (p && p.catch) p.catch(function () {});
    });
  }, { threshold: 0.05 }).observe(video);

  // Un evento que ya pasó deja de salir aunque la web no se haya vuelto a generar, y el siguiente pasa a ser el grande
  var hoy = new Date().toISOString().slice(0, 10), carteles = Array.prototype.slice.call(document.querySelectorAll(".cartel"));
  document.querySelectorAll("[data-hasta]").forEach(function (e) {
    if (e.getAttribute("data-hasta") < hoy) (e.closest(".hueco-evento") || e).hidden = true;
  });
  var sin = document.querySelector(".sin-eventos");
  if (sin) {
    var quedan = carteles.filter(function (c) { return !c.hidden; });
    carteles.forEach(function (c) { c.classList.toggle("primero", c === quedan[0]); });
    sin.hidden = quedan.length > 0;
    document.querySelectorAll("[data-cuantos]").forEach(function (s) { s.hidden = s.getAttribute("data-cuantos") !== String(Math.min(quedan.length, 2)); });
  }

  // El circuito: los coches ruedan, frenan en las curvas y aceleran en las rectas
  var rodar = function (svg) {
    var pista = svg.querySelector(".asfalto"), coches = Array.prototype.slice.call(svg.querySelectorAll(".rueda"));
    if (!pista || !coches.length) return;
    var N = 900, largo = pista.getTotalLength(), paso = largo / N, P = [], A = [], V = [], T = [0], i, k;
    for (i = 0; i < N; i++) P.push(pista.getPointAtLength(i * paso));
    var en = function (l, j) { return l[((j % N) + N) % N]; };
    for (i = 0; i < N; i++) { var a = en(P, i - 4), b = en(P, i + 4); A.push(Math.atan2(b.y - a.y, b.x - a.x)); }
    var giro = function (x, y) { var d = y - x; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
    for (i = 0; i < N; i++) { var c = Math.abs(giro(en(A, i - 5), en(A, i + 5))) / (10 * paso); V.push(Math.min(1, 0.11 / Math.sqrt(c + 0.0001) + 0.1)); }
    for (k = 0; k < 2; k++) {
      for (i = 0; i < N; i++) V[i] = Math.min(V[i], en(V, i - 1) + 0.006);
      for (i = N - 1; i >= 0; i--) V[i] = Math.min(V[i], en(V, i + 1) + 0.014);
    }
    for (i = 0; i < N; i++) T.push(T[i] + paso / V[i]);
    var vuelta = 17000, total = T[N], inicio = null, aLaVista = false, pedido = 0;
    var punto = function (t) { var x = (((t % 1) + 1) % 1) * total, a = 0, b = N; while (b - a > 1) { var m = (a + b) >> 1; if (T[m] <= x) a = m; else b = m; } return a + (x - T[a]) / (T[a + 1] - T[a]); };
    var cuadro = function (ahora) {
      pedido = 0;
      if (inicio === null) inicio = ahora;
      var t = (ahora - inicio) / vuelta;
      coches.forEach(function (g, n) {
        // cada uno a su ritmo: se acercan y se alejan, sin llegar a tocarse
        var s = punto(t + 0.36 - n * 0.045 + 0.011 * Math.sin(t * 5.3 + n * 2.1)), j = Math.floor(s), f = s - j, p = en(P, j), q = en(P, j + 1);
        var an = en(A, j) + giro(en(A, j), en(A, j + 1)) * f, l = (n % 2 ? 1 : -1) * 0.75;
        g.setAttribute("transform", "translate(" + (p.x + (q.x - p.x) * f - Math.sin(an) * l).toFixed(2) + " " + (p.y + (q.y - p.y) * f + Math.cos(an) * l).toFixed(2) + ") rotate(" + (an * 180 / Math.PI).toFixed(1) + ")");
      });
      if (aLaVista) pedido = requestAnimationFrame(cuadro);
    };
    new IntersectionObserver(function (es) {
      aLaVista = es[es.length - 1].isIntersecting;
      if (aLaVista && !pedido) pedido = requestAnimationFrame(cuadro);
    }).observe(svg);
  };
  if (vigia && !quieto) document.querySelectorAll(".trazado").forEach(rodar);

  // Capturas y fotos: al pulsarlas se ven grandes
  var visor = document.querySelector(".visor");
  if (visor && visor.showModal) {
    var grande = visor.querySelector("img");
    document.querySelectorAll("[data-ampliar]").forEach(function (a) {
      a.addEventListener("click", function (e) {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        var im = a.querySelector("img");
        grande.className = im.naturalWidth > im.naturalHeight && !a.closest(".fotos") ? "apaisada" : "";
        grande.src = a.href; grande.alt = im.alt;
        visor.showModal();
      });
    });
    visor.addEventListener("click", function () { visor.close(); });
  }

  // Tutoriales: al llegar con #anadir-vehiculo, se abre ese
  var abrir = function () {
    var d = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (d && d.tagName === "DETAILS") { d.open = true; d.scrollIntoView(); }
  };
  window.addEventListener("hashchange", abrir);
  abrir();
})();
