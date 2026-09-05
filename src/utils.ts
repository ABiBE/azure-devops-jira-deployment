/** Petites fonctions utilitaires partagées par les vues. */

const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const dateCourte = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });

export function id(prefixe: string): string {
  return prefixe + '-' + Math.random().toString(36).slice(2, 9);
}

export function formatEuros(montant: number): string {
  return euros.format(Number.isFinite(montant) ? montant : 0);
}

export function formatDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : dateCourte.format(d);
}

export function aujourdhui(): string {
  return new Date().toISOString().slice(0, 10);
}

export function dansNJours(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

export function nombre(valeur: unknown): number {
  const n = typeof valeur === 'number' ? valeur : parseFloat(String(valeur ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

export function echappe(texte: unknown): string {
  return String(texte ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Recherche insensible à la casse et aux accents dans une liste de champs. */
export function correspond(recherche: string, ...champs: unknown[]): boolean {
  const terme = normalise(recherche);
  if (!terme) return true;
  return champs.some((c) => normalise(String(c ?? '')).includes(terme));
}

function normalise(texte: string): string {
  return texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** Numérotation lisible : VTE-2026-004, REP-2026-012, LOC-2026-003. */
export function numeroSuivant(prefixe: string, existants: string[]): string {
  const annee = new Date().getFullYear();
  const debut = prefixe + '-' + annee + '-';
  const dernier = existants
    .filter((n) => n.startsWith(debut))
    .map((n) => parseInt(n.slice(debut.length), 10))
    .filter((n) => Number.isFinite(n))
    .reduce((max, n) => Math.max(max, n), 0);
  return debut + String(dernier + 1).padStart(3, '0');
}
