/**
 * Casino Rock Paper Scissors — Asset Preloader
 * ------------------------------------------------------------------
 * Loads and decodes every sprite before the first frame of gameplay,
 * so hands never pop in mid-battle. A missing or slow file degrades
 * to a generated placeholder instead of a broken-image icon, and a
 * hard timeout guarantees the game always starts.
 */
(function (global) {
    'use strict';

    var LOAD_TIMEOUT = 12000; // ms — worst case before we start anyway

    var cache = {};      // url -> HTMLImageElement
    var failed = [];     // urls that did not load

    /** Inline SVG shown in place of an asset that failed to load. */
    var PLACEHOLDER = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
        '<rect x="6" y="6" width="108" height="108" rx="24" fill="none" ' +
        'stroke="#f59e0b" stroke-width="4" stroke-dasharray="10 8" opacity="0.7"/>' +
        '<path d="M42 46h36M42 60h36M42 74h20" stroke="#f59e0b" stroke-width="6" ' +
        'stroke-linecap="round" opacity="0.7"/></svg>'
    );

    /**
     * Load one image. Always resolves — a failure is reported through
     * the `ok` flag rather than a rejection, so one bad path cannot
     * block the whole boot sequence.
     */
    function loadImage(url) {
        return new Promise(function (resolve) {
            var img = new Image();
            var settled = false;

            function finish(ok) {
                if (settled) return;
                settled = true;
                if (ok) {
                    cache[url] = img;
                } else {
                    failed.push(url);
                }
                resolve({ url: url, ok: ok });
            }

            img.onload = function () { finish(true); };
            img.onerror = function () { finish(false); };

            img.decoding = 'async';
            img.src = url;

            // Already in the browser cache — onload may never fire.
            if (img.complete && img.naturalWidth > 0) finish(true);
        });
    }

    /**
     * Preload every URL.
     * @param {string[]} urls
     * @param {function(number, number)} [onProgress] loaded, total
     * @returns {Promise<{total:number, loaded:number, failed:string[]}>}
     */
    function preload(urls, onProgress) {
        var total = urls.length;
        var loaded = 0;

        if (!total) {
            if (onProgress) onProgress(0, 0);
            return Promise.resolve({ total: 0, loaded: 0, failed: [] });
        }

        var work = Promise.all(urls.map(function (url) {
            return loadImage(url).then(function (result) {
                loaded++;
                if (onProgress) onProgress(loaded, total);
                return result;
            });
        }));

        var guard = new Promise(function (resolve) {
            global.setTimeout(resolve, LOAD_TIMEOUT);
        });

        return Promise.race([work, guard]).then(function () {
            if (failed.length && global.console && console.warn) {
                console.warn(
                    '[Preloader] ' + failed.length + ' asset(s) failed to load. ' +
                    'Check that these files exist:\n  ' + failed.join('\n  ')
                );
            }
            return { total: total, loaded: loaded, failed: failed.slice() };
        });
    }

    /**
     * Resolve a URL for display. Returns the placeholder if the asset
     * is known to have failed, so the UI never shows a broken image.
     */
    function resolve(url) {
        return failed.indexOf(url) === -1 ? url : PLACEHOLDER;
    }

    global.AssetLoader = {
        preload: preload,
        resolve: resolve,
        placeholder: PLACEHOLDER,
        isLoaded: function (url) { return !!cache[url]; },
        getFailed: function () { return failed.slice(); }
    };

})(typeof window !== 'undefined' ? window : this);
