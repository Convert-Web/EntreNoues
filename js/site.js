/* =====================================================================
   L'ENTRE NOUES · Moteur du site
   Carte façon menu de bistrot, fiche plat (cuisson, garniture, sauce),
   panier, commande à emporter par WhatsApp ou par téléphone, horaires. Aucune dépendance, aucun cookie : le panier reste dans le
   navigateur.
   ===================================================================== */
(function () {
  'use strict';

  const T = window.RESTO;
  const F = T.formule || { seul: 'Seul', seulDetail: 'Le plat uniquement', menu: 'En menu', menuDetail: 'frites + boisson', court: 'en menu' };
  const CHOIX = T.choix || {};
  const R = T.reglages;
  const apercu = !!R.apercu && !/[?&]essai\b/.test(location.search);
  const parWhatsApp = !!R.whatsapp;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const parId = Object.fromEntries(T.produits.map(p => [p.id, p]));
  const catParId = Object.fromEntries(T.categories.map(c => [c.id, c]));
  const CLE_PANIER = 'entrenoues.panier.v1';
  const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  const mouvementReduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Utilitaires ---------- */
  const fmt = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
  const euros = n => fmt.format(n);
  const arrondi = n => Math.round(n * 100) / 100;
  const prixDe = (p, formule) => arrondi(((formule === 'menu' ? p.menu : p.prix) || 0) / (R.diviseurPrix || 1));
  const echap = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* Recherche : sans accents, « œ » lu « oe », apostrophes et traits d'union ignorés */
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[’'‘`´-]/g, ' ').replace(/\s+/g, ' ').trim();
  const icone = (id, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const lire = (cle, defaut) => { try { const v = localStorage.getItem(cle); return v ? JSON.parse(v) : defaut; } catch (e) { return defaut; } };
  const suivre = nom => { if (window.mesure) window.mesure(nom); };
  const ecrire = (cle, v) => { try { localStorage.setItem(cle, JSON.stringify(v)); } catch (e) { /* navigation privée */ } };

  /* Vraies photos du restaurant : assets/img/photos/<nom>-340.webp et -510.webp (carrées).
     Un plat sans photo affiche le dessin du logo. */
  const detourPlat = p => (p && p.photo) || '';
  function detour(cle, { alt = '', lazy = true, cls = '', sizes = '120px' } = {}) {
    if (!cle) return `<img class="${cls} sans-photo" src="assets/img/logo-sombre.svg" width="344" height="270" alt=""${lazy ? ' loading="lazy" decoding="async"' : ''}>`;
    const base = `assets/img/photos/${cle}`;
    return `<img class="${cls}" src="${base}-340.webp" srcset="${base}-340.webp 340w, ${base}-510.webp 510w" sizes="${sizes}" width="340" height="340" alt="${echap(alt)}"${lazy ? ' loading="lazy" decoding="async"' : ''}>`;
  }

  const BADGES = { maison: ['badge-maison', 'Le choix du chef'], vege: ['badge-vege', 'Végétarien'] };
  const badges = p => (p.tags || []).map(t => BADGES[t] ? `<span class="badge ${BADGES[t][0]}">${BADGES[t][1]}</span>` : '').join('');

  /* ---------- Horaires (heure de Paris) ---------- */
  const horlogeParis = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  function maintenantParis() {
    const p = Object.fromEntries(horlogeParis.formatToParts(new Date()).map(x => [x.type, Number(x.value)]));
    const date = new Date(Date.UTC(p.year, p.month - 1, p.day)); // le jour de Paris, à minuit
    return { date, jour: date.getUTCDay(), minutes: p.hour * 60 + p.minute };
  }
  const plusJours = (date, n) => new Date(date.getTime() + n * 86400000);
  const cleJour = date => date.toISOString().slice(0, 10);

  /* Jours fériés : le restaurant n'ouvre que sur réservation (réglage feriesSurReservation).
     Pâques, Ascension et Pentecôte se calculent, les autres dates sont fixes. */
  function paques(an) {
    const a = an % 19, b = Math.floor(an / 100), c = an % 100, d = Math.floor(b / 4), e = b % 4;
    const g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const n = h + l - 7 * m + 114;
    return new Date(Date.UTC(an, Math.floor(n / 31) - 1, (n % 31) + 1));
  }
  function estFerie(date) {
    if (!R.feriesSurReservation) return false;
    const jour = cleJour(date);
    if (['01-01', '05-01', '05-08', '07-14', '08-15', '11-01', '11-11', '12-25'].includes(jour.slice(5))) return true;
    const p = paques(date.getUTCFullYear());
    return [1, 39, 50].some(n => cleJour(plusJours(p, n)) === jour); // lundi de Pâques, Ascension, lundi de Pentecôte
  }
  const enMinutes = hhmm => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  const enHeure = min => { if (min === 1440) return 'minuit'; const h = Math.floor(min / 60) % 24, m = min % 60; return `${h}h${String(m).padStart(2, '0')}`; };
  const creneaux = (jour, h = R.horaires) => (h[jour] || []).map(([a, b]) => [enMinutes(a), enMinutes(b)]);
  const creneauxR = jour => creneaux(jour, R.horairesRetrait || R.horaires);

  function statut() {
    const { date, jour, minutes } = maintenantParis();
    if (estFerie(date)) return { ouvert: false, ferie: true };
    for (const [a, b] of creneaux(jour)) if (minutes >= a && minutes < b) return { ouvert: true, fermeA: b };
    for (let i = 0; i < 12; i++) {
      const j = (jour + i) % 7;
      if (estFerie(plusJours(date, i))) continue;
      for (const [a] of creneaux(j)) if (i > 0 || a > minutes) return { ouvert: false, jourOffset: i, jour: j, ouvreA: a };
    }
    return { ouvert: false };
  }
  /* Les mots en « statut-long » disparaissent sur téléphone, pour ne pas passer sur le nom du restaurant */
  function texteStatut(s) {
    const long = t => `<span class="statut-long">${t}</span>`;
    const heure = min => enHeure(min).replace(/h00$/, 'h');
    if (s.ouvert) return `Ouvert · jusqu’à ${heure(s.fermeA)}`;
    if (s.ferie) return `${long('Jour férié · sur réservation')}<span class="statut-court">Sur réservation</span>`;
    if (s.ouvreA == null) return 'Fermé';
    if (s.jourOffset === 0) return `${long('Fermé · ouvre')}<span class="statut-court">Ouvre</span> à ${heure(s.ouvreA)}`;
    const quand = s.jourOffset === 1 ? 'demain' : JOURS[s.jour].toLowerCase();
    return `Fermé · ${long('ouvre ')}${quand} ${long('à ')}${heure(s.ouvreA)}`;
  }
  function majStatut() {
    const s = statut();
    $$('[data-statut]').forEach(el => { el.innerHTML = `<span>${texteStatut(s)}</span><span class="sr"> : voir les horaires</span>`; el.classList.toggle('ouvert', s.ouvert); el.classList.toggle('ferme', !s.ouvert); });
    const delai = R.delaiPreparation || 20;
    $$('[data-delai]').forEach(el => { el.textContent = s.ouvert && statutPermetImmediat(s, delai) ? `Prêt en ~${delai} min` : 'Précommande'; });
    return s;
  }

  const statutPermetImmediat = (s, delai) => s.ouvert && maintenantParis().minutes + delai <= s.fermeA;

  /* Créneaux de retrait proposés */
  function creneauxRetrait() {
    const { date, jour, minutes } = maintenantParis();
    const pas = 15, delai = R.delaiPreparation || 20;
    const liste = [];
    const ajouterJour = (offset, j, depuis) => {
      if (estFerie(plusJours(date, offset))) return;
      for (const [a, b] of creneauxR(j)) {
        let t = Math.max(a, depuis + delai);
        t = Math.ceil(t / pas) * pas;
        for (; t <= b; t += pas) {
          const prefixe = offset === 0 ? '' : offset === 1 ? 'Demain ' : JOURS[j] + (offset >= 7 ? ' prochain ' : ' ');
          liste.push(prefixe + enHeure(t));
        }
      }
    };
    // Retrait « dès que possible » seulement pendant un service, si c'est prêt avant la fin
    const sr = !estFerie(date) && creneauxR(jour).find(([a, b]) => minutes >= a - delai && minutes + delai <= b);
    const immediat = !!sr && minutes >= sr[0];
    if (immediat) liste.push(`Dès que possible (vers ${enHeure(Math.ceil((minutes + delai) / 5) * 5)})`);
    for (let i = 0; i < 12 && liste.length < 40; i++) ajouterJour(i, (jour + i) % 7, i === 0 ? minutes : -1000);
    const resultat = liste.slice(0, 40);
    resultat.differe = !immediat;
    resultat.serviceEnCours = !!sr;
    resultat.debutService = sr && minutes < sr[0] ? enHeure(sr[0]) : '';
    return resultat;
  }

  /* ---------- Diaporama du haut ---------- */
  function prixBadge(n) {
    const [e, c] = euros(n).replace(/\s?€/, '').split(',');
    return `${e}<sup>,${c} €</sup>`;
  }
  /* Titre avec la fin mise en valeur en jaune (champ « accent », sinon le dernier mot) */
  function titreDiapo(d) {
    const accent = d.accent && d.titre.endsWith(d.accent) ? d.accent : d.titre.split(' ').pop();
    const debut = d.titre.slice(0, d.titre.length - accent.length).trim();
    return `${debut ? echap(debut) + ' ' : ''}<span class="accent">${echap(accent)}</span>`;
  }
  /* Grand bandeau rouge : la barre jaune du point actif sert de minuteur (fin de l'animation = plat suivant) */
  function rendreDiapos() {
    if (!$('[data-diapos]') || !T.diaporama) return;
    const diapos = T.diaporama.filter(d => parId[d.id]);
    $('[data-diapos]').innerHTML = diapos.map((d, i) => {
      const p = parId[d.id];
      return `<div class="diapo${i === 0 ? ' active' : ''}" id="diapo-${i}" role="tabpanel" aria-roledescription="diapositive" aria-label="${i + 1} sur ${diapos.length}"${i ? ' aria-hidden="true"' : ''}>
        <div class="diapo-texte">
          <span class="diapo-sur">${icone('etincelle')}${echap(d.surtitre)}</span>
          <h2>${titreDiapo(d)}</h2>
          <p>${echap(d.texte)}</p>
          <button class="btn btn-faim btn-hero" type="button" data-plat="${p.id}" data-formule="${d.formule}"${i ? ' tabindex="-1"' : ''}>Commander${icone('droite')}</button>
        </div>
        <div class="diapo-visuel">
          <span class="soleil" aria-hidden="true"></span>
          ${detour(detourPlat(p), { alt: p.nom, lazy: i > 0, sizes: '(min-width: 768px) 560px, 300px' })}
          <div class="badge-prix"><small>${d.formule === 'menu' ? 'Le menu' : 'Seulement'}</small><strong>${prixBadge(prixDe(p, d.formule))}</strong></div>
          <svg class="etincelle e1" aria-hidden="true"><use href="#i-etincelle"/></svg>
          <svg class="etincelle e2" aria-hidden="true"><use href="#i-etincelle"/></svg>
          <svg class="etincelle e3" aria-hidden="true"><use href="#i-etincelle"/></svg>
        </div>
      </div>`;
    }).join('');
    $('[data-points]').innerHTML = diapos.map((d, i) =>
      `<button type="button" role="tab" aria-controls="diapo-${i}" aria-selected="${i === 0}" aria-label="${echap(d.titre)}" data-point="${i}"></button>`).join('');

    const hero = $('.hero');
    const btnPause = $('[data-pause]');
    let courant = 0;
    let pauseVoulue = mouvementReduit; // choix du visiteur (ou réglage « réduire les animations »)
    let survol = false, focusClavier = false;
    const majLecture = () => {
      hero.classList.toggle('en-pause', pauseVoulue || survol || focusClavier);
      btnPause.setAttribute('aria-label', pauseVoulue ? 'Reprendre le défilement' : 'Mettre en pause le défilement');
      btnPause.innerHTML = icone(pauseVoulue ? 'lecture' : 'pause');
    };
    const aller = i => {
      courant = (i + diapos.length) % diapos.length;
      $$('.diapo').forEach((el, k) => {
        const actif = k === courant;
        el.classList.toggle('active', actif);
        el.setAttribute('aria-hidden', String(!actif));
        $$('button', el).forEach(b => { b.tabIndex = actif ? 0 : -1; });
      });
      $$('[data-point]').forEach((b, k) => b.setAttribute('aria-selected', String(k === courant)));
    };
    if (diapos.length < 2) { $('.hero-commandes').hidden = true; return; }
    if (mouvementReduit) btnPause.hidden = true;
    $('[data-points]').addEventListener('animationend', e => { if (e.animationName === 'minuteur') aller(courant + 1); });
    $('[data-points]').addEventListener('click', e => { const b = e.target.closest('[data-point]'); if (b) aller(Number(b.dataset.point)); });
    btnPause.addEventListener('click', () => { pauseVoulue = !pauseVoulue; majLecture(); });
    hero.addEventListener('mouseenter', () => { survol = true; majLecture(); });
    hero.addEventListener('mouseleave', () => { survol = false; majLecture(); });
    hero.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) { focusClavier = true; majLecture(); } });
    hero.addEventListener('focusout', e => { if (!hero.contains(e.relatedTarget)) { focusClavier = false; majLecture(); } });
    // glisser du doigt
    let x0 = null;
    hero.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener('touchend', e => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) aller(courant + (dx < 0 ? 1 : -1));
    });
    majLecture();
  }


  /* ---------- Rayons, filtres et grille de plats ---------- */
  const PAR_PAGE = 40;
  let filtre = 'tout', limite = PAR_PAGE, recherche = '';
  let favoris = new Set(lire('entrenoues.favoris.v1', []).filter(id => parId[id]));

  function rendreRayons() {
    if (!$('[data-rayons]')) return;
    $('[data-rayons]').innerHTML = T.categories.map(c =>
      `<button class="rayon" type="button" role="tab" data-rayon="${c.id}" aria-selected="false">${detour(c.photo, { alt: '', sizes: '(min-width: 768px) 74px, 60px' })}<span>${c.nom}</span></button>`).join('');
    $$('[data-defiler]').forEach(b => b.addEventListener('click', () => {
      const l = $('[data-rayons]'); l.scrollBy({ left: Number(b.dataset.defiler) * l.clientWidth * .7, behavior: 'smooth' });
    }));
  }

  function rendreFiltres() {
    const pilules = T.categories.map(c => [c.id, c.nom]);
    $('[data-filtres]').innerHTML = pilules.map(([id, nom]) =>
      `<button class="filtre" type="button" role="tab" data-filtre="${id}" aria-selected="${enSections() ? id === rayonActif : id === filtre && !recherche}">${nom}</button>`).join('');
  }

  // Vue « Tout » : un plat de chaque rayon à tour de rôle, pour une grille variée
  const melange = (() => {
    const files = T.categories.map(c => T.produits.filter(p => p.cat === c.id));
    const out = [];
    for (let i = 0; out.length < T.produits.length; i++) files.forEach(f => { if (f[i]) out.push(f[i]); });
    return out;
  })();

  // Plat sans option à choisir : il part directement au panier
  const ajoutDirect = p => !p.menu && !(p.choix && p.choix.length) && !p.base;
  /* Choix d'une fiche : liste (un ou plusieurs choix), suppléments payants, champ libre */
  const nomChoix = v => (typeof v === 'string' ? v : v.nom);
  const prixUnite = (g, nom) => {
    const it = (g.liste || []).find(v => nomChoix(v) === nom);
    return (it && typeof it === 'object' && it.prix) || g.prix || 0;
  };
  const prixChoix = (p, choix) => arrondi(Object.entries(choix || {}).reduce((t, [id, vals]) => {
    const g = CHOIX[id];
    return g && g.texte == null ? t + vals.slice(g.offertes || 0).reduce((s, v) => s + prixUnite(g, v), 0) : t;
  }, 0));
  const minuscule = t => t.charAt(0).toLowerCase() + t.slice(1);
  function blocChoix(id) {
    const g = CHOIX[id];
    if (!g) return '';
    const n = g.nombre || 1;
    if (g.texte != null) {
      return `<div class="champ"><label for="ch-${id}">${echap(g.titre)} <small>(${g.facultatif ? 'facultatif' : 'obligatoire'})</small></label><input class="saisie" id="ch-${id}" name="ch-${id}" placeholder="${echap(g.texte)}" maxlength="60" autocomplete="off"${g.facultatif ? '' : ` required aria-describedby="err-${id}"`}>${g.facultatif ? '' : `<p class="erreur" id="err-${id}" hidden>Indiquez ${echap(minuscule(g.titre))}.</p>`}</div>`;
    }
    const multiple = g.facultatif || n > 1;
    const max = g.facultatif ? (g.max || g.liste.length) : n;
    const enPlus = g.prix ? ` +\u00a0${euros(g.prix)}` : '';
    let aide = n > 1 ? `${n} au choix` : 'obligatoire';
    if (g.facultatif && g.offertes) {
      const comprises = g.offertes === 1 ? 'la 1re est comprise' : `les ${g.offertes} premières sont comprises`;
      const suite = max - g.offertes === 1 ? `la ${g.offertes + 1}e` : 'les suivantes';
      aide = `${max} maximum · ${comprises}, ${suite}\u00a0:${enPlus}`;
    } else if (g.facultatif) {
      aide = g.prix ? `facultatif ·${enPlus}${max > 1 ? ' l’unité' : ''}` : 'facultatif';
    }
    return `<fieldset class="champ" data-groupe="${id}" data-nombre="${g.facultatif ? 0 : n}" data-max="${max}">
          <legend>${echap(g.titre)} <small>(${aide})</small></legend>
          <div class="pastilles-choix">${g.liste.map(v => {
            const nom = nomChoix(v), px = typeof v === 'object' ? v.prix : 0;
            return `<label class="option"><input type="${multiple ? 'checkbox' : 'radio'}" name="ch-${id}" value="${echap(nom)}"><span>${echap(nom)}${px ? ` <small class="prix">+ ${euros(px)}</small>` : ''}</span></label>`;
          }).join('')}${g.autre ? `<label class="option"><input type="${multiple ? 'checkbox' : 'radio'}" name="ch-${id}" value="Autre"><span>Autre</span></label>` : ''}</div>
          ${g.autre ? `<input class="saisie saisie-autre" name="ch-${id}-autre" aria-label="${echap(g.titre)} : laquelle ?" placeholder="${echap(g.autre)}" maxlength="40" autocomplete="off" hidden>` : ''}
          ${g.facultatif ? '' : `<p class="erreur" id="err-${id}" hidden>${n > 1 ? `Choisissez ${n} ${echap((g.etiquette || 'choix').toLowerCase())}.` : `Choisissez ${echap(minuscule(g.titre))}.`}</p>`}
        </fieldset>`;
  }

  function cartePlat(p) {
    const tag = (p.tags || [])[0];
    return `<article class="plat${p.surPlace ? ' plat-sur-place' : ''}${p.photo ? ' avec-photo' : ''}" data-plat-ligne="${p.id}" data-cat="${p.cat}">
      ${p.photo ? `<button class="plat-image" type="button" data-plat="${p.id}" tabindex="-1" aria-hidden="true">${detour(p.photo, { alt: p.nom, sizes: '88px' })}</button>` : ''}
      <div class="plat-texte">
        <h4 class="plat-nom">${p.surPlace ? `<span>${echap(p.nom)}</span>` : `<button type="button" ${ajoutDirect(p) ? `data-ajout-direct="${p.id}"` : `data-plat="${p.id}"`}>${echap(p.nom)}</button>`}<span class="points" aria-hidden="true"></span><span class="prix">${euros(prixDe(p))}</span></h4>
        ${p.desc ? `<p class="plat-desc">${echap(p.desc)}</p>` : ''}
        ${tag && BADGES[tag] ? `<p class="plat-tag">${BADGES[tag][1]}</p>` : ''}
      </div>
      ${p.surPlace ? '<span class="plat-surplace">Sur place seulement</span>'
        : `<button class="btn-ajouter" type="button" ${ajoutDirect(p) ? `data-ajout-direct="${p.id}"` : `data-plat="${p.id}"`} aria-label="Ajouter au panier : ${echap(p.nom)}">${icone('plus')}<span>Ajouter</span></button>`}
    </article>`;
  }

  function platsVisibles() {
    if (recherche) {
      const mots = recherche.split(' ').map(m => (m.length > 3 ? m.replace(/[sx]$/, '') : m));
      return T.produits.filter(p => { const texte = norm(p.nom + ' ' + p.desc + ' ' + catParId[p.cat].nom); return mots.every(m => texte.includes(m)); });
    }
    if (filtre === 'favoris') return T.produits.filter(p => favoris.has(p.id));
    if (filtre === 'tout') return melange;
    return T.produits.filter(p => p.cat === filtre);
  }

  /* Sans recherche ni favoris : toute la carte, rayon par rayon, chaque rayon avec son titre */
  let rayonActif = T.categories[0].id;
  const enSections = () => filtre === 'tout' && !recherche;
  function rendreCarte() {
    const plus = $('[data-voir-plus]');
    if (enSections()) {
      $('[data-carte]').innerHTML = T.categories.map(c => {
        const plats = T.produits.filter(p => p.cat === c.id);
        return plats.length ? `<div class="rayon-bloc"><h3 class="rayon-titre" id="rayon-${c.id}" data-section="${c.id}">${echap(c.nom)}</h3>${c.accroche ? `<p class="rayon-accroche">${echap(c.accroche)}</p>` : ''}<div class="rayon-plats">${plats.map(cartePlat).join('')}</div></div>` : '';
      }).join('');
      $('[data-vide]').hidden = true;
      plus.hidden = true;
    } else {
      const liste = platsVisibles();
      $('[data-carte]').innerHTML = `<div class="rayon-bloc"><div class="rayon-plats">${liste.slice(0, limite).map(cartePlat).join('')}</div></div>`;
      $('[data-vide]').hidden = liste.length > 0;
      plus.hidden = liste.length <= limite;
      plus.textContent = `Voir plus (${liste.length - Math.min(limite, liste.length)})`;
    }
    rendreFiltres();
    majRayonActif(true);
  }

  /* Le bouton du rayon qu'on est en train de regarder s'allume tout seul pendant qu'on fait défiler la carte */
  function majRayonActif(force) {
    if (enSections()) {
      const limiteHaut = ($('.filtres').getBoundingClientRect().bottom || 0) + 40;
      let actif = T.categories[0].id;
      /* Le dernier titre passé sous la barre. Sur ordinateur la carte est sur deux colonnes : on suit celle de gauche. */
      const titres = $$('[data-section]').map(h => ({ id: h.dataset.section, r: h.getBoundingClientRect() }));
      const gauche = Math.min(...titres.map(t => t.r.left));
      titres.forEach(t => { if (t.r.left < gauche + 20 && t.r.top <= limiteHaut) actif = t.id; });
      if (rayonVise) actif = rayonVise;
      if (actif === rayonActif && !force) return;
      rayonActif = actif;
    }
    const choisi = enSections() ? rayonActif : (recherche ? '' : filtre);
    $$('[data-filtre]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.filtre === choisi)));
    $$('[data-rayon]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.rayon === choisi)));
    const pilule = $(`[data-filtre="${choisi}"]`), rail = $('[data-filtres]');
    if (pilule && rail.scrollWidth > rail.clientWidth) rail.scrollTo({ left: pilule.offsetLeft - rail.clientWidth / 2 + pilule.clientWidth / 2, behavior: mouvementReduit ? 'auto' : 'smooth' });
  }
  let rafRayon = 0, rayonVise = '';
  window.addEventListener('scroll', () => { if (!rafRayon) rafRayon = requestAnimationFrame(() => { rafRayon = 0; majRayonActif(); }); }, { passive: true });
  ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(t => window.addEventListener(t, () => { rayonVise = ''; }, { passive: true, capture: true }));

  function choisirFiltre(id, defiler = true) {
    if (id !== 'favoris' && id !== 'tout' && !catParId[id]) return;
    const avant = enSections();
    recherche = ''; limite = PAR_PAGE;
    $('[data-recherche]').value = '';
    if (catParId[id]) {
      /* Un rayon : on descend jusqu'à son titre dans la carte */
      filtre = 'tout';
      if (!avant) rendreCarte();
      rayonActif = rayonVise = id;
      majRayonActif(true);
      const titre = document.getElementById('rayon-' + id);
      if (titre) titre.scrollIntoView({ behavior: mouvementReduit ? 'auto' : 'smooth', block: 'start' });
      return;
    }
    filtre = id;
    rendreCarte();
    if (defiler) $('#carte').scrollIntoView({ behavior: mouvementReduit ? 'auto' : 'smooth', block: 'start' });
  }

  function brancherCarte() {
    const champ = $('[data-recherche]');
    let minuteur;
    champ.addEventListener('input', () => {
      clearTimeout(minuteur);
      minuteur = setTimeout(() => {
        recherche = norm(champ.value); limite = PAR_PAGE; rendreCarte();
        const n = recherche ? platsVisibles().length : 0;
        $('[data-compte-plats]').textContent = !recherche ? '' : n ? `${n} plat${n > 1 ? 's' : ''} trouvé${n > 1 ? 's' : ''}` : 'Aucun plat trouvé';
        /* La liste raccourcit : on remonte au premier résultat, sinon l'écran se retrouve dans la section suivante */
        const barre = $('.carte-outils');
        const ecart = $('.menu-papier').getBoundingClientRect().top - (parseFloat(getComputedStyle(barre).top) || 0) - barre.offsetHeight;
        if (recherche && ecart < 0) window.scrollBy({ top: ecart, behavior: 'instant' });
      }, 120);
    });
    $('[data-voir-plus]').addEventListener('click', () => { limite += PAR_PAGE; rendreCarte(); });
    $('[data-filtres]').addEventListener('click', e => { const f = e.target.closest('[data-filtre]'); if (f) choisirFiltre(f.dataset.filtre, false); });
    $('[data-carte]').addEventListener('click', e => {
      const c = e.target.closest('[data-favori]');
      if (c) {
        const id = c.dataset.favori;
        if (favoris.has(id)) favoris.delete(id); else favoris.add(id);
        ecrire('entrenoues.favoris.v1', [...favoris]);
        if (filtre === 'favoris' && !favoris.size) filtre = 'tout';
        rendreCarte();
        return toast(favoris.has(id) ? `${parId[id].nom} ajouté aux favoris` : 'Retiré des favoris');
      }
      const d = e.target.closest('[data-ajout-direct]');
      if (d) {
        const p = parId[d.dataset.ajoutDirect];
        ajouterAuPanier(p.id, { ...ligneVide });
        toast(`${p.nom} ajouté au panier`, { panier: true });
      }
    });
    if ($('[data-pied-carte]')) $('[data-pied-carte]').innerHTML = T.categories.slice(0, 7).map(c => `<li><a href="#carte" data-aller-rayon="${c.id}">${c.nom}</a></li>`).join('');
  }

  /* ---------- Avis, horaires, prix affichés ---------- */
  /* Les plats les mieux notés (au moins 4 avis), 2 par rayon au maximum, hors boissons */
  function rendrePalmares() {
    if (!$('[data-palmares]')) return;
    const parRayon = {};
    const avecAvis = T.produits.some(p => p.avis);
    const liste = avecAvis ? T.produits.filter(p => p.avis && p.avis[1] >= 4 && p.cat !== 'boissons')
      .sort((a, b) => b.avis[0] - a.avis[0] || b.avis[1] - a.avis[1])
      .filter(p => (parRayon[p.cat] = (parRayon[p.cat] || 0) + 1) <= 2)
      .slice(0, 5) : (T.incontournables || []).map(id => parId[id]).filter(Boolean).slice(0, 5);
    $('[data-palmares]').innerHTML = liste.map(p => `<li class="fav">
      <span class="fav-img">${detour(detourPlat(p), { alt: '', sizes: '64px' })}</span>
      <span class="fav-texte">
        <b>${echap(p.nom)}</b>
        <span class="fav-note">${icone('etoile')}${p.avis ? `${p.avis[0]} % recommandé · ${p.avis[1]} avis` : echap(p.desc || '')}</span>
        <span class="fav-prix prix">${euros(prixDe(p))}${p.menu ? ` · ${F.court} ${euros(prixDe(p, 'menu'))}` : ''}</span>
      </span>
      <button class="btn-ajouter" type="button" data-plat="${p.id}" aria-label="Ajouter au panier : ${echap(p.nom)}">${icone('plus')}<span>Ajouter</span></button>
    </li>`).join('');
  }

  function rendreHoraires() {
    const { date, jour: auj } = maintenantParis(), ferie = estFerie(date);
    $('[data-horaires] tbody').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(j => {
      const c = creneaux(j);
      const txt = j === auj && ferie ? 'Jour férié, sur réservation' : c.length ? c.map(([a, b]) => `<span class="plage">${enHeure(a)} – ${enHeure(b)}</span>`).join('<span class="plage-sep"> · </span>') : 'Fermé';
      return `<tr class="${j === auj ? 'aujourdhui' : ''}"><td>${JOURS[j]}${j === auj ? ' (aujourd’hui)' : ''}</td><td>${txt}</td></tr>`;
    }).join('');
    if (!$('[data-titres]')) return;
    const titres = R.titresRestaurant || [];
    $$('[data-titres]').forEach(el => { el.textContent = titres.join(', '); const bloc = el.closest('.titres'); if (bloc) bloc.hidden = !titres.length; });
  }

  function majPrixAffiches() {
    $$('[data-prix-de]').forEach(el => { const p = parId[el.dataset.prixDe]; if (p) el.textContent = euros(prixDe(p, el.dataset.formulePrix)); });
  }

  /* ---------- Fiche produit ---------- */
  const fiche = $('#fiche');
  const ficheForm = $('[data-fiche-form]');
  let ficheProduit = null;

  function ouvrirFiche(id, formule) {
    const p = parId[id]; if (!p) return;
    ficheProduit = p;
    const enMenu = !!p.menu && formule === 'menu';
    const sucre = p.cat === 'desserts' || p.cat === 'boissons' || p.cat === 'enfants';
    ficheForm.innerHTML = `
      <div class="fiche-visuel${p.photo ? '' : ' fiche-visuel-sans'}">
        ${p.photo ? detour(p.photo, { alt: p.nom, lazy: false, sizes: '(min-width: 640px) 560px, 100vw' }) : `<span class="fiche-rayon">${echap(catParId[p.cat].nom)}</span>`}
        <button class="rond" type="button" data-fermer-fiche aria-label="Fermer">${icone('fermer')}</button>
      </div>
      <div class="fiche-corps">
        <div>
          <div class="plat-badges">${badges(p)}</div>
          <h2 id="fiche-titre">${echap(p.nom)}</h2>
          ${p.desc ? `<p class="desc">${echap(p.desc)}</p>` : ''}
        </div>
        ${p.menu ? `<fieldset class="champ">
          <legend>Formule</legend>
          <div class="choix-formule">
            <label class="option"><input type="radio" name="formule" value="seul"${enMenu ? '' : ' checked'}><span><b>${F.seul}</b><small>${F.seulDetail}</small><span class="prix">${euros(prixDe(p))}</span></span></label>
            <label class="option"><input type="radio" name="formule" value="menu"${enMenu ? ' checked' : ''}><span><b>${F.menu}</b><small>+ ${euros(arrondi(prixDe(p, 'menu') - prixDe(p)))}${F.menuDetail ? ` : ${F.menuDetail}` : ''}</small><span class="prix">${euros(prixDe(p, 'menu'))}</span></span></label>
          </div>
        </fieldset>
        ${T.boissonsMenu.length ? `<fieldset class="champ" data-bloc-boisson hidden>
          <legend>Boisson du menu</legend>
          <div class="pastilles-choix">${T.boissonsMenu.map((b, i) => `<label class="option"><input type="radio" name="boisson" value="${echap(b)}"${i === 0 ? ' checked' : ''}><span>${echap(b)}</span></label>`).join('')}</div>
        </fieldset>` : ''}` : ''}
        ${(p.choix || []).map(blocChoix).join('')}
        ${p.base ? `<div class="champ"><label for="f-base">Base de la pizza <small>(obligatoire)</small></label><input class="saisie" id="f-base" name="base" placeholder="Ex. tomate ou crème fraîche" maxlength="60" required aria-describedby="err-base"><p class="erreur" id="err-base" hidden>Indiquez la base de votre pizza.</p></div>` : ''}
        <div class="champ"><label for="f-note">Une précision ? ${sucre ? '<small>(facultatif)</small>' : '<small>(allergie, sans sel…)</small>'}</label><textarea class="zone" id="f-note" name="note" maxlength="160" placeholder="${sucre ? 'Écrivez ici si besoin' : 'Ex. allergie aux fruits à coque'}"></textarea></div>
      </div>
      <div class="fiche-pied">
        <div class="quantite" role="group" aria-label="Quantité">
          <button type="button" data-qte="-1" aria-label="Retirer un">−</button>
          <output name="qte" aria-live="polite">1</output>
          <button type="button" data-qte="1" aria-label="Ajouter un">+</button>
        </div>
        <button class="btn" type="submit"><span>Ajouter</span><span class="prix" data-fiche-total></span></button>
      </div>`;
    majFiche();
    ouvrirDialog(fiche);
  }

  function lireFiche() {
    const f = ficheForm;
    const formule = (f.querySelector('input[name="formule"]:checked') || {}).value || 'seul';
    const val = n => ((f.querySelector(`[name="${n}"]`) || {}).value || '').trim();
    return {
      formule,
      boisson: formule === 'menu' ? (f.querySelector('input[name="boisson"]:checked') || {}).value || '' : '',
      base: val('base'), viandes: val('viandes'), note: val('note'),
      choix: Object.fromEntries((ficheProduit.choix || []).map(id => {
        const vals = CHOIX[id] && CHOIX[id].texte != null ? [val('ch-' + id)].filter(Boolean)
          : $$(`input[name="ch-${id}"]:checked`, f).map(c => (c.value === 'Autre' && val(`ch-${id}-autre`) ? val(`ch-${id}-autre`) : c.value));
        return [id, vals];
      }).filter(([, v]) => v.length)),
      qte: Number(f.querySelector('output[name="qte"]').textContent) || 1,
    };
  }

  function majFiche() {
    const o = lireFiche();
    const bloc = $('[data-bloc-boisson]', ficheForm);
    if (bloc) bloc.hidden = o.formule !== 'menu';
    $('[data-fiche-total]', ficheForm).textContent = euros((prixDe(ficheProduit, o.formule) + prixChoix(ficheProduit, o.choix)) * o.qte);
    /* Choix multiples : on bloque les cases au-delà du nombre permis, et on efface l'erreur dès que c'est bon */
    $$('fieldset[data-groupe]', ficheForm).forEach(fs => {
      const autre = $('.saisie-autre', fs), caseAutre = $('input[value="Autre"]', fs);
      if (autre) autre.hidden = !(caseAutre && caseAutre.checked);
      const cases = $$('input', fs), coches = cases.filter(c => c.checked).length;
      const max = Number(fs.dataset.max), voulu = Number(fs.dataset.nombre);
      if (cases[0] && cases[0].type === 'checkbox' && max > 1) cases.forEach(c => { c.disabled = !c.checked && coches >= max; });
      if (voulu && coches === voulu) marquerGroupe(fs, true);
    });
    $('[data-qte="-1"]', ficheForm).disabled = o.qte <= 1;
    $('[data-qte="1"]', ficheForm).disabled = o.qte >= 20;
  }

  ficheForm.addEventListener('change', e => {
    /* Un seul choix permis dans une liste facultative (la sauce en plus) : le nouveau remplace l'ancien */
    const fs = e.target.closest('fieldset[data-groupe]');
    if (fs && e.target.type === 'checkbox' && e.target.checked && Number(fs.dataset.max) === 1) $$('input:checked', fs).forEach(c => { if (c !== e.target) c.checked = false; });
    majFiche();
  });
  ficheForm.addEventListener('click', e => {
    const b = e.target.closest('[data-qte]');
    if (b) {
      const out = $('output[name="qte"]', ficheForm);
      out.textContent = Math.min(20, Math.max(1, Number(out.textContent) + Number(b.dataset.qte)));
      majFiche();
    }
    if (e.target.closest('[data-fermer-fiche]')) fermerDialog(fiche);
  });
  /* Affiche ou efface l'erreur d'un champ ; renvoie true si le champ est valide */
  function verifierChamp(champ, valide) {
    if (!champ) return true;
    const msg = document.getElementById(champ.getAttribute('aria-describedby'));
    champ.toggleAttribute('aria-invalid', !valide);
    if (!valide) champ.setAttribute('aria-invalid', 'true');
    if (msg) msg.hidden = valide;
    return valide;
  }
  function marquerGroupe(fs, valide) {
    const msg = document.getElementById('err-' + fs.dataset.groupe);
    if (msg) msg.hidden = valide;
    fs.classList.toggle('invalide', !valide);
    return valide;
  }
  ficheForm.addEventListener('input', e => {
    if (e.target.matches('[required]') && e.target.value.trim()) verifierChamp(e.target, true);
  });

  ficheForm.addEventListener('submit', e => {
    e.preventDefault();
    const obligatoires = $$('[required]', ficheForm);
    const invalides = obligatoires.filter(c => !verifierChamp(c, c.value.trim().length > 0));
    $$('fieldset[data-groupe]', ficheForm).forEach(fs => {
      const voulu = Number(fs.dataset.nombre);
      if (voulu && !marquerGroupe(fs, $$('input:checked', fs).length === voulu)) invalides.push($('input', fs));
    });
    if (invalides.length) {
      invalides.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))[0].focus();
      return;
    }
    const o = lireFiche();
    ajouterAuPanier(ficheProduit.id, o);
    fermerDialog(fiche);
    toast(`${o.qte > 1 ? o.qte + ' × ' : ''}${ficheProduit.nom}${o.formule === 'menu' ? ' ' + F.court : ''} ajouté`, { panier: true });
  });

  /* ---------- Fenêtres ---------- */
  let dernierFocus = null;
  const mouvementCalme = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const ouverte = d => d.open && !d.classList.contains('part');
  function ouvrirDialog(d) {
    if (d.open) { clearTimeout(d.sortie); d.classList.remove('part'); return; } // rouverte pendant qu'elle se fermait
    dernierFocus = document.activeElement;
    if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
    document.body.classList.add('verrou');
  }
  /* La fenêtre glisse d'abord vers la sortie (classe « part »), puis se ferme pour de bon */
  function fermerDialog(d) {
    if (typeof d.close !== 'function') return d.removeAttribute('open');
    if (!ouverte(d)) return;
    if (mouvementCalme.matches) return d.close();
    d.classList.add('part');
    d.sortie = setTimeout(() => d.close(), 210);
  }
  const panierDlg = $('#panier');
  [fiche, panierDlg].forEach(d => {
    d.addEventListener('cancel', e => { if (e.target === d) { e.preventDefault(); fermerDialog(d); } });
    d.addEventListener('close', () => {
      clearTimeout(d.sortie); d.classList.remove('part');
      if (!fiche.open && !panierDlg.open) document.body.classList.remove('verrou');
      if (dernierFocus && document.contains(dernierFocus)) dernierFocus.focus({ preventScroll: true });
    });
    d.addEventListener('click', e => { if (e.target === d) fermerDialog(d); });
  });

  /* ---------- Panier ---------- */
  /* Une ligne enregistrée avant un changement de la carte (choix qui n'existe plus) n'est pas reprise */
  const ligneValide = l => parId[l.id] && Object.keys(l.choix || {}).every(id => (parId[l.id].choix || []).includes(id));
  let panier = lire(CLE_PANIER, []).filter(ligneValide);
  let commandeEnvoyee = false;
  let dernierRecap = { retrait: '', texte: '' };
  let panierOuvertA = Date.now();

  const cleLigne = (id, o) => [id, o.formule, o.boisson, o.base, o.viandes, JSON.stringify(o.choix || {}), o.note].join('|');
  const ligneVide = { formule: 'seul', boisson: '', base: '', viandes: '', choix: {}, note: '', qte: 1 };
  function ajouterAuPanier(id, o) {
    const k = cleLigne(id, o);
    const existante = panier.find(l => l.k === k);
    if (existante) existante.qte = Math.min(20, existante.qte + o.qte);
    else panier.push({ k, id, formule: o.formule, boisson: o.boisson, base: o.base, viandes: o.viandes, choix: o.choix || {}, note: o.note, qte: o.qte });
    commandeEnvoyee = false;
    suivre('ajout-panier');
    sauver();
  }
  const prixLigne = l => arrondi((prixDe(parId[l.id], l.formule) + prixChoix(parId[l.id], l.choix)) * l.qte);
  const totalPanier = () => arrondi(panier.reduce((s, l) => s + prixLigne(l), 0));
  const nbArticles = () => panier.reduce((s, l) => s + l.qte, 0);

  function sauver() { ecrire(CLE_PANIER, panier); majCompteurs(); rendrePanier(); rendreReprise(); }

  function majCompteurs() {
    const n = nbArticles();
    $$('[data-compteur]').forEach(el => {
      if (el.textContent !== String(n)) { el.classList.remove('saut'); void el.offsetWidth; el.classList.add('saut'); }
      el.textContent = n;
      el.classList.toggle('zero', n === 0);
    });
    $$('[data-total-nav]').forEach(el => { el.textContent = n > 0 ? euros(totalPanier()) : 'Panier'; });
    $$('.nav-panier').forEach(b => b.classList.toggle('plein', n > 0));
    $$('[data-ouvrir-panier][aria-label]').forEach(b => b.setAttribute('aria-label', `Ouvrir le panier${n ? `, ${n} article${n > 1 ? 's' : ''}` : ''}`));
  }

  function detailLigne(l) {
    const d = [];
    const p = parId[l.id];
    if (l.formule === 'menu') d.push(`${F.menu}${l.boisson ? ' · ' + l.boisson : ''}`);
    else if (p.menu && T.boissonsMenu.length === 0) d.push(F.seul);
    (p.choix || []).forEach(id => {
      const g = CHOIX[id], vals = (l.choix || {})[id];
      if (g && vals && vals.length) d.push(`${g.etiquette || g.titre} : ${vals.join(', ')}`);
    });
    if (l.base) d.push('Base : ' + l.base);
    if (l.viandes) d.push('Viande : ' + l.viandes);
    if (l.note) d.push('« ' + l.note + ' »');
    return d;
  }

  /* Ce que le client a déjà tapé. Le prénom reste d'une fois sur l'autre ; l'heure et le mot pour la
     cuisine ne valent que pour la commande du jour. */
  const brouillon = Object.assign({ nom: '', retrait: '', remarque: '', jour: '' }, lire('entrenoues.client.v1', {}));
  const oublierCommande = () => { brouillon.retrait = ''; brouillon.remarque = ''; ecrire('entrenoues.client.v1', brouillon); };

  /* Le panier est redessiné à chaque geste : on redonne le focus au même bouton (clavier, lecteur d'écran) */
  function rendrePanier() {
    const actif = document.activeElement, dansLignes = actif && actif.closest && actif.closest('[data-panier-corps] .ligne');
    const cle = dansLignes && actif.dataset.ligneQte != null ? `[data-ligne-qte="${actif.dataset.ligneQte}"][data-delta="${actif.dataset.delta}"]` : '';
    dessinerPanier();
    if (!dansLignes) return;
    const suite = (cle && $(cle + ':not(:disabled)', panierDlg)) || $('.ligne button:not(:disabled)', panierDlg) || $('[data-fermer-panier]', panierDlg);
    if (suite) suite.focus({ preventScroll: true });
  }
  function dessinerPanier() {
    const aujourdhui = cleJour(maintenantParis().date);
    if (brouillon.jour !== aujourdhui) { brouillon.jour = aujourdhui; brouillon.retrait = ''; brouillon.remarque = ''; }
    const corps = $('[data-panier-corps]'), pied = $('[data-panier-pied]');
    if (commandeEnvoyee && !parWhatsApp) {
      corps.innerHTML = `<div class="envoye">
        <div class="envoye-icone envoye-tel">${icone('tel')}</div>
        <strong>Appelez-nous pour la passer</strong>
        <p>Votre commande est prête. Appelez le <b>${R.telephone}</b> et lisez-la : on la prépare pour <b>${echap(dernierRecap.retrait)}</b>.</p>
        <a class="btn btn-plein btn-appel" href="tel:${R.telephoneIntl}">${icone('tel')}Appeler le ${R.telephone}</a>
        <div class="recap" aria-label="Votre commande">${echap(dernierRecap.texte)}</div>
      </div>`;
      corps.scrollTop = 0;
      pied.innerHTML = `<button class="btn btn-plein" type="button" data-vider>${icone('check')}C’est commandé, vider le panier</button>
        <button class="lien-discret" type="button" data-retour style="justify-self:center">Revenir à ma commande</button>`;
      return;
    }
    if (commandeEnvoyee) {
      corps.innerHTML = `<div class="envoye">
        <div class="envoye-icone">${icone('whatsapp')}</div>
        <strong>Plus qu’une étape</strong>
        <p>WhatsApp s’est ouvert avec votre commande déjà écrite. Appuyez sur <b>Envoyer</b> dans WhatsApp pour nous la transmettre.</p>
        <p>${R.telephone ? `WhatsApp ne s’est pas ouvert ? Appelez-nous au <a href="tel:${R.telephoneIntl}"><b>${R.telephone}</b></a>.` : 'WhatsApp ne s’est pas ouvert ? Revenez à votre commande et appuyez à nouveau sur « Envoyer ».'}</p>
      </div>`;
      pied.innerHTML = `<button class="btn btn-plein" type="button" data-vider>${icone('check')}C’est envoyé, vider le panier</button>
        <button class="lien-discret" type="button" data-retour style="justify-self:center">Revenir à ma commande</button>`;
      return;
    }
    if (!panier.length) {
      corps.innerHTML = `${blocReprise('panier')}<div class="panier-vide"><img src="assets/img/logo-sombre.svg" width="344" height="270" alt="" loading="lazy"><strong>Votre panier est vide</strong><p>Choisissez vos plats sur la carte : on les prépare, vous passez les chercher au 22 rue des Arches.</p><a class="btn" href="#carte" data-fermer-panier>Voir la carte</a></div>`;
      pied.innerHTML = `<p class="petit-texte">${R.telephone ? `Une question ? Appelez le <a href="tel:${R.telephoneIntl}">${R.telephone}</a>` : `À emporter au ${R.adresse}, ${R.ville}`}</p>`;
      return;
    }
    const options = creneauxRetrait();
    const retraitChoisi = options.includes(brouillon.retrait) ? brouillon.retrait : options[0];
    corps.innerHTML = `
      <h3 class="etape-panier"><span aria-hidden="true">1</span>Votre commande</h3>
      <ul class="lignes">${panier.map((l, i) => {
        const p = parId[l.id];
        return `<li class="ligne">
          <span class="ligne-img">${detour(p.photo, { alt: '', sizes: '62px' })}</span>
          <div><div class="ligne-nom">${echap(p.nom)}</div>${detailLigne(l).map(t => `<div class="ligne-detail">${echap(t)}</div>`).join('')}</div>
          <div class="ligne-prix prix">${euros(prixLigne(l))}</div>
          <div class="ligne-actions">
            <div class="quantite petite" role="group" aria-label="Quantité de ${echap(p.nom)}">
              <button type="button" data-ligne-qte="${i}" data-delta="-1" aria-label="Retirer un">−</button>
              <output>${l.qte}</output>
              <button type="button" data-ligne-qte="${i}" data-delta="1" aria-label="Ajouter un"${l.qte >= 20 ? ' disabled' : ''}>+</button>
            </div>
            <button class="lien-discret" type="button" data-ligne-suppr="${i}">Supprimer</button>
          </div>
          ${propositionMenu(l, i)}
        </li>`;
      }).join('')}</ul>
      ${suggestions()}
      <form class="commande" data-commande novalidate>
        <h3 class="etape-panier"><span aria-hidden="true">2</span>Votre prénom et l’heure</h3>
        ${options.differe ? `<p class="alerte">${options.debutService ? `Les retraits commencent à ${options.debutService}.` : 'La cuisine est fermée pour le moment.'} Votre commande sera préparée pour l’heure choisie.</p>` : ''}
        <div class="champ"><label for="c-nom">Votre prénom <small>(obligatoire)</small></label><input class="saisie" id="c-nom" name="nom" autocomplete="given-name" required minlength="2" maxlength="40" value="${echap(brouillon.nom)}" placeholder="Pour vous remettre votre sac" aria-describedby="err-nom"><p class="erreur" id="err-nom" hidden>Indiquez votre prénom (2 lettres minimum).</p></div>
        <div class="piege" aria-hidden="true"><label for="c-site">Ne pas remplir</label><input id="c-site" name="site" tabindex="-1" autocomplete="off"></div>
        <div class="champ"><label for="c-retrait">Heure de retrait</label>
          <select class="saisie" id="c-retrait" name="retrait">${options.map(o => `<option${o === retraitChoisi ? ' selected' : ''}>${echap(o)}</option>`).join('')}</select>
        </div>
        <div class="champ"><label for="c-remarque">Un mot pour la cuisine ? <small>(facultatif)</small></label><input class="saisie" id="c-remarque" name="remarque" maxlength="140" value="${echap(brouillon.remarque)}" placeholder="Ex. couverts, sauce à part"></div>
        <p class="erreur" id="err-envoi" role="alert" hidden></p>
      </form>`;
    pied.innerHTML = `
      <div class="total"><span>Total</span><strong class="prix">${euros(totalPanier())}</strong></div>
      ${economie() > 0 ? `<p class="economie">${icone('check')}Vous économisez <b>${euros(economie())}</b> par rapport à la livraison Uber Eats</p>` : ''}
      ${parWhatsApp ? `<button class="btn btn-whatsapp btn-plein" type="button" data-envoyer>${icone('whatsapp')}Envoyer ma commande</button>
      <p class="petit-texte">WhatsApp s’ouvre avec votre commande déjà écrite : il suffit d’appuyer sur <b>Envoyer</b>. Vous payez sur place en la récupérant.</p>
      ${R.telephone ? `<p class="petit-texte">Pas de WhatsApp ? Appelez le <a href="tel:${R.telephoneIntl}">${R.telephone}</a></p>` : ''}`
      : `<button class="btn btn-plein" type="button" data-envoyer>${icone('tel')}Commander par téléphone</button>
      <p class="petit-texte">Votre commande s’affiche, prête à lire : vous appelez le ${R.telephone} et vous payez sur place.</p>`}`;
    /* Aperçu : commande par téléphone seulement */
    if (apercu) pied.innerHTML = `
      <div class="total"><span>Total</span><strong class="prix">${euros(totalPanier())}</strong></div>
      <p class="apercu-panier">Ce site est un aperçu : la commande en ligne n’est pas encore ouverte. Pour commander, appelez le <b>${R.telephone}</b>.</p>
      <a class="btn btn-plein" href="tel:${R.telephoneIntl}">${icone('tel')}Commander par téléphone</a>`;
  }

  /* Panier → menu en un geste : le client choisit juste sa boisson */
  function propositionMenu(l, i) {
    const p = parId[l.id];
    if (l.formule === 'menu' || !p.menu) return '';
    const supplement = arrondi(prixDe(p, 'menu') - prixDe(p));
    return `<div class="passer-menu">
      ${T.boissonsMenu.length ? `<p><b>${F.menu} pour + ${euros(supplement)}${l.qte > 1 ? ' chacun' : ''}</b>${F.menuDetail ? ` : ${F.menuDetail}` : ''}. Votre boisson :</p>
      <div class="passer-menu-choix">${T.boissonsMenu.map(bo => `<button type="button" data-menu-ligne="${i}" data-boisson="${echap(bo)}">${echap(bo)}</button>`).join('')}</div>`
      : `<p><b>${F.menu} pour + ${euros(supplement)}${l.qte > 1 ? ' chacun' : ''}</b></p>
      <div class="passer-menu-choix"><button type="button" data-menu-ligne="${i}">${F.bouton || `Ajouter les ${F.menuDetail}`}</button></div>`}
    </div>`;
  }

  /* Suggestions selon ce qu'il manque à la commande : boisson, dessert, accompagnement */
  const SUGGESTIONS = { boisson: ['coca', 'limonade', 'perrier'], dessert: ['paris-brest', 'tarte-tatin', 'profiteroles'], accompagnement: [] };
  function suggestions() {
    const dans = new Set(panier.map(l => l.id));
    const rayons = new Set(panier.map(l => parId[l.id].cat));
    if (!panier.some(l => ['entrees', 'plats', 'salades', 'planches'].includes(parId[l.id].cat))) return '';
    const enMenu = panier.some(l => l.formule === 'menu' || Object.keys(l.choix || {}).some(k => /boisson/i.test(k)));
    /* Un plat qui peut passer en menu propose déjà sa boisson : on ne la propose pas deux fois */
    const peutMenu = panier.some(l => l.formule !== 'menu' && parId[l.id].menu);
    const manque = {
      boisson: !rayons.has('boissons') && !enMenu && !peutMenu && !rayons.has('enfants'),
      dessert: !rayons.has('desserts'),
      accompagnement: false,
    };
    const dispo = type => SUGGESTIONS[type].filter(id => parId[id] && !dans.has(id));
    const liste = [];
    for (const type of ['boisson', 'dessert', 'accompagnement']) if (manque[type] && dispo(type).length) liste.push(dispo(type)[0]);
    for (const type of ['dessert', 'boisson', 'accompagnement']) if (manque[type]) for (const id of dispo(type)) if (liste.length < 3 && !liste.includes(id)) liste.push(id);
    if (!liste.length) return '';
    /* Le titre dit ce qui est proposé : boissons seules, desserts seuls, sinon « Un petit plus ? » */
    const types = new Set(liste.slice(0, 3).map(id => Object.keys(SUGGESTIONS).find(t => SUGGESTIONS[t].includes(id))));
    const titre = types.size === 1 && types.has('boisson') ? 'Une boisson avec ça ?' : types.size === 1 && types.has('dessert') ? 'Un petit dessert ?' : 'Un petit plus ?';
    return `<div class="suggestions"><h3>${titre}</h3><div class="suggestions-liste">${liste.slice(0, 3).map(id => {
      const p = parId[id];
      return `<button class="suggestion" type="button" data-suggestion="${id}" aria-label="Ajouter ${echap(p.nom)}, ${euros(prixDe(p))}">
        ${detour(p.photo, { alt: '', sizes: '48px' })}<span>${echap(p.nom)}</span><b class="prix">+ ${euros(prixDe(p))}</b></button>`;
    }).join('')}</div></div>`;
  }

  /* Économie par rapport à Uber Eats : seulement quand le site affiche les prix comptoir (diviseurPrix > 1) */
  const economie = () => (R.diviseurPrix || 1) > 1
    ? arrondi(panier.reduce((s, l) => s + ((l.formule === 'menu' ? parId[l.id].menu : parId[l.id].prix) || 0) * l.qte, 0) - totalPanier())
    : 0;

  /* ---------- « Comme la dernière fois » : la dernière commande envoyée, à recommander en un geste ---------- */
  const CLE_DERNIERE = 'entrenoues.derniere-commande.v1';
  const derniereCommande = () => {
    const d = lire(CLE_DERNIERE, null);
    if (!d || !Array.isArray(d.lignes)) return null;
    const lignes = d.lignes.filter(l => ligneValide(l) && l.qte > 0);
    return lignes.length ? { date: d.date, lignes } : null;
  };
  function blocReprise(ou) {
    const d = derniereCommande();
    if (!d) return '';
    const total = arrondi(d.lignes.reduce((s, l) => s + prixLigne(l), 0));
    const noms = d.lignes.map(l => `${l.qte} × ${parId[l.id].nom}${l.formule === 'menu' ? ` (${F.court})` : ''}`);
    const resume = noms.slice(0, 2).join(', ') + (noms.length > 2 ? ` et ${noms.length - 2} autre${noms.length > 3 ? 's' : ''}` : '');
    return `<div class="reprise reprise-${ou}">
      <span class="reprise-img">${detour(parId[d.lignes[0].id].photo, { alt: '', sizes: '64px' })}</span>
      <div class="reprise-texte"><b>Comme la dernière fois ?</b><span>${echap(resume)} · <span class="prix">${euros(total)}</span></span></div>
      <button class="btn btn-faim reprise-btn" type="button" data-recommander>Recommander</button>
    </div>`;
  }
  function rendreReprise() {
    const zone = $('[data-reprise]');
    if (!zone) return;
    const html = panier.length ? '' : blocReprise('carte');
    zone.innerHTML = html;
    zone.hidden = !html;
  }
  function recommander() {
    const d = derniereCommande();
    if (!d) return;
    d.lignes.forEach(l => ajouterAuPanier(l.id, { formule: l.formule, boisson: l.boisson || '', base: l.base || '', viandes: l.viandes || '', choix: l.choix || {}, note: l.note || '', qte: l.qte }));
    suivre('recommander');
    ouvrirPanier();
  }
  /* L'heure d'ouverture sert à l'anti-robot : elle ne repart plus à zéro quand on change une quantité */
  function ouvrirPanier() {
    if (!ouverte(panierDlg)) panierOuvertA = Date.now();
    rendrePanier();
    ouvrirDialog(panierDlg);
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-recommander]')) recommander(); });

  function messageWhatsApp(f) {
    const lignes = panier.map(l => {
      const p = parId[l.id];
      const d = detailLigne(l);
      return `• ${l.qte} × ${p.nom} — ${euros(prixLigne(l))}${d.length ? '\n   ' + d.join('\n   ') : ''}`;
    });
    return [
      `Bonjour ${R.nom}, je souhaite commander à emporter :`,
      '',
      ...lignes,
      '',
      `Total : ${euros(totalPanier())}`,
      `Retrait : ${f.retrait}`,
      `Prénom : ${f.nom}`,
      f.remarque ? `Remarque : ${f.remarque}` : '',
      '',
      'Paiement sur place. Merci !',
    ].filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n').replace(/\n{3,}/g, '\n\n');
  }

  panierDlg.addEventListener('click', e => {
    const q = e.target.closest('[data-ligne-qte]');
    if (q) {
      const i = Number(q.dataset.ligneQte), l = panier[i];
      l.qte = Math.min(20, l.qte + Number(q.dataset.delta));
      if (l.qte <= 0) panier.splice(i, 1);
      return sauver();
    }
    const m = e.target.closest('[data-menu-ligne]');
    if (m) {
      const l = panier[Number(m.dataset.menuLigne)];
      if (!l) return;
      panier.splice(panier.indexOf(l), 1);
      ajouterAuPanier(l.id, { formule: 'menu', boisson: m.dataset.boisson || '', base: l.base, viandes: l.viandes, choix: l.choix || {}, note: l.note, qte: l.qte });
      suivre('passage-menu');
      return toast(`${parId[l.id].nom} : ${F.court}`);
    }
    const sug = e.target.closest('[data-suggestion]');
    if (sug) {
      const p = parId[sug.dataset.suggestion];
      if (!ajoutDirect(p)) return ouvrirFiche(p.id);
      ajouterAuPanier(p.id, { ...ligneVide }); return toast(`${p.nom} ajouté`);
    }
    const s = e.target.closest('[data-ligne-suppr]');
    if (s) { panier.splice(Number(s.dataset.ligneSuppr), 1); return sauver(); }
    if (e.target.closest('[data-fermer-panier]')) return fermerDialog(panierDlg);
    if (e.target.closest('[data-vider]')) { panier = []; commandeEnvoyee = false; oublierCommande(); sauver(); fermerDialog(panierDlg); return toast('Merci, à tout de suite !'); }
    if (e.target.closest('[data-retour]')) { commandeEnvoyee = false; return rendrePanier(); }
    if (e.target.closest('[data-envoyer]')) {
      const form = $('[data-commande]', panierDlg);
      const errEnvoi = $('#err-envoi', panierDlg);
      errEnvoi.hidden = true;
      // Anti-robot : le champ piège doit rester vide et un humain met au moins 3 s à remplir
      if (form.site.value || Date.now() - panierOuvertA < 3000) {
        errEnvoi.textContent = 'Vérifiez votre commande puis appuyez à nouveau sur « Envoyer ».';
        errEnvoi.hidden = false;
        return;
      }
      const nom = form.nom.value.trim().replace(/\s+/g, ' ');
      if (!verifierChamp(form.nom, /^\p{L}[\p{L}'’. -]{1,39}$/u.test(nom))) { form.nom.focus(); return; }
      // Le panier est resté ouvert longtemps : l'heure choisie est peut-être passée
      const heures = creneauxRetrait();
      let retrait = form.retrait.value;
      if (retrait.startsWith('Dès que') && (heures[0] || '').startsWith('Dès que')) retrait = heures[0];
      if (!heures.includes(retrait) || brouillon.jour !== cleJour(maintenantParis().date)) {
        brouillon.retrait = '';
        rendrePanier();
        const alerte = $('#err-envoi', panierDlg);
        alerte.textContent = 'L’heure choisie n’est plus possible. Choisissez une nouvelle heure de retrait, puis envoyez.';
        alerte.hidden = false;
        $('#c-retrait', panierDlg).focus();
        return;
      }
      // Une commande par minute au maximum
      const derniere = Number(lire('entrenoues.dernier-envoi.v1', 0));
      const attente = Math.ceil((60000 - (Date.now() - derniere)) / 1000);
      if (attente > 0) {
        errEnvoi.textContent = `Une commande vient d’être envoyée. Patientez ${attente} s avant d’en envoyer une autre${R.telephone ? ', ou appelez-nous' : ''}.`;
        errEnvoi.hidden = false;
        return;
      }
      const f = { nom, retrait, remarque: form.remarque.value.trim() };
      ecrire('entrenoues.dernier-envoi.v1', Date.now());
      if (parWhatsApp) {
        window.open(`https://wa.me/${R.whatsapp}?text=${encodeURIComponent(messageWhatsApp(f))}`, '_blank', 'noopener');
        suivre('commande-whatsapp');
      } else {
        dernierRecap = { retrait: f.retrait.replace(/^Dès que possible \((vers [^)]+)\)$/, 'dès que possible, $1'), texte: messageWhatsApp(f).split('\n').slice(2).join('\n') };
        suivre('commande-telephone');
      }
      ecrire(CLE_DERNIERE, { date: Date.now(), lignes: panier.map(({ id, formule, boisson, base, viandes, choix, note, qte }) => ({ id, formule, boisson, base, viandes, choix, note, qte })) });
      commandeEnvoyee = true;
      rendrePanier();
    }
  });
  panierDlg.addEventListener('input', e => {
    const form = e.target.closest('[data-commande]'); if (!form) return;
    brouillon.nom = form.nom.value; brouillon.retrait = form.retrait.value; brouillon.remarque = form.remarque.value;
    if (e.target.name === 'nom' && e.target.value.trim().length >= 2) verifierChamp(e.target, true);
    ecrire('entrenoues.client.v1', brouillon);
  });
  panierDlg.addEventListener('submit', e => e.preventDefault());
  panierDlg.addEventListener('change', e => { if (e.target.name === 'retrait') { brouillon.retrait = e.target.value; ecrire('entrenoues.client.v1', brouillon); } });

  /* ---------- Toast ---------- */
  let minuteurToast;
  function toast(txt, { panier = false } = {}) {
    const t = $('[data-toast]');
    t.innerHTML = `${icone('check')}<span>${echap(txt)}</span>${panier ? '<button class="toast-action" type="button" data-ouvrir-panier>Voir le panier</button>' : ''}`;
    t.classList.toggle('avec-action', panier);
    t.classList.add('visible');
    clearTimeout(minuteurToast);
    minuteurToast = setTimeout(() => t.classList.remove('visible'), panier ? 4500 : 2400);
  }

  /* ---------- Barre de navigation basse : rubrique active ---------- */
  /* Allume la rubrique qui se trouve au milieu de l'écran ; aucune quand on est ailleurs (cave, réceptions…) */
  function brancherNavBasse() {
    const liens = $$('[data-nav-basse]');
    if (!liens.length) return;
    const cibles = { haut: $('.hero'), carte: $('#carte'), infos: $('#infos') };
    let attente = 0;
    const maj = () => {
      attente = 0;
      const milieu = window.innerHeight / 2;
      const actuel = Object.keys(cibles).find(cle => { const r = cibles[cle] && cibles[cle].getBoundingClientRect(); return r && r.top <= milieu && r.bottom > milieu; });
      liens.forEach(l => {
        const oui = l.dataset.navBasse === actuel;
        l.classList.toggle('actif', oui);
        if (oui) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current');
      });
    };
    const demander = () => { if (!attente) attente = requestAnimationFrame(maj); };
    window.addEventListener('scroll', demander, { passive: true });
    window.addEventListener('resize', demander, { passive: true });
    maj();
  }

  /* ---------- Délégation globale ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-plat]');
    if (b) { e.preventDefault(); return ouvrirFiche(b.dataset.plat, b.dataset.formule); }
    const o = e.target.closest('[data-ouvrir-plat]');
    if (o) { e.preventDefault(); return ouvrirFiche(o.dataset.ouvrirPlat, o.dataset.formule); }
    const r = e.target.closest('[data-rayon], [data-aller-rayon]');
    if (r) { e.preventDefault(); return choisirFiltre(r.dataset.rayon || r.dataset.allerRayon); }
    if (e.target.closest('[data-ouvrir-panier]')) { suivre('ouverture-panier'); return ouvrirPanier(); }
  });

  /* En-tête : fond plein dès qu'on quitte le haut de page */
  const entete = $('#entete');
  const surDefilement = () => entete.classList.toggle('plein', window.scrollY > 10);
  window.addEventListener('scroll', surDefilement, { passive: true });

  /* Blocs datés (soirée de fin d'année…) : disparaissent seuls après leur date */
  $$('[data-jusqua]').forEach(el => { if (Date.now() > new Date(el.dataset.jusqua + 'T23:59:59').getTime()) el.remove(); });
  $$('[data-depuis]').forEach(el => { if (Date.now() >= new Date(el.dataset.depuis + 'T00:00:00').getTime()) el.hidden = false; });

  /* ---------- Démarrage ---------- */
  rendreDiapos();
  rendreRayons();
  rendreCarte();
  rendrePalmares();
  rendreHoraires();
  majPrixAffiches();
  majStatut();
  majCompteurs();
  rendrePanier();
  rendreReprise();
  brancherCarte();
  /* Suivi des contacts : appel, itinéraire, livraison */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a) return;
    if (a.href.startsWith('tel:')) suivre('appel');
    else if (a.href.includes('ubereats.com')) suivre('uber-eats');
    else if (a.href.includes('google.com/maps')) suivre(a.dataset.suivi || 'itineraire');
  });
  brancherNavBasse();
  surDefilement();
  const rafraichir = () => { majStatut(); rendreHoraires(); };
  setInterval(rafraichir, 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) rafraichir(); }); // page rouverte plus tard

  /* Pour les tests */
  window.__resto = { statut, estFerie, creneauxRetrait, messageWhatsApp, panier: () => panier };
})();
