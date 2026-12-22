/* L'Entre Noues · la pendule de la salle, la grande horloge, la cave (onglets), le menu, les photos en grand */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- La pendule de la salle, à l'heure de Paris ---------- */
  const pendule = $('[data-pendule]');
  if (pendule) {
    const mettreALHeure = () => {
      const [h, m] = new Date().toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).split(':').map(Number);
      pendule.style.setProperty('--h', `${(h % 12) * 30 + m / 2}deg`);
      pendule.style.setProperty('--m', `${m * 6}deg`);
      pendule.removeAttribute('hidden');
    };
    mettreALHeure();
    setInterval(mettreALHeure, 10000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) mettreALHeure(); });
  }

  /* ---------- Une journée chez nous : la grande horloge suit le moment qu'on lit (ordinateur) ---------- */
  const grande = $('.horloge-grande'), moments = $$('[data-moment]');
  if (grande && moments.length) {
    let avant = 9 * 60;
    const regler = el => {
      const [h, m] = el.dataset.moment.split(':').map(Number), t = h * 60 + m;
      if (t === avant) return;
      avant = t;
      grande.style.setProperty('--h', `${t / 2}deg`);
      grande.style.setProperty('--m', `${t * 6 - 9 * 360}deg`);
    };
    let attente = 0;
    const suivre = () => {
      attente = 0;
      const milieu = innerHeight * .55;
      const el = moments.filter(x => x.getBoundingClientRect().top < milieu).pop() || moments[0];
      regler(el);
    };
    addEventListener('scroll', () => { if (!attente) attente = requestAnimationFrame(suivre); }, { passive: true });
    suivre();
  }

  /* ---------- Menu du téléphone ---------- */
  /* ---------- La carte sur téléphone : les noms des rayons restent en haut une fois les images passées ---------- */
  const barre = $('[data-filtres]'), listeCarte = $('[data-carte]');
  if (barre && listeCarte) {
    const majBarre = () => {
      const l = listeCarte.getBoundingClientRect(), haut = barre.getBoundingClientRect().top;
      barre.classList.toggle('visible', l.top < haut + 20 && l.bottom > haut + 120);
    };
    window.addEventListener('scroll', majBarre, { passive: true });
    window.addEventListener('resize', majBarre);
    majBarre();
  }

  const menu = $('#menu');
  if (menu && typeof menu.showModal === 'function') {
    document.addEventListener('click', e => {
      if (e.target.closest('[data-ouvrir-menu]')) { menu.showModal(); document.body.classList.add('verrou'); }
      if (e.target.closest('[data-fermer-menu]') || e.target.closest('#menu a')) menu.close();
    });
    menu.addEventListener('close', () => document.body.classList.remove('verrou'));
  }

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

})();
