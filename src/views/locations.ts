/** Locations : parc d'instruments confiés aux élèves et aux écoles de musique. */

import { ajouter, etat, modifier, nomClient, nomInstrument, supprimer, trouver } from '../store.js';
import { locationsEnRetard, revenuLocationsMensuel } from '../domain.js';
import { badge, brancherRecherche, confirmer, etatVide, notifier, ouvrirFormulaire, type ChampFormulaire } from '../ui.js';
import { aujourdhui, correspond, dansNJours, echappe, formatDate, formatEuros, id, nombre, numeroSuivant } from '../utils.js';
import type { Location, StatutLocation } from '../types.js';

let recherche = '';
let filtreStatut = 'Active';

const STATUTS: StatutLocation[] = ['Active', 'Terminée', 'Annulée'];

export function rendre(conteneur: HTMLElement, rafraichir: () => void): void {
  const retards = new Set(locationsEnRetard(etat.locations).map((l) => l.id));

  const locations = etat.locations
    .filter((l) => filtreStatut === 'Toutes' || l.statut === filtreStatut)
    .filter((l) => correspond(recherche, l.numero, nomClient(l.clientId), nomInstrument(l.instrumentId), l.notes))
    .sort((a, b) => a.dateFin.localeCompare(b.dateFin));

  conteneur.innerHTML = `
    <section class="panneau">
      <header class="panneau__entete">
        <div>
          <h2>Locations</h2>
          <p class="panneau__sous-titre">${locations.length} contrat(s) affiché(s) — ${formatEuros(revenuLocationsMensuel(etat.locations))} de loyers mensuels en cours</p>
        </div>
        <button class="bouton bouton--primaire" data-action="ajouter">+ Nouveau contrat</button>
      </header>

      <div class="barre-filtres">
        <input type="search" class="champ-recherche" placeholder="Rechercher un contrat, un client, un instrument…" value="${echappe(recherche)}" data-role="recherche">
        <select data-role="statut">
          ${['Active', 'Toutes', ...STATUTS.filter((s) => s !== 'Active')].map((s) => `<option ${s === filtreStatut ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>

      ${locations.length === 0 ? etatVide('Aucun contrat ne correspond à ce filtre.') : `
      <div class="tableau-defilant">
        <table class="tableau">
          <thead>
            <tr><th>N°</th><th>Client</th><th>Instrument</th><th>Début</th><th>Retour prévu</th><th class="num">Loyer / mois</th><th class="num">Caution</th><th>Statut</th><th></th></tr>
          </thead>
          <tbody>${locations.map((l) => ligne(l, retards.has(l.id))).join('')}</tbody>
        </table>
      </div>`}
    </section>
  `;

  brancherRecherche(conteneur, (valeur) => {
    recherche = valeur;
    rafraichir();
  });

  conteneur.querySelector<HTMLSelectElement>('[data-role="statut"]')!.addEventListener('change', (evenement) => {
    filtreStatut = (evenement.target as HTMLSelectElement).value;
    rafraichir();
  });

  conteneur.querySelector('[data-action="ajouter"]')!.addEventListener('click', () => void formulaire());

  conteneur.querySelectorAll<HTMLButtonElement>('[data-modifier]').forEach((bouton) =>
    bouton.addEventListener('click', () => void formulaire(bouton.dataset.modifier!)),
  );

  conteneur.querySelectorAll<HTMLButtonElement>('[data-retour]').forEach((bouton) =>
    bouton.addEventListener('click', () => {
      const location = trouver('locations', bouton.dataset.retour!) as Location;
      modifier('locations', location.id, { statut: 'Terminée', dateFin: aujourdhui() });
      const instrument = trouver('instruments', location.instrumentId);
      if (instrument) modifier('instruments', instrument.id, { quantite: instrument.quantite + 1 });
      notifier(`${location.numero} : instrument rentré en stock.`);
    }),
  );

  conteneur.querySelectorAll<HTMLButtonElement>('[data-supprimer]').forEach((bouton) =>
    bouton.addEventListener('click', async () => {
      const location = trouver('locations', bouton.dataset.supprimer!) as Location;
      if (await confirmer(`Supprimer le contrat ${location.numero} ?`)) {
        supprimer('locations', location.id);
        notifier('Contrat supprimé.');
      }
    }),
  );
}

function ligne(location: Location, enRetard: boolean): string {
  return `
    <tr>
      <td class="mono">${echappe(location.numero)}</td>
      <td>${echappe(nomClient(location.clientId))}</td>
      <td>${echappe(nomInstrument(location.instrumentId))}</td>
      <td>${formatDate(location.dateDebut)}</td>
      <td>${enRetard ? badge(formatDate(location.dateFin) + ' — en retard', 'danger') : formatDate(location.dateFin)}</td>
      <td class="num">${formatEuros(location.loyerMensuel)}</td>
      <td class="num">${formatEuros(location.caution)}</td>
      <td>${badge(location.statut, location.statut === 'Active' ? 'info' : location.statut === 'Terminée' ? 'succes' : 'neutre')}</td>
      <td class="actions">
        ${location.statut === 'Active' ? `<button class="bouton bouton--discret" data-retour="${location.id}" title="Enregistrer le retour">⤶</button>` : ''}
        <button class="bouton bouton--discret" data-modifier="${location.id}" title="Modifier">✎</button>
        <button class="bouton bouton--discret" data-supprimer="${location.id}" title="Supprimer">🗑</button>
      </td>
    </tr>`;
}

function champs(): ChampFormulaire[] {
  return [
    { nom: 'clientId', libelle: 'Client', type: 'select', options: etat.clients.map((c) => ({ valeur: c.id, libelle: c.nom })), requis: true },
    {
      nom: 'instrumentId',
      libelle: 'Instrument loué',
      type: 'select',
      options: etat.instruments.map((i) => ({ valeur: i.id, libelle: `${i.designation} (stock ${i.quantite})` })),
      requis: true,
      pleineLargeur: true,
    },
    { nom: 'dateDebut', libelle: 'Début du contrat', type: 'date', requis: true },
    { nom: 'dateFin', libelle: 'Retour prévu', type: 'date', requis: true },
    { nom: 'loyerMensuel', libelle: 'Loyer mensuel (€)', type: 'number', requis: true },
    { nom: 'caution', libelle: 'Caution (€)', type: 'number' },
    { nom: 'statut', libelle: 'Statut', type: 'select', options: STATUTS },
    { nom: 'notes', libelle: 'Notes', type: 'textarea', pleineLargeur: true },
  ];
}

async function formulaire(locationId?: string): Promise<void> {
  if (etat.clients.length === 0 || etat.instruments.length === 0) {
    notifier('Un client et un instrument sont nécessaires pour créer un contrat.');
    return;
  }

  const existante = locationId ? (trouver('locations', locationId) as Location) : undefined;
  const valeurs = await ouvrirFormulaire(
    existante ? `Modifier ${existante.numero}` : 'Nouveau contrat de location',
    champs(),
    existante ?? { statut: 'Active', dateDebut: aujourdhui(), dateFin: dansNJours(90), loyerMensuel: 25, caution: 150 },
  );
  if (!valeurs) return;

  const location: Location = {
    id: existante?.id ?? id('loc'),
    numero: existante?.numero ?? numeroSuivant('LOC', etat.locations.map((l) => l.numero)),
    clientId: valeurs.clientId,
    instrumentId: valeurs.instrumentId,
    dateDebut: valeurs.dateDebut,
    dateFin: valeurs.dateFin,
    loyerMensuel: nombre(valeurs.loyerMensuel),
    caution: nombre(valeurs.caution),
    statut: valeurs.statut as StatutLocation,
    notes: valeurs.notes,
  };

  if (existante) {
    modifier('locations', existante.id, location);
    notifier(`${location.numero} mis à jour.`);
  } else {
    // Un instrument parti en location quitte le stock disponible à la vente.
    const instrument = trouver('instruments', location.instrumentId);
    if (instrument && location.statut === 'Active') {
      modifier('instruments', instrument.id, { quantite: Math.max(0, instrument.quantite - 1) });
    }
    ajouter('locations', location);
    notifier(`${location.numero} créé.`);
  }
}
