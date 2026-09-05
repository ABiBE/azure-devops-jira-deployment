/** Briques d'interface réutilisées par toutes les vues : modales, formulaires, notifications. */

import { echappe } from './utils.js';

export type OptionFormulaire = string | { valeur: string; libelle: string };

export interface ChampFormulaire {
  nom: string;
  libelle: string;
  type?: 'text' | 'number' | 'date' | 'select' | 'textarea' | 'email' | 'tel';
  options?: OptionFormulaire[];
  requis?: boolean;
  pas?: string;
  aide?: string;
  pleineLargeur?: boolean;
}

export function elementDepuisHTML<T extends HTMLElement>(html: string): T {
  const gabarit = document.createElement('template');
  gabarit.innerHTML = html.trim();
  return gabarit.content.firstElementChild as T;
}

/**
 * Ouvre une modale contenant un corps libre. Résout avec le formulaire soumis
 * (le contenu est libre de lire ses propres champs) ou `null` si l'utilisateur annule.
 */
export function ouvrirModale(
  titre: string,
  corps: HTMLElement,
  libelleValider = 'Enregistrer',
): Promise<HTMLFormElement | null> {
  const modale = elementDepuisHTML<HTMLDialogElement>(`
    <dialog class="modale">
      <form method="dialog" class="modale__form">
        <header class="modale__entete">
          <h2>${echappe(titre)}</h2>
          <button type="button" class="bouton bouton--discret" data-fermer aria-label="Fermer">✕</button>
        </header>
        <div class="modale__corps"></div>
        <footer class="modale__pied">
          <button type="button" class="bouton bouton--secondaire" data-fermer>Annuler</button>
          <button type="submit" class="bouton bouton--primaire">${echappe(libelleValider)}</button>
        </footer>
      </form>
    </dialog>
  `);

  modale.querySelector('.modale__corps')!.append(corps);
  document.body.append(modale);
  modale.showModal();
  (modale.querySelector('input, select, textarea') as HTMLElement | null)?.focus();

  return new Promise((resolve) => {
    const formulaire = modale.querySelector('form') as HTMLFormElement;
    let valide = false;

    formulaire.addEventListener('submit', () => {
      valide = true;
    });
    modale.querySelectorAll('[data-fermer]').forEach((bouton) =>
      bouton.addEventListener('click', () => modale.close()),
    );
    modale.addEventListener('close', () => {
      const resultat = valide ? formulaire : null;
      modale.remove();
      resolve(resultat);
    });
  });
}

/** Modale standard construite à partir d'une description de champs. */
export async function ouvrirFormulaire(
  titre: string,
  champs: ChampFormulaire[],
  valeurs: object = {},
  libelleValider = 'Enregistrer',
): Promise<Record<string, string> | null> {
  const corps = elementDepuisHTML<HTMLDivElement>('<div class="grille-formulaire"></div>');
  const initiales = valeurs as Record<string, unknown>;
  corps.innerHTML = champs.map((champ) => champHTML(champ, initiales[champ.nom])).join('');

  const formulaire = await ouvrirModale(titre, corps, libelleValider);
  if (!formulaire) return null;

  const donnees = new FormData(formulaire);
  const resultat: Record<string, string> = {};
  for (const champ of champs) resultat[champ.nom] = String(donnees.get(champ.nom) ?? '');
  return resultat;
}

function champHTML(champ: ChampFormulaire, valeur: unknown): string {
  const val = valeur === undefined || valeur === null ? '' : String(valeur);
  const requis = champ.requis ? 'required' : '';
  const classe = champ.pleineLargeur ? 'champ champ--large' : 'champ';
  const aide = champ.aide ? `<small class="champ__aide">${echappe(champ.aide)}</small>` : '';

  let controle: string;
  if (champ.type === 'select') {
    const options = (champ.options ?? [])
      .map((o) => (typeof o === 'string' ? { valeur: o, libelle: o } : o))
      .map((o) => `<option value="${echappe(o.valeur)}" ${o.valeur === val ? 'selected' : ''}>${echappe(o.libelle)}</option>`)
      .join('');
    controle = `<select name="${champ.nom}" ${requis}>${options}</select>`;
  } else if (champ.type === 'textarea') {
    controle = `<textarea name="${champ.nom}" rows="3" ${requis}>${echappe(val)}</textarea>`;
  } else {
    const pas = champ.pas ? `step="${champ.pas}"` : champ.type === 'number' ? 'step="0.01"' : '';
    controle = `<input type="${champ.type ?? 'text'}" name="${champ.nom}" value="${echappe(val)}" ${pas} ${requis}>`;
  }

  return `<label class="${classe}"><span class="champ__libelle">${echappe(champ.libelle)}</span>${controle}${aide}</label>`;
}

export function confirmer(message: string, libelleValider = 'Supprimer'): Promise<boolean> {
  const modale = elementDepuisHTML<HTMLDialogElement>(`
    <dialog class="modale modale--compacte">
      <form method="dialog" class="modale__form">
        <div class="modale__corps"><p>${echappe(message)}</p></div>
        <footer class="modale__pied">
          <button type="button" class="bouton bouton--secondaire" data-annuler>Annuler</button>
          <button type="submit" class="bouton bouton--danger">${echappe(libelleValider)}</button>
        </footer>
      </form>
    </dialog>
  `);
  document.body.append(modale);
  modale.showModal();

  return new Promise((resolve) => {
    let confirme = false;
    modale.querySelector('form')!.addEventListener('submit', () => {
      confirme = true;
    });
    modale.querySelector('[data-annuler]')!.addEventListener('click', () => modale.close());
    modale.addEventListener('close', () => {
      modale.remove();
      resolve(confirme);
    });
  });
}

export function notifier(message: string): void {
  const zone = document.getElementById('notifications');
  if (!zone) return;
  const notification = elementDepuisHTML(`<div class="notification" role="status">${echappe(message)}</div>`);
  zone.append(notification);
  setTimeout(() => notification.classList.add('notification--sortante'), 2600);
  setTimeout(() => notification.remove(), 3200);
}

export function badge(texte: string, variante: 'neutre' | 'succes' | 'attention' | 'danger' | 'info' = 'neutre'): string {
  return `<span class="badge badge--${variante}">${echappe(texte)}</span>`;
}

export function etatVide(message: string): string {
  return `<p class="etat-vide">${echappe(message)}</p>`;
}

/**
 * Branche le champ de recherche d'une vue : met à jour l'état, redessine,
 * puis rend le focus au champ (le curseur reste en fin de saisie).
 */
export function brancherRecherche(conteneur: HTMLElement, surChangement: (valeur: string) => void): void {
  const champ = conteneur.querySelector<HTMLInputElement>('[data-role="recherche"]');
  if (!champ) return;
  champ.addEventListener('input', () => {
    surChangement(champ.value);
    const remplacant = conteneur.querySelector<HTMLInputElement>('[data-role="recherche"]');
    if (!remplacant) return;
    remplacant.focus();
    remplacant.setSelectionRange(remplacant.value.length, remplacant.value.length);
  });
}
