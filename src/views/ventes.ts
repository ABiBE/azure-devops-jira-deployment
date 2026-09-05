/**
 * Ventes : devis, commandes et factures.
 *
 * Le stock suit le statut : passer un document de « Devis » à « Confirmée » ou
 * « Payée » sort les instruments du stock ; le repasser en « Annulée » les y remet.
 */

import { ajouter, etat, modifier, nomClient, supprimer, trouver } from '../store.js';
import { montantTva, totalHT, totalLigne, totalTTC, VENTES_FACTUREES } from '../domain.js';
import {
  brancherRecherche,
  confirmer,
  elementDepuisHTML,
  etatVide,
  notifier,
  ouvrirModale,
} from '../ui.js';
import { aujourdhui, correspond, echappe, formatDate, formatEuros, id, nombre, numeroSuivant } from '../utils.js';
import type { Instrument, LigneVente, StatutVente, Vente } from '../types.js';

let recherche = '';
let filtreStatut = 'Tous';

const STATUTS: StatutVente[] = ['Devis', 'Confirmée', 'Payée', 'Annulée'];

export function rendre(conteneur: HTMLElement, rafraichir: () => void): void {
  const ventes = etat.ventes
    .filter((v) => filtreStatut === 'Tous' || v.statut === filtreStatut)
    .filter((v) => correspond(recherche, v.numero, nomClient(v.clientId), v.notes, ...v.lignes.map((l) => l.designation)))
    .sort((a, b) => b.date.localeCompare(a.date));

  const totalAffiche = ventes
    .filter((v) => VENTES_FACTUREES.includes(v.statut))
    .reduce((somme, v) => somme + totalTTC(v), 0);

  conteneur.innerHTML = `
    <section class="panneau">
      <header class="panneau__entete">
        <div>
          <h2>Ventes</h2>
          <p class="panneau__sous-titre">${ventes.length} document(s) — ${formatEuros(totalAffiche)} facturés TTC</p>
        </div>
        <button class="bouton bouton--primaire" data-action="ajouter">+ Nouveau devis / vente</button>
      </header>

      <div class="barre-filtres">
        <input type="search" class="champ-recherche" placeholder="Rechercher un numéro, un client, un instrument…" value="${echappe(recherche)}" data-role="recherche">
        <select data-role="statut">
          ${['Tous', ...STATUTS].map((s) => `<option ${s === filtreStatut ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>

      ${ventes.length === 0 ? etatVide('Aucun document ne correspond à cette recherche.') : `
      <div class="tableau-defilant">
        <table class="tableau">
          <thead>
            <tr><th>N°</th><th>Date</th><th>Client</th><th>Détail</th><th class="num">Total HT</th><th class="num">Total TTC</th><th>Statut</th><th></th></tr>
          </thead>
          <tbody>${ventes.map(ligne).join('')}</tbody>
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
    select.addEventListener('change', () => changerStatut(select.dataset.statut!, select.value as StatutVente)),
  );

  conteneur.querySelectorAll<HTMLButtonElement>('[data-supprimer]').forEach((bouton) =>
    bouton.addEventListener('click', async () => {
      const vente = trouver('ventes', bouton.dataset.supprimer!) as Vente;
      if (await confirmer(`Supprimer le document ${vente.numero} ?`)) {
        supprimer('ventes', vente.id);
        notifier('Document supprimé.');
      }
    }),
  );
}

function ligne(vente: Vente): string {
  const resume = vente.lignes.map((l) => `${l.quantite} × ${l.designation}`).join('<br>');
  return `
    <tr>
      <td class="mono">${echappe(vente.numero)}</td>
      <td>${formatDate(vente.date)}</td>
      <td>${echappe(nomClient(vente.clientId))}</td>
      <td><small>${resume || '—'}</small></td>
      <td class="num">${formatEuros(totalHT(vente))}</td>
      <td class="num"><strong>${formatEuros(totalTTC(vente))}</strong><small class="sous-ligne">dont ${formatEuros(montantTva(vente))} de TVA</small></td>
      <td>
        <select class="select-statut select-statut--${classeStatut(vente.statut)}" data-statut="${vente.id}">
          ${STATUTS.map((s) => `<option ${s === vente.statut ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </td>
      <td class="actions">
        <button class="bouton bouton--discret" data-modifier="${vente.id}" title="Modifier">✎</button>
        <button class="bouton bouton--discret" data-supprimer="${vente.id}" title="Supprimer">🗑</button>
      </td>
    </tr>`;
}

function classeStatut(statut: StatutVente): string {
  return { Devis: 'info', 'Confirmée': 'attention', 'Payée': 'succes', 'Annulée': 'neutre' }[statut];
}

function changerStatut(venteId: string, nouveau: StatutVente): void {
  const vente = trouver('ventes', venteId) as Vente;
  const etaitFacturee = VENTES_FACTUREES.includes(vente.statut);
  const devientFacturee = VENTES_FACTUREES.includes(nouveau);

  if (!etaitFacturee && devientFacturee) deplacerStock(vente.lignes, -1);
  if (etaitFacturee && !devientFacturee) deplacerStock(vente.lignes, +1);

  modifier('ventes', vente.id, { statut: nouveau });
  notifier(`${vente.numero} : ${nouveau.toLowerCase()}.`);
}

function deplacerStock(lignes: LigneVente[], sens: 1 | -1): void {
  for (const l of lignes) {
    const instrument = trouver('instruments', l.instrumentId) as Instrument | undefined;
    if (!instrument) continue;
    modifier('instruments', instrument.id, {
      quantite: Math.max(0, instrument.quantite + sens * l.quantite),
    });
  }
}

async function formulaire(venteId?: string): Promise<void> {
  if (etat.clients.length === 0) {
    notifier('Créez d’abord une fiche client.');
    return;
  }

  const existante = venteId ? (trouver('ventes', venteId) as Vente) : undefined;
  const lignes: LigneVente[] = existante
    ? existante.lignes.map((l) => ({ ...l }))
    : [{ instrumentId: etat.instruments[0]?.id ?? '', designation: etat.instruments[0]?.designation ?? '', quantite: 1, prixUnitaire: etat.instruments[0]?.prixVente ?? 0, remise: 0 }];

  const corps = elementDepuisHTML<HTMLDivElement>(`
    <div class="formulaire-vente">
      <div class="grille-formulaire">
        <label class="champ">
          <span class="champ__libelle">Client</span>
          <select name="clientId" required>
            ${etat.clients.map((c) => `<option value="${c.id}" ${existante?.clientId === c.id ? 'selected' : ''}>${echappe(c.nom)}</option>`).join('')}
          </select>
        </label>
        <label class="champ">
          <span class="champ__libelle">Date</span>
          <input type="date" name="date" value="${echappe(existante?.date ?? aujourdhui())}" required>
        </label>
        <label class="champ">
          <span class="champ__libelle">Statut</span>
          <select name="statut">${STATUTS.map((s) => `<option ${s === (existante?.statut ?? 'Devis') ? 'selected' : ''}>${s}</option>`).join('')}</select>
        </label>
        <label class="champ">
          <span class="champ__libelle">TVA (%)</span>
          <input type="number" name="tauxTva" step="0.1" value="${existante?.tauxTva ?? 20}">
        </label>
      </div>

      <h3 class="titre-section">Lignes du document</h3>
      <div data-role="lignes"></div>
      <button type="button" class="bouton bouton--secondaire" data-role="ajouter-ligne">+ Ajouter une ligne</button>

      <label class="champ champ--large">
        <span class="champ__libelle">Notes</span>
        <textarea name="notes" rows="2">${echappe(existante?.notes ?? '')}</textarea>
      </label>

      <p class="total-vente" data-role="totaux"></p>
    </div>
  `);

  const zoneLignes = corps.querySelector<HTMLDivElement>('[data-role="lignes"]')!;
  const zoneTotaux = corps.querySelector<HTMLParagraphElement>('[data-role="totaux"]')!;
  const champTva = corps.querySelector<HTMLInputElement>('[name="tauxTva"]')!;

  const enteteLignes = `
    <div class="ligne-vente ligne-vente--entete">
      <span>Instrument</span><span>Qté</span><span>P.U. HT</span><span>Remise %</span>
      <span class="ligne-vente__total">Total HT</span><span></span>
    </div>`;

  const dessinerLignes = (): void => {
    zoneLignes.innerHTML = enteteLignes + lignes
      .map(
        (l, index) => `
        <div class="ligne-vente" data-index="${index}">
          <select data-champ="instrumentId">
            ${etat.instruments.map((i) => `<option value="${i.id}" ${i.id === l.instrumentId ? 'selected' : ''}>${echappe(i.designation)} — stock ${i.quantite}</option>`).join('')}
          </select>
          <input type="number" min="1" step="1" data-champ="quantite" value="${l.quantite}" aria-label="Quantité">
          <input type="number" step="0.01" data-champ="prixUnitaire" value="${l.prixUnitaire}" aria-label="Prix unitaire HT">
          <input type="number" step="1" min="0" max="100" data-champ="remise" value="${l.remise}" aria-label="Remise en pourcentage">
          <span class="ligne-vente__total">${formatEuros(totalLigne(l))}</span>
          <button type="button" class="bouton bouton--discret" data-role="retirer" aria-label="Retirer la ligne">✕</button>
        </div>`,
      )
      .join('');

    zoneLignes.querySelectorAll<HTMLElement>('.ligne-vente[data-index]').forEach((element) => {
      const index = Number(element.dataset.index);
      element.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-champ]').forEach((controle) =>
        controle.addEventListener('change', () => {
          const champ = controle.dataset.champ as keyof LigneVente;
          if (champ === 'instrumentId') {
            const instrument = trouver('instruments', controle.value) as Instrument | undefined;
            lignes[index].instrumentId = controle.value;
            lignes[index].designation = instrument?.designation ?? '';
            lignes[index].prixUnitaire = instrument?.prixVente ?? lignes[index].prixUnitaire;
          } else {
            (lignes[index][champ] as number) = nombre(controle.value);
          }
          dessinerLignes();
        }),
      );
      element.querySelector('[data-role="retirer"]')!.addEventListener('click', () => {
        lignes.splice(index, 1);
        dessinerLignes();
      });
    });

    dessinerTotaux();
  };

  const dessinerTotaux = (): void => {
    const provisoire: Vente = { ...gabaritVente(), lignes, tauxTva: nombre(champTva.value) };
    zoneTotaux.innerHTML = `Total HT <strong>${formatEuros(totalHT(provisoire))}</strong> · TVA <strong>${formatEuros(montantTva(provisoire))}</strong> · Total TTC <strong>${formatEuros(totalTTC(provisoire))}</strong>`;
  };

  corps.querySelector('[data-role="ajouter-ligne"]')!.addEventListener('click', () => {
    const premier = etat.instruments[0];
    lignes.push({
      instrumentId: premier?.id ?? '',
      designation: premier?.designation ?? '',
      quantite: 1,
      prixUnitaire: premier?.prixVente ?? 0,
      remise: 0,
    });
    dessinerLignes();
  });
  champTva.addEventListener('input', dessinerTotaux);

  dessinerLignes();

  const formulaireSoumis = await ouvrirModale(existante ? `Modifier ${existante.numero}` : 'Nouveau document de vente', corps);
  if (!formulaireSoumis) return;

  const donnees = new FormData(formulaireSoumis);
  const statut = String(donnees.get('statut')) as StatutVente;
  const vente: Vente = {
    id: existante?.id ?? id('vte'),
    numero: existante?.numero ?? numeroSuivant('VTE', etat.ventes.map((v) => v.numero)),
    clientId: String(donnees.get('clientId')),
    date: String(donnees.get('date')),
    lignes: lignes.filter((l) => l.instrumentId && l.quantite > 0),
    statut,
    tauxTva: nombre(donnees.get('tauxTva')),
    notes: String(donnees.get('notes') ?? ''),
  };

  if (existante) {
    const etaitFacturee = VENTES_FACTUREES.includes(existante.statut);
    const devientFacturee = VENTES_FACTUREES.includes(statut);
    if (etaitFacturee) deplacerStock(existante.lignes, +1);
    if (devientFacturee) deplacerStock(vente.lignes, -1);
    modifier('ventes', existante.id, vente);
    notifier(`${vente.numero} mis à jour.`);
  } else {
    if (VENTES_FACTUREES.includes(statut)) deplacerStock(vente.lignes, -1);
    ajouter('ventes', vente);
    notifier(`${vente.numero} créé.`);
  }
}

function gabaritVente(): Vente {
  return { id: '', numero: '', clientId: '', date: aujourdhui(), lignes: [], statut: 'Devis', tauxTva: 20, notes: '' };
}
