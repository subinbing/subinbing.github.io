(function () {
  var root = document.documentElement;

  /* ---------- Dark mode toggle ---------- */
  var themeToggle = document.getElementById("theme-toggle");
  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  }

  /* ---------- Mobile menu ---------- */
  var menuToggle = document.getElementById("menu-toggle");
  var navLinks = document.getElementById("nav-links");
  function closeMenu() {
    navLinks.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  }
  if (menuToggle && navLinks) {
    menuToggle.addEventListener("click", function () {
      var open = navLinks.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    navLinks.addEventListener("click", function (e) {
      if (e.target.tagName === "A") closeMenu();
    });
  }

  /* ---------- Highlight the current section in the nav ---------- */
  var links = Array.prototype.slice.call(document.querySelectorAll(".nav-links a"));
  var sections = links
    .map(function (a) { return document.querySelector(a.getAttribute("href")); })
    .filter(Boolean);

  function updateActive() {
    var line = window.scrollY + window.innerHeight * 0.35;
    var current = sections[0];
    sections.forEach(function (s) {
      if (s.offsetTop <= line) current = s;
    });
    // At the very bottom, the last section wins even if it is short
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
      current = sections[sections.length - 1];
    }
    links.forEach(function (a) {
      a.classList.toggle("active", current && a.getAttribute("href") === "#" + current.id);
    });
  }
  window.addEventListener("scroll", updateActive, { passive: true });
  window.addEventListener("resize", updateActive);
  updateActive();

  /* ---------- Gallery carousel ---------- */
  var track = document.getElementById("gallery-track");
  var galleryNav = document.getElementById("gallery-nav");
  var prevBtn = document.getElementById("gallery-prev");
  var nextBtn = document.getElementById("gallery-next");
  if (track && galleryNav && prevBtn && nextBtn) {
    var step = function () {
      var item = track.querySelector(".gallery-item");
      return item ? item.getBoundingClientRect().width + 18 : track.clientWidth;
    };
    var updateGalleryNav = function () {
      var max = track.scrollWidth - track.clientWidth;
      galleryNav.hidden = max <= 4; // everything fits: no buttons needed
      prevBtn.disabled = track.scrollLeft <= 4;
      nextBtn.disabled = track.scrollLeft >= max - 4;
    };
    prevBtn.addEventListener("click", function () { track.scrollBy({ left: -step(), behavior: "smooth" }); });
    nextBtn.addEventListener("click", function () { track.scrollBy({ left: step(), behavior: "smooth" }); });
    track.addEventListener("scroll", updateGalleryNav, { passive: true });
    window.addEventListener("resize", updateGalleryNav);
    window.addEventListener("load", updateGalleryNav);
    updateGalleryNav();
  }

  /* ---------- Reveal on scroll ---------- */
  var items = document.querySelectorAll(".reveal");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window)) {
    items.forEach(function (el) { el.classList.add("visible"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  }
})();

(function () {
  var root = document.documentElement;

  /* ---------- Scroll progress bar ---------- */
  var bar = document.getElementById("scroll-progress");
  if (bar) {
    var ticking = false;
    var updateBar = function () {
      ticking = false;
      var max = root.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      bar.style.transform = "scaleX(" + p + ")";
    };
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(updateBar); }
    }, { passive: true });
    window.addEventListener("resize", updateBar);
    updateBar();
  }

  /* ---------- Hero field: dot grid with a heat source that follows the cursor ---------- */
  var canvas = document.getElementById("hero-field");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var GAP = 26;
  var SIGMA = 120;
  var STOPS = [[59, 28, 110], [181, 54, 122], [241, 100, 46], [246, 196, 69]];
  var w = 0, h = 0;
  var dot = "rgba(24,21,31,0.16)";
  var src = null;
  var target = null;
  var visible = true;
  var running = false;

  function readTheme() {
    var c = getComputedStyle(root).getPropertyValue("--dot").trim();
    if (c) dot = c;
  }

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var r = canvas.getBoundingClientRect();
    w = r.width;
    h = r.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function heat(t) {
    var p = t * (STOPS.length - 1);
    var i = Math.min(STOPS.length - 2, Math.floor(p));
    var f = p - i;
    var a = STOPS[i], b = STOPS[i + 1];
    return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * f) + "," +
      Math.round(a[1] + (b[1] - a[1]) * f) + "," +
      Math.round(a[2] + (b[2] - a[2]) * f) + ")";
  }

  function draw(time) {
    var goalX = target ? target.x : w * (0.66 + 0.12 * Math.cos(time * 0.0004));
    var goalY = target ? target.y : h * (0.48 + 0.16 * Math.sin(time * 0.0006));
    if (!src) src = { x: goalX, y: goalY };
    src.x += (goalX - src.x) * 0.08;
    src.y += (goalY - src.y) * 0.08;

    ctx.clearRect(0, 0, w, h);
    var offX = (w % GAP) / 2;
    var offY = GAP / 2;
    var hot = [];
    var x, y, dx, dy, val;

    ctx.fillStyle = dot;
    ctx.beginPath();
    for (y = offY; y < h; y += GAP) {
      for (x = offX; x < w; x += GAP) {
        dx = x - src.x;
        dy = y - src.y;
        val = Math.exp(-(dx * dx + dy * dy) / (2 * SIGMA * SIGMA));
        if (val > 0.04) {
          hot.push(x, y, val);
        } else {
          ctx.moveTo(x + 1, y);
          ctx.arc(x, y, 1, 0, 6.2832);
        }
      }
    }
    ctx.fill();

    for (var i = 0; i < hot.length; i += 3) {
      val = hot[i + 2];
      ctx.globalAlpha = 0.3 + 0.7 * val;
      ctx.fillStyle = heat(val);
      ctx.beginPath();
      ctx.arc(hot[i], hot[i + 1], 1 + 2.6 * val, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function loop(time) {
    if (!visible) { running = false; return; }
    draw(time);
    requestAnimationFrame(loop);
  }

  function start() {
    if (reduce) { draw(0); return; }
    if (!running) { running = true; requestAnimationFrame(loop); }
  }

  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") return;
    var r = canvas.getBoundingClientRect();
    var py = e.clientY - r.top;
    target = (py >= 0 && py <= r.height) ? { x: e.clientX - r.left, y: py } : null;
  }, { passive: true });

  window.addEventListener("resize", function () { resize(); if (reduce) draw(0); });

  if ("MutationObserver" in window) {
    new MutationObserver(function () { readTheme(); if (reduce) draw(0); })
      .observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) start();
    }).observe(canvas);
  }

  readTheme();
  resize();
  start();
})();

