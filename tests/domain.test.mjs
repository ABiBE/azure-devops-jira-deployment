/** Tests des règles métier (exécutés sur le code compilé : `npm test`). */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  alertesStock,
  caParMois,
  chiffreAffaires,
  chiffreAffairesDuMois,
  indicateurs,
  locationsEnRetard,
  marge,
  meilleuresVentes,
  montantTva,
  reparationsEnRetard,
  revenuLocationsMensuel,
  totalHT,
  totalLigne,
  totalTTC,
  valeurStock,
} from '../dist/domain.js';

const instrument = (extra) => ({
  id: 'i1', reference: 'REF', designation: 'Trompette', famille: 'Cuivres', type: 'Trompette',
  marque: 'Bach', tonalite: 'Sib', etat: 'Neuf', numeroSerie: '', fournisseur: '',
  prixAchat: 480, prixVente: 790, quantite: 4, seuilAlerte: 2, emplacement: '', notes: '', ...extra,
});

const vente = (extra) => ({
  id: 'v1', numero: 'VTE-2026-001', clientId: 'c1', date: '2026-03-10',
  lignes: [{ instrumentId: 'i1', designation: 'Trompette', quantite: 2, prixUnitaire: 790, remise: 0 }],
  statut: 'Payée', tauxTva: 20, notes: '', ...extra,
});

test('le total d’une ligne applique la remise', () => {
  assert.equal(totalLigne({ instrumentId: 'i1', designation: 'x', quantite: 3, prixUnitaire: 100, remise: 10 }), 270);
  assert.equal(totalLigne({ instrumentId: 'i1', designation: 'x', quantite: 1, prixUnitaire: 33.33, remise: 0 }), 33.33);
});

test('les totaux HT, TVA et TTC sont cohérents', () => {
  const v = vente({});
  assert.equal(totalHT(v), 1580);
  assert.equal(montantTva(v), 316);
  assert.equal(totalTTC(v), 1896);
});

test('un taux de TVA différent est pris en compte', () => {
  assert.equal(montantTva(vente({ tauxTva: 5.5 })), 86.9);
});

test('un devis ou une vente annulée ne compte pas dans le chiffre d’affaires', () => {
  const ventes = [vente({}), vente({ id: 'v2', statut: 'Devis' }), vente({ id: 'v3', statut: 'Annulée' })];
  assert.equal(chiffreAffaires(ventes), 1896);
});

test('le chiffre d’affaires se filtre sur une période', () => {
  const ventes = [vente({ date: '2026-01-15' }), vente({ id: 'v2', date: '2026-03-02' })];
  assert.equal(chiffreAffaires(ventes, '2026-03-01', '2026-03-31'), 1896);
  assert.equal(chiffreAffairesDuMois(ventes, new Date('2026-01-20T12:00:00Z')), 1896);
});

test('le chiffre d’affaires mensuel couvre les N derniers mois, du plus ancien au plus récent', () => {
  const serie = caParMois([vente({ date: '2026-03-10' })], 3, new Date('2026-03-15T12:00:00Z'));
  assert.deepEqual(serie.map((m) => m.mois), ['2026-01', '2026-02', '2026-03']);
  assert.equal(serie.at(-1).total, 1896);
  assert.equal(serie[0].total, 0);
});

test('la marge est calculée en euros et en pourcentage du prix de vente', () => {
  assert.deepEqual(marge(instrument()), { valeur: 310, taux: 39.2 });
  assert.deepEqual(marge(instrument({ prixVente: 0 })), { valeur: -480, taux: 0 });
});

test('le stock est valorisé au prix d’achat', () => {
  assert.equal(valeurStock([instrument(), instrument({ id: 'i2', prixAchat: 100, quantite: 3 })]), 2220);
});

test('les alertes de stock remontent les références sous le seuil, les plus critiques d’abord', () => {
  const alertes = alertesStock([
    instrument({ id: 'ok', quantite: 10, seuilAlerte: 2 }),
    instrument({ id: 'bas', quantite: 2, seuilAlerte: 2 }),
    instrument({ id: 'rupture', quantite: 0, seuilAlerte: 1 }),
  ]);
  assert.deepEqual(alertes.map((i) => i.id), ['rupture', 'bas']);
});

test('les réparations en retard sont celles encore ouvertes après leur échéance', () => {
  const base = { id: 'r', numero: 'REP-1', clientId: 'c1', instrument: '', typeIntervention: '', technicien: '', dateDepot: '2026-02-01', montantDevis: 0, notes: '' };
  const reparations = [
    { ...base, id: 'retard', statut: 'En cours', dateEcheance: '2026-03-01' },
    { ...base, id: 'a-venir', statut: 'En cours', dateEcheance: '2026-04-01' },
    { ...base, id: 'livree', statut: 'Livrée', dateEcheance: '2026-01-01' },
  ];
  const retards = reparationsEnRetard(reparations, new Date('2026-03-15T12:00:00Z'));
  assert.deepEqual(retards.map((r) => r.id), ['retard']);
});

test('les locations en retard et le revenu récurrent ne portent que sur les contrats actifs', () => {
  const base = { numero: 'LOC-1', clientId: 'c1', instrumentId: 'i1', dateDebut: '2026-01-01', caution: 150, notes: '' };
  const locations = [
    { ...base, id: 'retard', dateFin: '2026-03-01', loyerMensuel: 25, statut: 'Active' },
    { ...base, id: 'en-cours', dateFin: '2026-06-01', loyerMensuel: 30, statut: 'Active' },
    { ...base, id: 'terminee', dateFin: '2026-02-01', loyerMensuel: 40, statut: 'Terminée' },
  ];
  assert.deepEqual(locationsEnRetard(locations, new Date('2026-03-15T12:00:00Z')).map((l) => l.id), ['retard']);
  assert.equal(revenuLocationsMensuel(locations), 55);
});

test('les meilleures ventes cumulent les quantités facturées', () => {
  const ventes = [
    vente({}),
    vente({ id: 'v2', lignes: [{ instrumentId: 'i1', designation: 'Trompette', quantite: 1, prixUnitaire: 790, remise: 0 }] }),
    vente({ id: 'v3', statut: 'Devis', lignes: [{ instrumentId: 'i1', designation: 'Trompette', quantite: 5, prixUnitaire: 790, remise: 0 }] }),
  ];
  assert.deepEqual(meilleuresVentes(ventes), [{ designation: 'Trompette', quantite: 3, total: 2370 }]);
});

test('les indicateurs agrègent l’ensemble de l’état', () => {
  const kpi = indicateurs(
    {
      instruments: [instrument({ quantite: 1, seuilAlerte: 3 })],
      clients: [{ id: 'c1', nom: 'Camille' }],
      ventes: [vente({ date: '2026-03-10' })],
      reparations: [],
      locations: [],
    },
    new Date('2026-03-15T12:00:00Z'),
  );
  assert.equal(kpi.caDuMois, 1896);
  assert.equal(kpi.caAnnuel, 1896);
  assert.equal(kpi.alertesStock, 1);
  assert.equal(kpi.clients, 1);
  assert.equal(kpi.valeurStock, 480);
});
