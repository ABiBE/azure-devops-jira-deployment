/**
 * Petit serveur de fichiers statiques (aucune dépendance) pour ouvrir
 * l'interface dans un navigateur : `npm start`.
 */

import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = fileURLToPath(new URL('..', import.meta.url));
const port = Number(process.env.PORT ?? 4173);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

createServer(async (requete, reponse) => {
  const chemin = decodeURIComponent(new URL(requete.url, 'http://localhost').pathname);
  const relatif = normalize(chemin === '/' ? 'index.html' : chemin.slice(1));

  if (relatif.startsWith('..')) {
    reponse.writeHead(403).end('Accès refusé');
    return;
  }

  const fichier = join(racine, relatif);
  try {
    const infos = await stat(fichier);
    if (!infos.isFile()) throw new Error('not a file');
    reponse.writeHead(200, { 'content-type': TYPES[extname(fichier)] ?? 'application/octet-stream' });
    createReadStream(fichier).pipe(reponse);
  } catch {
    reponse.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Fichier introuvable');
  }
}).listen(port, () => {
  console.log(`Harmonia est disponible sur http://localhost:${port}`);
});