(function () {
  var cards = document.querySelectorAll(".publication-item");
  if (!cards.length) return;

  /* ---------- Method demo overlay on the GAR-SSL figure ---------- */
  var fig = cards[0].querySelector(".pub-figure");
  if (fig && !fig.querySelector(".ssl-demo")) {
    fig.insertAdjacentHTML("beforeend",
      '<span class="ssl-hint" aria-hidden="true">hover \u00b7 how it works</span>' +
      '<div class="ssl-demo" aria-hidden="true"><div class="ssl-scene">' +
      '<i class="ssl-heat"></i><i class="ssl-box b1"></i><i class="ssl-box b2"></i><i class="ssl-box b3"></i>' +
      '</div><ol class="ssl-steps"><li>Generate</li><li>Analyze</li><li>Refine</li></ol></div>');
  }

  /* Play on mouse hover; on touch screens, tap to play and tap again to stop. */
  function bindDemo(fig) {
    var hint = fig.querySelector(".ssl-hint");
    if (hint && window.matchMedia && window.matchMedia("(hover: none)").matches) {
      hint.textContent = "tap \u00b7 how it works";
    }
    var lastPointer = "mouse";
    fig.addEventListener("pointerenter", function (e) {
      lastPointer = e.pointerType || "mouse";
      if (lastPointer === "mouse") fig.classList.add("is-playing");
    });
    fig.addEventListener("pointerleave", function (e) {
      if ((e.pointerType || "mouse") === "mouse") fig.classList.remove("is-playing");
    });
    fig.addEventListener("pointerdown", function (e) {
      lastPointer = e.pointerType || "mouse";
    });
    fig.addEventListener("click", function () {
      if (lastPointer !== "mouse") fig.classList.toggle("is-playing");
    });
  }
  if (fig) bindDemo(fig);

  /* ---------- Method demo overlay on the PestDetectSim figure ---------- */
  Array.prototype.forEach.call(cards, function (card) {
    var t = card.querySelector(".pub-title");
    var f = card.querySelector(".pub-figure");
    if (!t || !f || !/PestDetectSim/.test(t.textContent) || f.querySelector(".ssl-demo")) return;
    f.insertAdjacentHTML("beforeend",
      '<span class="ssl-hint" aria-hidden="true">hover \u00b7 how it works</span>' +
      '<div class="ssl-demo" aria-hidden="true"><div class="ssl-scene">' +
      '<i class="pds-img"></i><i class="pds-bug"></i><i class="pds-box"></i>' +
      '<span class="pds-vec"><b></b><b></b><b></b><b></b><b></b></span>' +
      '<i class="pds-tile t1"></i><i class="pds-tile t2"></i><i class="pds-tile t3"></i>' +
      '</div><ol class="ssl-steps"><li>Detect</li><li>Embed</li><li>Retrieve</li></ol></div>');
    bindDemo(f);
  });

  /* ---------- BibTeX copy buttons ---------- */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta);
      resolve();
    });
  }

  Array.prototype.forEach.call(cards, function (card) {
    var titleEl = card.querySelector(".pub-title");
    var authorsEl = card.querySelector(".pub-authors");
    var venueEl = card.querySelector(".venue-badge");
    var typeEl = card.querySelector(".pub-type");
    var links = card.querySelector(".pub-links");
    if (!titleEl || !authorsEl || !venueEl || !links) return;

    var title = titleEl.textContent.trim();
    var authors = authorsEl.textContent.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
    var venue = venueEl.textContent.trim();
    var year = (venue.match(/\d{4}/) || [""])[0];
    var name = venue.replace(/\s*\d{4}/, "");
    var conf = typeEl ? /conference/i.test(typeEl.textContent) : false;
    var key = authors[0].split(" ").pop().toLowerCase() + year + title.split(/[^A-Za-z]+/)[0].toLowerCase();
    var bib = "@" + (conf ? "inproceedings" : "article") + "{" + key + ",\n" +
      "  title={" + title + "},\n" +
      "  author={" + authors.join(" and ") + "},\n" +
      "  " + (conf ? "booktitle" : "journal") + "={" + name + "},\n" +
      "  year={" + year + "}\n}";

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pub-link pub-cite";
    btn.textContent = "BibTeX";
    btn.setAttribute("aria-label", "Copy BibTeX citation");
    btn.addEventListener("click", function () {
      copyText(bib).then(function () {
        btn.textContent = "Copied \u2713";
        btn.classList.add("copied");
        setTimeout(function () {
          btn.textContent = "BibTeX";
          btn.classList.remove("copied");
        }, 1600);
      });
    });
    links.appendChild(btn);
  });
})();
