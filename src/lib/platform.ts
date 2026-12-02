/**
 * Nom de la plateforme affiché avant la connexion et quand le compte n'appartient à aucune
 * organisation (02/12/2026). Aucune organisation n'est codée en dur : DC-KNOWING, comme les autres,
 * est une organisation utilisatrice. Réglable au build par VITE_PLATFORM_NAME.
 */
export const PLATFORM_NAME: string = (import.meta.env.VITE_PLATFORM_NAME as string | undefined)?.trim() || 'GED';
