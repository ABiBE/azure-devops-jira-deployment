/** Fichier clients : particuliers, écoles, conservatoires, orchestres et revendeurs. */

import { ajouter, etat, modifier, supprimer, trouver } from '../store.js';
import { chiffreAffaires } from '../domain.js';
import { badge, brancherRecherche, confirmer, etatVide, notifier, ouvrirFormulaire, type ChampFormulaire } from '../ui.js';
import { aujourdhui, correspond, echappe, formatDate, formatEuros, id } from '../utils.js';
import type { Client, TypeClient } from '../types.js';

let recherche = '';

const TYPES: TypeClient[] = [
  'Particulier',
  'École de musique',
  'Conservatoire',
  'Orchestre',
  'Harmonie / Fanfare',
  'Revendeur',
];

export function rendre(conteneur: HTMLElement, rafraichir: () => void): void {
  const clients = etat.clients.filter((c) =>
    correspond(recherche, c.nom, c.type, c.email, c.telephone, c.ville, c.codePostal),
  );

  conteneur.innerHTML = `
    <section class="panneau">
      <header class="panneau__entete">
        <div>
          <h2>Clients</h2>
          <p class="panneau__sous-titre">${clients.length} fiche(s)</p>
        </div>
        <button class="bouton bouton--primaire" data-action="ajouter">+ Nouveau client</button>
      </header>

      <div class="barre-filtres">
        <input type="search" class="champ-recherche" placeholder="Rechercher un client, une ville…" value="${echappe(recherche)}" data-role="recherche">
      </div>

      ${clients.length === 0 ? etatVide('Aucun client ne correspond à cette recherche.') : `
      <div class="tableau-defilant">
        <table class="tableau">
          <thead>
            <tr><th>Client</th><th>Type</th><th>Contact</th><th>Ville</th><th class="num">CA facturé</th><th>Client depuis</th><th></th></tr>
          </thead>
          <tbody>${clients.map(ligne).join('')}</tbody>
        </table>
      </div>`}
    </section>
  `;

  brancherRecherche(conteneur, (valeur) => {
    recherche = valeur;
    rafraichir();
  });

  conteneur.querySelector('[data-action="ajouter"]')!.addEventListener('click', () => void formulaire());

  conteneur.querySelectorAll<HTMLButtonElement>('[data-modifier]').forEach((bouton) =>
    bouton.addEventListener('click', () => void formulaire(bouton.dataset.modifier!)),
  );

  conteneur.querySelectorAll<HTMLButtonElement>('[data-supprimer]').forEach((bouton) =>
    bouton.addEventListener('click', async () => {
      const client = trouver('clients', bouton.dataset.supprimer!) as Client;
      const lie =
        etat.ventes.some((v) => v.clientId === client.id) ||
        etat.reparations.some((r) => r.clientId === client.id) ||
        etat.locations.some((l) => l.clientId === client.id);
      const message = lie
        ? `« ${client.nom} » a des ventes, réparations ou locations rattachées. Supprimer quand même la fiche ?`
        : `Supprimer la fiche de « ${client.nom} » ?`;
      if (await confirmer(message)) {
        supprimer('clients', client.id);
        notifier('Fiche client supprimée.');
      }
    }),
  );
}

function ligne(client: Client): string {
  const ventesClient = etat.ventes.filter((v) => v.clientId === client.id);
  const enCours = ventesClient.filter((v) => v.statut === 'Devis');
  return `
    <tr>
      <td>
        <strong>${echappe(client.nom)}</strong>
        ${enCours.length > 0 ? ' ' + badge(`${enCours.length} devis`, 'info') : ''}
        ${client.notes ? `<small class="sous-ligne">${echappe(client.notes)}</small>` : ''}
      </td>
      <td>${echappe(client.type)}</td>
      <td>
        ${client.email ? `<a class="lien" href="mailto:${echappe(client.email)}">${echappe(client.email)}</a>` : '—'}
        <small class="sous-ligne">${echappe(client.telephone)}</small>
      </td>
      <td>${echappe(client.codePostal)} ${echappe(client.ville)}</td>
      <td class="num">${formatEuros(chiffreAffaires(ventesClient))}</td>
      <td>${formatDate(client.creeLe)}</td>
      <td class="actions">
        <button class="bouton bouton--discret" data-modifier="${client.id}" title="Modifier">✎</button>
        <button class="bouton bouton--discret" data-supprimer="${client.id}" title="Supprimer">🗑</button>
      </td>
    </tr>`;
}

const CHAMPS: ChampFormulaire[] = [
  { nom: 'nom', libelle: 'Nom / raison sociale', requis: true, pleineLargeur: true },
  { nom: 'type', libelle: 'Type de client', type: 'select', options: TYPES },
  { nom: 'email', libelle: 'E-mail', type: 'email' },
  { nom: 'telephone', libelle: 'Téléphone', type: 'tel' },
  { nom: 'adresse', libelle: 'Adresse', pleineLargeur: true },
  { nom: 'codePostal', libelle: 'Code postal' },
  { nom: 'ville', libelle: 'Ville' },
  { nom: 'notes', libelle: 'Notes', type: 'textarea', pleineLargeur: true },
];

async function formulaire(clientId?: string): Promise<void> {
  const existant = clientId ? (trouver('clients', clientId) as Client) : undefined;
  const valeurs = await ouvrirFormulaire(
    existant ? 'Modifier le client' : 'Nouveau client',
    CHAMPS,
    existant ?? { type: 'Particulier' },
  );
  if (!valeurs) return;

  const client: Client = {
    id: existant?.id ?? id('cli'),
    nom: valeurs.nom,
    type: valeurs.type as TypeClient,
    email: valeurs.email,
    telephone: valeurs.telephone,
    adresse: valeurs.adresse,
    codePostal: valeurs.codePostal,
    ville: valeurs.ville,
    notes: valeurs.notes,
    creeLe: existant?.creeLe ?? aujourdhui(),
  };

  if (existant) {
    modifier('clients', existant.id, client);
    notifier('Fiche client mise à jour.');
  } else {
    ajouter('clients', client);
    notifier('Client créé.');
  }
}
