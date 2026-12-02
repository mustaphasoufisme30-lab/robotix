/**
 * ============================================================================
 * FONCTION UNIQUE ET VERROUILLÉE DE FILTRAGE ÉLÈVE — NE PLUS MODIFIER
 * ============================================================================
 * Toute liste de leçons, évaluations ou exercices Scratch affichée côté élève
 * DOIT passer obligatoirement par getContenuPourEleve().
 */

export interface EleveFiltre {
  codeEcole?: string | null;
  classe?: string | null;
  groupe?: string | null;
}

export interface ContenuFiltrable {
  codeEcole?: string | null;
  classe?: string | null;
  niveau?: string | null;
  groupe?: string | null;
}

/**
 * Normalise une chaîne pour comparaison stricte :
 * enlève accents, convertit en MAJUSCULES, supprime tous les espaces.
 * Exemples : "6ème" -> "6EME", "6eme" -> "6EME", "ce1" -> "CE1", " ce 2 " -> "CE2"
 */
export function normaliserPourFiltre(valeur?: string | null): string {
  return String(valeur ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, '');
}

function normaliserGroupePourFiltre(valeur?: string | null): string {
  const norm = normaliserPourFiltre(valeur);
  if (!norm || norm === 'TOUS' || norm === 'TOUSLESGROUPES') return 'TOUS';
  if (norm === 'A' || norm === 'GROUPEA') return 'A';
  if (norm === 'B' || norm === 'GROUPEB') return 'B';
  return norm;
}

/**
 * Retourne UNIQUEMENT les éléments où :
 * - normaliser(item.codeEcole) == normaliser(eleve.codeEcole)
 * - ET normaliser(item.classe) == normaliser(eleve.classe)
 * - ET (item.groupe == "Tous" OU item.groupe == eleve.groupe OU item.groupe est vide)
 * Sinon, retourne un tableau vide.
 */
export function getContenuPourEleve<T extends ContenuFiltrable>(
  eleve: EleveFiltre | null | undefined,
  toutesLesLecons: T[] | null | undefined,
  fallbackCodeEcole?: string | null
): T[] {
  if (!eleve || !Array.isArray(toutesLesLecons) || toutesLesLecons.length === 0) {
    return [];
  }

  const eleveClasse = normaliserPourFiltre(eleve.classe);
  if (!eleveClasse) {
    return [];
  }

  const eleveCodeEcole = normaliserPourFiltre(eleve.codeEcole || fallbackCodeEcole);
  const eleveGroupe = normaliserGroupePourFiltre(eleve.groupe);

  return toutesLesLecons.filter((item) => {
    if (!item) return false;

    const itemCodeEcole = normaliserPourFiltre(item.codeEcole || fallbackCodeEcole);
    if (!eleveCodeEcole || !itemCodeEcole || itemCodeEcole !== eleveCodeEcole) {
      return false;
    }

    const itemClasse = normaliserPourFiltre(item.classe || item.niveau);
    if (!itemClasse || itemClasse !== eleveClasse) {
      return false;
    }

    const itemGroupe = normaliserGroupePourFiltre(item.groupe);
    const groupeMatch =
      itemGroupe === 'TOUS' || itemGroupe === '' || itemGroupe === eleveGroupe;

    return groupeMatch;
  });
}
