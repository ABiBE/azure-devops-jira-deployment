/** Modèle de données de l'atelier / magasin d'instruments à vent. */

export type Famille = 'Bois' | 'Cuivres';

export type EtatInstrument = 'Neuf' | 'Occasion' | 'Reconditionné';

export interface Instrument {
  id: string;
  reference: string;
  designation: string;
  famille: Famille;
  type: string;
  marque: string;
  tonalite: string;
  etat: EtatInstrument;
  numeroSerie: string;
  fournisseur: string;
  prixAchat: number;
  prixVente: number;
  quantite: number;
  seuilAlerte: number;
  emplacement: string;
  notes: string;
}

export type TypeClient =
  | 'Particulier'
  | 'École de musique'
  | 'Conservatoire'
  | 'Orchestre'
  | 'Harmonie / Fanfare'
  | 'Revendeur';

export interface Client {
  id: string;
  nom: string;
  type: TypeClient;
  email: string;
  telephone: string;
  adresse: string;
  codePostal: string;
  ville: string;
  notes: string;
  creeLe: string;
}

export interface LigneVente {
  instrumentId: string;
  designation: string;
  quantite: number;
  prixUnitaire: number;
  remise: number;
}

export type StatutVente = 'Devis' | 'Confirmée' | 'Payée' | 'Annulée';

export interface Vente {
  id: string;
  numero: string;
  clientId: string;
  date: string;
  lignes: LigneVente[];
  statut: StatutVente;
  tauxTva: number;
  notes: string;
}

export type StatutReparation =
  | 'À diagnostiquer'
  | 'Devis envoyé'
  | 'En cours'
  | 'Terminée'
  | 'Livrée';

export interface Reparation {
  id: string;
  numero: string;
  clientId: string;
  instrument: string;
  typeIntervention: string;
  technicien: string;
  statut: StatutReparation;
  dateDepot: string;
  dateEcheance: string;
  montantDevis: number;
  notes: string;
}

export type StatutLocation = 'Active' | 'Terminée' | 'Annulée';

export interface Location {
  id: string;
  numero: string;
  clientId: string;
  instrumentId: string;
  dateDebut: string;
  dateFin: string;
  loyerMensuel: number;
  caution: number;
  statut: StatutLocation;
  notes: string;
}

export interface AppState {
  instruments: Instrument[];
  clients: Client[];
  ventes: Vente[];
  reparations: Reparation[];
  locations: Location[];
}
