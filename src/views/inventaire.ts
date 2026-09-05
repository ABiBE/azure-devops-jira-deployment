/** Inventaire : catalogue des instruments, accessoires et consommables. */

import { ajouter, etat, modifier, supprimer, trouver } from '../store.js';
import { alertesStock, marge, valeurStock } from '../domain.js';
import { badge, brancherRecherche, confirmer, etatVide, notifier, ouvrirFormulaire, type ChampFormulaire } from '../ui.js';
import { correspond, echappe, formatEuros, id, nombre } from '../utils.js';
import type { Instrument } from '../types.js';

let recherche = '';
let filtreFamille = 'Toutes';

const FAMILLES: Instrument['famille'][] = ['Bois', 'Cuivres'];
const ETATS: Instrument['etat'][] = ['Neuf', 'Occasion', 'Reconditionné'];

export function rendre(conteneur: HTMLElement, rafraichir: () => void): void {
  const instruments = filtrer(etat.instruments);
  const enAlerte = new Set(alertesStock(etat.instruments).map((i) => i.id));

  conteneur.innerHTML = `
    <section class="panneau">
      <header class="panneau__entete">
        <div>
          <h2>Inventaire</h2>
          <p class="panneau__sous-titre">${instruments.length} référence(s) — valeur au prix d'achat : ${formatEuros(valeurStock(instruments))}</p>
        </div>
        <button class="bouton bouton--primaire" data-action="ajouter">+ Nouvelle référence</button>
      </header>

      <div class="barre-filtres">
        <input type="search" class="champ-recherche" placeholder="Rechercher une référence, une marque, un modèle…" value="${echappe(recherche)}" data-role="recherche">
        <select data-role="famille">
          ${['Toutes', ...FAMILLES].map((f) => `<option ${f === filtreFamille ? 'selected' : ''}>${f}</option>`).join('')}
        </select>
      </div>

      ${instruments.length === 0 ? etatVide('Aucune référence ne correspond à cette recherche.') : `
      <div class="tableau-defilant">
        <table class="tableau">
          <thead>
            <tr>
              <th>Référence</th><th>Instrument</th><th>Famille</th><th>État</th>
              <th class="num">Achat</th><th class="num">Vente</th><th class="num">Marge</th>
              <th class="num">Stock</th><th>Emplacement</th><th></th>
            </tr>
          </thead>
          <tbody>
            ${instruments.map((i) => ligne(i, enAlerte.has(i.id))).join('')}
          </tbody>
        </table>
      </div>`}
    </section>
  `;

  brancherRecherche(conteneur, (valeur) => {
    recherche = valeur;
    rafraichir();
  });

  conteneur.querySelector<HTMLSelectElement>('[data-role="famille"]')!.addEventListener('change', (evenement) => {
    filtreFamille = (evenement.target as HTMLSelectElement).value;
    rafraichir();
  });

  conteneur.querySelector('[data-action="ajouter"]')!.addEventListener('click', () => void formulaire());

  conteneur.querySelectorAll<HTMLButtonElement>('[data-modifier]').forEach((bouton) =>
    bouton.addEventListener('click', () => void formulaire(bouton.dataset.modifier!)),
  );

  conteneur.querySelectorAll<HTMLButtonElement>('[data-reappro]').forEach((bouton) =>
    bouton.addEventListener('click', () => void reapprovisionner(bouton.dataset.reappro!)),
  );

  conteneur.querySelectorAll<HTMLButtonElement>('[data-supprimer]').forEach((bouton) =>
    bouton.addEventListener('click', async () => {
      const instrument = trouver('instruments', bouton.dataset.supprimer!) as Instrument;
      if (await confirmer(`Supprimer « ${instrument.designation} » de l'inventaire ?`)) {
        supprimer('instruments', instrument.id);
        notifier('Référence supprimée.');
      }
    }),
  );
}

function filtrer(instruments: Instrument[]): Instrument[] {
  return instruments.filter(
    (i) =>
      (filtreFamille === 'Toutes' || i.famille === filtreFamille) &&
      correspond(recherche, i.reference, i.designation, i.marque, i.type, i.numeroSerie, i.fournisseur, i.emplacement),
  );
}

