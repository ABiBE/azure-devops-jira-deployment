/** Atelier : suivi des réparations et entretiens confiés par les clients. */

import { ajouter, etat, modifier, nomClient, supprimer, trouver } from '../store.js';
import { reparationsEnRetard, REPARATIONS_OUVERTES } from '../domain.js';
import { badge, brancherRecherche, confirmer, etatVide, notifier, ouvrirFormulaire, type ChampFormulaire } from '../ui.js';
import { aujourdhui, correspond, dansNJours, echappe, formatDate, formatEuros, id, nombre, numeroSuivant } from '../utils.js';
import type { Reparation, StatutReparation } from '../types.js';

let recherche = '';
let filtreStatut = 'Ouvertes';

const STATUTS: StatutReparation[] = ['À diagnostiquer', 'Devis envoyé', 'En cours', 'Terminée', 'Livrée'];

export function rendre(conteneur: HTMLElement, rafraichir: () => void): void {
  const retards = new Set(reparationsEnRetard(etat.reparations).map((r) => r.id));

  const reparations = etat.reparations
    .filter((r) =>
      filtreStatut === 'Toutes'
        ? true
        : filtreStatut === 'Ouvertes'
          ? REPARATIONS_OUVERTES.includes(r.statut)
          : r.statut === filtreStatut,
    )
    .filter((r) => correspond(recherche, r.numero, nomClient(r.clientId), r.instrument, r.typeIntervention, r.technicien))
    .sort((a, b) => (a.dateEcheance || '9999').localeCompare(b.dateEcheance || '9999'));

  const enCours = reparations.filter((r) => REPARATIONS_OUVERTES.includes(r.statut));
  const potentiel = enCours.reduce((somme, r) => somme + r.montantDevis, 0);

  conteneur.innerHTML = `
    <section class="panneau">
      <header class="panneau__entete">
        <div>
          <h2>Atelier</h2>
          <p class="panneau__sous-titre">${reparations.length} intervention(s) affichée(s) — ${formatEuros(potentiel)} de devis en cours</p>
        </div>
        <button class="bouton bouton--primaire" data-action="ajouter">+ Nouvelle intervention</button>
      </header>

      <div class="barre-filtres">
        <input type="search" class="champ-recherche" placeholder="Rechercher un client, un instrument, un technicien…" value="${echappe(recherche)}" data-role="recherche">
        <select data-role="statut">
          ${['Ouvertes', 'Toutes', ...STATUTS].map((s) => `<option ${s === filtreStatut ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>

      ${reparations.length === 0 ? etatVide('Aucune intervention ne correspond à ce filtre.') : `
      <div class="tableau-defilant">
        <table class="tableau">
          <thead>
            <tr><th>N°</th><th>Client</th><th>Instrument</th><th>Intervention</th><th>Technicien</th><th>Dépôt</th><th>Échéance</th><th class="num">Devis</th><th>Statut</th><th></th></tr>
          </thead>
          <tbody>${reparations.map((r) => ligne(r, retards.has(r.id))).join('')}</tbody>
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

  conteneur.querySelectorAll<HTMLSelectElement>('[data-statut]').forEach((select) =>
    select.addEventListener('change', () => {
      const reparation = trouver('reparations', select.dataset.statut!) as Reparation;
      modifier('reparations', reparation.id, { statut: select.value as StatutReparation });
      notifier(`${reparation.numero} : ${select.value.toLowerCase()}.`);
    }),
  );

  conteneur.querySelectorAll<HTMLButtonElement>('[data-supprimer]').forEach((bouton) =>
    bouton.addEventListener('click', async () => {
      const reparation = trouver('reparations', bouton.dataset.supprimer!) as Reparation;
      if (await confirmer(`Supprimer l'intervention ${reparation.numero} ?`)) {
        supprimer('reparations', reparation.id);
        notifier('Intervention supprimée.');
      }
    }),
  );
}

