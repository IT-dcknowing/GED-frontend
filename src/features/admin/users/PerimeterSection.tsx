import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import type { AdminUser } from '@/api/admin';
import { apiErrorMessage } from '@/api/client';
import { createGrant, grantTargets, listGrants, revokeGrant, type GrantMode, type GrantType } from '@/api/perimeter';
import { FormAlert } from '@/components/form/FormAlert';
import { Select } from '@/components/form/SelectField';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { formatDate } from '@/lib/format';
import { serverFieldErrors } from '@/lib/serverErrors';

/** Rôles qui voient déjà toute la compagnie : pas d'accès nominatif (P2). */
export const COMPANY_WIDE_ROLES = ['super_admin', 'admin_compagnie', 'directeur', 'resp_ged'];

const TYPE_LABELS: Record<GrantType, string> = { client: 'Client', department: 'Département', folder: 'Dossier' };
const inputClass =
    'h-[38px] w-full rounded-[9px] border border-line bg-white px-3 text-[13.5px] focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none';

/**
 * Panneau « Périmètre » de la fiche d'un compte (lot 2.4, décisions P1 à P5) : accès nominatifs
 * (client, département ou dossier d'un client), mode « consultation » ou « consultation et dépôt »,
 * date de fin facultative. Les actions restent celles du groupe du compte.
 */
