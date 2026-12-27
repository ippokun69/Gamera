// Détection du corps avec MediaPipe Pose Landmarker (dans le navigateur, rien n'est envoyé).
// Renvoie à chaque image : épaules, hanches et nez en coordonnées 0..1 (x déjà inversé en miroir).

const VERSION = '0.10.14';
const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`;
// Sur ordinateur : modèle « full », plus précis quand les pieds sont hors champ. Sur téléphone : « lite », plus léger.
const MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const MODELE = MOBILE ? 'lite' : 'full';
const MODEL = `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_${MODELE}/float16/1/pose_landmarker_${MODELE}.task`;

// Le code WebAssembly de MediaPipe appelle parfois une fonction de débogage « dbg » qui n'existe pas
// dans la version publiée : sans elle, une simple alerte devient une erreur bloquante.
if (typeof globalThis.dbg !== 'function') globalThis.dbg = (...m) => console.warn('[MediaPipe]', ...m);


let landmarker = null, fileset = null, PL = null;
export let mode = '';

export async function chargerIA(onProgress) {
  onProgress?.('Chargement de l’IA de détection…');
  const { FilesetResolver, PoseLandmarker } = await import(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/vision_bundle.mjs`);
  PL = PoseLandmarker;
  fileset = await FilesetResolver.forVisionTasks(WASM);
  // Préférence enregistrée par le joueur (bouton « IA rapide / IA sûre »), sinon GPU d'abord (plus rapide), repli CPU.
  let pref = null; try { pref = localStorage.getItem('c3c-ia'); } catch (e) {}
  await creer(pref === 'CPU' ? 'CPU' : 'GPU');
}

async function creer(delegate) {
  const options = (delegate) => ({
    baseOptions: { modelAssetPath: MODEL, delegate },
    runningMode: 'VIDEO',
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.4,
    minTrackingConfidence: 0.5,
  });
  try {
    landmarker = await PL.createFromOptions(fileset, options(delegate));
    mode = delegate;
  } catch (e) {
    console.warn('[MediaPipe] échec en mode', delegate, e);
    const autre = delegate === 'CPU' ? 'GPU' : 'CPU';
    landmarker = await PL.createFromOptions(fileset, options(autre));
    mode = autre;
  }
}

let erreurs = 0, bascule = false;

export async function ouvrirCamera(video) {
  const flux = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: { ideal: MOBILE ? 480 : 640 }, height: { ideal: MOBILE ? 360 : 480 }, frameRate: { ideal: 30 } },
    audio: false,
  });
  video.srcObject = flux;
  video.setAttribute('playsinline', '');
  await video.play();
}

const pt = (l) => ({ x: 1 - l.x, y: l.y, v: l.visibility ?? 1 });

export function lirePose(video) {
  if (!landmarker || video.readyState < 2 || !video.videoWidth) return null;
  let res;
  try {
    res = landmarker.detectForVideo(video, performance.now());
    erreurs = 0;
  } catch (e) {
    // Certains téléphones refusent le mode GPU en cours de route : on repasse sur le processeur.
    if (++erreurs > 3 && mode === 'GPU' && !bascule) { bascule = true; landmarker = null; creer('CPU'); }
    return null;
  }
  const lm = res?.landmarks?.[0];
  if (!lm) return null;
  const eg = pt(lm[11]), ed = pt(lm[12]), hg = pt(lm[23]), hd = pt(lm[24]);
  // Les épaules suffisent : les pieds, et même les hanches, peuvent sortir du champ.
  if (Math.min(eg.v, ed.v) < 0.4) return null;
  const hanchesVues = Math.min(hg.v, hd.v) > 0.5;
  return {
    nez: pt(lm[0]),
    epaules: { x: (eg.x + ed.x) / 2, y: (eg.y + ed.y) / 2, l: Math.hypot(eg.x - ed.x, eg.y - ed.y) },
    hanches: hanchesVues ? { x: (hg.x + hd.x) / 2, y: (hg.y + hd.y) / 2 } : null,
    points: lm.map(pt),
    monde: res.worldLandmarks?.[0] || null, // mêmes points en mètres et en 3D
  };
}

export async function changerMode(delegate) {
  try { localStorage.setItem('c3c-ia', delegate); } catch (e) {}
  if (fileset) { landmarker = null; await creer(delegate); }
}
