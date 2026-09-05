/** Tableau de bord : indicateurs clés, chiffre d'affaires mensuel et points d'attention. */

import { etat } from '../store.js';
import {
  alertesStock,
  caParMois,
  indicateurs,
  meilleuresVentes,
  reparationsEnRetard,
  reparationsOuvertes,
  locationsEnRetard,
} from '../domain.js';
import { badge, etatVide } from '../ui.js';
import { echappe, formatDate, formatEuros } from '../utils.js';
import { nomClient } from '../store.js';

export function rendre(conteneur: HTMLElement): void {
  const kpi = indicateurs(etat);
  const alertes = alertesStock(etat.instruments);
  const retardsAtelier = reparationsEnRetard(etat.reparations);
  const retardsLocation = locationsEnRetard(etat.locations);
  const atelier = reparationsOuvertes(etat.reparations).slice(0, 6);
  const top = meilleuresVentes(etat.ventes);

  conteneur.innerHTML = `
    <section class="grille-kpi">
      ${carte("Chiffre d'affaires du mois", formatEuros(kpi.caDuMois), `${formatEuros(kpi.caAnnuel)} depuis janvier`)}
      ${carte('Valeur du stock', formatEuros(kpi.valeurStock), `${kpi.stockTotal} pièces en rayon`)}
      ${carte('Atelier', String(kpi.reparationsOuvertes), kpi.reparationsEnRetard > 0 ? `${kpi.reparationsEnRetard} en retard` : 'Aucun retard', kpi.reparationsEnRetard > 0 ? 'danger' : 'succes')}
      ${carte('Locations en cours', String(kpi.locationsActives), `${formatEuros(kpi.revenuLocations)} / mois`, kpi.locationsEnRetard > 0 ? 'attention' : 'neutre')}
      ${carte('Réassort à prévoir', String(kpi.alertesStock), kpi.alertesStock > 0 ? 'Références sous le seuil' : 'Stock confortable', kpi.alertesStock > 0 ? 'attention' : 'succes')}
      ${carte('Clients', String(kpi.clients), 'Fiches actives')}
    </section>

    <section class="panneau">
      <header class="panneau__entete"><h2>Chiffre d'affaires des 6 derniers mois</h2></header>
      ${graphique()}
    </section>

    <div class="colonnes">
      <section class="panneau">
        <header class="panneau__entete">
          <h2>Réassort à prévoir</h2>
          <a class="lien" href="#/inventaire">Voir l'inventaire</a>
        </header>
        ${alertes.length === 0 ? etatVide('Toutes les références sont au-dessus de leur seuil.') : `
          <table class="tableau">
            <thead><tr><th>Référence</th><th>Instrument</th><th class="num">Stock</th><th class="num">Seuil</th></tr></thead>
            <tbody>
              ${alertes.slice(0, 8).map((i) => `
                <tr>
                  <td class="mono">${echappe(i.reference)}</td>
                  <td>${echappe(i.designation)}</td>
                  <td class="num">${badge(String(i.quantite), i.quantite === 0 ? 'danger' : 'attention')}</td>
                  <td class="num">${i.seuilAlerte}</td>
                </tr>`).join('')}
            </tbody>
          </table>`}
      </section>

      <section class="panneau">
        <header class="panneau__entete">
          <h2>Atelier — interventions en cours</h2>
          <a class="lien" href="#/atelier">Voir l'atelier</a>
        </header>
        ${atelier.length === 0 ? etatVide('Aucune intervention ouverte.') : `
          <table class="tableau">
            <thead><tr><th>N°</th><th>Client</th><th>Intervention</th><th>Échéance</th></tr></thead>
            <tbody>
              ${atelier.map((r) => `
                <tr>
                  <td class="mono">${echappe(r.numero)}</td>
                  <td>${echappe(nomClient(r.clientId))}</td>
                  <td>${echappe(r.typeIntervention)}</td>
                  <td>${retardsAtelier.some((x) => x.id === r.id) ? badge(formatDate(r.dateEcheance), 'danger') : formatDate(r.dateEcheance)}</td>
                </tr>`).join('')}
            </tbody>
          </table>`}
      </section>
    </div>

    <div class="colonnes">
      <section class="panneau">
        <header class="panneau__entete"><h2>Meilleures ventes</h2></header>
        ${top.length === 0 ? etatVide('Aucune vente facturée pour le moment.') : `
          <table class="tableau">
            <thead><tr><th>Instrument</th><th class="num">Quantité</th><th class="num">CA HT</th></tr></thead>
            <tbody>
              ${top.map((v) => `
                <tr><td>${echappe(v.designation)}</td><td class="num">${v.quantite}</td><td class="num">${formatEuros(v.total)}</td></tr>`).join('')}
            </tbody>
          </table>`}
      </section>

      <section class="panneau">
        <header class="panneau__entete">
          <h2>Locations à surveiller</h2>
          <a class="lien" href="#/locations">Voir les locations</a>
        </header>
        ${retardsLocation.length === 0 ? etatVide('Aucun instrument en retard de restitution.') : `
          <table class="tableau">
            <thead><tr><th>N°</th><th>Client</th><th>Retour prévu</th></tr></thead>
            <tbody>
              ${retardsLocation.map((l) => `
                <tr><td class="mono">${echappe(l.numero)}</td><td>${echappe(nomClient(l.clientId))}</td><td>${badge(formatDate(l.dateFin), 'danger')}</td></tr>`).join('')}
            </tbody>
          </table>`}
      </section>
    </div>
  `;
}

function carte(titre: string, valeur: string, detail: string, variante: 'neutre' | 'succes' | 'attention' | 'danger' = 'neutre'): string {
  return `
    <article class="kpi kpi--${variante}">
      <p class="kpi__titre">${echappe(titre)}</p>
      <p class="kpi__valeur">${echappe(valeur)}</p>
      <p class="kpi__detail">${echappe(detail)}</p>
    </article>`;
}

/** Histogramme en CSS pur — pas de dépendance externe. */
function graphique(): string {
  const donnees = caParMois(etat.ventes, 6);
  const maximum = Math.max(1, ...donnees.map((d) => d.total));

  const barres = donnees
    .map((d) => {
      const hauteur = Math.max((d.total / maximum) * 100, 1.5);
      const libelle = new Date(d.mois + '-01T00:00:00Z').toLocaleDateString('fr-FR', {
        month: 'short',
        timeZone: 'UTC',
      });
      return `
        <div class="graphique__colonne" title="${echappe(libelle)} : ${echappe(formatEuros(d.total))}">
          <span class="graphique__valeur">${d.total > 0 ? echappe(formatEuros(d.total)) : ''}</span>
          <div class="graphique__barre" style="height:${hauteur}%"></div>
          <span class="graphique__mois">${echappe(libelle)}</span>
        </div>`;
    })
    .join('');

  return `<div class="graphique">${barres}</div>`;
}
