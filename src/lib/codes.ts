/**
 * Aperçu du code généré par le serveur (02/12/2026, App\Support\CodeGenerator) : trois premières
 * lettres du nom, en majuscules et sans accent, puis un numéro. « Transformation digitale » : TRA-01.
 * Le numéro définitif est attribué à l'enregistrement (TRA-02 si TRA-01 est déjà pris).
 */
export function codePrefix(label: string): string {
    const words = label
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toUpperCase()
        .split(/[^A-Z0-9]+/)
        .filter(Boolean);
    let prefix = '';
    for (const word of words) {
        prefix += word.slice(0, 3 - prefix.length);
        if (prefix.length >= 3) break;
    }

    return prefix.padEnd(3, 'X');
}

/** Texte d'aide affiché à la place du champ Code. */
export function codeHint(label: string): string {
    return label.trim() === ''
        ? 'Généré automatiquement à partir du nom (ex. TRA-01).'
        : `Sera attribué à l’enregistrement : ${codePrefix(label)}-01, ou le numéro suivant s’il est déjà pris.`;
}
