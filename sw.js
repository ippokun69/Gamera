// Service worker : l'appli s'ouvre vite et marche hors ligne une fois chargée.
// Fichiers du jeu : réseau d'abord (pour recevoir les mises à jour), cache si pas de réseau.
// Fichiers de l'IA (MediaPipe, polices) : cache d'abord, car ils ne changent pas.

const VERSION = 'v105';
const CACHE = `gamera-${VERSION}`;
const APP = [
  './', './index.html', './style.css', './jeu.js', './rythme.js','./coach.js', './ring.js', './zones.js', './duel.js', './arcade.js','./arbitre.js','./depart.js','./calme.js','./ecole.js', './defense.js', './postures.js', './dosage.js', './acteur.js', './moteur.js', './mouvements.js', './film.js', './seconde.js', './adversaires.js', './sons.js', './fusion3d.js', './navigation.js', './manette.js', './adapte.js', './partie.js', './envoi.js', './decor/titre.jpg', './polices/barlow-condensed-latin-600-normal.woff2', './polices/barlow-condensed-latin-800-normal.woff2', './decor/salle-boxe.jpg', './decor/arene.jpg', './decor/stade.jpg', './coups.js', './avatar.js', './joycon.js', './joycon.html', './deux-cameras.html', './deux-cameras.js', './analyse.html', './analyse.js', './analyses.js', './filmer.js', './test-joycon.js', './bras.js', './poing.js', './mains.js', './profondeur.js', './poids-profondeur.js', './aimant.js', './poses-boxe.js', './modele.js', './animations.js', './animations-boxe.js', './modele/boxeur.glb', './modele/boxeur-realiste.glb', './modele/boxeur-pbr.glb', './reseau.js', './detection.js', './ia.js',
  './manifest.webmanifest', './icons/icone-192.png', './icons/icone-512.png',
];
const EXTERNES = ['cdn.jsdelivr.net', 'storage.googleapis.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(APP)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((k) => k.startsWith('gamera-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (EXTERNES.includes(url.hostname)) {
    e.respondWith(
      caches.match(req).then((deja) => deja || fetch(req).then((rep) => {
        if (rep.ok || rep.type === 'opaque') { const copie = rep.clone(); caches.open(CACHE).then((c) => c.put(req, copie)); }
        return rep;
      }))
    );
    return;
  }

  if (url.origin === self.location.origin) {
    e.respondWith(
      // une page est toujours redemandée au site : sinon le navigateur peut rendre l'ancienne pendant dix minutes
      (req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache' }) : fetch(req)).then((rep) => {
        if (rep.ok) { const copie = rep.clone(); caches.open(CACHE).then((c) => c.put(req, copie)); }
        return rep;
      }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html')))
    );
  }
});
