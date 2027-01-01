/**
 * Casino Rock Paper Scissors — Inline Icon Set
 * ------------------------------------------------------------------
 * Replaces the external icon CDN. The game now has zero third-party
 * runtime dependencies, works offline, and cannot lose its icons to a
 * blocked or updated CDN.
 *
 * Usage:  <span data-icon="trophy" data-icon-size="16"></span>
 *         Icons.render();            // whole document
 *         Icons.render(someElement); // one subtree
 */
(function (global) {
    'use strict';

    var PATHS = {
        plus: '<path d="M5 12h14M12 5v14"/>',
        minus: '<path d="M5 12h14"/>',
        x: '<path d="M18 6 6 18M6 6l12 12"/>',
        'help-circle': '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
        user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
        bot: '<rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4"/><path d="M8 16h.01M16 16h.01"/>',
        target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
        trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.7V17c0 .6-.5 1-1 1.2C7.9 18.8 7 20.2 7 22"/><path d="M14 14.7V17c0 .6.5 1 1 1.2 1.1.6 2 2 2 3.8"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
        'arrow-right': '<path d="M5 12h14M12 5l7 7-7 7"/>',
        swords: '<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/><path d="M9.5 6.5 21 18v3h-3L6.5 9.5"/>',
        'volume-on': '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>',
        'volume-off': '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>',
        coins: '<circle cx="8" cy="8" r="6"/><path d="M18.1 10.4a6 6 0 1 1-8.7 7.7"/><path d="M7 6h1v4"/><path d="m16.7 14.3-.4.4"/>'
    };

    var NS = 'http://www.w3.org/2000/svg';

    function buildSVG(name, size) {
        var body = PATHS[name];
        if (!body) return null;

        var svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('width', size);
        svg.setAttribute('height', size);
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '2');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        svg.innerHTML = body;
        return svg;
    }

    /** Swap every [data-icon] placeholder in `root` for its SVG. */
    function render(root) {
        var scope = root || document;
        var nodes = scope.querySelectorAll('[data-icon]:not([data-icon-rendered])');

        Array.prototype.forEach.call(nodes, function (node) {
            var name = node.getAttribute('data-icon');
            var size = node.getAttribute('data-icon-size') || 18;
            var svg = buildSVG(name, size);
            if (!svg) return;

            node.textContent = '';
            node.appendChild(svg);
            node.setAttribute('data-icon-rendered', 'true');
        });
    }

    global.Icons = { render: render, has: function (n) { return !!PATHS[n]; } };

})(typeof window !== 'undefined' ? window : this);
