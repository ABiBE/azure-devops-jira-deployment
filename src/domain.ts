/**
 * Règles métier pures : calculs de facturation, valorisation du stock,
 * indicateurs du tableau de bord. Aucune dépendance au DOM — ce module
 * est couvert par les tests (`npm test`).
 */

import type {
  AppState,
  Instrument,
  Location,
  Reparation,
  Vente,
  LigneVente,
} from './types.js';

export const REPARATIONS_OUVERTES: Reparation['statut'][] = [
  'À diagnostiquer',
  'Devis envoyé',
  'En cours',
];

/** Statuts qui comptent dans le chiffre d'affaires (un devis n'est pas une vente). */
export const VENTES_FACTUREES: Vente['statut'][] = ['Confirmée', 'Payée'];

export function totalLigne(ligne: LigneVente): number {
  const brut = ligne.quantite * ligne.prixUnitaire;
  return arrondi(brut * (1 - ligne.remise / 100));
}

export function totalHT(vente: Vente): number {
  return arrondi(vente.lignes.reduce((somme, ligne) => somme + totalLigne(ligne), 0));
}

export function montantTva(vente: Vente): number {
  return arrondi(totalHT(vente) * (vente.tauxTva / 100));
}

export function totalTTC(vente: Vente): number {
  return arrondi(totalHT(vente) + montantTva(vente));
}

/** Marge unitaire d'un instrument, en euros puis en pourcentage du prix de vente. */
export function marge(instrument: Instrument): { valeur: number; taux: number } {
  const valeur = arrondi(instrument.prixVente - instrument.prixAchat);
  const taux = instrument.prixVente > 0 ? arrondi((valeur / instrument.prixVente) * 100, 1) : 0;
  return { valeur, taux };
}

/** Valeur du stock au prix d'achat (ce que l'entreprise a immobilisé). */
export function valeurStock(instruments: Instrument[]): number {
  return arrondi(instruments.reduce((somme, i) => somme + i.quantite * i.prixAchat, 0));
}

export function stockTotal(instruments: Instrument[]): number {
  return instruments.reduce((somme, i) => somme + i.quantite, 0);
}

export function alertesStock(instruments: Instrument[]): Instrument[] {
  return instruments
    .filter((i) => i.quantite <= i.seuilAlerte)
    .sort((a, b) => a.quantite - b.quantite);
}

export function chiffreAffaires(ventes: Vente[], depuis?: string, jusqua?: string): number {
  return arrondi(
    ventes
      .filter((v) => VENTES_FACTUREES.includes(v.statut))
      .filter((v) => (!depuis || v.date >= depuis) && (!jusqua || v.date <= jusqua))
      .reduce((somme, v) => somme + totalTTC(v), 0),
  );
}

/** Chiffre d'affaires du mois calendaire contenant `reference` (aujourd'hui par défaut). */
export function chiffreAffairesDuMois(ventes: Vente[], reference = new Date()): number {
  const mois = reference.toISOString().slice(0, 7);
  return chiffreAffaires(ventes, mois + '-01', mois + '-31');
}

/** Chiffre d'affaires mensuel des `nbMois` derniers mois, du plus ancien au plus récent. */
export function caParMois(ventes: Vente[], nbMois = 6, reference = new Date()): { mois: string; total: number }[] {
  const resultat: { mois: string; total: number }[] = [];
  for (let decalage = nbMois - 1; decalage >= 0; decalage--) {
    const d = new Date(Date.UTC(reference.getFullYear(), reference.getMonth() - decalage, 1));
    const mois = d.toISOString().slice(0, 7);
    resultat.push({ mois, total: chiffreAffaires(ventes, mois + '-01', mois + '-31') });
  }
  return resultat;
}

export function reparationsOuvertes(reparations: Reparation[]): Reparation[] {
  return reparations.filter((r) => REPARATIONS_OUVERTES.includes(r.statut));
}

/** Réparations dont l'échéance promise au client est dépassée. */
export function reparationsEnRetard(reparations: Reparation[], reference = new Date()): Reparation[] {
  const jour = reference.toISOString().slice(0, 10);
  return reparationsOuvertes(reparations).filter((r) => r.dateEcheance && r.dateEcheance < jour);
}

export function locationsActives(locations: Location[]): Location[] {
  return locations.filter((l) => l.statut === 'Active');
}

/** Locations actives dont la date de fin est passée : l'instrument n'est pas revenu. */
export function locationsEnRetard(locations: Location[], reference = new Date()): Location[] {
  const jour = reference.toISOString().slice(0, 10);
  return locationsActives(locations).filter((l) => l.dateFin && l.dateFin < jour);
}

/** Revenu récurrent mensuel des locations en cours. */
export function revenuLocationsMensuel(locations: Location[]): number {
  return arrondi(locationsActives(locations).reduce((somme, l) => somme + l.loyerMensuel, 0));
}

export interface Indicateurs {
  caDuMois: number;
  caAnnuel: number;
  stockTotal: number;
  valeurStock: number;
  alertesStock: number;
  reparationsOuvertes: number;
  reparationsEnRetard: number;
  locationsActives: number;
  locationsEnRetard: number;
  revenuLocations: number;
  clients: number;
}

export function indicateurs(etat: AppState, reference = new Date()): Indicateurs {
  const annee = String(reference.getFullYear());
  return {
    caDuMois: chiffreAffairesDuMois(etat.ventes, reference),
    caAnnuel: chiffreAffaires(etat.ventes, annee + '-01-01', annee + '-12-31'),
    stockTotal: stockTotal(etat.instruments),
    valeurStock: valeurStock(etat.instruments),
    alertesStock: alertesStock(etat.instruments).length,
    reparationsOuvertes: reparationsOuvertes(etat.reparations).length,
    reparationsEnRetard: reparationsEnRetard(etat.reparations, reference).length,
    locationsActives: locationsActives(etat.locations).length,
    locationsEnRetard: locationsEnRetard(etat.locations, reference).length,
    revenuLocations: revenuLocationsMensuel(etat.locations),
    clients: etat.clients.length,
  };
}

/** Meilleures ventes par instrument (quantités facturées), classées par CA. */
export function meilleuresVentes(ventes: Vente[], limite = 5): { designation: string; quantite: number; total: number }[] {
  const cumul = new Map<string, { designation: string; quantite: number; total: number }>();
  for (const vente of ventes.filter((v) => VENTES_FACTUREES.includes(v.statut))) {
    for (const ligne of vente.lignes) {
      const cle = ligne.designation;
      const entree = cumul.get(cle) ?? { designation: cle, quantite: 0, total: 0 };
      entree.quantite += ligne.quantite;
      entree.total = arrondi(entree.total + totalLigne(ligne));
      cumul.set(cle, entree);
    }
  }
  return [...cumul.values()].sort((a, b) => b.total - a.total).slice(0, limite);
}

export function arrondi(valeur: number, decimales = 2): number {
  const facteur = Math.pow(10, decimales);
  return Math.round((valeur + Number.EPSILON) * facteur) / facteur;
}
