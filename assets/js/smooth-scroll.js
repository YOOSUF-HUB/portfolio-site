/* =========================================================
   SMOOTH SCROLL — one Lenis instance for the whole site
   Library: assets/vendor/lenis-1.3.32 (pinned, MIT).

   · Pages with GSAP + ScrollTrigger (homepage): Lenis is driven
     by gsap.ticker and feeds ScrollTrigger, so there is exactly
     one animation loop.
   · Pages without GSAP: Lenis runs its own RAF (autoRaf), which
     only ticks while a scroll is animating.
   · Touch stays native (syncTouch: false). Keyboard stays native.
   · prefers-reduced-motion: wheel is left native and programmatic
     scrolls (links, Back to top) jump instead of gliding.
   · While the intro, mobile menu, credential viewer or journal
     lightbox locks the page, Lenis is stopped so the page behind
     cannot move; those overlays keep their own native scrolling.
   · If Lenis is missing or throws, nothing here runs and the
     browser's normal scrolling is left untouched.

   Other scripts can use window.siteLenis (may be undefined).
   ========================================================= */
(function () {
    "use strict";

    if (window.siteLenis || typeof window.Lenis !== "function") return;

    var root = document.documentElement;
    var gsap = window.gsap;
    var ST = window.ScrollTrigger;
    var withGsap = !!(gsap && ST && gsap.ticker);

    // Classes other scripts add when they lock page scrolling
    var LOCKS = "html.intro-playing, html.crv-lock, html.jn-lb-open, body.overflow-hidden";
    // Overlays that scroll on their own: let wheel/touch inside them stay native
    var NATIVE = ".offcanvas-menu, .crv, .jn-lb, .modal, .nice-select .list";

    // respectReducedMotion alone still eases wheel input over a few frames
    // (lerp 1 ≈ 100ms), so with reduced motion the wheel is left fully native.
    var reduceMQ = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    var reduced = function () { return !!(reduceMQ && reduceMQ.matches); };

    var lenis;
    try {
        lenis = new window.Lenis({
            autoRaf: !withGsap,
            lerp: 0.1,
            smoothWheel: !reduced(),
            wheelMultiplier: 1,
            touchMultiplier: 1,
            syncTouch: false,
            anchors: true,
            stopInertiaOnNavigate: true,
            respectReducedMotion: true,
            prevent: function (node) {
                return !!(node.matches && node.matches(NATIVE));
            },
        });
    } catch (err) {
        if (window.console) console.warn("Smooth scroll unavailable, using native scrolling.", err);
        return;
    }

    window.siteLenis = lenis;

    if (reduceMQ && reduceMQ.addEventListener) {
        reduceMQ.addEventListener("change", function () {
            lenis.options.smoothWheel = !reduced();
        });
    }

    /* ---- GSAP: one loop, ScrollTrigger kept in sync ---- */
    if (withGsap) {
        gsap.registerPlugin(ST);
        lenis.on("scroll", ST.update);
        gsap.ticker.add(function (time) {
            lenis.raf(time * 1000);
        });
        gsap.ticker.lagSmoothing(0);
    }

    /* ---- Pause while something locks the page ---- */
    var locked = null;
    function syncLock() {
        var now = !!document.querySelector(LOCKS);
        if (now === locked) return;
        locked = now;
        if (now) lenis.stop();
        else lenis.start();
    }
    syncLock();
    var watch = new MutationObserver(syncLock);
    watch.observe(root, { attributes: true, attributeFilter: ["class"] });
    if (document.body) watch.observe(document.body, { attributes: true, attributeFilter: ["class"] });

    /* ---- Keep measurements fresh as content loads ---- */
    // Lenis tracks its own size; ScrollTrigger only re-measures on window
    // resize, so nudge it when late content (images, data, fonts) changes
    // the page height.
    if (withGsap && window.ResizeObserver && document.body) {
        var lastH = 0, timer = 0;
        new ResizeObserver(function () {
            var h = document.body.scrollHeight;
            if (Math.abs(h - lastH) < 2) return;
            lastH = h;
            clearTimeout(timer);
            timer = setTimeout(function () { ST.refresh(); }, 250);
        }).observe(document.body);
    }
    window.addEventListener("load", function () {
        lenis.resize();
        if (withGsap) ST.refresh();
    });
})();
