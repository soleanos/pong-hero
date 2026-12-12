/* Pong Hero 3D — Moteur de simulation WebGL (Three.js) des services, effets Magnus et avatar 3D */
import * as THREE from './vendor/three.module.js';

(() => {
  'use strict';

  const storage = window.ADS?.storage ?? {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} }
  };

  // Fallback light-dismiss for <dialog closedby="any">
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
     1. Audio Synthétisé Web Audio (Toc celluloïd, frottement gomme, filet, point)
     -------------------------------------------------------------------------- */
  let soundEnabled = storage.get('ph-sound') !== 'off';
  let audioCtx = null;

  function ensureAudio() {
    if (!soundEnabled) return null;
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playSfx(kind) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'bounce') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.055);
    } else if (kind === 'paddle') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(540, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.065);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.start(now);
      osc.stop(now + 0.075);
    } else if (kind === 'net') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.linearRampToValueAtTime(85, now + 0.12);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (kind === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.08);
      osc.frequency.setValueAtTime(783.99, now + 0.16);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.start(now);
      osc.stop(now + 0.34);
    } else if (kind === 'lose') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(310, now);
      osc.frequency.linearRampToValueAtTime(195, now + 0.22);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  }

  /* --------------------------------------------------------------------------
     2. Constantes Physiques & Catalogue des Services
     -------------------------------------------------------------------------- */
  const TABLE_Y = 0.76;
  const HALF_W = 0.7625;
  const HALF_L = 1.37;
  const NET_H = 0.1525;
  const BALL_R = 0.025;
  const CONTACT_YB = TABLE_Y + BALL_R;
  const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const SERVE_CATALOG = {
    backspin: {
      id: 'backspin',
      name: 'Service Coupé Court',
      badge: 'COUPÉ (BACKSPIN) · ~68 TR/S',
      spinTop: -1.0,
      spinSide: 0.0,
      ay: -8.3,
      ax: 0.0,
      bounceZ: -0.46,
      targetZ: 0.56,
      targetX: 0.12,
      peakH: 0.19,
      dvzBounce: -0.45,
      clue: 'Geste du Coach : raquette couchée à l’horizontale qui tranche SOUS la balle.',
      failNet: 'Filet direct ! Mon service était COUPÉ : la balle tourne en arrière et plonge sur ton caoutchouc. Passe en « Plateau ouvert (+34°) » (touche 1) !',
      failLong: 'Un peu trop ouvert ou poussé trop fort ! Sur un coupé, garde environ +30° à +38° sans forcer.',
      successMsg: 'Superbe poussette ! Ton plateau ouvert (+34°) a annulé la rotation arrière : remise basse impossible à attaquer.'
    },
    topspin: {
      id: 'topspin',
      name: 'Service Bombe Lifté Long',
      badge: 'LIFTÉ RAPIDE (TOPSPIN) · ~78 TR/S',
      spinTop: 1.0,
      spinSide: 0.05,
      ay: -12.4,
      ax: 0.1,
      bounceZ: -0.96,
      targetZ: 1.12,
      targetX: -0.22,
      peakH: 0.21,
      dvzBounce: 0.65,
      clue: 'Geste du Coach : bras qui remonte vite en brossant le DESSUS de la balle, 1er rebond tout au fond.',
      failNet: 'Écrasée dans le filet ! Tu as trop fermé l’angle (-38°). Garde environ -24° en bloc.',
      failLong: 'Balle satellisée dehors ! Mon service était LIFTÉ : la balle grimpe sur ta raquette. Choisis « Bloc fermé (-26°) » (touche 3) !',
      successMsg: 'Bloc chirurgical ! En fermant ta raquette (-26°), tu as utilisé ma propre vitesse pour me prendre de court.'
    },
    pendulum: {
      id: 'pendulum',
      name: 'Service Pioche (Latéral)',
      badge: 'LATÉRAL PIOCHE · FUITE À DROITE',
      spinTop: -0.25,
      spinSide: 1.0,
      ay: -9.6,
      ax: 1.35,
      bounceZ: -0.64,
      targetZ: 0.82,
      targetX: 0.26,
      peakH: 0.21,
      dvzBounce: 0.0,
      clue: 'Geste du Coach : coude haut, balancier qui traverse vers TA DROITE au contact.',
      failSide: 'Piégé par la Pioche ! Ma raquette est allée vers TA droite, donc la balle a giclé dehors à droite. Active la visée « ← Gauche » (touche Q) !',
      failNet: 'Un poil bas ! La pioche a souvent un léger coupé : garde un angle neutre ou légèrement ouvert (+8° à +25°) et vise à gauche.',
      successMsg: 'Lecture parfaite ! Tu as compensé la fuite latérale en visant vers la gauche/centre : la balle revient plein table.'
    },
    tomahawk: {
      id: 'tomahawk',
      name: 'Service Marteau (Tomahawk)',
      badge: 'LATÉRAL MARTEAU · FUITE À GAUCHE',
      spinTop: 0.35,
      spinSide: -1.0,
      ay: -10.6,
      ax: -1.35,
      bounceZ: -0.78,
      targetZ: 0.94,
      targetX: -0.26,
      peakH: 0.21,
      dvzBounce: 0.25,
      clue: 'Geste du Coach : pointe de raquette haute près de l’oreille, coup de hache vers TA GAUCHE.',
      failSide: 'Marteau façon Lebrun ! Ma raquette a balayé vers TA gauche → ta balle est sortie à gauche. Active la visée « Droite → » (touche D) !',
      failLong: 'Attention, le marteau est souvent un peu lifté : évite le plateau grand ouvert, préfère Neutre (0°) ou Fermé (-15°) + Visée Droite !',
      successMsg: 'Magnifique contre sur le Marteau ! Visée à droite + raquette tenue : tu as désamorcé mon service.'
    },
    nospin: {
      id: 'nospin',
      name: 'Faux Coupé (Service Mou)',
      badge: 'SANS EFFET (FEINTE) · ~3 TR/S',
      spinTop: 0.0,
      spinSide: 0.0,
      ay: -9.81,
      ax: 0.0,
      bounceZ: -0.54,
      targetZ: 0.68,
      targetX: 0.0,
      peakH: 0.20,
      dvzBounce: 0.0,
      clue: 'Indice : impact à plat sec AVANT mon grand geste de cinéma ! La balle ne tourne presque pas.',
      failPopup: 'Piégé par le faux-coupé ! Tu as ouvert ta raquette (+34°) sur une balle SANS effet : tu m’as levé une cloche et j’ai smashé ! Choisis « Neutre / Flip (0°) » (touche 2).',
      successMsg: 'Tu n’es pas tombé dans le panneau ! Raquette neutre (0°) et frappe active : tu punis mon bluff.'
    },
    sidespin_cut: {
      id: 'sidespin_cut',
      name: 'Coupé-Latéral Rentrant',
      badge: 'COUPÉ + LATÉRAL GAUCHE · ~72 TR/S',
      spinTop: -0.82,
      spinSide: -0.88,
      ay: -8.7,
      ax: -1.15,
      bounceZ: -0.55,
      targetZ: 0.72,
      targetX: -0.18,
      peakH: 0.20,
      dvzBounce: -0.25,
      clue: 'Double effet : ma raquette passe DESSOUS et balaie vers TA gauche (service rentrant).',
      failNet: 'Tu as oublié la partie COUPÉE du service rentrant : ouvre ta raquette (+34°, touche 1) EN PLUS de viser à droite (touche D) !',
      failSide: 'Tu as relevé le coupé, mais l’effet rentrant a fait sortir ta balle à gauche ! Combine Plateau ouvert (1) + Visée Droite (D) !',
      successMsg: 'Niveau club débloqué ! Tu as combiné Plateau ouvert (+34°) + Visée Droite (+18°) pour dompter le double effet.'
    }
  };

  const GUIDED_ORDER = ['backspin', 'topspin', 'pendulum', 'nospin', 'tomahawk', 'sidespin_cut'];

  /* --------------------------------------------------------------------------
     3. Initialisation Scène Three.js, Table Officielle & Avatar 3D d'Anthony
     -------------------------------------------------------------------------- */
  const canvas = document.getElementById('pong-3d-canvas');
  const container = document.getElementById('canvas-container');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x081A29);
  scene.fog = new THREE.Fog(0x081A29, 5.5, 13.5);

  const camera = new THREE.PerspectiveCamera(44, 16 / 10, 0.1, 30);

  // Camera presets
  const CAM_VIEWS = {
    player: { pos: new THREE.Vector3(0, 1.66, 2.58), look: new THREE.Vector3(0, 0.82, -0.35), label: 'Caméra : Joueur' },
    high: { pos: new THREE.Vector3(0, 2.35, 2.32), look: new THREE.Vector3(0, 0.76, -0.15), label: 'Caméra : Tactique' },
    side: { pos: new THREE.Vector3(2.15, 1.52, 0.55), look: new THREE.Vector3(0, 0.84, -0.05), label: 'Caméra : Profil' },
    server: { pos: new THREE.Vector3(0.42, 1.68, 2.75), look: new THREE.Vector3(0, 0.82, -0.42), label: 'Caméra : Serveur 3D' }
  };
  let currentCamKey = 'player';
  const camTargetPos = CAM_VIEWS.player.pos.clone();
  const camTargetLook = CAM_VIEWS.player.look.clone();
  const camCurrentLook = CAM_VIEWS.player.look.clone();
  camera.position.copy(camTargetPos);
  camera.lookAt(camCurrentLook);

  // Lights
  const hemiLight = new THREE.HemisphereLight(0xEAF6FF, 0x1B3A52, 1.55);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xFFF7EA, 1.9);
  keyLight.position.set(1.8, 4.2, 2.6);
  keyLight.castShadow = true;
  keyLight.shadow.bias = -0.0015;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 10;
  keyLight.shadow.camera.left = -2.4;
  keyLight.shadow.camera.right = 2.4;
  keyLight.shadow.camera.top = 2.4;
  keyLight.shadow.camera.bottom = -2.4;
  scene.add(keyLight);

  const frontFillLight = new THREE.DirectionalLight(0xFFF4E8, 0.95);
  frontFillLight.position.set(-1.2, 2.2, 3.2);
  scene.add(frontFillLight);

  const rimLight = new THREE.DirectionalLight(0x67D3E2, 0.85);
  rimLight.position.set(-2.2, 2.4, -2.8);
  scene.add(rimLight);

  // Arena Floor & Surrounds
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x0C2336, roughness: 0.78, metalness: 0.08 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Subtle court carpet border around table
  const courtMat = new THREE.MeshStandardMaterial({ color: 0x113148, roughness: 0.85 });
  const courtCarpet = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 6.8), courtMat);
  courtCarpet.rotation.x = -Math.PI / 2;
  courtCarpet.position.y = 0.002;
  courtCarpet.receiveShadow = true;
  scene.add(courtCarpet);

  // Back training hall barriers
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0x132F46, roughness: 0.7 });
  for (let i = -2; i <= 2; i += 1) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.72, 0.05), barrierMat);
    b.position.set(i * 1.42, 0.36, -3.7);
    scene.add(b);
  }

  // Official Table Tennis Table
  const tableGroup = new THREE.Group();
  const topThickness = 0.045;
  const tableTopMat = new THREE.MeshStandardMaterial({ color: 0x0F4868, roughness: 0.42, metalness: 0.06 });
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2, topThickness, HALF_L * 2), tableTopMat);
  tableTop.position.y = TABLE_Y - topThickness / 2;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  tableGroup.add(tableTop);

  // White boundary lines & center line
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xF3F8FC });
  const lineY = TABLE_Y + 0.0012;
  const mkLine = (w, l, x, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), lineMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, lineY, z);
    tableGroup.add(m);
  };
  mkLine(HALF_W * 2, 0.02, 0, -HALF_L + 0.01);
  mkLine(HALF_W * 2, 0.02, 0, HALF_L - 0.01);
  mkLine(0.02, HALF_L * 2, -HALF_W + 0.01, 0);
  mkLine(0.02, HALF_L * 2, HALF_W - 0.01, 0);
  mkLine(0.008, HALF_L * 2, 0, 0);

  // Table apron & legs
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x091A28, roughness: 0.6, metalness: 0.3 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x5B768A, roughness: 0.45, metalness: 0.5 });
  const apron = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 1.9, 0.07, HALF_L * 1.92), frameMat);
  apron.position.y = TABLE_Y - topThickness - 0.035;
  tableGroup.add(apron);

  for (const sx of [-0.58, 0.58]) {
    for (const sz of [-1.05, 1.05]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, TABLE_Y - 0.06, 0.055), legMat);
      leg.position.set(sx, (TABLE_Y - 0.06) / 2, sz);
      leg.castShadow = true;
      tableGroup.add(leg);
    }
  }

  // Net & Posts
  const netMeshMat = new THREE.MeshStandardMaterial({
    color: 0x16384E,
    transparent: true,
    opacity: 0.62,
    roughness: 0.8,
    side: THREE.DoubleSide
  });
  const netBody = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2 + 0.16, NET_H - 0.015), netMeshMat);
  netBody.position.set(0, TABLE_Y + (NET_H - 0.015) / 2, 0);
  tableGroup.add(netBody);

  const netTape = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2 + 0.16, 0.016, 0.008), lineMat);
  netTape.position.set(0, TABLE_Y + NET_H - 0.008, 0);
  tableGroup.add(netTape);

  for (const sx of [-(HALF_W + 0.08), HALF_W + 0.08]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, NET_H + 0.04, 12), frameMat);
    post.position.set(sx, TABLE_Y + NET_H / 2, 0);
    tableGroup.add(post);
  }
  scene.add(tableGroup);

  /* --------------------------------------------------------------------------
     4. Factory Raquette 3D & Avatar 3D Stylisé d'Anthony (Mascotte Pixar-style)
     -------------------------------------------------------------------------- */
  function createRacketMesh(scale = 1) {
    const g = new THREE.Group();
    const bladeGeo = new THREE.CylinderGeometry(0.082, 0.082, 0.007, 28);
    bladeGeo.rotateX(Math.PI / 2);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xC99A6B, roughness: 0.65 });
    const blade = new THREE.Mesh(bladeGeo, woodMat);
    g.add(blade);

    const redMat = new THREE.MeshStandardMaterial({ color: 0xD12C38, roughness: 0.38 });
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x1B2228, roughness: 0.42 });
    const rubGeo = new THREE.CylinderGeometry(0.080, 0.080, 0.003, 28);
    rubGeo.rotateX(Math.PI / 2);

    const redFace = new THREE.Mesh(rubGeo, redMat);
    redFace.position.z = 0.0045;
    g.add(redFace);

    const blackFace = new THREE.Mesh(rubGeo, blackMat);
    blackFace.position.z = -0.0045;
    g.add(blackFace);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.095, 0.02), woodMat);
    handle.position.y = -0.11;
    g.add(handle);

    g.scale.setScalar(scale);
    return g;
  }

  function createAnthonyAvatar3D() {
    const root = new THREE.Group();

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xF7C7A8, roughness: 0.48 });
    const beardMat = new THREE.MeshStandardMaterial({ color: 0x9B7056, roughness: 0.78 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x623D28, roughness: 0.56 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: 0x243D5C, roughness: 0.6 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x162231, roughness: 0.75 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xAEBFD0, roughness: 0.5 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x14181E, roughness: 0.25, metalness: 0.2 });
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xDCE6EE, roughness: 0.2, metalness: 0.85 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 0.3 });
    const irisMat = new THREE.MeshStandardMaterial({ color: 0x4C7A57, roughness: 0.3 });

    // Legs & Sneakers
    for (const sx of [-0.12, 0.12]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.42, 8, 12), pantsMat);
      leg.position.set(sx, 0.34, 0);
      leg.castShadow = true;
      root.add(leg);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.22), jacketMat);
      shoe.position.set(sx, 0.05, 0.04);
      root.add(shoe);
    }

    // Torso (Navy Coach Tracksuit)
    const bodyGroup = new THREE.Group();
    bodyGroup.position.y = 0.78;
    root.add(bodyGroup);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.34, 10, 16), jacketMat);
    torso.castShadow = true;
    bodyGroup.add(torso);

    // Tracksuit zipper & white collar tee
    const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.44, 0.02), stripeMat);
    zipper.position.set(0, 0.01, 0.205);
    bodyGroup.add(zipper);

    // Silver Coach Whistle on Lanyard!
    const whistle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.052, 0.028), silverMat);
    whistle.position.set(0, -0.02, 0.225);
    bodyGroup.add(whistle);

    // Stylized Pixar-proportioned Head
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.47, 0.02);
    bodyGroup.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.235, 24, 20), skinMat);
    head.scale.set(0.96, 1.04, 0.94);
    headGroup.add(head);

    // Short Beard Stubble Overlay on Lower Jaw (pushed slightly forward to avoid rear clipping)
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.236, 20, 14, 0, Math.PI, Math.PI * 0.56, Math.PI * 0.38), beardMat);
    beard.rotation.y = -Math.PI * 0.0;
    beard.scale.set(0.955, 1.01, 0.95);
    beard.position.set(0, -0.01, 0.012);
    headGroup.add(beard);

    // Nose & Smile
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), skinMat);
    nose.position.set(0, -0.01, 0.226);
    headGroup.add(nose);

    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.009, 8, 16, Math.PI), whiteMat);
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.072, 0.208);
    headGroup.add(smile);

    // Ears
    for (const sx of [-0.225, 0.225]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), skinMat);
      ear.position.set(sx, 0.0, 0);
      headGroup.add(ear);
    }

    // Full Rear + Top Stylized Brown Hair Cap (tilted backward so rear head is 100% covered with zero z-fighting!)
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.248, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.64), hairMat);
    hairCap.scale.set(0.99, 1.06, 0.99);
    hairCap.position.set(0, 0.015, -0.014);
    hairCap.rotation.x = -0.34;
    headGroup.add(hairCap);

    // Smooth Swept-Up Hair Waves
    const tuftOffsets = [
      [-0.08, 0.235, 0.08, 0.35],
      [-0.01, 0.258, 0.10, 0.12],
      [0.06, 0.250, 0.09, -0.22],
      [0.12, 0.218, 0.06, -0.45],
      [0.0, 0.245, -0.02, 0.05]
    ];
    for (const [hx, hy, hz, rz] of tuftOffsets) {
      const tuft = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.07, 6, 10), hairMat);
      tuft.position.set(hx, hy, hz);
      tuft.rotation.z = rz;
      tuft.rotation.x = 0.28;
      headGroup.add(tuft);
    }

    // Eyebrows, Green Eyes & Black Round Eyeglasses!
    const pupils = [];
    for (const sx of [-0.082, 0.082]) {
      const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 12), whiteMat);
      eyeWhite.scale.set(1, 1.05, 0.55);
      eyeWhite.position.set(sx, 0.032, 0.198);
      headGroup.add(eyeWhite);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), irisMat);
      iris.scale.set(1, 1, 0.45);
      iris.position.set(sx, 0.032, 0.214);
      headGroup.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), glassMat);
      pupil.position.set(sx, 0.032, 0.222);
      headGroup.add(pupil);
      pupils.push({ mesh: pupil, baseX: sx, baseY: 0.032 });

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.018, 0.02), hairMat);
      brow.position.set(sx, 0.105, 0.205);
      brow.rotation.z = sx < 0 ? 0.08 : -0.08;
      headGroup.add(brow);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.0095, 10, 24), glassMat);
      rim.position.set(sx, 0.032, 0.225);
      headGroup.add(rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.011, 0.012), glassMat);
    bridge.position.set(0, 0.038, 0.225);
    headGroup.add(bridge);

    // Articulated Right Arm (Racket Arm — character's right is -X in local space when facing +Z)
    const rightShoulder = new THREE.Group();
    rightShoulder.position.set(-0.25, 0.14, 0.04);
    bodyGroup.add(rightShoulder);

    const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.26, 8, 10), jacketMat);
    rArm.position.set(-0.06, -0.11, 0.12);
    rArm.rotation.x = -0.75;
    rightShoulder.add(rArm);

    const rStripe = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.24, 0.018), stripeMat);
    rStripe.position.set(-0.11, -0.11, 0.12);
    rStripe.rotation.x = -0.75;
    rightShoulder.add(rStripe);

    const rHandPivot = new THREE.Group();
    rHandPivot.position.set(-0.08, -0.18, 0.26);
    rightShoulder.add(rHandPivot);

    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), skinMat);
    rHandPivot.add(rHand);

    const racket = createRacketMesh(1.05);
    racket.position.set(0, 0.09, 0.04);
    racket.rotation.y = Math.PI / 2;
    rHandPivot.add(racket);

    // Articulated Left Arm (16cm Toss Hand — character's left is +X when facing +Z)
    const leftShoulder = new THREE.Group();
    leftShoulder.position.set(0.25, 0.14, 0.04);
    bodyGroup.add(leftShoulder);

    const lArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.25, 8, 10), jacketMat);
    lArm.position.set(0.05, -0.12, 0.12);
    lArm.rotation.x = -0.65;
    leftShoulder.add(lArm);

    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), skinMat);
    lHand.scale.set(1.15, 0.55, 1.25); // Flat open palm for legal 16cm toss!
    lHand.position.set(0.06, -0.17, 0.26);
    leftShoulder.add(lHand);

    return {
      root,
      bodyGroup,
      headGroup,
      rightShoulder,
      rHandPivot,
      leftShoulder,
      lHand,
      pupils
    };
  }

  // Coach / Opponent 3D Avatar at far end (-Z, facing +Z)
  const farAvatar = createAnthonyAvatar3D();
  farAvatar.root.position.set(0, 0, -1.66);
  scene.add(farAvatar.root);

  // Near Player's Full 3D Avatar (shown in Mode 2 "À toi de servir !")
  const nearAvatar = createAnthonyAvatar3D();
  nearAvatar.root.position.set(0.18, 0, 1.66);
  nearAvatar.root.rotation.y = Math.PI; // Facing -Z across the table!
  nearAvatar.root.visible = false;
  scene.add(nearAvatar.root);

  // Player's Interactive First-Person 3D Paddle (shown in Mode 1 & Mode 3)
  const playerPaddleGroup = new THREE.Group();
  const playerPaddleMesh = createRacketMesh(1.18);
  playerPaddleGroup.add(playerPaddleMesh);

  // Direction & Angle 3D Arrow Gizmo attached to Player's Paddle
  const aimArrowMat = new THREE.MeshBasicMaterial({ color: 0x67D3E2, transparent: true, opacity: 0.82 });
  const aimShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.18, 8), aimArrowMat);
  aimShaft.rotation.x = -Math.PI / 2;
  aimShaft.position.z = -0.10;
  const aimTip = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.04, 10), aimArrowMat);
  aimTip.rotation.x = -Math.PI / 2;
  aimTip.position.z = -0.20;
  const aimNormalGroup = new THREE.Group();
  aimNormalGroup.add(aimShaft, aimTip);
  playerPaddleGroup.add(aimNormalGroup);

  playerPaddleGroup.position.set(0, 0.93, 1.25);
  scene.add(playerPaddleGroup);

  /* --------------------------------------------------------------------------
     5. Balle 3D Bi-Colore (Blanc/Orange) + Anneau Rayons-X + Traînée + Marqueur
     -------------------------------------------------------------------------- */
  const ballGroup = new THREE.Group();
  const ballWhite = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_R, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 0.3 })
  );
  const ballOrange = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_R, 24, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xF59E0B, roughness: 0.32 })
  );
  const ballSeam = new THREE.Mesh(
    new THREE.TorusGeometry(BALL_R * 1.005, 0.0022, 6, 24),
    new THREE.MeshBasicMaterial({ color: 0x153047 })
  );
  ballSeam.rotation.x = Math.PI / 2;

  const ballMesh = new THREE.Group();
  ballMesh.add(ballWhite, ballOrange, ballSeam);
  ballWhite.castShadow = true;
  ballGroup.add(ballMesh);

  // X-Ray Spin Axis Ring around ball
  const xrayRing = new THREE.Mesh(
    new THREE.TorusGeometry(BALL_R * 1.65, 0.0035, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0x67D3E2, transparent: true, opacity: 0.85 })
  );
  ballGroup.add(xrayRing);
  ballGroup.position.set(0, 0.96, -1.25);
  scene.add(ballGroup);

  // Bounce Spot Ring on Table
  const bounceRingMat = new THREE.MeshBasicMaterial({ color: 0x67D3E2, transparent: true, opacity: 0, side: THREE.DoubleSide });
  const bounceRing = new THREE.Mesh(new THREE.RingGeometry(0.025, 0.055, 24), bounceRingMat);
  bounceRing.rotation.x = -Math.PI / 2;
  bounceRing.position.y = TABLE_Y + 0.003;
  scene.add(bounceRing);

  // 3D Trajectory Ribbon Line
  const MAX_TRAIL = 56;
  const trailPositions = new Float32Array(MAX_TRAIL * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
  trailGeo.setDrawRange(0, 0);
  const trailMat = new THREE.LineBasicMaterial({ color: 0x67D3E2, transparent: true, opacity: 0.85 });
  const trailLine = new THREE.Line(trailGeo, trailMat);
  scene.add(trailLine);
  const trailPoints = [];

  function pushTrailPoint(vec) {
    trailPoints.push(vec.clone());
    if (trailPoints.length > MAX_TRAIL) trailPoints.shift();
    for (let i = 0; i < trailPoints.length; i += 1) {
      trailPositions[i * 3] = trailPoints[i].x;
      trailPositions[i * 3 + 1] = trailPoints[i].y;
      trailPositions[i * 3 + 2] = trailPoints[i].z;
    }
    trailGeo.attributes.position.needsUpdate = true;
    trailGeo.setDrawRange(0, trailPoints.length);
  }

  function clearTrail(hexColor = 0x67D3E2) {
    trailPoints.length = 0;
    trailGeo.setDrawRange(0, 0);
    trailMat.color.setHex(hexColor);
  }

  /* --------------------------------------------------------------------------
     6. État du Jeu, Contrôles & HUD
     -------------------------------------------------------------------------- */
  const state = {
    mode: 'return', // 'return' | 'serve' | 'match'
    phase: 'idle',  // 'idle' | 'toss' | 'in_play' | 'point_end'
    phaseTime: 0,
    slowMo: false,
    xray: true,
    playerScore: 0,
    coachScore: 0,
    streak: 0,
    guidedIdx: 0,
    activeServe: SERVE_CATALOG.backspin,
    matchServer: 'coach', // alternates every 2 points in match mode
    // Player racket controls
    pointerX: 0,
    pointerZ: 1.24,
    pitchDeg: 34,
    yawDeg: 0,
    swingAnim: 0,
    clickBoostTimer: 0,
    // Mode 2 (Player Serve Workshop) contact pad [-1..1]
    contactX: 0.0,
    contactY: 0.72, // bottom of ball = backspin by default
    // Ball physics state
    pos: new THREE.Vector3(0, 0.96, -1.28),
    vel: new THREE.Vector3(0, 0, 0),
    acc: new THREE.Vector3(0, -9.81, 0),
    spinTop: 0,
    spinSide: 0,
    lastHitter: 'coach', // 'coach' | 'player'
    bouncesOnServerHalf: 0,
    bouncesOnTargetHalf: 0,
    dvzFirstBounce: 0,
    firstBounceApplied: false,
    wasPopupReturn: false,
    rallyCount: 0
  };

  // UI Elements
  const elXp = document.getElementById('sim-xp-counter');
  const elScoreP = document.getElementById('score-player');
  const elScoreC = document.getElementById('score-coach');
  const elStreak = document.getElementById('score-streak');
  const elCoachAvatar = document.getElementById('sim-coach-avatar');
  const elCoachHeadline = document.getElementById('sim-coach-headline');
  const elCoachMsg = document.getElementById('sim-coach-message');
  const elHudMode = document.getElementById('hud-mode-label');
  const elHudSpin = document.getElementById('hud-spin-readout');
  const elHudRacket = document.getElementById('hud-racket-readout');
  const elCenterBanner = document.getElementById('hud-center-banner');
  const elPitchRange = document.getElementById('sim-pitch-range');
  const elYawRange = document.getElementById('sim-yaw-range');
  const elPitchOut = document.getElementById('sim-pitch-out');
  const elYawOut = document.getElementById('sim-yaw-out');
  const elGizmoSvg = document.getElementById('gizmo-paddle-svg');
  const elServeSelect = document.getElementById('drill-serve-select');
  const elPanelReturn = document.getElementById('panel-return-controls');
  const elPanelServe = document.getElementById('panel-serve-controls');
  const elQuickbar = document.getElementById('return-quickbar');
  const elServeTrigger = document.getElementById('serve-trigger-btn');

  function getXP() { return Number.parseInt(storage.get('ph-xp') || '0', 10) || 0; }
  function addXP(delta) {
    const next = Math.max(0, getXP() + delta);
    storage.set('ph-xp', String(next));
    if (elXp) elXp.textContent = `${next} pts`;
  }
  if (elXp) elXp.textContent = `${getXP()} pts`;

  let bannerTimer = null;
  function flashBanner(text, ms = 1900) {
    if (!elCenterBanner) return;
    elCenterBanner.textContent = text;
    elCenterBanner.hidden = false;
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { elCenterBanner.hidden = true; }, ms);
  }

  function setCoachFeedback(mood, headline, message) {
    if (elCoachAvatar) {
      elCoachAvatar.src = mood === 'happy'
        ? 'assets/img/coach-succes.jpg'
        : mood === 'oops'
          ? 'assets/img/coach-astuce.jpg'
          : 'assets/img/coach-original.jpg';
    }
    if (elCoachHeadline) elCoachHeadline.textContent = headline;
    if (elCoachMsg) elCoachMsg.textContent = message;
  }

  function updateScoreHud() {
    if (elScoreP) elScoreP.textContent = String(state.playerScore);
    if (elScoreC) elScoreC.textContent = String(state.coachScore);
    if (elStreak) elStreak.textContent = String(state.streak);
  }

  function syncRacketControls(pitch, yaw) {
    state.pitchDeg = Math.max(-40, Math.min(45, Math.round(pitch)));
    state.yawDeg = Math.max(-30, Math.min(30, Math.round(yaw)));

    if (elPitchRange) elPitchRange.value = String(state.pitchDeg);
    if (elYawRange) elYawRange.value = String(state.yawDeg);
    if (elPitchOut) elPitchOut.textContent = `${state.pitchDeg > 0 ? '+' : ''}${state.pitchDeg}°`;
    if (elYawOut) elYawOut.textContent = `${state.yawDeg > 0 ? '+' : ''}${state.yawDeg}°`;
    if (elGizmoSvg) elGizmoSvg.setAttribute('transform', `translate(32, 26) rotate(${-state.pitchDeg})`);

    const pTxt = state.pitchDeg > 12 ? `+${state.pitchDeg}° Ouverte` : state.pitchDeg < -12 ? `${state.pitchDeg}° Fermée` : `${state.pitchDeg}° Neutre`;
    const yTxt = state.yawDeg < -6 ? 'Gauche' : state.yawDeg > 6 ? 'Droite' : 'Centre';
    if (elHudRacket) elHudRacket.textContent = `${pTxt} · ${yTxt}`;

    // Sync quickbar pressed states
    document.querySelectorAll('[data-stance-pitch]').forEach((b) => {
      const target = Number(b.dataset.stancePitch);
      const active = Math.abs(state.pitchDeg - target) <= 8;
      b.setAttribute('aria-pressed', String(active));
    });
    document.querySelectorAll('[data-stance-yaw]').forEach((b) => {
      const target = Number(b.dataset.stanceYaw);
      const active = Math.abs(state.yawDeg - target) <= 6;
      b.setAttribute('aria-pressed', String(active));
    });
  }

  /* --------------------------------------------------------------------------
     7. Résolveur Cinématique Exact de Service à 2 Rebonds (Zéro Bug de Filet)
     -------------------------------------------------------------------------- */
  function computeTwoBounceShot({ x0, z0, zb1, z2, x2, ay, ax, peakH, dvzBounce }) {
    const eY = 0.86;
    const T2 = Math.sqrt((8 * peakH) / Math.abs(ay));
    const vy2Out = 0.5 * Math.abs(ay) * T2;
    const vz2 = (z2 - zb1) / T2;
    const dirSign = Math.sign(z2 - z0) || 1;
    const vz1 = dirSign * Math.max(1.8, Math.abs(vz2 - dvzBounce));
    const T1 = Math.max(0.08, Math.abs((zb1 - z0) / vz1));
    const y0 = Math.min(1.16, Math.max(0.86, CONTACT_YB + T1 * (vy2Out / eY + 0.5 * ay * T1)));
    const vy0 = (CONTACT_YB - y0 - 0.5 * ay * T1 * T1) / T1;
    const totalT = T1 + T2;
    const vx0 = (x2 - x0 - 0.5 * ax * totalT * totalT) / totalT;
    return { y0, vx0, vy0, vz1 };
  }

  /* --------------------------------------------------------------------------
     8. Lancement d'un Service (Coach 3D ou Joueur Avatar 3D)
     -------------------------------------------------------------------------- */
  function pickCoachServeSpec() {
    if (state.mode === 'match') {
      const keys = Object.keys(SERVE_CATALOG);
      return SERVE_CATALOG[keys[Math.floor(Math.random() * keys.length)]];
    }
    const sel = elServeSelect?.value || 'random_guided';
    if (sel === 'random_guided') {
      const key = GUIDED_ORDER[state.guidedIdx % GUIDED_ORDER.length];
      state.guidedIdx += 1;
      return SERVE_CATALOG[key];
    }
    return SERVE_CATALOG[sel] || SERVE_CATALOG.backspin;
  }

  function startPoint() {
    if (state.phase === 'toss' || state.phase === 'in_play') return;
    ensureAudio();

    const isPlayerServing = state.mode === 'serve' || (state.mode === 'match' && state.matchServer === 'player');
    state.phase = 'toss';
    state.phaseTime = 0;
    state.bouncesOnServerHalf = 0;
    state.bouncesOnTargetHalf = 0;
    state.firstBounceApplied = false;
    state.wasPopupReturn = false;
    state.rallyCount = 0;
    clearTrail(0x67D3E2);

    if (!isPlayerServing) {
      state.lastHitter = 'coach';
      state.activeServe = pickCoachServeSpec();
      const sp = state.activeServe;
      farAvatar.root.position.x = 0.08;
      state.pos.set(farAvatar.root.position.x + 0.16, 0.94, -1.32);
      ballGroup.position.copy(state.pos);

      const showHint = state.xray && state.mode !== 'match';
      if (elHudSpin) {
        elHudSpin.textContent = showHint
          ? `${sp.name} — ${sp.badge}`
          : 'Lecture réelle : observe le bras du Coach 3D au contact !';
      }
      setCoachFeedback(
        'neutral',
        showHint ? `Attention : ${sp.name}` : 'Lis mon geste de service !',
        showHint ? sp.clue : 'Vision Rayons-X désactivée : fixe ma raquette au moment précis de l’impact pour deviner l’effet.'
      );
    } else {
      state.lastHitter = 'player';
      nearAvatar.root.visible = true;
      playerPaddleGroup.visible = false;
      state.pos.set(nearAvatar.root.position.x - 0.16, 0.94, 1.34);
      ballGroup.position.copy(state.pos);
      if (elHudSpin) elHudSpin.textContent = 'Lancer réglementaire 16 cm en cours…';
    }
  }

  function executeCoachServeImpact() {
    const sp = state.activeServe;
    const x0 = farAvatar.root.position.x - 0.14;
    const z0 = -1.30;
    const shot = computeTwoBounceShot({
      x0,
      z0,
      zb1: sp.bounceZ,
      z2: sp.targetZ,
      x2: sp.targetX,
      ay: sp.ay,
      ax: sp.ax,
      peakH: sp.peakH,
      dvzBounce: sp.dvzBounce
    });

    state.pos.set(x0, shot.y0, z0);
    state.vel.set(shot.vx0, shot.vy0, shot.vz1);
    state.acc.set(sp.ax, sp.ay, 0);
    state.spinTop = sp.spinTop;
    state.spinSide = sp.spinSide;
    state.dvzFirstBounce = sp.dvzBounce;
    state.phase = 'in_play';
    playSfx('paddle');
  }

  function buildPlayerServeParams() {
    const brushMode = document.getElementById('serve-brush-select')?.value || 'heavy';
    const lenMode = document.getElementById('serve-length-select')?.value || 'short';

    // contactY: +1 is bottom (Sud = backspin), -1 is top (Nord = topspin)
    // contactX: +1 is right flank (Pioche = kicks -X on opponent), -1 is left flank (Marteau = kicks +X on opponent)
    const isFeint = brushMode === 'feint';
    const intensity = isFeint ? 0.08 : brushMode === 'heavy' ? 1.0 : 0.72;
    const spinTop = -state.contactY * intensity;
    const spinSide = state.contactX * intensity;

    const ay = -9.81 - spinTop * 2.4;
    const ax = -spinSide * 1.35;
    const zb1 = lenMode === 'short' ? 0.48 : 0.98;
    const z2 = lenMode === 'short' ? -0.48 : -1.08;
    const x2 = spinSide > 0.3 ? -0.24 : spinSide < -0.3 ? 0.24 : 0.05;
    const peakH = lenMode === 'short' ? 0.175 : 0.215;
    const dvzBounce = -spinTop * 0.35;

    return { spinTop, spinSide, ay, ax, zb1, z2, x2, peakH, dvzBounce, isFeint, lenMode };
  }

  function executePlayerServeImpact() {
    const p = buildPlayerServeParams();
    const x0 = nearAvatar.root.position.x + 0.14;
    const z0 = 1.30;
    const shot = computeTwoBounceShot({
      x0,
      z0,
      zb1: p.zb1,
      z2: p.z2,
      x2: p.x2,
      ay: p.ay,
      ax: p.ax,
      peakH: p.peakH,
      dvzBounce: p.dvzBounce
    });

    state.pos.set(x0, shot.y0, z0);
    state.vel.set(shot.vx0, shot.vy0, shot.vz1);
    state.acc.set(p.ax, p.ay, 0);
    state.spinTop = p.spinTop;
    state.spinSide = p.spinSide;
    state.dvzFirstBounce = p.dvzBounce;
    state.playerServeMeta = p;
    state.phase = 'in_play';
    playSfx('paddle');

    const rpm = Math.round(Math.hypot(p.spinTop, p.spinSide) * 74);
    if (elHudSpin) {
      elHudSpin.textContent = p.isFeint
        ? 'Feinte envoyée : geste coupé mais balle sans effet (~5 tr/s) !'
        : `Service envoyé : ~${rpm} tr/s · Rebond visé ${p.lenMode === 'short' ? 'COURT' : 'LONG'}`;
    }
  }

  /* --------------------------------------------------------------------------
     9. Contact Raquette Joueur (Retour d'effet réaliste) & IA Coach
     -------------------------------------------------------------------------- */
  function resolvePoint(winner, reasonTitle, coachDetail) {
    if (state.phase === 'point_end') return;
    state.phase = 'point_end';
    state.phaseTime = 0;

    if (winner === 'player') {
      state.playerScore += 1;
      state.streak += 1;
      addXP(15);
      playSfx('win');
      flashBanner(`✓ Point pour toi ! (${reasonTitle})`);
      setCoachFeedback('happy', reasonTitle, coachDetail);
      trailMat.color.setHex(0x88DAB0);
    } else {
      state.coachScore += 1;
      state.streak = 0;
      playSfx('lose');
      flashBanner(`✗ ${reasonTitle}`);
      setCoachFeedback('oops', reasonTitle, coachDetail);
      trailMat.color.setHex(0xFFA3B2);
    }

    // Match mode 11-point rules & service rotation every 2 points
    if (state.mode === 'match') {
      const totalPts = state.playerScore + state.coachScore;
      state.matchServer = Math.floor(totalPts / 2) % 2 === 0 ? 'coach' : 'player';
      const maxS = Math.max(state.playerScore, state.coachScore);
      const diff = Math.abs(state.playerScore - state.coachScore);
      if (maxS >= 11 && diff >= 2) {
        const wonMatch = state.playerScore > state.coachScore;
        if (wonMatch) addXP(60);
        flashBanner(wonMatch ? `🏆 VICTOIRE DU SET ${state.playerScore}–${state.coachScore} ! (+60 XP)` : `Fin du set : ${state.coachScore}–${state.playerScore} pour le Coach`, 3400);
        state.playerScore = 0;
        state.coachScore = 0;
        state.matchServer = 'coach';
      } else {
        const nextSrv = state.matchServer === 'player' ? 'À TOI de servir !' : 'Au Coach de servir';
        if (elHudSpin) elHudSpin.textContent = `Score ${state.playerScore}–${state.coachScore} · Prochain point : ${nextSrv}`;
      }
      syncAvatarVisibilityForMatch();
    }

    updateScoreHud();
  }

  function handlePlayerPaddleStrike() {
    state.swingAnim = 1.0;
    playSfx('paddle');
    clearTrail(0x67D3E2);

    const sp = state.activeServe;
    // Rubber reaction math: incoming backspin pulls ball down (-28°), topspin kicks ball up (+26°)
    const boostPitch = state.clickBoostTimer > 0 ? 4 : 0;
    const netPitch = state.pitchDeg + boostPitch + state.spinTop * 27;

    // Lateral rubber kick: spinSide > 0 (Pendulum) kicks toward +X (right); spinSide < 0 (Tomahawk) kicks toward -X (left)
    const sideKickX = state.spinSide * 0.66;
    const yawCompX = (state.yawDeg / 18) * 0.62;
    const crossAimX = -state.pos.x * 0.35;
    const finalTargetX = state.pos.x * 0.45 + crossAimX + sideKickX + yawCompX;

    state.lastHitter = 'player';
    state.bouncesOnServerHalf = 1; // Return only bounces on opponent's half!
    state.bouncesOnTargetHalf = 0;
    state.wasPopupReturn = false;
    state.rallyCount += 1;

    // Case A: Plunges into the NET! (netPitch < -12°)
    if (netPitch < -12) {
      const tNet = 0.24;
      state.vel.set((finalTargetX - state.pos.x) / 0.45, (TABLE_Y + 0.06 - state.pos.y - 0.5 * (-9.81) * tNet * tNet) / tNet, -state.pos.z / tNet);
      state.acc.set(0, -9.81, 0);
      state.pendingFailure = {
        type: 'net',
        msg: sp.failNet || 'Balle dans le filet ! Ouvre davantage ta raquette (+34°) quand la balle est coupée.'
      };
      return;
    }

    // Case B: No-spin bluff trap -> Pop-up high ball (incoming spin near 0, player opened paddle >= +24°)
    if (Math.abs(state.spinTop) < 0.15 && state.pitchDeg >= 23) {
      state.wasPopupReturn = true;
      const T = 0.68;
      const zLand = -0.58;
      const xLand = Math.max(-0.55, Math.min(0.55, finalTargetX));
      state.acc.set(0, -9.81, 0);
      state.vel.set((xLand - state.pos.x) / T, (CONTACT_YB - state.pos.y - 0.5 * (-9.81) * T * T) / T, (zLand - state.pos.z) / T);
      state.spinTop = 0.1;
      state.spinSide = 0;
      return;
    }

    // Case C: Flies LONG off the end of the table! (netPitch > 22°)
    if (netPitch > 22) {
      const T = 0.44;
      const zOut = -1.78;
      state.acc.set(0, -9.2, 0);
      state.vel.set((finalTargetX - state.pos.x) / T, (CONTACT_YB + 0.14 - state.pos.y - 0.5 * (-9.2) * T * T) / T, (zOut - state.pos.z) / T);
      state.pendingFailure = {
        type: 'long',
        msg: sp.failLong || 'Faute dehors (trop longue) ! La balle était liftée et a grimpé sur ta raquette : ferme ton angle (-26°, touche 3) !'
      };
      return;
    }

    // Case D: Good vertical arc — check if lateral spin sends it wide left/right or onto the table!
    const fastStroke = state.clickBoostTimer > 0;
    const T = fastStroke ? 0.39 : 0.47;
    const zLand = fastStroke ? -1.04 : -0.78;
    const outSide = Math.abs(finalTargetX) > HALF_W - 0.02;
    const ay = fastStroke ? -10.8 : -9.6;

    state.acc.set(0, ay, 0);
    state.vel.set((finalTargetX - state.pos.x) / T, (CONTACT_YB - state.pos.y - 0.5 * ay * T * T) / T, (zLand - state.pos.z) / T);
    state.spinTop = state.pitchDeg < -10 ? 0.45 : state.pitchDeg > 18 ? -0.45 : 0.25;
    state.spinSide = -state.yawDeg * 0.02;

    if (outSide) {
      state.pendingFailure = {
        type: 'side',
        msg: sp.failSide || `Faute latérale (${finalTargetX > 0 ? 'sortie à droite' : 'sortie à gauche'}) ! Compense avec les touches Q (Gauche) ou D (Droite).`
      };
    } else {
      state.pendingFailure = null;
    }
  }

  function handleCoachReplyOnTable() {
    // When player's ball lands on Coach's table (-Z):
    // 1) If it was a high pop-up on a no-spin bluff -> Coach SMASHES it past player!
    if (state.wasPopupReturn) {
      playSfx('paddle');
      clearTrail(0xFFA3B2);
      const T = 0.26;
      state.lastHitter = 'coach';
      state.bouncesOnServerHalf = 1;
      state.bouncesOnTargetHalf = 0;
      const targetX = state.pos.x > 0 ? -0.58 : 0.58;
      state.vel.set((targetX - state.pos.x) / T, (CONTACT_YB - state.pos.y - 0.5 * (-11) * T * T) / T, (1.15 - state.pos.z) / T);
      state.acc.set(0, -11, 0);
      setTimeout(() => {
        resolvePoint('coach', 'Punition : Smash du Coach !', SERVE_CATALOG.nospin.failPopup);
      }, 280);
      return;
    }

    // 2) In Mode 1 (Return Academy): landing a clean return wins the drill immediately with congratulations!
    if (state.mode === 'return') {
      const bonus = state.clickBoostTimer > 0 ? ' (Timing actif ⚡)' : '';
      resolvePoint('player', `Remise réussie${bonus} !`, state.activeServe.successMsg);
      return;
    }

    // 3) In Mode 2 (Player Serve Workshop): evaluate how effective the player's serve was!
    if (state.mode === 'serve' && state.rallyCount === 0) {
      evaluatePlayerServeMission();
      return;
    }

    // 4) In Mode 3 (11-pt Match): Coach rallies back (with 28% chance player's good shot scores an outright winner after 2+ exchanges!)
    const winChance = Math.min(0.75, 0.22 + state.rallyCount * 0.18 + (state.clickBoostTimer > 0 ? 0.15 : 0));
    if (Math.random() < winChance) {
      resolvePoint('player', 'Coup gagnant dans l’échange !', 'Belle tenue d’échange ! Tu as neutralisé le service puis pris le dessus.');
      return;
    }

    // Coach sends a topspin or chop rally ball back!
    playSfx('paddle');
    clearTrail(0x67D3E2);
    state.lastHitter = 'coach';
    state.bouncesOnServerHalf = 1;
    state.bouncesOnTargetHalf = 0;
    const isTopRally = Math.random() > 0.38;
    state.spinTop = isTopRally ? 0.72 : -0.68;
    state.spinSide = (Math.random() - 0.5) * 0.5;
    state.activeServe = isTopRally ? SERVE_CATALOG.topspin : SERVE_CATALOG.backspin;

    const targetX = (Math.random() - 0.5) * 0.86;
    const targetZ = 0.88;
    const T = 0.48;
    const ay = isTopRally ? -11.0 : -8.8;
    state.acc.set(0, ay, 0);
    state.vel.set((targetX - state.pos.x) / T, (CONTACT_YB - state.pos.y - 0.5 * ay * T * T) / T, (targetZ - state.pos.z) / T);
    if (elHudSpin) {
      elHudSpin.textContent = isTopRally
        ? 'Échange : le Coach renvoie LIFTÉ (ferme en bloc [3] !)'
        : 'Échange : le Coach renvoie COUPÉ (ouvre en poussette [1] !)';
    }
  }

  function evaluatePlayerServeMission() {
    const mission = document.getElementById('serve-mission-select')?.value || 'free';
    const meta = state.playerServeMeta || {};
    const rpm = Math.round(Math.hypot(meta.spinTop || 0, meta.spinSide || 0) * 74);
    const isShort = meta.lenMode === 'short';

    if (mission === 'm_short_cut') {
      if ((meta.spinTop || 0) < -0.45 && isShort) {
        resolvePoint('player', 'Mission 1 validée : Coupé court à 2 rebonds !', `Superbe ! ~${rpm} tr/s en rotation arrière + 1er rebond court : j’ai mis ma remise dans le filet !`);
      } else {
        resolvePoint('coach', 'Service trop facile à attaquer', 'Pour la Mission 1, clique tout en BAS de la sphère blanche (Pôle Sud = Coupé) ET choisis un 1er rebond « Court » !');
      }
      return;
    }
    if (mission === 'm_pendulum') {
      if ((meta.spinSide || 0) > 0.45) {
        resolvePoint('player', 'Mission 2 validée : Pioche latérale gagnante !', `Bien frotté sur le flanc droit (~${rpm} tr/s) ! La balle a giclé hors de mon coup droit.`);
      } else {
        resolvePoint('coach', 'Pas assez d’effet Pioche', 'Pour la Mission 2, place le curseur sur le FLANC DROIT de la sphère blanche en mode « Frotté fin » !');
      }
      return;
    }
    if (mission === 'm_tomahawk') {
      if ((meta.spinSide || 0) < -0.45 && !isShort) {
        resolvePoint('player', 'Mission 3 validée : Marteau long façon Lebrun !', `Énorme ! Effet marteau (~${rpm} tr/s) + profondeur longue : surpris plein revers !`);
      } else {
        resolvePoint('coach', 'Marteau incomplet', 'Pour la Mission 3, clique sur le FLANC GAUCHE de la sphère et sélectionne un 1er rebond « Long » !');
      }
      return;
    }
    if (mission === 'm_fake') {
      if (meta.isFeint) {
        resolvePoint('player', 'Mission 4 validée : Bluff du Faux-Coupé réussi !', 'Magnifique arnaque ! J’ai cru à un gros coupé, j’ai ouvert ma raquette et je t’ai donné une balle de smash.');
      } else {
        resolvePoint('coach', 'Ce n’était pas une feinte', 'Pour la Mission 4, sélectionne « Feinte à plat (Faux coupé) » dans le menu Type de toucher !');
      }
      return;
    }

    // Free practice mode
    if (meta.isFeint || rpm >= 32) {
      resolvePoint(
        'player',
        meta.isFeint ? 'Feinte sans effet réussie !' : `Service efficace (~${rpm} tr/s) !`,
        isShort
          ? 'Ton 1er rebond au milieu de ton camp garde la balle courte (2 rebonds en face) : impossible à smasher !'
          : 'Ton 1er rebond près de ta ligne de fond propulse une balle longue et rasante qui met la pression.'
      );
    } else {
      resolvePoint('coach', 'Service un peu trop neutre (~' + rpm + ' tr/s)', 'Éloigne le point d’impact du centre de la sphère blanche pour frotter davantage le bord de la balle !');
    }
  }

  /* --------------------------------------------------------------------------
     10. Boucle Physique 240 Hz & Animations 3D de l'Avatar
     -------------------------------------------------------------------------- */
  function animateAvatars(dt) {
    // Eye pupils track ball smoothly!
    for (const av of [farAvatar, nearAvatar]) {
      if (!av.root.visible) continue;
      const localBall = state.pos.clone().sub(av.root.position);
      const sign = av === nearAvatar ? -1 : 1;
      for (const p of av.pupils) {
        p.mesh.position.x = p.baseX + THREE.MathUtils.clamp(localBall.x * 0.015 * sign, -0.012, 0.012);
        p.mesh.position.y = p.baseY + THREE.MathUtils.clamp((localBall.y - 1.1) * 0.015, -0.01, 0.01);
      }
    }

    // Idle athletic bounce
    const t = performance.now() * 0.003;
    if (!prefersReducedMotion) {
      farAvatar.bodyGroup.position.y = 0.78 + Math.sin(t) * 0.012;
      nearAvatar.bodyGroup.position.y = 0.78 + Math.sin(t + 1.2) * 0.012;
    }

    // Toss & Serve Arm Animation!
    const isPlayerServing = state.mode === 'serve' || (state.mode === 'match' && state.matchServer === 'player');
    const activeServerAv = isPlayerServing ? nearAvatar : farAvatar;
    const dirZ = isPlayerServing ? -1 : 1;

    if (state.phase === 'toss') {
      const dur = 0.58;
      const u = Math.min(1, state.phaseTime / dur);
      // 16cm vertical ball toss arc above flat open palm!
      const tossArc = Math.sin(u * Math.PI) * 0.27;
      const baseX = activeServerAv.root.position.x + (isPlayerServing ? -0.15 : 0.15);
      const baseZ = isPlayerServing ? 1.32 : -1.32;
      state.pos.set(baseX, 0.94 + tossArc, baseZ);
      ballGroup.position.copy(state.pos);

      // Left toss arm lifts up
      activeServerAv.leftShoulder.rotation.x = -Math.sin(u * Math.PI) * 0.55;

      // Right racket arm coils into the specific serve preparation!
      const spId = isPlayerServing
        ? (state.contactX > 0.35 ? 'pendulum' : state.contactX < -0.35 ? 'tomahawk' : state.contactY < -0.3 ? 'topspin' : 'backspin')
        : state.activeServe.id;

      if (spId === 'pendulum') {
        activeServerAv.rightShoulder.rotation.set(-0.35 * u, 0, -0.65 * u);
        activeServerAv.rHandPivot.rotation.set(0, 0, -0.5 * u);
      } else if (spId === 'tomahawk') {
        activeServerAv.rightShoulder.rotation.set(-0.85 * u, 0.35 * u, 0.55 * u);
        activeServerAv.rHandPivot.rotation.set(0, 0, 0.8 * u);
      } else if (spId === 'topspin') {
        activeServerAv.rightShoulder.rotation.set(0.45 * u, 0, -0.25 * u);
      } else {
        // backspin / sidespin_cut / nospin fake preparation
        activeServerAv.rightShoulder.rotation.set(-0.55 * u, -0.2 * u, -0.3 * u);
        activeServerAv.rHandPivot.rotation.set(0.65 * u, 0, 0);
      }

      if (state.phaseTime >= dur) {
        if (isPlayerServing) executePlayerServeImpact();
        else executeCoachServeImpact();
      }
    } else {
      // Follow-through & rally tracking for Coach Avatar
      const swingDecay = Math.exp(-state.phaseTime * 5.5);
      if (state.phase === 'in_play' && state.phaseTime < 0.45) {
        const spId = state.activeServe.id;
        if (!isPlayerServing) {
          if (spId === 'pendulum') {
            farAvatar.rightShoulder.rotation.y = (1 - swingDecay) * 0.95;
          } else if (spId === 'tomahawk') {
            farAvatar.rightShoulder.rotation.y = -(1 - swingDecay) * 0.95;
          } else if (spId === 'topspin') {
            farAvatar.rightShoulder.rotation.x = -(1 - swingDecay) * 0.95;
          } else {
            // Sharp downward slice under ball (or exaggerated late flourish on nospin!)
            farAvatar.rightShoulder.rotation.x = -(1 - swingDecay) * 0.45;
            farAvatar.rightShoulder.rotation.y = (1 - swingDecay) * 0.4;
          }
        } else {
          nearAvatar.rightShoulder.rotation.x = -(1 - swingDecay) * 0.65;
          nearAvatar.rightShoulder.rotation.y = (1 - swingDecay) * 0.55;
        }
      } else {
        farAvatar.rightShoulder.rotation.x = THREE.MathUtils.lerp(farAvatar.rightShoulder.rotation.x, 0, dt * 8);
        farAvatar.rightShoulder.rotation.y = THREE.MathUtils.lerp(farAvatar.rightShoulder.rotation.y, 0, dt * 8);
        farAvatar.rightShoulder.rotation.z = THREE.MathUtils.lerp(farAvatar.rightShoulder.rotation.z, 0, dt * 8);
        farAvatar.rHandPivot.rotation.x = THREE.MathUtils.lerp(farAvatar.rHandPivot.rotation.x, 0, dt * 8);
        farAvatar.rHandPivot.rotation.z = THREE.MathUtils.lerp(farAvatar.rHandPivot.rotation.z, 0, dt * 8);
        nearAvatar.rightShoulder.rotation.set(0, 0, 0);
      }

      // Far avatar moves laterally to track incoming player shots!
      if (state.phase === 'in_play' && state.lastHitter === 'player') {
        farAvatar.root.position.x = THREE.MathUtils.lerp(farAvatar.root.position.x, THREE.MathUtils.clamp(state.pos.x, -0.75, 0.75), dt * 7.5);
      } else {
        farAvatar.root.position.x = THREE.MathUtils.lerp(farAvatar.root.position.x, 0.05, dt * 3);
      }
      void dirZ;
    }

    // Player 3D Paddle smooth positioning & orientation
    if (playerPaddleGroup.visible) {
      let targetX = state.pointerX;
      let targetY = 0.93;
      // Gentle beginner tracking assist when Coach's ball approaches receiver side
      if (state.phase === 'in_play' && state.lastHitter === 'coach' && state.pos.z > 0.1) {
        const assistStrength = state.mode === 'return' ? 0.62 : 0.35;
        targetX = THREE.MathUtils.lerp(state.pointerX, state.pos.x, assistStrength);
        targetY = THREE.MathUtils.clamp(state.pos.y, 0.80, 1.18);
      }
      playerPaddleGroup.position.x = THREE.MathUtils.lerp(playerPaddleGroup.position.x, targetX, dt * 18);
      playerPaddleGroup.position.y = THREE.MathUtils.lerp(playerPaddleGroup.position.y, targetY, dt * 16);

      state.swingAnim = Math.max(0, state.swingAnim - dt * 4.5);
      const swingPushZ = Math.sin(state.swingAnim * Math.PI) * 0.16;
      playerPaddleGroup.position.z = THREE.MathUtils.lerp(playerPaddleGroup.position.z, state.pointerZ - swingPushZ, dt * 18);

      // Apply exact pitch (open/closed) & yaw (left/right) rotations to 3D paddle!
      playerPaddleGroup.rotation.x = THREE.MathUtils.degToRad(state.pitchDeg);
      playerPaddleGroup.rotation.y = THREE.MathUtils.degToRad(-state.yawDeg);
      playerPaddleGroup.rotation.z = THREE.MathUtils.clamp(-playerPaddleGroup.position.x * 0.35, -0.35, 0.35);
    }
  }

  function stepBallPhysics(dt) {
    if (state.phase !== 'in_play') return;

    const subSteps = 6;
    const h = dt / subSteps;

    for (let s = 0; s < subSteps; s += 1) {
      const prevZ = state.pos.z;
      const prevY = state.pos.y;

      state.vel.x += state.acc.x * h;
      state.vel.y += state.acc.y * h;
      state.vel.z += state.acc.z * h;

      state.pos.x += state.vel.x * h;
      state.pos.y += state.vel.y * h;
      state.pos.z += state.vel.z * h;

      // 1. Net collision check at Z = 0
      if ((prevZ < 0 && state.pos.z >= 0) || (prevZ > 0 && state.pos.z <= 0)) {
        if (state.pos.y < TABLE_Y + NET_H + BALL_R * 0.55 && Math.abs(state.pos.x) <= HALF_W + 0.09) {
          playSfx('net');
          state.vel.z *= -0.25;
          state.vel.x *= 0.4;
          if (state.lastHitter === 'player') {
            const msg = state.pendingFailure?.msg || state.activeServe.failNet || 'Filet ! Ouvre davantage ta raquette (+34°) sur une balle coupée.';
            resolvePoint('coach', 'Filet sur ta remise !', msg);
          } else {
            resolvePoint('player', 'Faute filet du Coach', 'Le service a accroché le filet !');
          }
          return;
        }
      }

      // 2. Table Surface Bounce check
      const overTable = Math.abs(state.pos.x) <= HALF_W + BALL_R * 0.6 && Math.abs(state.pos.z) <= HALF_L + BALL_R * 0.6;
      if (overTable && prevY >= CONTACT_YB && state.pos.y < CONTACT_YB && state.vel.y < 0) {
        state.pos.y = CONTACT_YB;
        state.vel.y = -state.vel.y * 0.86;
        playSfx('bounce');

        // Show glowing bounce spot ring
        bounceRing.position.set(state.pos.x, TABLE_Y + 0.003, state.pos.z);
        bounceRingMat.opacity = 0.92;

        if (!state.firstBounceApplied) {
          state.vel.z += state.dvzFirstBounce;
          state.firstBounceApplied = true;
        } else {
          // Spin tangential kick on target table!
          state.vel.x += state.spinSide * (state.lastHitter === 'coach' ? 0.36 : -0.28);
        }

        const onPlayerHalf = state.pos.z > 0;
        if (state.lastHitter === 'coach') {
          if (!onPlayerHalf) state.bouncesOnServerHalf += 1;
          else state.bouncesOnTargetHalf += 1;
        } else {
          if (onPlayerHalf) state.bouncesOnServerHalf += 1;
          else {
            state.bouncesOnTargetHalf += 1;
            if (state.bouncesOnTargetHalf === 1) {
              ballGroup.position.copy(state.pos);
              handleCoachReplyOnTable();
              return;
            }
          }
        }
      }

      // 3. Player 3D Paddle Contact Check (when Coach's ball enters player's strike plane after bouncing!)
      if (
        playerPaddleGroup.visible &&
        state.lastHitter === 'coach' &&
        state.bouncesOnTargetHalf >= 1 &&
        state.vel.z > 0 &&
        state.pos.z >= playerPaddleGroup.position.z - 0.11 &&
        state.pos.z <= playerPaddleGroup.position.z + 0.18
      ) {
        const dx = Math.abs(state.pos.x - playerPaddleGroup.position.x);
        const reachLimit = state.mode === 'return' ? 0.44 : 0.34;
        if (dx <= reachLimit) {
          handlePlayerPaddleStrike();
          return;
        }
      }

      // 4. Out-of-bounds / Floor check
      if (state.pos.y < 0.35 || Math.abs(state.pos.z) > 2.35 || Math.abs(state.pos.x) > 1.75) {
        if (state.lastHitter === 'player') {
          if (state.bouncesOnTargetHalf === 0) {
            const msg = state.pendingFailure?.msg || 'Ta balle est sortie sans toucher le camp adverse ! Vérifie ton inclinaison et ta visée latérale.';
            resolvePoint('coach', 'Faute dehors !', msg);
          } else {
            resolvePoint('player', 'Point gagnant !', state.activeServe.successMsg);
          }
        } else {
          if (state.bouncesOnTargetHalf >= 1) {
            resolvePoint('coach', 'Balle non touchée !', 'Déplace ta souris sur la trajectoire de la balle pour placer ta raquette en opposition.');
          } else {
            resolvePoint('player', 'Balle adverse dehors !', 'Bien laissé passer, la balle sortait.');
          }
        }
        return;
      }
    }

    ballGroup.position.copy(state.pos);

    // Rotate 3D Bi-Color Ball Mesh around real spin axis so spin is visually readable!
    const dirFactor = state.lastHitter === 'coach' ? 1 : -1;
    ballMesh.rotation.x += state.spinTop * 26 * dt * dirFactor;
    ballMesh.rotation.y += state.spinSide * 26 * dt;

    // X-Ray ring visibility & color
    xrayRing.visible = state.xray;
    if (state.xray) {
      if (Math.abs(state.spinSide) > 0.5) xrayRing.material.color.setHex(0xF4CB82);
      else if (state.spinTop < -0.3) xrayRing.material.color.setHex(0x67D3E2);
      else if (state.spinTop > 0.3) xrayRing.material.color.setHex(0xFFA3B2);
      else xrayRing.material.color.setHex(0x88DAB0);
      xrayRing.lookAt(camera.position);
    }

    pushTrailPoint(state.pos);
  }

  /* --------------------------------------------------------------------------
     11. Gestion des Modes, Souris/Tactile, Clavier, Sphère Serveur & URL Params
     -------------------------------------------------------------------------- */
  function syncAvatarVisibilityForMatch() {
    const playerServesNow = state.mode === 'serve' || (state.mode === 'match' && state.matchServer === 'player');
    nearAvatar.root.visible = playerServesNow;
    playerPaddleGroup.visible = !playerServesNow;
  }

  function setGameMode(mode) {
    state.mode = mode;
    state.phase = 'idle';
    state.playerScore = 0;
    state.coachScore = 0;
    state.streak = 0;
    state.matchServer = 'coach';
    clearTrail();
    updateScoreHud();

    document.querySelectorAll('[data-game-mode]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.gameMode === mode));
    });

    if (mode === 'serve') {
      if (elHudMode) elHudMode.textContent = 'ATELIER DU SERVEUR (AVATAR 3D)';
      if (elHudSpin) elHudSpin.textContent = 'Choisis où frotter la balle à droite puis lance (Espace)';
      if (elPanelReturn) elPanelReturn.hidden = true;
      if (elPanelServe) elPanelServe.hidden = false;
      if (elQuickbar) elQuickbar.hidden = true;
      nearAvatar.root.visible = true;
      playerPaddleGroup.visible = false;
      state.pos.set(nearAvatar.root.position.x - 0.16, 0.94, 1.34);
      ballGroup.position.copy(state.pos);
      camTargetPos.copy(CAM_VIEWS.server.pos);
      camTargetLook.copy(CAM_VIEWS.server.look);
      setCoachFeedback(
        'neutral',
        'À toi de servir avec ton Avatar 3D !',
        'Clique sur la sphère blanche pour choisir le point de frottement (en bas = coupé, à droite = pioche, à gauche = marteau), règle la longueur et appuie sur Espace !'
      );
    } else if (mode === 'match') {
      if (elHudMode) elHudMode.textContent = 'MATCH OFFICIEL EN 11 POINTS';
      if (elHudSpin) elHudSpin.textContent = 'Service alterné tous les 2 points · Lecture réelle sans aide !';
      if (elPanelReturn) elPanelReturn.hidden = false;
      if (elPanelServe) elPanelServe.hidden = true;
      if (elQuickbar) elQuickbar.hidden = false;
      syncAvatarVisibilityForMatch();
      state.pos.set(0.22, 0.94, -1.32);
      ballGroup.position.copy(state.pos);
      camTargetPos.copy(CAM_VIEWS[currentCamKey].pos);
      camTargetLook.copy(CAM_VIEWS[currentCamKey].look);
      setCoachFeedback(
        'neutral',
        'Match en 11 points (2 pts d’écart)',
        'Conditions réelles : je varie tous mes services sans t’annoncer l’effet à l’avance, et tu sers à ton tour tous les 2 points !'
      );
    } else {
      if (elHudMode) elHudMode.textContent = 'ACADÉMIE DU RETOUR';
      if (elHudSpin) elHudSpin.textContent = 'Clique sur « Lancer le service » ou appuie sur Espace';
      if (elPanelReturn) elPanelReturn.hidden = false;
      if (elPanelServe) elPanelServe.hidden = true;
      if (elQuickbar) elQuickbar.hidden = false;
      nearAvatar.root.visible = false;
      playerPaddleGroup.visible = true;
      state.pos.set(0.22, 0.94, -1.32);
      ballGroup.position.copy(state.pos);
      camTargetPos.copy(CAM_VIEWS[currentCamKey].pos);
      camTargetLook.copy(CAM_VIEWS[currentCamKey].look);
      setCoachFeedback(
        'neutral',
        'Entraînement au retour de service',
        'Choisis un service (ou laisse l’aléatoire progressif), règle ton angle de raquette avec 1 / 2 / 3 et ta visée avec Q / S / D, puis lance la balle !'
      );
    }
  }

  document.querySelectorAll('[data-game-mode]').forEach((btn) => {
    btn.addEventListener('click', () => setGameMode(btn.dataset.gameMode));
  });

  // Pointer movement over 3D viewport + drag gesture support
  let dragStart = null;
  container?.addEventListener('pointermove', (e) => {
    const r = container.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    state.pointerX = THREE.MathUtils.clamp(nx * 0.92, -0.88, 0.88);
    state.pointerZ = THREE.MathUtils.clamp(1.22 + ny * 0.16, 1.04, 1.40);
  });

  container?.addEventListener('pointerdown', (e) => {
    ensureAudio();
    dragStart = { x: e.clientX, y: e.clientY };
    state.clickBoostTimer = 0.35;
    state.swingAnim = 0.85;
    if (state.phase === 'idle' || state.phase === 'point_end') {
      startPoint();
    }
  });

  container?.addEventListener('pointerup', (e) => {
    if (!dragStart) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    dragStart = null;
    // Intuitive swipe gesture: swipe up = topspin/closed block, swipe down = chop/open push, swipe left/right = aim!
    if (Math.hypot(dx, dy) > 28) {
      const newPitch = dy > 24 ? 34 : dy < -24 ? -26 : state.pitchDeg;
      const newYaw = dx < -24 ? -18 : dx > 24 ? 18 : state.yawDeg;
      syncRacketControls(newPitch, newYaw);
    }
  });

  container?.addEventListener('wheel', (e) => {
    e.preventDefault();
    const step = e.deltaY < 0 ? 5 : -5;
    syncRacketControls(state.pitchDeg + step, state.yawDeg);
  }, { passive: false });

  // Quickbar & Sliders
  document.querySelectorAll('[data-stance-pitch]').forEach((btn) => {
    btn.addEventListener('click', () => syncRacketControls(Number(btn.dataset.stancePitch), state.yawDeg));
  });
  document.querySelectorAll('[data-stance-yaw]').forEach((btn) => {
    btn.addEventListener('click', () => syncRacketControls(state.pitchDeg, Number(btn.dataset.stanceYaw)));
  });
  elPitchRange?.addEventListener('input', () => syncRacketControls(Number(elPitchRange.value), state.yawDeg));
  elYawRange?.addEventListener('input', () => syncRacketControls(state.pitchDeg, Number(elYawRange.value)));

  // Buttons: Serve, Slow-mo, X-ray, Camera, Sound, Reset, Help
  elServeTrigger?.addEventListener('click', startPoint);

  const slowBtn = document.getElementById('slowmo-toggle-btn');
  slowBtn?.addEventListener('click', () => {
    state.slowMo = !state.slowMo;
    slowBtn.setAttribute('aria-pressed', String(state.slowMo));
  });

  const xrayBtn = document.getElementById('xray-toggle-btn');
  xrayBtn?.addEventListener('click', () => {
    state.xray = !state.xray;
    xrayBtn.setAttribute('aria-pressed', String(state.xray));
    xrayBtn.textContent = `Vision Rayons-X : ${state.xray ? 'ON' : 'OFF'}`;
  });

  const camBtn = document.getElementById('camera-toggle-btn');
  const camOrder = ['player', 'high', 'side'];
  camBtn?.addEventListener('click', () => {
    const nextIdx = (camOrder.indexOf(currentCamKey) + 1) % camOrder.length;
    currentCamKey = camOrder[nextIdx];
    const v = CAM_VIEWS[currentCamKey];
    camTargetPos.copy(v.pos);
    camTargetLook.copy(v.look);
    camBtn.textContent = v.label;
  });

  const soundBtn = document.getElementById('sound-toggle-btn');
  const syncSoundBtn = () => {
    if (!soundBtn) return;
    soundBtn.textContent = soundEnabled ? '♪' : '✕';
    soundBtn.setAttribute('aria-label', soundEnabled ? 'Couper le son' : 'Activer le son');
  };
  syncSoundBtn();
  soundBtn?.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    storage.set('ph-sound', soundEnabled ? 'on' : 'off');
    syncSoundBtn();
    if (soundEnabled) playSfx('bounce');
  });

  document.getElementById('reset-score-btn')?.addEventListener('click', () => {
    state.playerScore = 0;
    state.coachScore = 0;
    state.streak = 0;
    updateScoreHud();
    flashBanner('Tableau des scores remis à zéro');
  });

  const helpDialog = document.getElementById('help-dialog');
  document.getElementById('help-modal-btn')?.addEventListener('click', () => helpDialog?.showModal());

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (e.code === 'Space') {
      e.preventDefault();
      state.clickBoostTimer = 0.35;
      if (state.phase === 'idle' || state.phase === 'point_end') startPoint();
      else state.swingAnim = 0.9;
    } else if (e.key === '1') syncRacketControls(34, state.yawDeg);
    else if (e.key === '2') syncRacketControls(0, state.yawDeg);
    else if (e.key === '3') syncRacketControls(-26, state.yawDeg);
    else if (e.key.toLowerCase() === 'q') syncRacketControls(state.pitchDeg, -18);
    else if (e.key.toLowerCase() === 's') syncRacketControls(state.pitchDeg, 0);
    else if (e.key.toLowerCase() === 'd') syncRacketControls(state.pitchDeg, 18);
    else if (e.key === 'ArrowLeft') state.pointerX = Math.max(-0.85, state.pointerX - 0.14);
    else if (e.key === 'ArrowRight') state.pointerX = Math.min(0.85, state.pointerX + 0.14);
  });

  // Mode 2 Interactive Ball Contact Pad
  const contactPad = document.getElementById('ball-contact-pad');
  const contactReticle = document.getElementById('contact-reticle');
  const contactZoneLabel = document.getElementById('contact-zone-label');
  const contactRpmLabel = document.getElementById('contact-rpm-label');

  function updateContactPad(nx, ny) {
    const dist = Math.hypot(nx, ny);
    if (dist > 0.92) {
      nx = (nx / dist) * 0.92;
      ny = (ny / dist) * 0.92;
    }
    state.contactX = nx;
    state.contactY = ny;
    if (contactReticle) {
      contactReticle.style.left = `${50 + nx * 44}%`;
      contactReticle.style.top = `${50 + ny * 44}%`;
    }

    let zone = 'Centre (Frappe à plat / Mou)';
    if (ny > 0.42 && Math.abs(nx) < 0.38) zone = 'Pôle Sud (Coupé pur)';
    else if (ny < -0.42 && Math.abs(nx) < 0.38) zone = 'Pôle Nord (Lifté Topspin)';
    else if (nx > 0.42 && ny > 0.25) zone = 'Bas-Droit (Pioche Coupée)';
    else if (nx > 0.42) zone = 'Flanc Droit (Pioche Latérale)';
    else if (nx < -0.42 && ny > 0.25) zone = 'Bas-Gauche (Marteau Coupé)';
    else if (nx < -0.42) zone = 'Flanc Gauche (Marteau Latéral)';

    const brushMode = document.getElementById('serve-brush-select')?.value || 'heavy';
    const mult = brushMode === 'feint' ? 0.08 : brushMode === 'heavy' ? 1.0 : 0.72;
    const rpm = Math.round(Math.hypot(nx, ny) * 76 * mult);

    if (contactZoneLabel) contactZoneLabel.textContent = brushMode === 'feint' ? 'Feinte à plat (Faux coupé)' : zone;
    if (contactRpmLabel) contactRpmLabel.textContent = `${rpm} tr/s`;
  }

  let padDragging = false;
  const handlePadPointer = (e) => {
    if (!contactPad) return;
    const r = contactPad.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    updateContactPad(nx, ny);
  };
  contactPad?.addEventListener('pointerdown', (e) => { padDragging = true; handlePadPointer(e); });
  window.addEventListener('pointermove', (e) => { if (padDragging) handlePadPointer(e); });
  window.addEventListener('pointerup', () => { padDragging = false; });
  document.getElementById('serve-brush-select')?.addEventListener('change', () => updateContactPad(state.contactX, state.contactY));

  // Apply URL query parameters (deep-links from Academy cards!)
  const params = new URLSearchParams(window.location.search);
  const paramMode = params.get('mode');
  const paramServe = params.get('serve');

  if (paramServe && SERVE_CATALOG[paramServe]) {
    if (elServeSelect) elServeSelect.value = paramServe;
    // Also pre-position Mode 2 contact pad if deep-linked to ?mode=serve&serve=...
    if (paramServe === 'backspin') updateContactPad(0, 0.78);
    else if (paramServe === 'topspin') updateContactPad(0, -0.78);
    else if (paramServe === 'pendulum') updateContactPad(0.78, 0.18);
    else if (paramServe === 'tomahawk') updateContactPad(-0.78, -0.15);
    else if (paramServe === 'nospin') {
      const bs = document.getElementById('serve-brush-select');
      if (bs) bs.value = 'feint';
      updateContactPad(0, 0.12);
    }
  } else {
    updateContactPad(0, 0.76);
  }

  if (paramMode === 'serve' || paramMode === 'match' || paramMode === 'return') {
    setGameMode(paramMode);
  } else {
    setGameMode('return');
  }
  syncRacketControls(34, 0);

  /* --------------------------------------------------------------------------
     12. ResizeObserver & Boucle de Rendu Principale 60 FPS
     -------------------------------------------------------------------------- */
  function resizeRenderer() {
    if (!container) return;
    const w = Math.max(300, container.clientWidth);
    const h = Math.max(260, container.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resizeRenderer).observe(container);
  resizeRenderer();

  let prevTime = performance.now();
  function renderLoop(now) {
    const rawDt = Math.min(0.05, (now - prevTime) / 1000);
    prevTime = now;
    const simDt = state.slowMo ? rawDt * 0.68 : rawDt;

    state.phaseTime += simDt;
    if (state.clickBoostTimer > 0) state.clickBoostTimer = Math.max(0, state.clickBoostTimer - rawDt);
    if (bounceRingMat.opacity > 0) bounceRingMat.opacity = Math.max(0, bounceRingMat.opacity - rawDt * 1.4);

    // Smooth camera interpolation
    camera.position.lerp(camTargetPos, Math.min(1, rawDt * 5.5));
    camCurrentLook.lerp(camTargetLook, Math.min(1, rawDt * 6.5));
    camera.lookAt(camCurrentLook);

    animateAvatars(simDt);
    stepBallPhysics(simDt);

    renderer.render(scene, camera);
    requestAnimationFrame(renderLoop);
  }
  requestAnimationFrame(renderLoop);
})();
