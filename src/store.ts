/**
 * État de l'application : chargement / sauvegarde dans le navigateur
 * (localStorage), opérations CRUD et jeu de données de démonstration.
 */

import type { AppState, Client, Instrument, Location, Reparation, Vente } from './types.js';
import { aujourdhui, dansNJours, id } from './utils.js';

const CLE_STOCKAGE = 'harmonia.gestion.v1';

type Ecouteur = () => void;

const ecouteurs: Ecouteur[] = [];

export let etat: AppState = charger();

export function abonner(ecouteur: Ecouteur): void {
  ecouteurs.push(ecouteur);
}

function notifier(): void {
  sauvegarder();
  for (const ecouteur of ecouteurs) ecouteur();
}

function sauvegarder(): void {
  try {
    localStorage.setItem(CLE_STOCKAGE, JSON.stringify(etat));
  } catch {
    // Navigation privée ou quota atteint : l'application reste utilisable en mémoire.
  }
}

function charger(): AppState {
  try {
    const brut = localStorage.getItem(CLE_STOCKAGE);
    if (brut) return { ...donneesDemo(), ...(JSON.parse(brut) as AppState) };
  } catch {
    // Données corrompues : on repart du jeu de démonstration.
  }
  return donneesDemo();
}

type Collection = keyof AppState;

export function liste<T extends Collection>(collection: T): AppState[T] {
  return etat[collection];
}

export function ajouter<T extends Collection>(collection: T, element: AppState[T][number]): void {
  (etat[collection] as unknown[]).unshift(element);
  notifier();
}

export function modifier<T extends Collection>(
  collection: T,
  identifiant: string,
  modifications: Partial<AppState[T][number]>,
): void {
  const elements = etat[collection] as { id: string }[];
  const index = elements.findIndex((e) => e.id === identifiant);
  if (index === -1) return;
  elements[index] = { ...elements[index], ...modifications };
  notifier();
}

export function supprimer<T extends Collection>(collection: T, identifiant: string): void {
  const elements = etat[collection] as { id: string }[];
  const index = elements.findIndex((e) => e.id === identifiant);
  if (index === -1) return;
  elements.splice(index, 1);
  notifier();
}

export function trouver<T extends Collection>(
  collection: T,
  identifiant: string,
): AppState[T][number] | undefined {
  return (etat[collection] as { id: string }[]).find((e) => e.id === identifiant) as
    | AppState[T][number]
    | undefined;
}

export function nomClient(clientId: string): string {
  const client = trouver('clients', clientId) as Client | undefined;
  return client ? client.nom : 'Client supprimé';
}

export function nomInstrument(instrumentId: string): string {
  const instrument = trouver('instruments', instrumentId) as Instrument | undefined;
  return instrument ? instrument.designation : 'Instrument supprimé';
}

/** Décrémente le stock lorsqu'une vente est facturée. */
export function sortirDuStock(instrumentId: string, quantite: number): void {
  const instrument = trouver('instruments', instrumentId) as Instrument | undefined;
  if (!instrument) return;
  modifier('instruments', instrumentId, {
    quantite: Math.max(0, instrument.quantite - quantite),
  } as Partial<Instrument>);
}

export function exporterJSON(): string {
  return JSON.stringify(etat, null, 2);
}

export function importerJSON(contenu: string): void {
  const donnees = JSON.parse(contenu) as Partial<AppState>;
  etat = {
    instruments: donnees.instruments ?? [],
    clients: donnees.clients ?? [],
    ventes: donnees.ventes ?? [],
    reparations: donnees.reparations ?? [],
    locations: donnees.locations ?? [],
  };
  notifier();
}

export function reinitialiser(): void {
  etat = donneesDemo();
  notifier();
}