function ligne(instrument: Instrument, enAlerte: boolean): string {
  const m = marge(instrument);
  return `
    <tr>
      <td class="mono">${echappe(instrument.reference)}</td>
      <td>
        <strong>${echappe(instrument.designation)}</strong>
        <small class="sous-ligne">${echappe(instrument.marque)} · ${echappe(instrument.type)}${instrument.tonalite && instrument.tonalite !== '—' ? ' · ' + echappe(instrument.tonalite) : ''}</small>
      </td>
      <td>${badge(instrument.famille, instrument.famille === 'Cuivres' ? 'info' : 'neutre')}</td>
      <td>${echappe(instrument.etat)}</td>
      <td class="num">${formatEuros(instrument.prixAchat)}</td>
      <td class="num">${formatEuros(instrument.prixVente)}</td>
      <td class="num">${formatEuros(m.valeur)} <small class="sous-ligne">${m.taux} %</small></td>
      <td class="num">${enAlerte ? badge(String(instrument.quantite), instrument.quantite === 0 ? 'danger' : 'attention') : instrument.quantite}</td>
      <td>${echappe(instrument.emplacement)}</td>
      <td class="actions">
        <button class="bouton bouton--discret" data-reappro="${instrument.id}" title="Réapprovisionner">↺</button>
        <button class="bouton bouton--discret" data-modifier="${instrument.id}" title="Modifier">✎</button>
        <button class="bouton bouton--discret" data-supprimer="${instrument.id}" title="Supprimer">🗑</button>
      </td>
    </tr>`;
}

const CHAMPS: ChampFormulaire[] = [
  { nom: 'reference', libelle: 'Référence interne', requis: true },
  { nom: 'designation', libelle: 'Désignation', requis: true, pleineLargeur: true },
  { nom: 'famille', libelle: 'Famille', type: 'select', options: FAMILLES },
  { nom: 'type', libelle: 'Type', aide: 'Saxophone alto, Clarinette, Accessoire…' },
  { nom: 'marque', libelle: 'Marque' },
  { nom: 'tonalite', libelle: 'Tonalité', aide: 'Sib, Mib, Ut…' },
  { nom: 'etat', libelle: 'État', type: 'select', options: ETATS },
  { nom: 'numeroSerie', libelle: 'N° de série' },
  { nom: 'fournisseur', libelle: 'Fournisseur' },
  { nom: 'emplacement', libelle: 'Emplacement' },
  { nom: 'prixAchat', libelle: "Prix d'achat HT (€)", type: 'number', requis: true },
  { nom: 'prixVente', libelle: 'Prix de vente HT (€)', type: 'number', requis: true },
  { nom: 'quantite', libelle: 'Quantité en stock', type: 'number', pas: '1', requis: true },
  { nom: 'seuilAlerte', libelle: "Seuil d'alerte", type: 'number', pas: '1', requis: true },
  { nom: 'notes', libelle: 'Notes', type: 'textarea', pleineLargeur: true },
];

async function formulaire(instrumentId?: string): Promise<void> {
  const existant = instrumentId ? (trouver('instruments', instrumentId) as Instrument) : undefined;
  const valeurs = await ouvrirFormulaire(
    existant ? 'Modifier la référence' : 'Nouvelle référence',
    CHAMPS,
    existant ?? { famille: 'Bois', etat: 'Neuf', quantite: 1, seuilAlerte: 1, prixAchat: 0, prixVente: 0 },
  );
  if (!valeurs) return;

  const instrument: Instrument = {
    id: existant?.id ?? id('ins'),
    reference: valeurs.reference,
    designation: valeurs.designation,
    famille: valeurs.famille as Instrument['famille'],
    type: valeurs.type,
    marque: valeurs.marque,
    tonalite: valeurs.tonalite,
    etat: valeurs.etat as Instrument['etat'],
    numeroSerie: valeurs.numeroSerie,
    fournisseur: valeurs.fournisseur,
    emplacement: valeurs.emplacement,
    prixAchat: nombre(valeurs.prixAchat),
    prixVente: nombre(valeurs.prixVente),
    quantite: Math.max(0, Math.round(nombre(valeurs.quantite))),
    seuilAlerte: Math.max(0, Math.round(nombre(valeurs.seuilAlerte))),
    notes: valeurs.notes,
  };

  if (existant) {
    modifier('instruments', existant.id, instrument);
    notifier('Référence mise à jour.');
  } else {
    ajouter('instruments', instrument);
    notifier('Référence ajoutée à l\'inventaire.');
  }
}

async function reapprovisionner(instrumentId: string): Promise<void> {
  const instrument = trouver('instruments', instrumentId) as Instrument;
  const valeurs = await ouvrirFormulaire(
    `Réapprovisionner — ${instrument.designation}`,
    [
      { nom: 'quantite', libelle: 'Quantité reçue', type: 'number', pas: '1', requis: true },
      { nom: 'prixAchat', libelle: "Prix d'achat unitaire HT (€)", type: 'number' },
    ],
    { quantite: 1, prixAchat: instrument.prixAchat },
    'Entrer en stock',
  );
  if (!valeurs) return;

  const recu = Math.max(0, Math.round(nombre(valeurs.quantite)));
  modifier('instruments', instrument.id, {
    quantite: instrument.quantite + recu,
    prixAchat: nombre(valeurs.prixAchat) || instrument.prixAchat,
  });
  notifier(`${recu} pièce(s) entrée(s) en stock.`);
}
