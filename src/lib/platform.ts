/**
 * Nom de la plateforme affiché avant la connexion et quand le compte n'appartient à aucune
 * organisation (02/12/2026). Aucune organisation n'est codée en dur : DC-KNOWING, comme les autres,
 * est une organisation utilisatrice. Réglable au build par VITE_PLATFORM_NAME.
 */
export const PLATFORM_NAME: string = (import.meta.env.VITE_PLATFORM_NAME as string | undefined)?.trim() || 'GED';

/** Logo officiel de l'application (09/12/2026) : version complète, pour fond sombre. */
export const APP_LOGO_URL = '/brand/ged-logo.png';

/** Icône officielle (carré ébène) : petits emplacements et organisation sans logo. */
export const APP_ICON_URL = '/brand/ged-icon-192.png';
