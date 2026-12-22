/* =====================================================================
   L'ENTRE NOUES · Réglages du restaurant + carte
   C'est le seul fichier à modifier au quotidien (prix, horaires, plats).
   Carte recopiée de la carte publiée sur lentrenoues.fr (déc. 2026) :
   entrées, plats, desserts, « petite faim » et boissons sans alcool.
   À faire valider par le gérant avant la mise en ligne.
   ===================================================================== */

(function () {
  const SOFTS = ['Coca-Cola', 'Coca-Cola Zéro', 'Orangina', 'Schweppes Agrum', 'Lipton Ice Tea pêche', 'Limonade', 'Sirop à l’eau'];
  const SAUCES = ['Fromagère', 'Morilles et foie gras', 'Poivre'];

  window.RESTO = {

    /* ---------- Réglages ---------- */
    reglages: {
      nom: 'L’Entre Noues',
      adresse: '22 rue des Arches',
      codePostal: '77130',
      ville: 'Montereau-Fault-Yonne',
      telephone: '01 75 15 14 88',
      telephoneIntl: '+33175151488',
      /* Numéro qui reçoit les commandes sur WhatsApp (format international, sans +).
         Pour la démonstration : numéro de ConvertWEB. À la signature : le portable du restaurant. */
      whatsapp: '33763676191',
      email: 'resa|lentrenoues.fr',
      googleMaps: 'https://www.google.com/maps/search/?api=1&query=L%27Entre+Noues+22+rue+des+Arches+77130+Montereau-Fault-Yonne',
      noteGoogle: { note: '4,5', avis: 629 },
      paiements: ['Espèces', 'Carte bancaire', 'Titres-restaurant', 'Chèque'],

      /* Ouverture du restaurant : 0 = dimanche … 6 = samedi.
         D'après les annuaires (Tripadvisor) : 9h-15h du lundi au samedi, et le soir le vendredi et le samedi.
         À confirmer avec le gérant. */
      horaires: {
        0: [],
        1: [['09:00', '15:00']],
        2: [['09:00', '15:00']],
        3: [['09:00', '15:00']],
        4: [['09:00', '15:00']],
        5: [['09:00', '15:00'], ['18:30', '22:30']],
        6: [['09:00', '15:00'], ['18:30', '22:30']],
      },
      /* Heures où l'on peut venir chercher une commande à emporter (pendant le service) */
      horairesRetrait: {
        0: [],
        1: [['11:45', '14:00']],
        2: [['11:45', '14:00']],
        3: [['11:45', '14:00']],
        4: [['11:45', '14:00']],
        5: [['11:45', '14:00'], ['19:00', '21:45']],
        6: [['11:45', '14:00'], ['19:00', '21:45']],
      },
      feriesSurReservation: true,       // jours fériés : pas d'ouverture sans réservation, donc pas de retrait non plus
      delaiPreparation: 30,             // minutes : cuisine faite à la minute
      diviseurPrix: 1,
      apercu: true,                     // APERÇU avant signature : bandeau + commande par téléphone seulement. À la signature : false.

      /* Mesure d'audience GoatCounter (gratuite, sans cookie). Vide = aucune mesure. */
      analytics: { goatcounter: '' },
    },

    boissonsMenu: [],
    formule: { seul: 'Seul', seulDetail: '', menu: 'En menu', menuDetail: '', court: 'en menu' },

    /* ---------- Choix proposés dans la fiche d'un plat ---------- */
    choix: {
      garniture: { titre: 'Votre garniture', etiquette: 'Garniture', liste: ['Frites maison', 'Salade verte', 'Garniture du jour'] },
      cuisson:   { titre: 'La cuisson', etiquette: 'Cuisson', liste: ['Bleue', 'Saignante', 'À point', 'Bien cuite'] },
      sauce:     { titre: 'Votre sauce', etiquette: 'Sauce', liste: SAUCES },
      sauceSupp: { titre: 'Une sauce en plus ?', etiquette: 'Sauce en plus', liste: SAUCES, prix: 2.5, facultatif: true, max: 1 },
      pitchou:   { titre: 'Son plat', etiquette: 'Plat', liste: ['Tenders de poulet', 'Steak haché charolais'] },
      boissonEnfant: { titre: 'Sa boisson', etiquette: 'Boisson', liste: SOFTS },
      jus:       { titre: 'Le parfum', etiquette: 'Parfum', liste: ['Orange', 'Pomme', 'Ananas', 'ACE', 'Tomate', 'Abricot'] },
      eau:       { titre: 'La bouteille', etiquette: 'Format', liste: [{ nom: '50 cl', prix: 0 }, { nom: '1 litre', prix: 1 }] },
    },

    /* ---------- Rayons (ordre d'affichage) ---------- */
    categories: [
      { id: 'entrees',  nom: 'Entrées',   photo: 'foie-gras',    accroche: 'Pour commencer.' },
      { id: 'plats',    nom: 'Plats',     photo: 'faux-filet',   accroche: 'Servis avec frites maison, salade verte ou la garniture du jour.' },
      { id: 'desserts', nom: 'Desserts',  photo: 'moelleux',     accroche: 'Faits maison.' },
      { id: 'salades',  nom: 'Salades géantes', photo: 'perigourdine', accroche: 'Un repas à elles seules.' },
      { id: 'planches', nom: 'Planches',  photo: 'fromages',     accroche: 'À partager, ou pas.' },
      { id: 'enfants',  nom: 'Enfants',   photo: '',             accroche: 'La formule Pitchou, pour les moins de 12 ans.' },
      { id: 'boissons', nom: 'Boissons',  photo: '',             accroche: 'Fraîches, sans alcool.' },
    ],

    /* ---------- Produits ----------
       photo : nom d'une vraie photo du restaurant (assets/img/photos/<nom>-340.webp), facultatif
       surPlace : affiché sur la carte, mais pas proposé à emporter */
    produits: [
      // Entrées
      { id: 'escargots',     cat: 'entrees', nom: 'Cassolette de 12 escargots de Bourgogne', desc: '', prix: 17.50 },
      { id: 'perigourdine',  cat: 'entrees', nom: 'Salade périgourdine', desc: 'Gésiers, magret fumé, foie gras.', prix: 15.50, photo: 'perigourdine' },
      { id: 'foie-gras',     cat: 'entrees', nom: 'Terrine de foie gras à la liqueur de coquelicot', desc: 'Chutney et brioche aux figues.', prix: 16.00, photo: 'foie-gras', tags: ['maison'] },
      { id: 'saint-jacques', cat: 'entrees', nom: 'Noix de Saint-Jacques', desc: 'Et sa fondue de poireaux au beurre d’orange safrané.', prix: 17.50 },

      // Plats
      { id: 'rossini',      cat: 'plats', nom: 'Filet de bœuf Rossini', desc: '', prix: 32.00, choix: ['cuisson', 'garniture', 'sauce', 'sauceSupp'], tags: ['maison'] },
      { id: 'entrecote',    cat: 'plats', nom: 'Entrecôte charolaise (300 g)', desc: '', prix: 30.00, choix: ['cuisson', 'garniture', 'sauce', 'sauceSupp'] },
      { id: 'souris',       cat: 'plats', nom: 'Souris d’agneau au porto, miel et cannelle', desc: '', prix: 30.00, choix: ['garniture', 'sauceSupp'] },
      { id: 'saint-pierre', cat: 'plats', nom: 'Filet de saint-pierre au beurre de fruits rouges', desc: '', prix: 31.00, choix: ['garniture'] },

      // Desserts
      { id: 'cafe-gourmand', cat: 'desserts', nom: 'Café ou thé gourmand', desc: 'Quatre mini desserts.', prix: 15.50, surPlace: true },
      { id: 'tarte-tatin',   cat: 'desserts', nom: 'Tarte Tatin aux pommes', desc: 'Glace vanille, sauce caramel.', prix: 15.00 },
      { id: 'paris-brest',   cat: 'desserts', nom: 'Paris-Brest maison', desc: '', prix: 15.00 },
      { id: 'profiteroles',  cat: 'desserts', nom: 'Profiteroles, sauce chocolat maison', desc: '', prix: 15.50 },
      { id: 'glace-1',       cat: 'desserts', nom: 'Glace, 1 boule', desc: '', prix: 4.00, surPlace: true },
      { id: 'glace-2',       cat: 'desserts', nom: 'Glace, 2 boules', desc: '', prix: 7.50, surPlace: true },
      { id: 'glace-3',       cat: 'desserts', nom: 'Glace, 3 boules', desc: '', prix: 11.00, surPlace: true, photo: 'glaces' },

      // Salades géantes
      { id: 'geante-chevre',      cat: 'salades', nom: 'La géante au chèvre', desc: 'Crottin de chèvre sur toasts, oignons rouges, cerneaux de noix, coleslaw, jambon de Serrano, tomates, salade, olives noires.', prix: 19.00 },
      { id: 'geante-perigourdine', cat: 'salades', nom: 'La périgourdine géante', desc: 'Salade, tomates, olives noires, magret de canard fumé, gésiers de volaille confits, terrine de foie gras, brioche aux figues.', prix: 22.00, photo: 'perigourdine' },

      // Planches
      { id: 'planche-charcuterie', cat: 'planches', nom: 'Planche de charcuterie', desc: 'L’assortiment du moment.', prix: 18.00, photo: 'planche' },
      { id: 'planche-fromages',    cat: 'planches', nom: 'Planche de fromages de nos régions', desc: '', prix: 18.00, photo: 'fromages' },
      { id: 'planche-mixte',       cat: 'planches', nom: 'Planche mixte', desc: 'Charcuterie et fromages.', prix: 19.00 },

      // Enfants
      { id: 'pitchou', cat: 'enfants', nom: 'Formule Pitchou', desc: 'Tenders de poulet ou steak haché charolais, une boisson au choix et 2 boules de glace. Pour les moins de 12 ans.', prix: 14.00, choix: ['pitchou', 'boissonEnfant'] },

      // Boissons sans alcool
      { id: 'coca',        cat: 'boissons', nom: 'Coca-Cola 33 cl', desc: '', prix: 3.50 },
      { id: 'coca-zero',   cat: 'boissons', nom: 'Coca-Cola Zéro 33 cl', desc: '', prix: 3.50 },
      { id: 'orangina',    cat: 'boissons', nom: 'Orangina 25 cl', desc: '', prix: 3.50 },
      { id: 'schweppes',   cat: 'boissons', nom: 'Schweppes Agrum 25 cl', desc: '', prix: 3.50 },
      { id: 'tonic',       cat: 'boissons', nom: 'Schweppes Tonic 25 cl', desc: '', prix: 3.50 },
      { id: 'ice-tea',     cat: 'boissons', nom: 'Lipton Ice Tea pêche 25 cl', desc: '', prix: 3.50 },
      { id: 'limonade',    cat: 'boissons', nom: 'Limonade 25 cl', desc: '', prix: 3.00 },
      { id: 'pago',        cat: 'boissons', nom: 'Jus de fruits Pago 20 cl', desc: 'Orange, pomme, ananas, ACE, tomate ou abricot.', prix: 3.50, choix: ['jus'] },
      { id: 'vittel',      cat: 'boissons', nom: 'Vittel', desc: '50 cl ou 1 litre.', prix: 3.50, choix: ['eau'] },
      { id: 'pellegrino',  cat: 'boissons', nom: 'San Pellegrino', desc: '50 cl ou 1 litre.', prix: 3.50, choix: ['eau'] },
      { id: 'perrier',     cat: 'boissons', nom: 'Perrier 33 cl', desc: '', prix: 3.50 },
    ],
  };
})();