function ligne(reparation: Reparation, enRetard: boolean): string {
  return `
    <tr>
      <td class="mono">${echappe(reparation.numero)}</td>
      <td>${echappe(nomClient(reparation.clientId))}</td>
      <td>${echappe(reparation.instrument)}</td>
      <td>${echappe(reparation.typeIntervention)}${reparation.notes ? `<small class="sous-ligne">${echappe(reparation.notes)}</small>` : ''}</td>
      <td>${echappe(reparation.technicien)}</td>
      <td>${formatDate(reparation.dateDepot)}</td>
      <td>${enRetard ? badge(formatDate(reparation.dateEcheance), 'danger') : formatDate(reparation.dateEcheance)}</td>
      <td class="num">${reparation.montantDevis > 0 ? formatEuros(reparation.montantDevis) : '—'}</td>
      <td>
        <select class="select-statut select-statut--${classeStatut(reparation.statut)}" data-statut="${reparation.id}">
          ${STATUTS.map((s) => `<option ${s === reparation.statut ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </td>
      <td class="actions">
        <button class="bouton bouton--discret" data-modifier="${reparation.id}" title="Modifier">✎</button>
        <button class="bouton bouton--discret" data-supprimer="${reparation.id}" title="Supprimer">🗑</button>
      </td>
    </tr>`;
}

function classeStatut(statut: StatutReparation): string {
  return {
    'À diagnostiquer': 'neutre',
    'Devis envoyé': 'info',
    'En cours': 'attention',
    'Terminée': 'succes',
    'Livrée': 'succes',
  }[statut];
}

function champs(): ChampFormulaire[] {
  return [
    {
      nom: 'clientId',
      libelle: 'Client',
      type: 'select',
      options: etat.clients.map((c) => ({ valeur: c.id, libelle: c.nom })),
      requis: true,
    },
    { nom: 'instrument', libelle: 'Instrument confié', requis: true, pleineLargeur: true, aide: 'Marque, modèle et numéro de série' },
    { nom: 'typeIntervention', libelle: 'Intervention', requis: true, pleineLargeur: true },
    { nom: 'technicien', libelle: 'Technicien' },
    { nom: 'statut', libelle: 'Statut', type: 'select', options: STATUTS },
    { nom: 'dateDepot', libelle: 'Date de dépôt', type: 'date', requis: true },
    { nom: 'dateEcheance', libelle: 'Échéance promise', type: 'date' },
    { nom: 'montantDevis', libelle: 'Montant du devis (€)', type: 'number' },
    { nom: 'notes', libelle: 'Notes', type: 'textarea', pleineLargeur: true },
  ];
}

async function formulaire(reparationId?: string): Promise<void> {
  if (etat.clients.length === 0) {
    notifier('Créez d’abord une fiche client.');
    return;
  }

  const existante = reparationId ? (trouver('reparations', reparationId) as Reparation) : undefined;
  const valeurs = await ouvrirFormulaire(
    existante ? `Modifier ${existante.numero}` : 'Nouvelle intervention',
    champs(),
    existante
      ? existante
      : { statut: 'À diagnostiquer', dateDepot: aujourdhui(), dateEcheance: dansNJours(10), montantDevis: 0 },
  );
  if (!valeurs) return;

  const reparation: Reparation = {
    id: existante?.id ?? id('rep'),
    numero: existante?.numero ?? numeroSuivant('REP', etat.reparations.map((r) => r.numero)),
    clientId: valeurs.clientId,
    instrument: valeurs.instrument,
    typeIntervention: valeurs.typeIntervention,
    technicien: valeurs.technicien,
    statut: valeurs.statut as StatutReparation,
    dateDepot: valeurs.dateDepot,
    dateEcheance: valeurs.dateEcheance,
    montantDevis: nombre(valeurs.montantDevis),
    notes: valeurs.notes,
  };

  if (existante) {
    modifier('reparations', existante.id, reparation);
    notifier(`${reparation.numero} mise à jour.`);
  } else {
    ajouter('reparations', reparation);
    notifier(`${reparation.numero} enregistrée.`);
  }
}
