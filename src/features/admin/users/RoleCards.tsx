import { Check, Info, Shield, X } from 'lucide-react';

import { apiErrorMessage } from '@/api/client';
import { FormAlert } from '@/components/form/FormAlert';
import { roleIcon } from '@/features/admin/users/roleIcons';
import { useRoles } from '@/features/admin/users/useUsersAdmin';

export const ROLE_MATRIX_NOTICE = 'Matrice d\'accès validée le 25 novembre 2026.';

/**
 * Modules réellement ouverts dans l'application aujourd'hui, par rôle.
 * Les permissions des modules à venir restent visibles plus bas sur la carte.
 */
const AVAILABLE_MODULES: Record<string, string[]> = {
    super_admin: ['Utilisateurs', 'Départements', 'Clients', 'Exercices annuels'],
    directeur: ['Départements', 'Clients', 'Exercices annuels'],
    resp_ged: ['Départements', 'Clients', 'Exercices annuels'],
    resp_dept: ['Départements (le sien)', 'Clients (son département)', 'Exercices (son département)'],
    collaborateur: ['Clients (son département)', 'Exercices (son département)'],
    stagiaire: [],
    auditeur: [],
};

/**
 * Les 7 rôles, leur description et les permissions réellement appliquées par l'application
 * (lecture seule). La mention « provisoire » est informative : ces droits sont en vigueur.
 */
export function RoleCards() {
    const { data, isPending, isError, error } = useRoles();

    return (
        <section aria-labelledby="roles-titre" className="mt-6">
            <h2 id="roles-titre" className="mb-2.5 flex items-center gap-2 text-[11px] font-extrabold tracking-[1px] text-ebene uppercase after:h-px after:flex-1 after:bg-line-soft">
                <Shield aria-hidden="true" className="size-[13px] text-or-brun" />
                Les sept rôles et leurs permissions
            </h2>

            <div className="mb-3.5 flex items-start gap-2.5 rounded-[11px] border border-contour bg-sable px-3.5 py-[11px] text-[12.5px] text-[#6e5610]">
                <Info aria-hidden="true" className="mt-px size-4 shrink-0" />
                <p>
                    <strong>{ROLE_MATRIX_NOTICE}</strong> Les permissions listées sont celles enregistrées pour chaque rôle.
                    Les modules ouverts aujourd'hui figurent sur chaque carte.
                </p>
            </div>

            {isPending && <p className="text-sm text-ink-3">Chargement des rôles</p>}
            {isError && <FormAlert tone="error">{apiErrorMessage(error)}</FormAlert>}

            {data && (
                <ul className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                    {data.roles.map((role) => {
                        const Icon = roleIcon(role.key);
                        const granted = new Set(role.permissions.map((p) => p.key));
                        const notGranted = data.permissions.filter((p) => !granted.has(p.key));
                        const modules = AVAILABLE_MODULES[role.key] ?? [];

                        return (
                            <li key={role.key} className="rounded-xl border border-line-soft bg-white p-4 shadow-[0_1px_2px_rgba(26,26,26,0.05),0_2px_8px_-4px_rgba(26,26,26,0.08)]">
                                <div className="mb-2 flex items-center gap-[11px]">
                                    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-ebene text-or-clair">
                                        <Icon aria-hidden="true" className="size-[17px]" />
                                    </span>
                                    <div className="min-w-0">
                                        <h3 className="text-[13.5px] font-bold">{role.label}</h3>
                                        <p className="text-[11px] text-ink-3">
                                            {role.users_count} compte{role.users_count > 1 ? 's' : ''} · {role.permissions.length} permission
                                            {role.permissions.length > 1 ? 's' : ''} sur {data.permissions.length}
                                        </p>
                                    </div>
                                </div>
                                <p className="mb-2.5 text-xs leading-relaxed text-ink-2">{role.description}</p>

                                <div className="mb-2.5">
                                    <p className="mb-1 text-[10px] font-bold tracking-[0.6px] text-ink-3 uppercase">
                                        Modules ouverts aujourd'hui
                                    </p>
                                    {modules.length > 0 ? (
                                        <ul aria-label={`Modules accessibles : ${role.label}`} className="flex flex-wrap gap-1.5">
                                            {modules.map((module) => (
                                                <li key={module} className="rounded-[6px] border border-line-soft bg-sable px-2 py-0.5 text-[10.5px] font-semibold text-ink-2">
                                                    {module}
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p className="text-[11px] text-ink-3">Aucun module métier. Accès nominatif prévu au lot 2.4.</p>
                                    )}
                                </div>

                                <ul aria-label={`Permissions accordées : ${role.label}`} className="space-y-1">
                                    {role.permissions.map((permission) => (
                                        <li key={permission.key} className="flex items-start gap-2 text-xs text-ink">
                                            <Check aria-hidden="true" className="mt-px size-3.5 shrink-0 text-ok" />
                                            {permission.label}
                                        </li>
                                    ))}
                                </ul>

                                {notGranted.length > 0 && (
                                    <details className="mt-2.5 text-xs">
                                        <summary className="cursor-pointer font-semibold text-ink-3 hover:text-or-brun">
                                            Non accordées ({notGranted.length})
                                        </summary>
                                        <ul className="mt-1.5 space-y-1">
                                            {notGranted.map((permission) => (
                                                <li key={permission.key} className="flex items-start gap-2 text-ink-3">
                                                    <X aria-hidden="true" className="mt-px size-3.5 shrink-0" />
                                                    {permission.label}
                                                </li>
                                            ))}
                                        </ul>
                                    </details>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
