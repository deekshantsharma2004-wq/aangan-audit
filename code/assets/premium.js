// AANGAN premium motion layer (2026-12-05) — GSAP + ScrollTrigger + Lenis,
// all self-hosted in assets/vendor/ (verified 2026-12-05, ~53KB gzip).
// Hard rules kept here: product visible from frame 1, hero motion <800ms,
// every reveal once, transform/opacity ONLY, prefers-reduced-motion =
// final state immediately, and with JS or GSAP missing every section
// stays visible (this file only enhances, it never gates content).
(function () {
  'use strict';
  var reduced = false;
  try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) {}
  var hasGsap = typeof window.gsap !== 'undefined';
  var hasST = hasGsap && typeof window.ScrollTrigger !== 'undefined';
  var fine = false;
  try { fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches; } catch (_) {}

  // Page class (cart stays fully quiet — CSS hides the mascot there).
  try {
    var path = location.pathname.replace(/\.html$/, '') || '/';
    var pg = path === '/' ? 'home' : path.indexOf('cart') >= 0 ? 'cart' : path.indexOf('shop') >= 0 || path.indexOf('/c/') === 0 ? 'shop'
      : (path.indexOf('product') >= 0 || path.indexOf('/p/') === 0) ? 'product' : path.indexOf('finder') >= 0 ? 'finder'
      : path.indexOf('track') >= 0 ? 'track' : path.indexOf('account') >= 0 ? 'account' : 'info';
    document.body.classList.add('page-' + pg);
  } catch (_) {}

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  ready(function () {
    if (reduced) return; // final state immediately — nothing below runs

    // ---- Lenis smooth scroll (light; native scroll keeps sticky/anchors) ----
    var lenis = null;
    try {
      if (typeof window.Lenis !== 'undefined') {
        lenis = new window.Lenis({ lerp: 0.12, wheelMultiplier: 1, smoothWheel: true });
        if (hasGsap) {
          lenis.on('scroll', function () { if (hasST) window.ScrollTrigger.update(); });
          window.gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
          window.gsap.ticker.lagSmoothing(0);
        } else {
          (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(performance.now());
        }
        window.__aanganLenis = lenis;
      }
    } catch (_) {}

    if (!hasGsap) return;
    var gsap = window.gsap;
    if (hasST) { try { gsap.registerPlugin(window.ScrollTrigger); } catch (_) {} }

    // ---- Hero: pot settle + masked headline rise (<800ms, pot visible) ----
    try {
      var heroImg = document.querySelector('.hero-pot img');
      if (heroImg) {
        heroImg.style.animation = 'none'; // GSAP takes over from the CSS settle
        gsap.fromTo(heroImg, { scale: 1.07 }, { scale: 1, duration: 0.65, ease: 'power3.out', clearProps: 'transform' });
        // Scroll-driven showcase: a light rotate/scale as the hero scrolls by.
        if (hasST) {
          gsap.to(heroImg, {
            rotation: 1.6, scale: 1.04, ease: 'none',
            scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.6 }
          });
        }
      }
      var words = document.querySelectorAll('#heroTitle .split-word');
      if (words.length) {
        // Keep the CSS end-state; GSAP only smooths the same rise.
        gsap.fromTo(words, { y: '0.55em', opacity: 0 }, { y: 0, opacity: 1, duration: 0.38, stagger: 0.045, ease: 'power3.out', clearProps: 'transform,opacity' });
      }
    } catch (_) {}

    // Section headings keep the existing CSS reveal system (initReveal in
    // app-part2.js, with its 2.5s safety net) — GSAP never pre-hides them.

    // ---- Grid cascade: stagger in once when cards render (shop/home/finder) ----
    function cascade(grid) {
      if (!grid) return;
      var cards = grid.querySelectorAll('.card');
      if (!cards.length) return;
      // Visual gate 2026-12-05: stagger only the first 12 cards — at 88
      // cards a flat 0.05 stagger left the last card invisible for ~4.8s,
      // so a fast scroll met blank cards. Rest appear at once.
      var first = Array.prototype.slice.call(cards, 0, 12);
      gsap.fromTo(first, { y: 16, opacity: 0 }, {
        y: 0, opacity: 1, duration: 0.4, stagger: 0.05, ease: 'power3.out', clearProps: 'transform,opacity', overwrite: 'auto'
      });
    }
    try {
      ['grid', 'featured', 'fResults'].forEach(function (id) {
        var g = document.getElementById(id);
        if (!g) return;
        var done = false;
        var mo = new MutationObserver(function () {
          if (g.querySelector('.card')) { if (!done) { done = true; cascade(g); } }
        });
        mo.observe(g, { childList: true });
        if (g.querySelector('.card')) { done = true; cascade(g); }
      });
    } catch (_) {}

    // ---- Shelf builder: pot settle on place (transform only) ----
    try {
      var slots = document.getElementById('shelfSlots');
      if (slots) {
        new MutationObserver(function () {
          var filled = slots.querySelectorAll('.shelf-slot.filled');
          var last = filled[filled.length - 1];
          if (last) gsap.fromTo(last, { scale: 0.96 }, { scale: 1, duration: 0.2, ease: 'power2.out', clearProps: 'transform' });
        }).observe(slots, { childList: true });
      }
    } catch (_) {}

    // ---- Tap-the-Pot: detail card settles in ----
    try {
      var tapCard = document.getElementById('tapCard');
      if (tapCard) {
        new MutationObserver(function () {
          if (!tapCard.hidden) gsap.fromTo(tapCard, { scale: 0.97, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.25, ease: 'power2.out', clearProps: 'transform,opacity' });
        }).observe(tapCard, { attributes: true, attributeFilter: ['hidden'] });
      }
    } catch (_) {}

    // ---- Magnetic buttons + cursor glow (desktop fine-pointer only) ----
    if (fine) {
      try {
        document.querySelectorAll('.btn').forEach(function (btn) {
          btn.addEventListener('mousemove', function (e) {
            var r = btn.getBoundingClientRect();
            var x = (e.clientX - r.left - r.width / 2) * 0.18;
            var y = (e.clientY - r.top - r.height / 2) * 0.28;
            gsap.to(btn, { x: x, y: y, duration: 0.3, ease: 'power3.out' });
          });
          btn.addEventListener('mouseleave', function () {
            gsap.to(btn, { x: 0, y: 0, duration: 0.35, ease: 'power3.out', clearProps: 'transform' });
          });
        });
      } catch (_) {}
      try {
        var glow = document.createElement('div');
        glow.className = 'cursor-glow';
        glow.setAttribute('aria-hidden', 'true');
        document.body.appendChild(glow);
        var gx = gsap.quickTo(glow, 'x', { duration: 0.5, ease: 'power3' });
        var gy = gsap.quickTo(glow, 'y', { duration: 0.5, ease: 'power3' });
        window.addEventListener('mousemove', function (e) {
          glow.style.opacity = '1';
          gx(e.clientX - 170); gy(e.clientY - 170);
        }, { passive: true });
      } catch (_) {}
    }

    // ---- Finder quiz transition hook (finder.html calls this if present) ----
    window.premiumQuizTo = function (el, dir) {
      if (!el) return;
      gsap.fromTo(el, { x: (dir || 1) * 28, opacity: 0 }, { x: 0, opacity: 1, duration: 0.28, ease: 'power3.out', clearProps: 'transform,opacity' });
    };

    // ---- Tracking sprout: grow once to the real stage (CSS holds truth) ----
    window.premiumSprout = function (svg) {
      if (!svg) return;
      try {
        var stem = svg.querySelector('.stem');
        var leaves = svg.querySelectorAll('.leaf');
        var flower = svg.querySelector('.flower');
        var tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
        if (stem) tl.fromTo(stem, { scaleY: 0 }, { scaleY: 1, duration: 0.5, clearProps: 'transform' }, 0);
        if (leaves.length) tl.fromTo(leaves, { opacity: 0 }, { opacity: 1, duration: 0.3, stagger: 0.12, clearProps: 'opacity' }, 0.3);
        if (flower) tl.fromTo(flower, { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, clearProps: 'transform,opacity' }, 0.55);
      } catch (_) {}
    };
  });
})();
