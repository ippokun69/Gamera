// Détection du corps avec MediaPipe Pose Landmarker (dans le navigateur, rien n'est envoyé).
// Renvoie à chaque image : épaules, hanches et nez en coordonnées 0..1 (x déjà inversé en miroir).

const VERSION = '0.10.14';
const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

let landmarker = null, fileset = null, PL = null;
export let mode = '';

export async function chargerIA(onProgress) {
  onProgress?.('Chargement de l’IA de détection…');
  const { FilesetResolver, PoseLandmarker } = await import(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/vision_bundle.mjs`);
  PL = PoseLandmarker;
  fileset = await FilesetResolver.forVisionTasks(WASM);
  await creer('GPU');
}

async function creer(delegate) {
  const options = (delegate) => ({
    baseOptions: { modelAssetPath: MODEL, delegate },
    runningMode: 'VIDEO',
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
  try {
    landmarker = await PL.createFromOptions(fileset, options(delegate));
    mode = delegate;
  } catch (e) {
    if (delegate === 'CPU') throw e;
    landmarker = await PL.createFromOptions(fileset, options('CPU'));
    mode = 'CPU';
  }
}

let erreurs = 0, bascule = false;

export async function ouvrirCamera(video) {
  const flux = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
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
  if (Math.min(eg.v, ed.v, hg.v, hd.v) < 0.4) return null;
  return {
    nez: pt(lm[0]),
    epaules: { x: (eg.x + ed.x) / 2, y: (eg.y + ed.y) / 2 },
    hanches: { x: (hg.x + hd.x) / 2, y: (hg.y + hd.y) / 2 },
    points: lm.map(pt),
  };
}