export function PerimeterSection({ user, editable }: { user: AdminUser; editable: boolean }) {
    const client = useQueryClient();
    const toast = useToast();
    const grants = useQuery({ queryKey: ['access-grants', user.id], queryFn: () => listGrants(user.id) });
    const [adding, setAdding] = useState(false);
    // « internal » : rubrique restreinte de l'espace interne (accès de type « dossier » côté serveur).
    const [type, setType] = useState<GrantType | 'internal'>('client');
    const [clientId, setClientId] = useState<number | null>(null);
    const [targetId, setTargetId] = useState<number | null>(null);
    const [mode, setMode] = useState<GrantMode>('consultation');
    const [endsOn, setEndsOn] = useState('');
    const [error, setError] = useState<string | null>(null);
    const targets = useQuery({ queryKey: ['access-grants', 'targets', clientId], queryFn: () => grantTargets(clientId), enabled: adding });

    const refresh = () => void client.invalidateQueries({ queryKey: ['access-grants', user.id] });
    const create = useMutation({
        mutationFn: () =>
            createGrant({
                user_id: user.id,
                type: type === 'internal' ? 'folder' : type,
                target_id: type === 'client' ? Number(clientId) : Number(targetId),
                mode,
                ends_on: endsOn || null,
            }),
        onSuccess: (grant) => {
            refresh();
            setAdding(false);
            setTargetId(null);
            setEndsOn('');
            toast({ tone: 'success', title: 'Accès attribué', message: grant.target });
        },
        onError: (e) => {
            const fields = serverFieldErrors(e);
            setError(fields ? Object.values(fields)[0]! : apiErrorMessage(e));
        },
    });
    const remove = useMutation({
        mutationFn: (id: number) => revokeGrant(id),
        onSuccess: () => {
            refresh();
            toast({ tone: 'success', title: 'Accès retiré' });
        },
        onError: (e) => setError(apiErrorMessage(e)),
    });

    const ready = type === 'client' ? clientId !== null : targetId !== null && (type !== 'folder' || clientId !== null);
    const internalFolders = targets.data?.internal_folders ?? [];

    return (
        <section aria-label="Périmètre" className="mt-4 border-t border-line-soft pt-3.5">
            <div className="flex items-center justify-between gap-2">
                <h3 className="text-[13px] font-bold text-ebene">Périmètre</h3>
                {editable && !adding && (
                    <Button size="sm" variant="secondary" onClick={() => { setError(null); setAdding(true); }} icon={<Plus aria-hidden="true" className="size-3.5" />}>
                        Ajouter un accès
                    </Button>
                )}
            </div>
            <p className="mb-2.5 text-[12px] text-ink-3">
                Accès nominatifs en plus du département du compte. Les actions possibles restent celles du groupe « {user.role?.label ?? 'aucun'} ».
            </p>
            {error && <FormAlert tone="error">{error}</FormAlert>}

            {grants.data && grants.data.length === 0 && !adding && <p className="text-[12.5px] text-ink-3">Aucun accès nominatif.</p>}
            <ul className="flex flex-col">
                {grants.data?.map((g) => (
                    <li key={g.id} className={`flex items-center gap-2.5 border-b border-line-soft py-2 last:border-b-0 ${g.expired ? 'opacity-60' : ''}`}>
                        <span className="min-w-0 flex-1">
                            <b className="block truncate text-[13px] font-semibold text-ink" title={g.target}>
                                {TYPE_LABELS[g.type]} : {g.target}
                            </b>
                            <span className="block text-[11.5px] text-ink-3">
                                {g.ends_on ? `${g.expired ? 'Expiré le' : "Jusqu'au"} ${formatDate(g.ends_on)}` : 'Sans date de fin'}
                                {g.created_by ? ` · par ${g.created_by}` : ''}
                            </span>
                        </span>
                        <Badge tone={g.mode === 'depot' ? 'gold' : 'grey'}>{g.mode_label}</Badge>
                        {editable && (
                            <button
                                type="button"
                                aria-label={`Retirer l'accès ${g.target}`}
                                onClick={() => remove.mutate(g.id)}
                                className="inline-flex size-[30px] items-center justify-center rounded-[7px] text-ink-3 hover:bg-danger-bg hover:text-danger"
                            >
                                <Trash2 aria-hidden="true" className="size-3.5" />
                            </button>
                        )}
                    </li>
                ))}
            </ul>

            {adding && (
                <div className="mt-2.5 grid gap-2.5 rounded-[10px] border border-line-soft bg-naturel p-3 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-ink-2">
                        Type de périmètre
                        <Select aria-label="Type de périmètre" className="mt-1" value={type} onChange={(e) => { setType(e.target.value as GrantType | 'internal'); setTargetId(null); }}>
                            <option value="client">Client</option>
                            <option value="department">Département (tous ses clients)</option>
                            <option value="folder">Dossier d'un client (et ses sous-dossiers)</option>
                            {internalFolders.length > 0 && <option value="internal">Rubrique confidentielle de l'espace interne</option>}
                        </Select>
                    </label>
                    {(type === 'client' || type === 'folder') && (
                        <label className="text-xs font-semibold text-ink-2">
                            Client
                            <Select aria-label="Client" className="mt-1" value={clientId ?? ''} onChange={(e) => { setClientId(e.target.value ? Number(e.target.value) : null); setTargetId(null); }}>
                                <option value="">Choisir un client</option>
                                {targets.data?.clients.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.code} · {c.name}
                                    </option>
                                ))}
                            </Select>
                        </label>
                    )}
                    {type === 'department' && (
                        <label className="text-xs font-semibold text-ink-2">
                            Département
                            <Select aria-label="Département" className="mt-1" value={targetId ?? ''} onChange={(e) => setTargetId(e.target.value ? Number(e.target.value) : null)}>
                                <option value="">Choisir un département</option>
                                {targets.data?.departments.map((d) => (
                                    <option key={d.id} value={d.id}>
                                        {d.name}
                                    </option>
                                ))}
                            </Select>
                        </label>
                    )}
                    {type === 'folder' && clientId !== null && (
                        <label className="text-xs font-semibold text-ink-2 sm:col-span-2">
                            Dossier
                            <Select aria-label="Dossier" className="mt-1" value={targetId ?? ''} onChange={(e) => setTargetId(e.target.value ? Number(e.target.value) : null)}>
                                <option value="">Choisir un dossier</option>
                                {targets.data?.folders.filter((f) => f.level > 0).map((f) => (
                                    <option key={f.id} value={f.id}>
                                        {f.path}
                                    </option>
                                ))}
                            </Select>
                        </label>
                    )}
                    {type === 'internal' && (
                        <label className="text-xs font-semibold text-ink-2 sm:col-span-2">
                            Rubrique
                            <Select aria-label="Rubrique" className="mt-1" value={targetId ?? ''} onChange={(e) => setTargetId(e.target.value ? Number(e.target.value) : null)}>
                                <option value="">Choisir une rubrique ou un sous-dossier</option>
                                {internalFolders.map((f) => (
                                    <option key={f.id} value={f.id}>
                                        {f.path.replace(/^[^/]+\//, '')}
                                    </option>
                                ))}
                            </Select>
                        </label>
                    )}
                    <label className="text-xs font-semibold text-ink-2">
                        Mode
                        <Select aria-label="Mode" className="mt-1" value={mode} onChange={(e) => setMode(e.target.value as GrantMode)}>
                            <option value="consultation">Consultation</option>
                            <option value="depot">Consultation et dépôt</option>
                        </Select>
                    </label>
                    <label className="text-xs font-semibold text-ink-2">
                        Date de fin (facultative)
                        <input type="date" aria-label="Date de fin" className={`${inputClass} mt-1`} value={endsOn} onChange={(e) => setEndsOn(e.target.value)} />
                    </label>
                    <div className="flex justify-end gap-2 sm:col-span-2">
                        <Button size="sm" variant="secondary" onClick={() => setAdding(false)} disabled={create.isPending}>
                            Annuler
                        </Button>
                        <Button size="sm" onClick={() => { setError(null); create.mutate(); }} disabled={!ready} loading={create.isPending}>
                            Attribuer l'accès
                        </Button>
                    </div>
                </div>
            )}
        </section>
    );
}
