/* L'Entre Noues · la cave (onglets), les photos en grand */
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
      /* On ne fait glisser que la rangée d'onglets, jamais la page */
      onglets.scrollTo({ left: b.offsetLeft - onglets.offsetLeft - (onglets.clientWidth - b.offsetWidth) / 2, behavior: calme ? 'auto' : 'smooth' });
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
    let tour = 0;
    const vignetteDe = i => $('img', vignettes[i]);
    const prete = url => { const im = new Image(); im.src = url; return im.decode ? im.decode().catch(() => {}) : Promise.resolve(); };
    const poser = i => {
      n = (i + vignettes.length) % vignettes.length;
      const v = vignettes[n], nom = $('span', v).textContent;
      img.src = v.dataset.grand; img.alt = nom; leg.textContent = nom;
      compte.textContent = `${n + 1} / ${vignettes.length}`;
      prete(vignettes[(n + 1) % vignettes.length].dataset.grand); // la suivante est déjà là quand on la demande
    };
    /* D'une photo à l'autre : fondu court, sans écran vide pendant le chargement */
    const afficher = async i => {
      const moi = ++tour, k = n = (i + vignettes.length) % vignettes.length;
      img.classList.add('part');
      await Promise.all([prete(vignettes[k].dataset.grand), new Promise(r => setTimeout(r, calme ? 0 : 140))]);
      if (moi !== tour) return;
      poser(k);
      img.classList.remove('part');
    };
    /* La vignette grandit jusqu'à la photo, et inversement (là où le navigateur sait le faire) */
    const glisser = (avant, apres, action) => {
      if (calme || !document.startViewTransition) return action();
      if (avant) avant.style.viewTransitionName = 'photo-plat';
      const t = document.startViewTransition(() => { if (avant) avant.style.viewTransitionName = ''; action(); if (apres) apres.style.viewTransitionName = 'photo-plat'; });
      t.finished.finally(() => { if (apres) apres.style.viewTransitionName = ''; });
    };
    const aLEcran = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
    const fermer = () => { const v = vignetteDe(n); glisser(img, aLEcran(v) ? v : null, () => vis.close()); };
    vignettes.forEach((v, i) => v.addEventListener('click', async () => {
      retour = v;
      await Promise.race([prete(v.dataset.grand), new Promise(r => setTimeout(r, 350))]);
      if (vis.open) return;
      glisser(vignetteDe(i), img, () => { tour++; img.classList.remove('part'); poser(i); vis.showModal(); document.body.classList.add('verrou'); });
    }));
    $('[data-vis-prec]', vis).addEventListener('click', () => afficher(n - 1));
    $('[data-vis-suiv]', vis).addEventListener('click', () => afficher(n + 1));
    $('[data-vis-fermer]', vis).addEventListener('click', fermer);
    vis.addEventListener('cancel', e => { e.preventDefault(); fermer(); });
    vis.addEventListener('click', e => { if (e.target === vis || e.target.tagName === 'FIGURE') fermer(); });
    vis.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') afficher(n + 1);
      if (e.key === 'ArrowLeft') afficher(n - 1);
    });
    vis.addEventListener('close', () => { document.body.classList.remove('verrou'); if (retour) retour.focus({ preventScroll: true }); });
    /* Glisser du doigt : la photo suit, puis passe à la suivante */
    let x0 = null;
    vis.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; img.style.transition = 'none'; }, { passive: true });
    vis.addEventListener('touchmove', e => { if (x0 !== null && !calme) img.style.transform = `translateX(${(e.touches[0].clientX - x0) * .6}px)`; }, { passive: true });
    const lacher = e => {
      img.style.transition = ''; img.style.transform = '';
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) afficher(n + (dx < 0 ? 1 : -1));
    };
    vis.addEventListener('touchend', lacher);
    vis.addEventListener('touchcancel', () => { x0 = null; img.style.transition = ''; img.style.transform = ''; });
  }

  /* ---------- Largeur de la barre de défilement (ordinateur) : gardée quand une fenêtre bloque la page ---------- */
  const barre = () => { if (!document.body.classList.contains('verrou')) document.documentElement.style.setProperty('--barre', `${Math.max(0, innerWidth - document.documentElement.clientWidth)}px`); };
  barre(); window.addEventListener('resize', barre, { passive: true });

  /* ---------- Rangées qui défilent (rayons, onglets) : le bord s'estompe tant qu'il reste des choses à voir ---------- */
  $$('[data-filtres], [data-onglets]').forEach(r => {
    const maj = () => {
      const reste = r.scrollWidth - r.clientWidth;
      r.classList.toggle('suite-droite', reste > 4 && r.scrollLeft < reste - 4);
      r.classList.toggle('suite-gauche', reste > 4 && r.scrollLeft > 4);
    };
    r.addEventListener('scroll', maj, { passive: true });
    window.addEventListener('resize', maj, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(maj).observe(r);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(maj);
    maj();
  });

})();
