/* Pong Hero — Logique interactive de l'Académie (Labo des effets, Vidéos FR, Quiz, Recherche & XP) */
(() => {
  'use strict';

  const storage = window.ADS?.storage ?? {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} }
  };

  /* --------------------------------------------------------------------------
     0. Progressive enhancement fallback for <dialog closedby="any"> (MWG)
     -------------------------------------------------------------------------- */
  if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dialog)) dialog.close();
      });
    }
  }

  /* --------------------------------------------------------------------------
     1. XP & Progression globale débutant
     -------------------------------------------------------------------------- */
  const xpEl = document.getElementById('xp-counter');
  function getXP() {
    return Number.parseInt(storage.get('ph-xp') || '0', 10) || 0;
  }
  function addXP(delta) {
    const next = Math.max(0, getXP() + delta);
    storage.set('ph-xp', String(next));
    renderXP();
  }
  function renderXP() {
    if (xpEl) xpEl.textContent = `${getXP()} pts`;
  }
  renderXP();

  /* --------------------------------------------------------------------------
     2. Hero Quick Decoder ("Si je mets ma raquette tout droit…")
     -------------------------------------------------------------------------- */
  const DECODER_DATA = {
    backspin: '<strong>Catastrophe : filet direct !</strong> La balle tourne en marche arrière : dès qu’elle touche ton caoutchouc, elle plonge vers le sol. <em>Remède : ouvre ta raquette vers le plafond comme un plateau (+35°) et pousse doucement vers l’avant.</em>',
    topspin: '<strong>Balle satellisée dehors !</strong> La balle tourne vers l’avant et grimpe toute seule sur ton revêtement : elle s’envole derrière la table. <em>Remède : ferme ta raquette en « toit » (-25°) et bloque court devant toi.</em>',
    pendulum: '<strong>Faute sur le côté droit !</strong> Sur une pioche de droitier, sa raquette balaie vers ta droite : la balle gicle immédiatement à droite sur ton caoutchouc. <em>Remède : oriente ta face de raquette vers le centre ou la gauche de la table.</em>',
    nospin: '<strong>Le piège à débutant !</strong> Si tu joues tout droit en poussant sec, ça passe crème. Mais si tu ouvres ta raquette en croyant qu’elle est coupée, tu lèves un ballon facile à smasher ! <em>Remède : raquette verticale (0°) et claque sèche.</em>'
  };

  const decoderOut = document.getElementById('decoder-output');
  document.querySelectorAll('[data-decode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-decode]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      if (decoderOut) {
        decoderOut.innerHTML = DECODER_DATA[btn.dataset.decode] || '';
      }
    });
  });

  /* --------------------------------------------------------------------------
     3. Checklist pratique débutant (persistée en localStorage)
     -------------------------------------------------------------------------- */
  const checkWrap = document.getElementById('beginner-checklist');
  if (checkWrap) {
    const boxes = [...checkWrap.querySelectorAll('input[data-check]')];
    const out = document.getElementById('checklist-output');
    const bar = document.getElementById('checklist-bar');
    let saved = {};
    try { saved = JSON.parse(storage.get('ph-checks') || '{}') || {}; } catch { saved = {}; }

    const syncChecklist = () => {
      let done = 0;
      boxes.forEach((cb) => {
        if (cb.checked) done += 1;
      });
      if (out) out.textContent = `${done} / ${boxes.length} acquis`;
      if (bar) {
        bar.setAttribute('aria-valuenow', String(done));
        const span = bar.querySelector('span');
        if (span) span.style.width = `${Math.round((done / boxes.length) * 100)}%`;
      }
    };

    boxes.forEach((cb) => {
      const key = cb.dataset.check;
      cb.checked = Boolean(saved[key]);
      cb.addEventListener('change', () => {
        const wasDone = Boolean(saved[key]);
        saved[key] = cb.checked;
        storage.set('ph-checks', JSON.stringify(saved));
        if (cb.checked && !wasDone) addXP(15);
        syncChecklist();
      });
    });
    syncChecklist();
  }

  /* --------------------------------------------------------------------------
     4. Module 02 : Laboratoire Physique Interactif des 5 Effets
     -------------------------------------------------------------------------- */
  const SPINS = {
    backspin: {
      figTitle: 'FIG. 02 — SIMULATEUR DE REBOND : EFFET COUPÉ (BACKSPIN)',
      rpmTag: 'ROTATION ARRIÈRE · ~65 TR/S',
      cardTag: 'EFFET 01 / COUPÉ (BACKSPIN)',
      title: 'L’effet Coupé : « la balle qui refuse d’avancer et plonge au filet »',
      intro: 'Le serveur glisse sa raquette SOUS la balle comme une spatule sous une crêpe. La balle tourne à reculons.',
      clue: 'La raquette adverse est très ouverte (presque à plat) et coupe de haut en bas SOUS la balle.',
      physics: 'Au contact de ton caoutchouc, la rotation arrière tire la balle vers le bas : si ta raquette est droite, c’est filet à 100 %.',
      returnTip: 'Ouvre ta raquette vers le plafond (+28° à +42°) pour glisser dessous en poussette, ou frotte très fort vers le haut.',
      createTip: 'Ouvre ton angle à 45°, touche le dessous de la balle avec un coup de poignet sec vers l’avant sans taper.',
      gestureText: 'Coupe dessous ↘',
      gestureAngle: 28,
      idealPitch: 34,
      pitchMin: 20,
      pitchMax: 45,
      idealYaw: 0,
      yawMin: -14,
      yawMax: 14,
      spinSpeed: -5.5,
      incomingD: 'M 95 156 Q 160 142 210 214 Q 302 150 412 214 Q 478 176 548 170',
      topServeD: 'M 26 53 Q 93 53 156 53',
      serveParam: 'backspin'
    },
    topspin: {
      figTitle: 'FIG. 02 — SIMULATEUR DE REBOND : EFFET LIFTÉ (TOPSPIN)',
      rpmTag: 'ROTATION AVANT · ~75 TR/S',
      cardTag: 'EFFET 02 / LIFTÉ (TOPSPIN)',
      title: 'L’effet Lifté : « la balle qui plonge vite, gicle et grimpe au plafond »',
      intro: 'Le serveur brosse l’arrière et le DESSUS de la balle de bas en haut. Elle accélère violemment après le rebond.',
      clue: 'La raquette adverse remonte de bas en haut en recouvrant la balle, et la balle gicle bas et vite vers toi.',
      physics: 'La balle « escalade » ton caoutchouc vers le haut : si ta raquette est ouverte, elle s’envole direct dans les bâches !',
      returnTip: 'Ferme ta raquette en « toit » (-18° à -35°) au-dessus de la balle et fais un bloc compact vers l’avant sans reculer.',
      createTip: 'Plie les jambes, pars sous la balle avec la raquette penchée en avant et brosse le sommet de la balle vers le filet.',
      gestureText: 'Brosse dessus ↗',
      gestureAngle: -32,
      idealPitch: -26,
      pitchMin: -38,
      pitchMax: -12,
      idealYaw: 0,
      yawMin: -14,
      yawMax: 14,
      spinSpeed: 6.5,
      incomingD: 'M 95 162 Q 150 175 190 214 Q 285 135 425 214 Q 488 158 548 152',
      topServeD: 'M 26 53 Q 93 53 156 53',
      serveParam: 'topspin'
    },
    pendulum: {
      figTitle: 'FIG. 02 — SIMULATEUR DE REBOND : SERVICE PIOCHE (LATÉRAL)',
      rpmTag: 'ROTATION LATÉRALE · FUITE À DROITE',
      cardTag: 'EFFET 03 / LATÉRAL PIOCHE (PENDULUM)',
      title: 'La Pioche : « la balle qui s’échappe sur ta droite au moment où tu la touches »',
      intro: 'Le grand classique des droitiers : la raquette balaie comme un pendule de sa droite vers sa gauche (donc vers TA droite).',
      clue: 'Coude du serveur relevé, sa raquette traverse horizontalement vers TA droite au moment de l’impact.',
      physics: 'Même si tu vises tout droit, l’effet latéral fait ricocher la balle vers ton côté droit (dehors côté coup droit !).',
      returnTip: 'Oriente ta face de raquette vers la GAUCHE / le centre (-12° à -26° en visée latérale) pour compenser la déviation.',
      createTip: 'Mets-toi de profil dans ton coin revers, lève le coude et frotte le flanc droit de la balle comme un balancier.',
      gestureText: 'Pendule → Ta droite',
      gestureAngle: 8,
      idealPitch: 8,
      pitchMin: -10,
      pitchMax: 24,
      idealYaw: -18,
      yawMin: -28,
      yawMax: -8,
      spinSpeed: 4.5,
      incomingD: 'M 95 158 Q 155 150 202 214 Q 295 148 415 214 Q 480 168 548 162',
      topServeD: 'M 26 42 Q 95 36 156 64',
      serveParam: 'pendulum'
    },
    tomahawk: {
      figTitle: 'FIG. 02 — SIMULATEUR DE REBOND : SERVICE MARTEAU (LATÉRAL INVERSE)',
      rpmTag: 'ROTATION LATÉRALE · FUITE À GAUCHE',
      cardTag: 'EFFET 04 / LATÉRAL MARTEAU (TOMAHAWK)',
      title: 'Le Marteau : « la spéciale Félix Lebrun qui fuit dans ton revers »',
      intro: 'Pointe de raquette vers le ciel près de l’oreille : le serveur fouette de sa gauche vers sa droite (donc vers TA gauche).',
      clue: 'Tête de raquette haute, geste de hache qui balaie vers TA gauche au contact.',
      physics: 'Sur ton revêtement, la balle rebondit brusquement vers ta gauche (dehors côté revers pour un droitier).',
      returnTip: 'Tourne légèrement ta raquette vers la DROITE (+12° à +26°) et couvre légèrement la balle (-15° à +8°).',
      createTip: 'Descends sur tes jambes, lève la pointe de la raquette et brosse le flanc gauche de la balle d’un coup sec.',
      gestureText: 'Marteau → Ta gauche',
      gestureAngle: -14,
      idealPitch: -6,
      pitchMin: -22,
      pitchMax: 12,
      idealYaw: 18,
      yawMin: 8,
      yawMax: 28,
      spinSpeed: 5.0,
      incomingD: 'M 95 156 Q 155 154 198 214 Q 292 145 418 214 Q 482 164 548 158',
      topServeD: 'M 26 64 Q 95 70 156 42',
      serveParam: 'tomahawk'
    },
    nospin: {
      figTitle: 'FIG. 02 — SIMULATEUR DE REBOND : SERVICE MOU / FEINTE SANS EFFET',
      rpmTag: 'ROTATION NULLE · ~2 TR/S (PIÈGE)',
      cardTag: 'EFFET 05 / MOU & FEINTE (NO-SPIN)',
      title: 'Le Service Mou : « le bluff qui te fait lever une balle de smash »',
      intro: 'Le serveur imite un énorme geste coupé, mais touche la balle à plat (ou près du manche) sans la faire tourner.',
      clue: 'Son plus « sec » à l’impact, on distingue le logo sur la balle en vol, et son geste rapide a lieu APRÈS que la balle est partie.',
      physics: 'La balle ne plonge PAS. Si tu ouvres ta raquette (+35°) en croyant à un coupé, elle monte en cloche juste derrière le filet !',
      returnTip: 'Garde ta raquette quasi verticale (-10° à +10°) et pousse sèchement vers l’avant (flip) pour punir le bluff.',
      createTip: 'Prépare exactement ton service coupé, mais frappe doucement près du manche sans frotter, puis exagère la fin du geste.',
      gestureText: 'Feinte à plat •',
      gestureAngle: 4,
      idealPitch: -2,
      pitchMin: -15,
      pitchMax: 12,
      idealYaw: 0,
      yawMin: -15,
      yawMax: 15,
      spinSpeed: 0.3,
      incomingD: 'M 95 160 Q 158 152 204 214 Q 300 158 408 214 Q 472 174 548 166',
      topServeD: 'M 26 53 Q 93 53 156 53',
      serveParam: 'nospin'
    }
  };

  let activeSpinKey = 'backspin';
  const pitchSlider = document.getElementById('lab-pitch-slider');
  const yawSlider = document.getElementById('lab-yaw-slider');
  const pitchOut = document.getElementById('lab-pitch-out');
  const yawOut = document.getElementById('lab-yaw-out');
  const verdictBox = document.getElementById('lab-verdict-box');
  const verdictTitle = document.getElementById('lab-verdict-title');
  const verdictDesc = document.getElementById('lab-verdict-desc');
  const try3dLink = document.getElementById('lab-try-3d-link');

  const svgIncoming = document.getElementById('svg-incoming-path');
  const svgReturn = document.getElementById('svg-return-path');
  const svgReceiverPaddle = document.getElementById('svg-receiver-paddle');
  const svgServerGesture = document.getElementById('svg-server-gesture');
  const svgTopServe = document.getElementById('svg-top-serve-path');
  const svgTopReturn = document.getElementById('svg-top-return-path');
  const svgTopDot = document.getElementById('svg-top-target-dot');
  const svgAnimBall = document.getElementById('svg-anim-ball');

  let currentReturnMeta = { status: 'good', endX: 210, endY: 214, ctrlX: 410, ctrlY: 132 };

  function evaluateLab() {
    if (!pitchSlider || !yawSlider) return;
    const sp = SPINS[activeSpinKey];
    const pitch = Number(pitchSlider.value);
    const yaw = Number(yawSlider.value);

    const pitchLabel = pitch > 4 ? `+${pitch}° Ouverte` : pitch < -4 ? `${pitch}° Fermée` : `${pitch}° Neutre`;
    const yawLabel = yaw > 3 ? `+${yaw}° Droite` : yaw < -3 ? `${yaw}° Gauche` : '0° Plein centre';
    if (pitchOut) pitchOut.textContent = pitchLabel;
    if (yawOut) yawOut.textContent = yawLabel;

    if (svgReceiverPaddle) {
      svgReceiverPaddle.setAttribute('transform', `translate(554, 166) rotate(${-pitch})`);
    }

    // Check vertical trajectory (pitch vs spin)
    let status = 'good';
    let title = 'Remise propre sur la table !';
    let desc = 'Ton inclinaison et ta visée neutralisent parfaitement l’effet adverse : balle basse et placée.';
    let returnD = 'M 548 166 Q 405 132 205 214';
    let strokeVar = 'var(--success)';

    if (pitch < sp.pitchMin) {
      if (activeSpinKey === 'backspin') {
        status = 'bad';
        title = 'Filet direct ! Raquette pas assez ouverte';
        desc = `Avec seulement ${pitch}°, la rotation arrière tire la balle vers le tapis. Monte le curseur vers +${sp.idealPitch}° (plateau ouvert) !`;
        returnD = 'M 548 166 Q 445 188 334 206';
        strokeVar = 'var(--danger)';
      } else {
        status = 'bad';
        title = 'Écrasée dans le filet ! Raquette trop fermée';
        desc = `À ${pitch}°, tu étouffes complètement la balle vers ta propre moitié de table. Relève légèrement l’angle vers ${sp.idealPitch}°.`;
        returnD = 'M 548 166 Q 450 192 334 208';
        strokeVar = 'var(--danger)';
      }
    } else if (pitch > sp.pitchMax) {
      if (activeSpinKey === 'nospin') {
        status = 'warn';
        title = 'Piégé ! Balle « cloche » trop haute (punie par un smash)';
        desc = `Tu as ouvert à +${pitch}° en croyant qu’elle était coupée ! Comme elle est molle, elle monte à 35 cm au-dessus du filet : cadeau pour l’adversaire.`;
        returnD = 'M 548 166 Q 380 42 225 214';
        strokeVar = 'var(--warn)';
      } else {
        status = 'bad';
        title = 'Faute dehors (trop longue) ! Raquette trop ouverte';
        desc = `À +${pitch}°, l’effet fait grimper la balle sur ton caoutchouc et l’expédie derrière la ligne de fond adverse. Ferme vers ${sp.idealPitch}° !`;
        returnD = 'M 548 166 Q 350 58 42 155';
        strokeVar = 'var(--danger)';
      }
    }

    // Check lateral deviation (top-down inset)
    const naturalKick = activeSpinKey === 'pendulum' ? 18 : activeSpinKey === 'tomahawk' ? -18 : 0;
    const netLateral = naturalKick + yaw; // in degrees -> map to y offset in top-down [24..82], center=53
    const topTargetY = Math.max(16, Math.min(90, 53 + netLateral * 1.15));
    if (svgTopReturn) {
      svgTopReturn.setAttribute('d', `M 156 ${activeSpinKey === 'pendulum' ? 64 : activeSpinKey === 'tomahawk' ? 42 : 53} Q 100 ${53 + netLateral * 0.55} 34 ${topTargetY.toFixed(1)}`);
    }
    if (svgTopDot) {
      svgTopDot.setAttribute('cy', topTargetY.toFixed(1));
    }

    if (status === 'good' && (yaw < sp.yawMin || yaw > sp.yawMax)) {
      status = 'bad';
      strokeVar = 'var(--danger)';
      if (activeSpinKey === 'pendulum') {
        title = 'Faute latérale sur le côté ! Tu as mangé l’effet Pioche';
        desc = 'Ton hauteur est bonne, mais la balle fuit dehors sur ta droite ! Règle la visée latérale vers la gauche (-18°) pour revenir plein table.';
      } else if (activeSpinKey === 'tomahawk') {
        title = 'Faute latérale sur le côté ! Tu as mangé l’effet Marteau';
        desc = 'Bonne hauteur, mais le marteau fait fuir la balle dehors à gauche ! Vise vers la droite (+18°) pour compenser.';
      } else {
        title = 'Faute latérale : tu vises trop au bord !';
        desc = 'Il n’y a pas d’effet latéral sur ce service : garde ta visée proche du centre (entre -14° et +14°).';
      }
    }

    if (svgReturn) {
      svgReturn.setAttribute('d', returnD);
      svgReturn.setAttribute('stroke', strokeVar);
    }
    if (svgTopReturn) svgTopReturn.setAttribute('stroke', strokeVar);
    if (svgTopDot) svgTopDot.setAttribute('fill', strokeVar);

    if (verdictBox) {
      verdictBox.className = `lab-verdict ${status === 'good' ? 'is-good' : status === 'warn' ? 'is-warn' : 'is-bad'}`;
    }
    if (verdictTitle) verdictTitle.textContent = title;
    if (verdictDesc) verdictDesc.textContent = desc;

    currentReturnMeta = { status, returnD };
  }

  function selectSpinTab(spinKey, autoSetIdeal = false) {
    if (!SPINS[spinKey]) return;
    activeSpinKey = spinKey;
    const sp = SPINS[spinKey];

    const tabs = [...document.querySelectorAll('#spin-tablist [role="tab"]')];
    const panel = document.getElementById('spin-tabpanel');
    tabs.forEach((t) => {
      const sel = t.dataset.spin === spinKey;
      t.setAttribute('aria-selected', String(sel));
      t.tabIndex = sel ? 0 : -1;
      if (sel && panel) panel.setAttribute('aria-labelledby', t.id);
    });

    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setTxt('lab-fig-title', sp.figTitle);
    setTxt('lab-rpm-tag', sp.rpmTag);
    setTxt('spin-card-tag', sp.cardTag);
    setTxt('spin-card-title', sp.title);
    setTxt('spin-card-intro', sp.intro);
    setTxt('spin-clue', sp.clue);
    setTxt('spin-physics', sp.physics);
    setTxt('spin-return', sp.returnTip);
    setTxt('spin-create', sp.createTip);
    if (svgServerGesture) svgServerGesture.textContent = sp.gestureText;
    if (svgIncoming) svgIncoming.setAttribute('d', sp.incomingD);
    if (svgTopServe) svgTopServe.setAttribute('d', sp.topServeD);
    if (try3dLink) try3dLink.href = `simulateur.html?serve=${sp.serveParam}`;

    if (pitchSlider && yawSlider) {
      if (autoSetIdeal) {
        pitchSlider.value = String(sp.idealPitch);
        yawSlider.value = String(sp.idealYaw);
      } else {
        // Default beginner reflex (neutral 0° or overly open on no-spin) so user sees why beginners miss or can adjust!
        pitchSlider.value = spinKey === 'nospin' ? '34' : '2';
        yawSlider.value = '0';
      }
    }
    evaluateLab();
  }

  // Accessible keyboard arrow navigation on tablist (MWG selection follows focus)
  const spinTablist = document.getElementById('spin-tablist');
  if (spinTablist) {
    const tabs = [...spinTablist.querySelectorAll('[role="tab"]')];
    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => selectSpinTab(tab.dataset.spin, false));
      tab.addEventListener('keydown', (e) => {
        let nextIdx = -1;
        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = tabs.length - 1;
        if (nextIdx >= 0) {
          e.preventDefault();
          tabs[nextIdx].focus();
          selectSpinTab(tabs[nextIdx].dataset.spin, false);
          tabs[nextIdx].scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      });
    });
  }

  pitchSlider?.addEventListener('input', evaluateLab);
  yawSlider?.addEventListener('input', evaluateLab);
  document.getElementById('lab-auto-fix')?.addEventListener('click', () => {
    const sp = SPINS[activeSpinKey];
    if (pitchSlider && yawSlider) {
      pitchSlider.value = String(sp.idealPitch);
      yawSlider.value = String(sp.idealYaw);
      evaluateLab();
    }
  });

  // Start initial state with ideal angle on backspin so first impression is clear
  selectSpinTab('backspin', true);

  // Smooth SVG ball animation loop with WCAG 2.2.2 Pause/Play control & prefers-reduced-motion respect
  const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let labPaused = prefersReducedMotion.matches;
  const animBtn = document.getElementById('lab-anim-toggle');
  if (animBtn) {
    animBtn.textContent = labPaused ? 'Lire l’animation' : 'Pause animation';
    animBtn.addEventListener('click', () => {
      labPaused = !labPaused;
      animBtn.textContent = labPaused ? 'Lire l’animation' : 'Pause animation';
    });
  }

  let animT = 0;
  let lastFrame = performance.now();
  function tickLabSvg(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    if (!labPaused && svgAnimBall && svgIncoming && svgReturn) {
      animT = (animT + dt * 0.48) % 1;
      const inLen = svgIncoming.getTotalLength();
      const retLen = svgReturn.getTotalLength();
      let pt;
      if (animT < 0.56) {
        pt = svgIncoming.getPointAtLength((animT / 0.56) * inLen);
      } else {
        pt = svgReturn.getPointAtLength(((animT - 0.56) / 0.44) * retLen);
      }
      const rot = (now * 0.35 * (SPINS[activeSpinKey]?.spinSpeed || 1)) % 360;
      svgAnimBall.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)}) rotate(${rot.toFixed(1)})`);
    }
    requestAnimationFrame(tickLabSvg);
  }
  requestAnimationFrame(tickLabSvg);

  /* --------------------------------------------------------------------------
     5. Module 03 : Filtre des Services
     -------------------------------------------------------------------------- */
  const serviceCards = [...document.querySelectorAll('#services-grid .service-card')];
  const serviceCount = document.getElementById('service-count');
  document.querySelectorAll('[data-service-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.serviceFilter;
      document.querySelectorAll('[data-service-filter]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      let visible = 0;
      serviceCards.forEach((card) => {
        const match = cat === 'all' || (card.dataset.category || '').split(' ').includes(cat);
        card.hidden = !match;
        if (match) visible += 1;
      });
      if (serviceCount) serviceCount.textContent = `${visible} service${visible > 1 ? 's' : ''} affiché${visible > 1 ? 's' : ''}`;
    });
  });

  /* --------------------------------------------------------------------------
     6. Module 04 : Vidéothèque Gratuite en Français (12 cours vérifiés)
     -------------------------------------------------------------------------- */
  const VIDEOS = [
    {
      id: 'Dht3Wt_3Fac',
      title: 'Tenir sa raquette et réussir le service réglementaire',
      channel: 'Jean-Philippe Gatien · Champion du Monde',
      cat: 'bases',
      catLabel: 'Bases & Prise',
      takeaway: 'La prise orthodoxe détendue (pouce/index) et la règle officielle du lancer de 16 cm main ouverte dans la phase descendante.'
    },
    {
      id: 'Et-wvy5rq-w',
      title: 'Les bases tactiques : fixer l’adversaire et varier le rythme',
      channel: 'Jean-Philippe Gatien',
      cat: 'bases',
      catLabel: 'Bases & Tactique',
      takeaway: 'Pourquoi jouer plusieurs fois au même endroit avant de changer brusquement d’angle est 10 fois plus efficace que tenter le coup gagnant d’entrée.'
    },
    {
      id: 'XPJ_s7nIq8E',
      title: '4 exercices simples pour améliorer ton contrôle de balle',
      channel: 'Entraînement Ping FR',
      cat: 'bases',
      catLabel: 'Bases & Contrôle',
      takeaway: 'Routines concrètes pour stabiliser tes frappes, bouger les jambes avant de frapper et réduire les fautes directes.'
    },
    {
      id: '0Qcz_ksHTDc',
      title: 'Découvrir et utiliser les 4 effets principaux (coupé, lifté, latéral, dévié)',
      channel: 'Sikana FR · FFTT',
      cat: 'effets',
      catLabel: 'Comprendre les Effets',
      takeaway: 'Comparaison visuelle côte à côte d’une balle sans effet, coupée, liftée et latérale au moment du rebond et sur la raquette adverse.'
    },
    {
      id: 'uqQcV4EO7U8',
      title: 'Apprendre le Tennis de Table : Les Effets expliqués de A à Z',
      channel: 'NSJTT Nantes',
      cat: 'effets',
      catLabel: 'Comprendre les Effets',
      takeaway: 'Où toucher la balle pour créer chaque rotation et comment la trajectoire réagit dès qu’on frotte au lieu de taper.'
    },
    {
      id: 'ucz6vCbDRvw',
      title: 'Comment faire un Topspin Coup Droit (sur balle coupée vs liftée)',
      channel: 'Sikana FR · Joé Seyfried',
      cat: 'effets',
      catLabel: 'Topspin & Effets',
      takeaway: 'Geste vertical vers le haut quand la balle adverse est coupée vs geste plus horizontal vers l’avant quand elle est déjà liftée.'
    },
    {
      id: 'iVwqcabDiI4',
      title: 'Le Service Coupé Droit : frotter finement et varier court / long',
      channel: 'NSJTT Nantes',
      cat: 'services',
      catLabel: 'Services',
      takeaway: 'Comment passer sous la balle d’un coup sec pour empêcher l’adversaire d’attaquer et alterner service court et long tendu.'
    },
    {
      id: 'NJlGXJ7YD8M',
      title: 'Le Service Pioche (Pendulum) : le service star expliqué aux débutants',
      channel: 'NSJTT Nantes',
      cat: 'services',
      catLabel: 'Services',
      takeaway: '2 ou 3 repères simples sur le coude et le poignet pour réussir un service pioche court ou long dès ta première séance.'
    },
    {
      id: 'CpzSwLGYV_g',
      title: 'Le Service Marteau (façon Félix Lebrun & Ovtcharov)',
      channel: 'NSJTT Nantes',
      cat: 'services',
      catLabel: 'Services',
      takeaway: 'Comment exécuter le marteau pour envoyer un effet latéral inverse gênant directement dans le revers d’un droitier.'
    },
    {
      id: 'BGPLQ_NqNUA',
      title: 'Service Latéral Droit : comment le servir et surtout le remettre',
      channel: 'NSJTT Nantes',
      cat: 'remises',
      catLabel: 'Remises',
      takeaway: 'Démonstration en situation réelle : pourquoi la balle fuit sur le côté au retour et comment contrer l’effet avec le coup droit.'
    },
    {
      id: 'YSr_ilks8-w',
      title: 'Le Service Rentrant : remise active en poussette piquée et flip revers',
      channel: 'NSJTT Nantes',
      cat: 'remises',
      catLabel: 'Remises',
      takeaway: 'Comment accompagner la balle en se servant de l’effet adverse plutôt que de subir en simple opposition.'
    },
    {
      id: 'vuIf2uUtKxM',
      title: 'Comment retourner 3 services piégeux (court coupé, mou, sans effet)',
      channel: 'Tactique & Stratégie TT',
      cat: 'remises',
      catLabel: 'Remises & Tactique',
      takeaway: 'Désamorcer la mise en jeu adverse sans forcer : pousser placé dans les angles ou flipper masqué dans le point faible.'
    }
  ];

  // Update the "Toutes (12)" filter button text dynamically
  const allVidBtn = document.querySelector('[data-video-cat="all"]');
  if (allVidBtn) allVidBtn.textContent = `Toutes (${VIDEOS.length})`;

  const videoGrid = document.getElementById('video-grid');
  const videoSearch = document.getElementById('video-search');
  const videoCount = document.getElementById('video-count');
  const videoEmpty = document.getElementById('video-empty');
  const videoResetBtn = document.getElementById('video-reset-btn');
  const videoDialog = document.getElementById('video-dialog');
  const videoEmbedContainer = document.getElementById('video-embed-container');

  let activeVideoCat = 'all';

  function fallbackThumbDataUri(title, catLabel) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 270"><rect width="480" height="270" fill="#081A29"/><rect x="16" y="16" width="448" height="238" rx="10" fill="#102639" stroke="#29495D"/><circle cx="240" cy="122" r="32" fill="#006E82"/><polygon points="232,107 232,137 256,122" fill="#FFFFFF"/><text x="240" y="186" text-anchor="middle" fill="#67D3E2" font-family="monospace" font-size="13">${catLabel}</text><text x="240" y="212" text-anchor="middle" fill="#E1F3FC" font-family="sans-serif" font-size="13">${title.slice(0, 44)}</text></svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }

  function openVideoModal(v) {
    if (!videoDialog || !videoEmbedContainer) return;
    const chEl = document.getElementById('video-modal-channel');
    const titleEl = document.getElementById('video-modal-title');
    const takeEl = document.getElementById('video-modal-takeaway');
    const extEl = document.getElementById('video-modal-ext');

    if (chEl) chEl.textContent = `${v.catLabel.toUpperCase()} · ${v.channel}`;
    if (titleEl) titleEl.textContent = v.title;
    if (takeEl) takeEl.textContent = `À retenir : ${v.takeaway}`;
    if (extEl) extEl.href = `https://www.youtube.com/watch?v=${v.id}`;

    videoEmbedContainer.innerHTML = '';
    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube-nocookie.com/embed/${v.id}?rel=0`;
    iframe.title = v.title;
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    iframe.allowFullscreen = true;
    videoEmbedContainer.append(iframe);
    videoDialog.showModal();
    addXP(5);
  }

  videoDialog?.addEventListener('close', () => {
    if (videoEmbedContainer) videoEmbedContainer.innerHTML = '';
  });

  function renderVideos() {
    if (!videoGrid) return;
    const q = (videoSearch?.value || '').trim().toLowerCase();
    videoGrid.innerHTML = '';
    let shown = 0;

    VIDEOS.forEach((v) => {
      const catOk = activeVideoCat === 'all' || v.cat === activeVideoCat;
      const qOk = !q || `${v.title} ${v.channel} ${v.takeaway} ${v.catLabel}`.toLowerCase().includes(q);
      if (!catOk || !qOk) return;
      shown += 1;

      const card = document.createElement('article');
      card.className = 'card video-card';

      const thumbBtn = document.createElement('button');
      thumbBtn.type = 'button';
      thumbBtn.className = 'video-thumb-btn';
      thumbBtn.setAttribute('aria-label', `Lire la vidéo : ${v.title}`);

      const img = document.createElement('img');
      img.src = `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`;
      img.alt = `Aperçu vidéo : ${v.title}`;
      img.loading = 'lazy';
      img.addEventListener('error', () => {
        img.src = fallbackThumbDataUri(v.title, v.catLabel);
      }, { once: true });

      const chTag = document.createElement('span');
      chTag.className = 'video-channel-tag';
      chTag.textContent = v.catLabel;

      const playBadge = document.createElement('span');
      playBadge.className = 'play-badge';
      playBadge.textContent = '▶ Regarder (FR)';

      thumbBtn.append(img, chTag, playBadge);
      thumbBtn.addEventListener('click', () => openVideoModal(v));

      const body = document.createElement('div');
      body.className = 'video-body';

      const meta = document.createElement('span');
      meta.className = 'eyebrow';
      meta.style.marginBottom = '0';
      meta.textContent = v.channel;

      const h3 = document.createElement('h3');
      h3.textContent = v.title;

      const p = document.createElement('p');
      p.textContent = v.takeaway;

      const actions = document.createElement('div');
      actions.className = 'video-actions';

      const watchBtn = document.createElement('button');
      watchBtn.type = 'button';
      watchBtn.className = 'btn small primary';
      watchBtn.textContent = '▶ Lire ici';
      watchBtn.addEventListener('click', () => openVideoModal(v));

      const extLink = document.createElement('a');
      extLink.className = 'btn small';
      extLink.href = `https://www.youtube.com/watch?v=${v.id}`;
      extLink.target = '_blank';
      extLink.rel = 'noopener noreferrer';
      extLink.textContent = 'YouTube ↗';

      actions.append(watchBtn, extLink);
      body.append(meta, h3, p, actions);
      card.append(thumbBtn, body);
      videoGrid.append(card);
    });

    if (videoCount) videoCount.textContent = `${shown} vidéo${shown > 1 ? 's' : ''} affichée${shown > 1 ? 's' : ''}`;
    if (videoEmpty) videoEmpty.hidden = shown > 0;
    if (videoResetBtn) videoResetBtn.hidden = activeVideoCat === 'all' && !q;
  }

  document.querySelectorAll('[data-video-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeVideoCat = btn.dataset.videoCat;
      document.querySelectorAll('[data-video-cat]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      renderVideos();
    });
  });

  videoSearch?.addEventListener('input', renderVideos);
  videoResetBtn?.addEventListener('click', () => {
    activeVideoCat = 'all';
    if (videoSearch) videoSearch.value = '';
    document.querySelectorAll('[data-video-cat]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.videoCat === 'all'));
    });
    renderVideos();
  });

  renderVideos();

  /* --------------------------------------------------------------------------
     7. Module 05 : Le Grand Quiz & Diagnostic du Coach (15 questions, 2 parcours)
     -------------------------------------------------------------------------- */
  const QUIZ_BANK = {
    spins: [
      {
        tag: 'Service Coupé',
        simHref: 'simulateur.html?serve=backspin',
        q: 'Ton adversaire passe sa raquette presque à l’horizontale SOUS la balle d’un coup sec. Elle arrive court derrière le filet. Que fais-tu ?',
        opts: [
          'Je mets ma raquette bien verticale et je tape à plat dedans.',
          'J’ouvre ma raquette vers le plafond (+35°) et je glisse doucement sous la balle (poussette).',
          'Je ferme ma raquette vers la table (-30°) pour bloquer.'
        ],
        answer: 1,
        explain: 'Exact ! Il a coupé la balle (rotation arrière). Si tu joues vertical ou fermé, elle plonge direct dans le filet. Ton plateau ouvert (+35°) compense la plongée.'
      },
      {
        tag: 'Service Pioche',
        simHref: 'simulateur.html?serve=pendulum',
        q: 'Face à un serveur droitier qui fait un service « Pioche », sa raquette balaie vers TA droite au contact. Où va gicler la balle sur ta raquette ?',
        opts: [
          'Elle va gicler vers MA droite : je dois donc viser le milieu ou ma gauche.',
          'Elle va gicler vers MA gauche : je dois viser tout à droite.',
          'Elle ne dévie qu’en l’air, pas sur ma raquette.'
        ],
        answer: 0,
        explain: 'Règle d’or du balayage : sur ton caoutchouc, la balle gicle toujours dans la direction où allait la raquette du serveur à l’impact (ici vers ta droite) !'
      },
      {
        tag: 'Feinte Service Mou',
        simHref: 'simulateur.html?serve=nospin',
        q: 'Le serveur fait un immense geste théâtral sous la balle… APRÈS que la balle a quitté sa raquette avec un bruit sec « poc ». Tu ouvres ta raquette à +40°. Résultat ?',
        opts: [
          'Ma remise rase le filet à la perfection.',
          'La balle va dans le filet.',
          'Ma balle monte en cloche toute haute et je me prends un smash !'
        ],
        answer: 2,
        explain: 'Le fameux faux-coupé ! Comme la balle n’avait aucun effet, ouvrir ta raquette à +40° agit comme un tremplin : tu lui lèves une balle de smash.'
      },
      {
        tag: 'Service Bombe Lifté',
        simHref: 'simulateur.html?serve=topspin',
        q: 'On te sert une bombe longue et liftée directement dans le revers. Tu n’as presque pas le temps d’armer. Quel est le geste le plus sûr ?',
        opts: [
          'Reculer de deux pas et couper sous la balle.',
          'Rester près de la table, fermer la raquette en toit (-25°) et faire un bloc court devant soi.',
          'Ouvrir la raquette vers le plafond pour amortir.'
        ],
        answer: 1,
        explain: 'Sur une balle rapide et liftée, l’effet et la vitesse sont déjà là : ferme ton angle (-25°) devant toi en bloc et laisse rebondir, la balle repartira vite toute seule !'
      },
      {
        tag: 'Service Marteau',
        simHref: 'simulateur.html?serve=tomahawk',
        q: 'Ton adversaire lève la pointe de sa raquette près de l’oreille (service Marteau) et fouette la balle vers TA gauche. Comment orientes-tu ta remise ?',
        opts: [
          'J’oriente ma face de raquette vers la droite / le centre de la table.',
          'Je vise plein coin gauche.',
          'Je souffle sur la balle pour annuler l’effet.'
        ],
        answer: 0,
        explain: 'Bien vu ! Sa raquette est allée vers ta gauche → la balle tire à gauche sur ton revêtement. En visant le centre-droit, ta balle atterrit pile sur la table.'
      },
      {
        tag: 'Créer un Service Court',
        simHref: 'simulateur.html?mode=serve&serve=backspin',
        q: 'Tu veux servir COUPÉ COURT (pour qu’elle rebondisse 2 fois chez l’adversaire et l’empêcher de smasher). Où doit tomber le 1er rebond de TON côté ?',
        opts: [
          'Tout près de ma propre ligne blanche de fond.',
          'Vers le milieu de mon demi-camp (assez proche du filet), avec une trajectoire basse.',
          'Le plus haut possible à 1 mètre au-dessus du filet.'
        ],
        answer: 1,
        explain: 'Si le 1er rebond est proche de ta ligne de fond, le service sortira long de l’autre côté. Pour servir court, fais rebondir vers le milieu de ton camp en rasant le filet.'
      },
      {
        tag: 'Topspin sur Coupé',
        simHref: 'simulateur.html?serve=backspin',
        q: 'Un service coupé sort long de la table : tu décides de l’attaquer en Topspin plutôt que de pousser. Comment adaptes-tu ton geste ?',
        opts: [
          'Je fléchis bien les genoux et je frotte la balle de BAS en Haut (geste plus vertical) en accélérant fort le poignet.',
          'Je ferme ma raquette à l’horizontale et je frappe tout droit.',
          'Je ralentis mon bras au moment de toucher la balle.'
        ],
        answer: 0,
        explain: 'Pour « soulever » une balle coupée en topspin, il faut passer sous son centre de gravité en pliant les jambes et brosser énergiquement vers le haut. Si tu ralentis, elle tombe au filet !'
      },
      {
        tag: 'Coupé-Latéral en Match',
        simHref: 'simulateur.html?serve=sidespin_cut',
        q: 'C’est 9–9 au dernier set. L’adversaire sert un effet latéral que tu as mal lu. Quelle cible te donne la plus grande marge de sécurité ?',
        opts: [
          'La ligne blanche extérieure à 2 cm du bord.',
          'Le plein centre de la table adverse.',
          'Un amorti juste derrière le filet les yeux fermés.'
        ],
        answer: 1,
        explain: 'Astuce de pro : la table fait 152,5 cm de large. En visant plein centre quand tu doutes sur la quantité d’effet latéral, tu t’offres 76 cm de marge d’erreur à gauche comme à droite !'
      }
    ],
    basics: [
      {
        tag: 'Prise de raquette',
        simHref: 'simulateur.html?mode=serve',
        q: 'Quelle pression dois-tu mettre dans tes doigts sur le manche en prise orthodoxe (shakehand) ?',
        opts: [
          '10/10 : serrer à fond pour que la raquette ne bouge jamais.',
          'Environ 3/10 : souple comme une poignée de main amicale, index posé en bas du caoutchouc.',
          'Tenir uniquement le bout du manche avec deux doigts.'
        ],
        answer: 1,
        explain: 'Une main détendue (3/10) libère le poignet, indispensable pour fouetter la balle au service et sentir le toucher sur les remises courtes.'
      },
      {
        tag: 'Règle officielle Service',
        simHref: 'simulateur.html?mode=serve',
        q: 'Quelle est la règle officielle obligatoire pour qu’un service soit valable en compétition comme entre amis ?',
        opts: [
          'Lancer la balle d’au moins 16 cm verticalement depuis la paume ouverte à plat, derrière la ligne de fond, sans la cacher.',
          'Frotter la balle directement dans ses doigts fermés au-dessus de la table.',
          'Faire rebondir la balle au sol avant de servir.'
        ],
        answer: 0,
        explain: 'Exact : paume plate ouverte, au-dessus du niveau de la table et derrière la ligne de fond, lancer vertical ≥ 16 cm et impact visible par le receveur !'
      },
      {
        tag: 'Zone Tactique N°1',
        simHref: 'simulateur.html?mode=match',
        q: 'Où se situe le « point d’hésitation » le plus gênant à viser chez presque tous les joueurs ?',
        opts: [
          'En plein sur son coup droit alors qu’il est déjà prêt.',
          'Au coude / à la hanche côté raquette (la frontière entre son coup droit et son revers).',
          'À 2 mètres en dehors de la table.'
        ],
        answer: 1,
        explain: 'Jouer « dans le coude » (ou plein ventre) oblige l’adversaire à se décaler en urgence pour choisir entre coup droit et revers : c’est l’arme tactique la plus rentable !'
      },
      {
        tag: 'Balle sous le filet',
        simHref: 'simulateur.html',
        q: 'Pourquoi est-il interdit par les lois de la physique de « smasher tout droit à plat » une balle plus basse que le haut du filet ?',
        opts: [
          'Parce que l’arbitre retire un point.',
          'Parce que la ligne droite entre une balle basse et la table adverse traverse le filet (ou sort dehors) : il faut brosser en topspin pour courber la trajectoire.',
          'Parce que la balle risque de casser.'
        ],
        answer: 1,
        explain: 'Tant qu’une balle est sous les 15,25 cm du filet, seule une trajectoire courbe (poussette douce ou effet lifté Magnus qui fait replonger la balle) peut passer le filet ET retomber sur la table.'
      },
      {
        tag: 'Position d’attente',
        simHref: 'simulateur.html?mode=match',
        q: 'Entre deux coups, où doit se replacer ta raquette ?',
        opts: [
          'Pendante le long des genoux pour reposer l’épaule.',
          'Haute devant le nombril (zone neutre), genoux fléchis et poids sur l’avant des pieds.',
          'Collée tout à droite en attendant uniquement des coups droits.'
        ],
        answer: 1,
        explain: 'Raquette haute devant le nombril = chemin deux fois plus court pour passer en revers ou en coup droit. À cette vitesse, tu gagnes un temps précieux.'
      },
      {
        tag: 'La 3e balle',
        simHref: 'simulateur.html?mode=serve',
        q: 'Qu’appelle-t-on « préparer sa 3e balle » quand c’est à toi de servir ?',
        opts: [
          'Garder une 3e balle dans sa poche au cas où.',
          'Anticiper l’endroit où va revenir la remise adverse grâce à l’effet de ton propre service pour attaquer tout de suite.',
          'Attendre 3 rebonds avant de frapper.'
        ],
        answer: 1,
        explain: 'C’est le secret du tennis de table ! Si tu sers pioche, tu SAIS que sa remise a 80 % de chances de revenir vers ta gauche/milieu : tu es déjà prêt à pivoter pour conclure.'
      },
      {
        tag: 'Jeu de jambes',
        simHref: 'simulateur.html?mode=match',
        q: 'La balle arrive à 50 cm sur ta droite. Quel déplacement te garde équilibré pour frapper juste ?',
        opts: [
          'Tendre le bras au maximum en restant les pieds collés au sol.',
          'Faire un rapide pas chassé latéral avec les deux pieds pour frapper la balle devant ton corps.',
          'Croiser les jambes en courant en arrière.'
        ],
        answer: 1,
        explain: 'Au ping, on dit « les pieds jouent avant le bras ». Un petit pas chassé garde tes épaules stables et place la balle dans ta zone de frappe idéale.'
      }
    ]
  };

  let quizTrack = 'spins';
  let quizIndex = 0;
  let quizScore = 0;
  let quizStreak = 0;
  let quizAnswered = false;

  const qMeta = document.getElementById('quiz-q-meta');
  const qTag = document.getElementById('quiz-q-tag');
  const qProg = document.getElementById('quiz-progress');
  const qProgBar = document.getElementById('quiz-progress-bar');
  const qTitle = document.getElementById('quiz-question-title');
  const qOpts = document.getElementById('quiz-options');
  const qExplain = document.getElementById('quiz-explanation');
  const qNextBtn = document.getElementById('quiz-next-btn');
  const qRestartBtn = document.getElementById('quiz-restart-btn');
  const qSimCta = document.getElementById('quiz-sim-cta');
  const coachImg = document.getElementById('quiz-coach-img');
  const coachSpeech = document.getElementById('quiz-coach-speech');
  const scoreLabel = document.getElementById('quiz-score-label');
  const streakLabel = document.getElementById('quiz-streak-label');

  function renderQuizQuestion() {
    const list = QUIZ_BANK[quizTrack];
    if (!list || !qOpts || !qTitle) return;

    if (quizIndex >= list.length) {
      // Final summary screen
      const pct = Math.round((quizScore / list.length) * 100);
      if (qMeta) qMeta.textContent = `BILAN DU PARCOURS · ${quizScore} / ${list.length} (${pct} %)`;
      if (qTag) qTag.textContent = pct >= 75 ? 'Prêt pour le match !' : 'En progression';
      qTitle.textContent = pct >= 75
        ? `Bravo ! Tu as décodé ${quizScore} situations sur ${list.length}.`
        : `Bon début : ${quizScore} sur ${list.length}. Les pièges d’effets rentrent vite avec la pratique !`;
      qOpts.innerHTML = '';
      if (qExplain) {
        qExplain.hidden = false;
        qExplain.className = `notice ${pct >= 75 ? 'success' : ''}`;
        qExplain.textContent = pct >= 75
          ? 'Tu as les bons réflexes théoriques. Passe maintenant sur le Simulateur 3D en mode « Retour de service » puis « Match 11 pts » pour ancrer le timing dans ta main !'
          : 'Astuce du coach : retourne 2 minutes sur le Labo des effets ci-dessus, puis lance le Simulateur 3D avec la « Vision Rayons-X » activée.';
      }
      if (coachImg) coachImg.src = pct >= 60 ? 'assets/img/coach-succes.jpg' : 'assets/img/coach-original.jpg';
      if (coachSpeech) {
        coachSpeech.textContent = pct >= 75
          ? 'Franchement propre ! Tu ne te feras plus avoir par le faux-coupé ni par la pioche. Viens me défier sur la table 3D !'
          : 'C’est normal de se tromper au début : au ping, l’effet est contre-intuitif. Refais un tour ou teste l’autre parcours !';
      }
      if (qNextBtn) qNextBtn.disabled = true;
      return;
    }

    const item = list[quizIndex];
    quizAnswered = false;
    const trackName = quizTrack === 'spins' ? 'PARCOURS EFFETS' : 'PARCOURS BASES';
    if (qMeta) qMeta.textContent = `${trackName} · QUESTION ${quizIndex + 1} / ${list.length}`;
    if (qTag) qTag.textContent = item.tag;
    if (qProg) {
      qProg.setAttribute('aria-valuemax', String(list.length));
      qProg.setAttribute('aria-valuenow', String(quizIndex + 1));
    }
    if (qProgBar) qProgBar.style.width = `${Math.round(((quizIndex + 1) / list.length) * 100)}%`;
    qTitle.textContent = item.q;
    if (qExplain) qExplain.hidden = true;
    if (qNextBtn) {
      qNextBtn.disabled = true;
      qNextBtn.textContent = quizIndex === list.length - 1 ? 'Voir mon bilan →' : 'Question suivante →';
    }
    if (qSimCta) qSimCta.href = item.simHref || 'simulateur.html';
    if (scoreLabel) scoreLabel.textContent = `${quizScore} / ${list.length}`;
    if (streakLabel) streakLabel.textContent = String(quizStreak);

    qOpts.innerHTML = '';
    const letters = ['A', 'B', 'C'];
    item.opts.forEach((optText, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quiz-opt';
      const keySpan = document.createElement('span');
      keySpan.className = 'quiz-opt-key';
      keySpan.textContent = letters[i];
      const txtSpan = document.createElement('span');
      txtSpan.textContent = optText;
      btn.append(keySpan, txtSpan);
      btn.addEventListener('click', () => handleQuizAnswer(i));
      qOpts.append(btn);
    });
  }

  function handleQuizAnswer(chosenIdx) {
    if (quizAnswered) return;
    quizAnswered = true;
    const list = QUIZ_BANK[quizTrack];
    const item = list[quizIndex];
    const buttons = [...qOpts.querySelectorAll('.quiz-opt')];

    const isRight = chosenIdx === item.answer;
    if (isRight) {
      quizScore += 1;
      quizStreak += 1;
      addXP(20);
      if (coachImg) coachImg.src = 'assets/img/coach-succes.jpg';
      if (coachSpeech) coachSpeech.textContent = 'Bien lu ! Tu as anticipé la réaction du caoutchouc comme un joueur de club.';
    } else {
      quizStreak = 0;
      if (coachImg) coachImg.src = 'assets/img/coach-astuce.jpg';
      if (coachSpeech) coachSpeech.textContent = 'Oups, piège classique ! Regarde l’explication en face : une fois que t’as compris l’angle, tu ne l’oublies plus.';
    }

    buttons.forEach((b, idx) => {
      b.disabled = true;
      if (idx === item.answer) b.classList.add('is-correct');
      else if (idx === chosenIdx) b.classList.add('is-wrong');
    });

    if (qExplain) {
      qExplain.hidden = false;
      qExplain.className = `notice ${isRight ? 'success' : 'danger'}`;
      qExplain.textContent = item.explain;
    }
    if (scoreLabel) scoreLabel.textContent = `${quizScore} / ${list.length}`;
    if (streakLabel) streakLabel.textContent = String(quizStreak);
    if (qNextBtn) {
      qNextBtn.disabled = false;
      qNextBtn.focus();
    }
  }

  qNextBtn?.addEventListener('click', () => {
    quizIndex += 1;
    renderQuizQuestion();
  });

  qRestartBtn?.addEventListener('click', () => {
    quizIndex = 0;
    quizScore = 0;
    quizStreak = 0;
    if (coachImg) coachImg.src = 'assets/img/coach-original.jpg';
    if (coachSpeech) coachSpeech.textContent = 'Nouveau départ ! Prends 2 secondes pour visualiser la raquette du serveur avant de cliquer.';
    renderQuizQuestion();
  });

  document.querySelectorAll('[data-quiz-track]').forEach((btn) => {
    btn.addEventListener('click', () => {
      quizTrack = btn.dataset.quizTrack;
      quizIndex = 0;
      quizScore = 0;
      quizStreak = 0;
      document.querySelectorAll('[data-quiz-track]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      if (coachImg) coachImg.src = 'assets/img/coach-original.jpg';
      renderQuizQuestion();
    });
  });

  renderQuizQuestion();

  /* --------------------------------------------------------------------------
     8. Recherche Rapide Globale (<dialog>)
     -------------------------------------------------------------------------- */
  const SEARCH_INDEX = [
    { title: 'Simulateur 3D — Jouer et renvoyer les services', desc: 'Jeu vidéo 3D avec ton avatar : modes Retour, Atelier Serveur et Match 11 pts', href: 'simulateur.html' },
    { title: 'Prise de raquette Shakehand (3/10)', desc: 'Comment tenir sa raquette sans bloquer le poignet', href: '#bases' },
    { title: 'Règle du lancer de service à 16 cm', desc: 'Main plate ouverte, derrière la ligne de fond', href: '#bases' },
    { title: 'Effet Coupé (Backspin) — Pourquoi je fais filet ?', desc: 'Ouvrir sa raquette à +35° en plateau', href: '#effets', spin: 'backspin' },
    { title: 'Effet Lifté (Topspin) — Pourquoi ma balle sort ?', desc: 'Fermer sa raquette à -25° en bloc couvert', href: '#effets', spin: 'topspin' },
    { title: 'Service Pioche (Pendulum) — Contrer l’effet latéral', desc: 'Viser vers la gauche / le centre quand sa raquette va à droite', href: '#effets', spin: 'pendulum' },
    { title: 'Service Marteau (Tomahawk — façon Félix Lebrun)', desc: 'Le servir et compenser la fuite côté revers', href: '#effets', spin: 'tomahawk' },
    { title: 'Faux Coupé / Service Mou sans effet', desc: 'Ne plus lever de balles hautes sur les feintes', href: '#effets', spin: 'nospin' },
    { title: 'Les 6 recettes de services & remises', desc: 'Fiches pratiques côte à côte : faire vs renvoyer', href: '#services' },
    { title: '12 Vidéos gratuites en français', desc: 'Jean-Philippe Gatien, Sikana FFTT, NSJTT Nantes', href: '#videos' },
    { title: 'Quiz Tactique & Lecture de service', desc: '15 mises en situation commentées par Coach Anthony', href: '#quiz' }
  ];

  const searchDialog = document.getElementById('search-dialog');
  const searchInput = document.getElementById('global-search-input');
  const searchResults = document.getElementById('global-search-results');

  function renderSearch(q = '') {
    if (!searchResults) return;
    const norm = q.trim().toLowerCase();
    const matches = SEARCH_INDEX.filter((item) => !norm || `${item.title} ${item.desc}`.toLowerCase().includes(norm));
    searchResults.innerHTML = '';
    if (!matches.length) {
      const li = document.createElement('li');
      li.className = 'muted';
      li.style.padding = '8px 4px';
      li.textContent = 'Aucun résultat trouvé. Essaie « coupé », « pioche », « filet » ou « 3D ».';
      searchResults.append(li);
      return;
    }
    matches.forEach((m) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = m.href;
      a.style.display = 'block';
      a.style.padding = '10px 12px';
      a.style.borderRadius = 'var(--radius-control)';
      a.style.border = '1px solid var(--line)';
      a.style.background = 'var(--bg)';
      a.style.textDecoration = 'none';
      const st = document.createElement('strong');
      st.style.display = 'block';
      st.style.color = 'var(--text)';
      st.style.fontSize = '14px';
      st.textContent = m.title;
      const sm = document.createElement('small');
      sm.textContent = m.desc;
      a.append(st, sm);
      a.addEventListener('click', () => {
        if (m.spin) selectSpinTab(m.spin, true);
        searchDialog?.close();
      });
      li.append(a);
      searchResults.append(li);
    });
  }

  document.getElementById('open-search-btn')?.addEventListener('click', () => {
    renderSearch('');
    if (searchInput) searchInput.value = '';
    searchDialog?.showModal();
  });
  searchInput?.addEventListener('input', () => renderSearch(searchInput.value));
})();