function donneesDemo(): AppState {
  const instruments: Instrument[] = [
    instrument('SAX-ALT-001', 'Saxophone alto Yamaha YAS-280', 'Bois', 'Saxophone alto', 'Yamaha', 'Mib', 'Neuf', '82041A', 'Yamaha Music France', 950, 1490, 4, 2, 'Vitrine A'),
    instrument('SAX-TEN-002', 'Saxophone ténor Selmer Axos', 'Bois', 'Saxophone ténor', 'Selmer', 'Sib', 'Neuf', 'AX-77120', 'Henri Selmer Paris', 2450, 3390, 2, 1, 'Vitrine A'),
    instrument('CLA-SIB-003', 'Clarinette Buffet Crampon E11', 'Bois', 'Clarinette', 'Buffet Crampon', 'Sib', 'Neuf', 'E11-55210', 'Buffet Crampon', 620, 990, 6, 3, 'Rayon B2'),
    instrument('CLA-SIB-004', 'Clarinette Yamaha YCL-255 (occasion)', 'Bois', 'Clarinette', 'Yamaha', 'Sib', 'Occasion', 'YCL-33091', 'Reprise client', 260, 480, 2, 1, 'Rayon B2'),
    instrument('FLU-TRA-005', 'Flûte traversière Pearl Quantz 505', 'Bois', 'Flûte traversière', 'Pearl', 'Ut', 'Neuf', 'PQ-90233', 'Pearl Flutes Europe', 540, 890, 5, 2, 'Rayon B1'),
    instrument('HAU-006', 'Hautbois Rigoutat Studio', 'Bois', 'Hautbois', 'Rigoutat', 'Ut', 'Neuf', 'RS-1188', 'Rigoutat', 3100, 4290, 1, 1, 'Réserve'),
    instrument('TRP-SIB-007', 'Trompette Bach TR-501', 'Cuivres', 'Trompette', 'Bach', 'Sib', 'Neuf', 'TR-660214', 'Conn-Selmer', 480, 790, 7, 3, 'Vitrine C'),
    instrument('TRP-SIB-008', 'Trompette Jupiter JTR-700 (reconditionnée)', 'Cuivres', 'Trompette', 'Jupiter', 'Sib', 'Reconditionné', 'JTR-41007', 'Atelier interne', 190, 420, 3, 2, 'Vitrine C'),
    instrument('TRB-009', 'Trombone ténor Yamaha YSL-354E', 'Cuivres', 'Trombone', 'Yamaha', 'Sib', 'Neuf', 'YSL-77410', 'Yamaha Music France', 720, 1150, 3, 2, 'Rayon D1'),
    instrument('COR-010', "Cor d'harmonie Hans Hoyer 801", 'Cuivres', "Cor d'harmonie", 'Hans Hoyer', 'Fa/Sib', 'Neuf', 'HH-2201', 'Buffet Crampon', 2600, 3690, 1, 1, 'Réserve'),
    instrument('TUB-011', 'Tuba Sib Miraphone 291', 'Cuivres', 'Tuba', 'Miraphone', 'Sib', 'Neuf', 'MI-5540', 'Miraphone', 4200, 5990, 1, 1, 'Réserve'),
    instrument('ANC-012', 'Anches Vandoren Traditional 2.5 (boîte de 10)', 'Bois', 'Consommable', 'Vandoren', '—', 'Neuf', 'VD-2510', 'Vandoren', 14, 27, 48, 20, 'Comptoir'),
    instrument('BEC-013', 'Bec clarinette Vandoren B45', 'Bois', 'Accessoire', 'Vandoren', 'Sib', 'Neuf', 'VD-B45', 'Vandoren', 42, 79, 9, 4, 'Comptoir'),
    instrument('EMB-014', 'Embouchure trompette Bach 7C', 'Cuivres', 'Accessoire', 'Bach', 'Sib', 'Neuf', 'BA-7C', 'Conn-Selmer', 18, 39, 12, 6, 'Comptoir'),
  ];

  const clients: Client[] = [
    client('Conservatoire de Nantes', 'Conservatoire', 'achats@crr-nantes.fr', '02 40 12 34 56', '4 rue Gaëtan Rondeau', '44200', 'Nantes', 'Marché annuel — facturation à 30 jours.'),
    client('Harmonie municipale de Rezé', 'Harmonie / Fanfare', 'contact@harmonie-reze.fr', '02 40 84 21 09', '12 place Jean Baptiste Vigier', '44400', 'Rezé', 'Renouvelle son parc de cuivres tous les 3 ans.'),
    client('École de musique Croq’Notes', 'École de musique', 'direction@croqnotes.fr', '02 51 78 44 20', '8 avenue des Chênes', '44300', 'Nantes', 'Locations pour les élèves débutants.'),
    client('Camille Lefèvre', 'Particulier', 'camille.lefevre@example.fr', '06 12 45 78 90', '17 rue du Calvaire', '44000', 'Nantes', 'Saxophoniste amateur.'),
    client('Orchestre de chambre Loire', 'Orchestre', 'regie@ocloire.fr', '02 40 55 67 12', '3 quai Ceineray', '44000', 'Nantes', 'Entretien annuel des bois.'),
    client('Samir Benali', 'Particulier', 'samir.benali@example.fr', '07 66 23 11 04', '25 rue de la Paix', '44600', 'Saint-Nazaire', 'Trompettiste, groupe de musique actuelle.'),
  ];

  const ventes: Vente[] = [
    vente('VTE-' + annee() + '-001', clients[0].id, dansLeMois(3, 12), 'Payée', [
      ligne(instruments[2], 4, 940),
      ligne(instruments[11], 6, 25),
    ]),
    vente('VTE-' + annee() + '-002', clients[1].id, dansLeMois(2, 8), 'Payée', [
      ligne(instruments[6], 3, 760),
      ligne(instruments[13], 3, 35),
    ]),
    vente('VTE-' + annee() + '-003', clients[3].id, dansLeMois(1, 18), 'Payée', [ligne(instruments[0], 1, 1490)]),
    vente('VTE-' + annee() + '-004', clients[2].id, dansLeMois(0, 2), 'Payée', [
      ligne(instruments[4], 2, 860),
      ligne(instruments[12], 2, 75),
    ]),
    vente('VTE-' + annee() + '-005', clients[5].id, dansLeMois(0, 4), 'Confirmée', [
      ligne(instruments[7], 1, 420),
      ligne(instruments[13], 1, 39),
    ]),
    vente('VTE-' + annee() + '-006', clients[4].id, dansLeMois(0, 5), 'Devis', [ligne(instruments[5], 1, 4290)]),
  ];

  const reparations: Reparation[] = [
    reparation('REP-' + annee() + '-001', clients[4].id, 'Clarinette Buffet Crampon R13 — n° 44120', 'Remplacement complet du tamponnage', 'Léa Marchand', 'En cours', ilya(9), dansNJours(4), 420),
    reparation('REP-' + annee() + '-002', clients[5].id, 'Trompette Bach Stradivarius 180ML', 'Débosselage pavillon + nettoyage ultrasons', 'Yann Corbière', 'Devis envoyé', ilya(4), dansNJours(9), 260),
    reparation('REP-' + annee() + '-003', clients[0].id, 'Lot de 3 flûtes traversières Yamaha YFL-212', 'Révision annuelle du parc', 'Léa Marchand', 'À diagnostiquer', ilya(2), dansNJours(14), 0),
    reparation('REP-' + annee() + '-004', clients[3].id, 'Saxophone alto Yamaha YAS-280', 'Réglage mécanique et changement de liège', 'Yann Corbière', 'Terminée', ilya(21), ilya(6), 130),
    reparation('REP-' + annee() + '-005', clients[1].id, 'Trombone Yamaha YSL-354E', 'Coulisse bloquée — redressage', 'Yann Corbière', 'En cours', ilya(16), ilya(2), 180),
  ];

  const locations: Location[] = [
    location('LOC-' + annee() + '-001', clients[2].id, instruments[2].id, ilya(120), dansNJours(90), 29, 200, 'Active'),
    location('LOC-' + annee() + '-002', clients[2].id, instruments[4].id, ilya(95), dansNJours(120), 32, 200, 'Active'),
    location('LOC-' + annee() + '-003', clients[3].id, instruments[7].id, ilya(210), ilya(8), 25, 150, 'Active'),
    location('LOC-' + annee() + '-004', clients[5].id, instruments[8].id, ilya(400), ilya(60), 35, 250, 'Terminée'),
  ];

  return { instruments, clients, ventes, reparations, locations };

  function instrument(
    reference: string,
    designation: string,
    famille: Instrument['famille'],
    type: string,
    marque: string,
    tonalite: string,
    etatInstrument: Instrument['etat'],
    numeroSerie: string,
    fournisseur: string,
    prixAchat: number,
    prixVente: number,
    quantite: number,
    seuilAlerte: number,
    emplacement: string,
  ): Instrument {
    return {
      id: id('ins'), reference, designation, famille, type, marque, tonalite,
      etat: etatInstrument, numeroSerie, fournisseur, prixAchat, prixVente,
      quantite, seuilAlerte, emplacement, notes: '',
    };
  }

  function client(
    nom: string, type: Client['type'], email: string, telephone: string,
    adresse: string, codePostal: string, ville: string, notes: string,
  ): Client {
    return { id: id('cli'), nom, type, email, telephone, adresse, codePostal, ville, notes, creeLe: aujourdhui() };
  }

  function ligne(source: Instrument, quantite: number, prixUnitaire: number) {
    return { instrumentId: source.id, designation: source.designation, quantite, prixUnitaire, remise: 0 };
  }

  function vente(
    numero: string, clientId: string, date: string, statut: Vente['statut'],
    lignes: Vente['lignes'],
  ): Vente {
    return { id: id('vte'), numero, clientId, date, lignes, statut, tauxTva: 20, notes: '' };
  }

  function reparation(
    numero: string, clientId: string, instrumentTexte: string, typeIntervention: string,
    technicien: string, statut: Reparation['statut'], dateDepot: string,
    dateEcheance: string, montantDevis: number,
  ): Reparation {
    return {
      id: id('rep'), numero, clientId, instrument: instrumentTexte, typeIntervention,
      technicien, statut, dateDepot, dateEcheance, montantDevis, notes: '',
    };
  }

  function location(
    numero: string, clientId: string, instrumentId: string, dateDebut: string,
    dateFin: string, loyerMensuel: number, caution: number, statut: Location['statut'],
  ): Location {
    return { id: id('loc'), numero, clientId, instrumentId, dateDebut, dateFin, loyerMensuel, caution, statut, notes: '' };
  }
}

function annee(): string {
  return String(new Date().getFullYear());
}

function ilya(jours: number): string {
  return dansNJours(-jours);
}

/**
 * Date de démonstration située dans le mois courant (`moisEnArriere` = 0) ou
 * dans un mois précédent, pour que le tableau de bord ait toujours un
 * historique à afficher quel que soit le jour d'installation.
 */
function dansLeMois(moisEnArriere: number, jour: number): string {
  const maintenant = new Date();
  const cible = new Date(maintenant.getFullYear(), maintenant.getMonth() - moisEnArriere, 1);
  const dernierJour = new Date(cible.getFullYear(), cible.getMonth() + 1, 0).getDate();
  const jourMax = moisEnArriere === 0 ? Math.min(maintenant.getDate(), dernierJour) : dernierJour;
  cible.setDate(Math.min(jour, jourMax));
  return `${cible.getFullYear()}-${String(cible.getMonth() + 1).padStart(2, '0')}-${String(cible.getDate()).padStart(2, '0')}`;
}
