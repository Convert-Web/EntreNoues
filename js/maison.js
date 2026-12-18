/* L'Entre Noues · la cave (onglets), les photos en grand, les apparitions douces */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- La cave : onglets ---------- */
  const onglets = $('[data-onglets]');
  if (onglets) {
    const boutons = $$('[role="tab"]', onglets);
    const montrer = (b, focus) => {
      boutons.forEach(x => {
        const actif = x === b;
        x.setAttribute('aria-selected', actif ? 'true' : 'false');
        x.tabIndex = actif ? 0 : -1;
        document.getElementById(x.getAttribute('aria-controls')).hidden = !actif;
      });
      if (focus) b.focus();
      b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: calme ? 'auto' : 'smooth' });
    };
    boutons.forEach((b, i) => {
      b.addEventListener('click', () => montrer(b));
      b.addEventListener('keydown', e => {
        let j = null;
        if (e.key === 'ArrowRight') j = (i + 1) % boutons.length;
        if (e.key === 'ArrowLeft') j = (i - 1 + boutons.length) % boutons.length;
        if (e.key === 'Home') j = 0;
        if (e.key === 'End') j = boutons.length - 1;
        if (j !== null) { e.preventDefault(); montrer(boutons[j], true); }
      });
    });
  }

  /* ---------- Photos des plats en grand ---------- */
  const vis = $('#visionneuse');
  const vignettes = $$('[data-grand]');
  if (vis && vignettes.length && typeof vis.showModal === 'function') {
    const img = $('[data-vis-img]', vis), leg = $('[data-vis-legende]', vis), compte = $('[data-vis-compte]', vis);
    let n = 0, retour = null;
    const afficher = i => {
      n = (i + vignettes.length) % vignettes.length;
      const v = vignettes[n], nom = $('span', v).textContent;
      img.src = v.dataset.grand; img.alt = nom; leg.textContent = nom;
      compte.textContent = `${n + 1} / ${vignettes.length}`;
      const suivante = new Image(); suivante.src = vignettes[(n + 1) % vignettes.length].dataset.grand;
    };
    vignettes.forEach((v, i) => v.addEventListener('click', () => { retour = v; afficher(i); vis.showModal(); }));
    $('[data-vis-prec]', vis).addEventListener('click', () => afficher(n - 1));
    $('[data-vis-suiv]', vis).addEventListener('click', () => afficher(n + 1));
    $('[data-vis-fermer]', vis).addEventListener('click', () => vis.close());
    vis.addEventListener('click', e => { if (e.target === vis || e.target.tagName === 'FIGURE') vis.close(); });
    vis.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') afficher(n + 1);
      if (e.key === 'ArrowLeft') afficher(n - 1);
    });
    vis.addEventListener('close', () => { if (retour) retour.focus(); });
    let x0 = null;
    vis.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    vis.addEventListener('touchend', e => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) afficher(n + (dx < 0 ? 1 : -1));
    });
  }

  /* ---------- Apparitions douces ---------- */
  if (!calme && 'IntersectionObserver' in window) {
    const cibles = $$('.titre, .cave-carte, .offre, .receptions-plus > *, .reveillon, .programme-liste li, .avis-liste blockquote, .maison-photo, .maison-chef, .ardoise-tableau');
    document.documentElement.classList.add('js-apparition');
    const obs = new IntersectionObserver(entrees => {
      entrees.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vu'); obs.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    cibles.forEach(el => {
      // ce qui est déjà à l'écran au chargement reste visible tout de suite
      if (el.getBoundingClientRect().top < window.innerHeight) return;
      el.classList.add('apparait'); obs.observe(el);
    });
  }
})();
