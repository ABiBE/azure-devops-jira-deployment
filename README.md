# Harmonia — gestion d'une entreprise d'instruments à vent

Interface web de gestion pour un magasin / atelier d'instruments de musique à vent :
inventaire, ventes et devis, atelier de réparation, locations et fichier clients.

L'application est écrite en **TypeScript**, sans aucune dépendance à l'exécution :
tout tient dans un `index.html`, une feuille de style et des modules compilés par `tsc`.
Les données sont enregistrées dans le navigateur (`localStorage`) et peuvent être
exportées / réimportées au format JSON.

## Démarrage

```bash
npm install
npm start          # compile puis sert l'application sur http://localhost:4173
```

Autres commandes :

```bash
npm run build      # compile src/ vers dist/
npm run watch      # recompile à chaque modification
npm test           # compile puis exécute les tests des règles métier
```

## Modules

| Module | Ce qu'il permet |
| --- | --- |
| **Tableau de bord** | CA du mois et de l'année, valeur du stock, histogramme des 6 derniers mois, réassort à prévoir, interventions en cours, meilleures ventes, locations en retard |
| **Inventaire** | Références (instruments, accessoires, consommables), prix d'achat / de vente, marge calculée, stock, seuil d'alerte, emplacement, réapprovisionnement en un clic |
| **Ventes** | Devis → commande confirmée → facture payée, lignes multiples avec remise, TVA paramétrable, numérotation automatique `VTE-AAAA-NNN` |
| **Atelier** | Suivi des réparations : instrument confié, intervention, technicien, échéance promise, montant du devis, statut, alerte de retard |
| **Locations** | Contrats de location (écoles, élèves), loyer mensuel, caution, retour prévu, enregistrement du retour |
| **Clients** | Particuliers, écoles, conservatoires, orchestres, harmonies, revendeurs — avec le CA facturé par client |

### Règles métier appliquées

- Un **devis** ne compte pas dans le chiffre d'affaires ; seuls les statuts *Confirmée* et *Payée* le font.
- Passer une vente en *Confirmée* / *Payée* **sort les instruments du stock** ; la repasser en *Devis* ou *Annulée* les y remet.
- Mettre un instrument en location le retire du stock disponible ; enregistrer le retour l'y remet.
- Une référence dont la quantité passe au niveau du **seuil d'alerte** remonte dans le réassort à prévoir.
- Une intervention encore ouverte après son échéance est signalée **en retard**, de même qu'une location non restituée.

## Organisation du code

```
index.html            coquille de l'application (barre latérale, en-tête, conteneur de vue)
styles.css            feuille de style unique (thèmes clair et sombre)
src/types.ts          modèle de données
src/domain.ts         règles métier pures (facturation, stock, indicateurs) — couvertes par les tests
src/store.ts          état, persistance localStorage, CRUD, jeu de démonstration
src/ui.ts             briques d'interface (modales, formulaires, notifications, badges)
src/views/            une vue par module
src/main.ts           navigation, en-tête, export / import / réinitialisation
scripts/serve.mjs     serveur de fichiers statiques pour `npm start`
tests/                tests des règles métier (`node --test`)
```

## Données

Au premier lancement, un jeu de démonstration est chargé (14 références, 6 clients,
6 documents de vente, 5 interventions d'atelier, 4 contrats de location).
Les boutons de la barre latérale permettent d'exporter une sauvegarde JSON,
de la réimporter sur un autre poste, ou de revenir aux données de démonstration.

Les données ne quittent jamais le navigateur : il n'y a ni serveur applicatif ni base
de données. Pour un usage multi-poste, l'export JSON sert de fichier d'échange.
