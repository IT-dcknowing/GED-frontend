import { Save } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import type { AdminUser } from '@/api/admin';
import { apiErrorMessage } from '@/api/client';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { useRoles, useUpdateUserPermissions } from '@/features/admin/users/useUsersAdmin';

/**
 * Habilitations supplémentaires d'un compte (étape D) : droits ajoutés à ceux de son groupe.
 * Les droits du groupe sont cochés et grisés ; seuls les autres se cochent.
 */
export function ExtraPermissionsSection({ user, editable }: { user: AdminUser; editable: boolean }) {
    const toast = useToast();
    const catalog = useRoles();
    const update = useUpdateUserPermissions();
    const initial = useMemo(() => [...(user.extra_permissions ?? [])].sort(), [user.extra_permissions]);
    const [extra, setExtra] = useState<string[]>(initial);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => setExtra(initial), [initial]);

    const role = catalog.data?.roles.find((r) => r.key === user.role?.key);
    const fromRole = new Set(role?.permissions.map((p) => p.key) ?? []);
    const permissions = (catalog.data?.permissions ?? []).filter((p) => !p.platform_only);
    const modules = catalog.data?.modules ?? [...new Set(permissions.map((p) => p.module ?? 'Autres'))];
    const dirty = JSON.stringify([...extra].sort()) !== JSON.stringify(initial);

    if (!catalog.data) return null;

    const save = () => {
        setError(null);
        update.mutate(
            { id: user.id, permissions: extra },
            {
                onSuccess: (saved) => {
                    setExtra(saved);
                    toast({ tone: 'success', title: 'Habilitations enregistrées', message: user.name });
                },
                onError: (e) => setError(apiErrorMessage(e)),
            },
        );
    };

    return (
        <section aria-label="Habilitations supplémentaires" className="mt-4 border-t border-line-soft pt-3.5">
            <h3 className="text-[13px] font-bold text-ebene">Habilitations supplémentaires</h3>
            <p className="mb-2.5 text-[12px] text-ink-3">
                Droits accordés à ce compte en plus de ceux du groupe « {user.role?.label ?? 'aucun'} ».
            </p>
            {error && <FormAlert tone="error">{error}</FormAlert>}
            <div className="space-y-2.5">
                {modules.map((module) => {
                    const items = permissions.filter((p) => (p.module ?? 'Autres') === module);
                    if (items.length === 0) return null;

                    return (
                        <fieldset key={module} className="rounded-[10px] border border-line-soft px-3 pt-1.5 pb-2.5">
                            <legend className="px-1 text-[12px] font-bold text-ebene">{module}</legend>
                            <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
                                {items.map((p) => {
                                    const inherited = fromRole.has(p.key);

                                    return (
                                        <label key={p.key} className="flex items-start gap-2.5" title={inherited ? 'Droit donné par le groupe' : undefined}>
                                            <input
                                                type="checkbox"
                                                className="mt-0.5 size-4 accent-or"
                                                checked={inherited || extra.includes(p.key)}
                                                disabled={inherited || !editable}
                                                onChange={() => setExtra((list) => (list.includes(p.key) ? list.filter((k) => k !== p.key) : [...list, p.key]))}
                                            />
                                            <span className="min-w-0">
                                                <span className={`block text-[12.5px] ${inherited ? 'text-ink-3' : 'text-ink'}`}>{p.label}</span>
                                                <span className="block font-mono text-[10.5px] text-ink-3">{p.key}</span>
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>
                        </fieldset>
                    );
                })}
            </div>
            {editable && (
                <div className="mt-3 flex justify-end">
                    <Button size="sm" onClick={save} disabled={!dirty} loading={update.isPending} icon={<Save aria-hidden="true" className="size-3.5" />}>
                        Enregistrer les habilitations
                    </Button>
                </div>
            )}
        </section>
    );
}
