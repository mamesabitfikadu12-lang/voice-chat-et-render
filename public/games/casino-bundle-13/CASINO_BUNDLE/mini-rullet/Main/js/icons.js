/* ==========================================================================
   icons.js — Lucide icons

   Icons come from the Lucide UMD build on the CDN (see index.html). The CDN
   is loaded with `defer`, so it may not be ready when this runs, and it may
   never arrive at all — offline, behind a firewall, or when the game is
   packaged into a WebView with no network.

   So: try Lucide, and if any placeholder is still empty afterwards, drop an
   inline SVG into it. The UI is never left with blank buttons.
   ========================================================================== */
(function (global) {
  "use strict";

  var MR = global.MR;

  /* Minimal inline copies of the same Lucide glyphs, used only as fallback.
     Paths are the 24x24 Lucide outlines. */
  var FALLBACK = {
    "rotate-ccw": '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    "refresh-cw": '<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>' +
                  '<path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>',
    "coins":      '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/>' +
                  '<path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
    "menu":       '<line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/>' +
                  '<line x1="4" x2="20" y1="18" y2="18"/>',
    "volume-2":   '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    "volume-x":   '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
    "help-circle":'<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" x2="12.01" y1="17" y2="17"/>',
    "chevron-left":  '<path d="m15 18-6-6 6-6"/>',
    "chevron-right": '<path d="m9 18 6-6-6-6"/>',
    "x":             '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    "calculator":    '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>',
    "bar-chart-2":   '<line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/>',
    "shield-check":  '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/>',
    "flame":         '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 3.5z"/>',
    "snowflake":     '<line x1="2" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="22"/><path d="m20 16-4-4 4-4"/><path d="m4 8 4 4-4 4"/><path d="m16 4-4 4-4-4"/><path d="m8 20 4-4 4 4"/>',
    "check-circle-2":'<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    "maximize":      '<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>',
    "minimize":      '<path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/>'
  };

  function inlineSvg (name) {
    var body = FALLBACK[name];
    if (!body) return "";
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" ' +
           'stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
           'stroke-linejoin="round" class="lucide lucide-' + name + '">' + body + "</svg>";
  }

  function fillGaps () {
    var nodes = document.querySelectorAll("[data-lucide]");
    var missing = 0;
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.tagName.toLowerCase() === "svg") continue;   // Lucide replaced it
      if (n.querySelector("svg")) continue;
      n.innerHTML = inlineSvg(n.getAttribute("data-lucide"));
      missing++;
    }
    return missing;
  }

  MR.Icons = {
    /** Render every [data-lucide] placeholder. Safe to call more than once. */
    render: function () {
      try {
        if (global.lucide && typeof global.lucide.createIcons === "function") {
          global.lucide.createIcons();
        }
      } catch (e) {
        /* fall through to the inline set */
      }
      var missing = fillGaps();
      if (missing) {
        // Lucide may still be in flight; try again once it has had a moment.
        setTimeout(function () {
          try {
            if (global.lucide && typeof global.lucide.createIcons === "function") {
              global.lucide.createIcons();
            }
          } catch (e) {}
          fillGaps();
        }, 600);
      }
    }
  };

})(window);
