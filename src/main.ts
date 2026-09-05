/**
 * Point d'entrée : navigation, en-tête et actions globales
 * (export / import des données, réinitialisation).
 */

import { abonner, etat, exporterJSON, importerJSON, reinitialiser } from './store.js';
import { alertesStock, indicateurs } from './domain.js';
import { confirmer, notifier } from './ui.js';
import { echappe, formatEuros } from './utils.js';
import * as dashboard from './views/dashboard.js';
import * as inventaire from './views/inventaire.js';
import * as clients from './views/clients.js';
import * as ventes from './views/ventes.js';
import * as atelier from './views/atelier.js';
import * as locations from './views/locations.js';

interface Vue {
  route: string;
  libelle: string;
  icone: string;
  rendre: (conteneur: HTMLElement, rafraichir: () => void) => void;
  compteur?: () => number;
}

const VUES: Vue[] = [
  { route: 'tableau-de-bord', libelle: 'Tableau de bord', icone: '◎', rendre: dashboard.rendre },
  { route: 'inventaire', libelle: 'Inventaire', icone: '🎺', rendre: inventaire.rendre, compteur: () => etat.instruments.length },
  { route: 'ventes', libelle: 'Ventes', icone: '🧾', rendre: ventes.rendre, compteur: () => etat.ventes.length },
  { route: 'atelier', libelle: 'Atelier', icone: '🔧', rendre: atelier.rendre, compteur: () => indicateurs(etat).reparationsOuvertes },
  { route: 'locations', libelle: 'Locations', icone: '🎼', rendre: locations.rendre, compteur: () => indicateurs(etat).locationsActives },
  { route: 'clients', libelle: 'Clients', icone: '👤', rendre: clients.rendre, compteur: () => etat.clients.length },
];

const conteneur = document.getElementById('vue') as HTMLElement;
const navigation = document.getElementById('navigation') as HTMLElement;
const resume = document.getElementById('resume-entete') as HTMLElement;

function vueCourante(): Vue {
  const route = location.hash.replace(/^#\/?/, '');
  return VUES.find((v) => v.route === route) ?? VUES[0];
}

function dessinerNavigation(): void {
  const courante = vueCourante();
  navigation.innerHTML = VUES.map((vue) => {
    const compteur = vue.compteur ? `<span class="nav__compteur">${vue.compteur()}</span>` : '';
    return `
      <a class="nav__lien ${vue === courante ? 'nav__lien--actif' : ''}" href="#/${vue.route}">
        <span class="nav__icone" aria-hidden="true">${vue.icone}</span>
        <span>${echappe(vue.libelle)}</span>
        ${compteur}
      </a>`;
  }).join('');
}

function dessinerResume(): void {
  const kpi = indicateurs(etat);
  const alertes = alertesStock(etat.instruments).length;
  resume.innerHTML = `
    <span><strong>${formatEuros(kpi.caDuMois)}</strong> ce mois-ci</span>
    <span><strong>${kpi.reparationsOuvertes}</strong> intervention(s) à l'atelier</span>
    <span class="${alertes > 0 ? 'resume--alerte' : ''}"><strong>${alertes}</strong> référence(s) à réapprovisionner</span>`;
}

function rendre(): void {
  const vue = vueCourante();
  document.title = `${vue.libelle} — Harmonia, gestion d'instruments à vent`;
  dessinerNavigation();
  dessinerResume();
  vue.rendre(conteneur, rendre);
}

function brancherActionsGlobales(): void {
  document.getElementById('exporter')!.addEventListener('click', () => {
    const lien = document.createElement('a');
    const fichier = new Blob([exporterJSON()], { type: 'application/json' });
    lien.href = URL.createObjectURL(fichier);
    lien.download = `harmonia-${new Date().toISOString().slice(0, 10)}.json`;
    lien.click();
    URL.revokeObjectURL(lien.href);
    notifier('Sauvegarde exportée.');
  });

  const champFichier = document.getElementById('fichier-import') as HTMLInputElement;
  document.getElementById('importer')!.addEventListener('click', () => champFichier.click());
  champFichier.addEventListener('change', async () => {
    const fichier = champFichier.files?.[0];
    if (!fichier) return;
    try {
      importerJSON(await fichier.text());
      notifier('Données importées.');
    } catch {
      notifier('Fichier illisible : import annulé.');
    }
    champFichier.value = '';
  });

  document.getElementById('reinitialiser')!.addEventListener('click', async () => {
    if (await confirmer('Remplacer les données actuelles par le jeu de démonstration ?', 'Réinitialiser')) {
      reinitialiser();
      notifier('Données de démonstration rechargées.');
    }
  });

  document.getElementById('menu')!.addEventListener('click', () => {
    document.body.classList.toggle('navigation-ouverte');
  });

  navigation.addEventListener('click', () => document.body.classList.remove('navigation-ouverte'));
}

abonner(rendre);
window.addEventListener('hashchange', rendre);
brancherActionsGlobales();
rendre();
