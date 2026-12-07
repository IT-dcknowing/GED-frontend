import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, GitBranch, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';

import { apiErrorMessage } from '@/api/client';
import {
    deleteValidationCircuit,
    fetchValidationCircuits,
    saveValidationCircuit,
    type ApproverType,
    type CircuitCatalogue,
    type CircuitPayload,
    type SettingsOverview,
    type ValidationCircuit,
} from '@/api/settings';
import { FormAlert } from '@/components/form/FormAlert';
import { Select } from '@/components/form/SelectField';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { SettingsCard } from '@/features/settings/SettingsCard';
import { serverFieldErrors } from '@/lib/serverErrors';

const inputClass =
    'h-[38px] w-full rounded-[9px] border border-line bg-white px-3 text-[13.5px] placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none';

/** Circuits de l'organisation (réservé à settings.documentary, comme leur modification). */
export function useValidationCircuits(enabled: boolean) {
    return useQuery({ queryKey: ['settings', 'circuits'], queryFn: fetchValidationCircuits, enabled });
}

/** Qui valide une étape, en clair (« Responsable du département du document », « Directeur du Cabinet »...). */
export function approverLabel(step: { type: ApproverType; role: string | null; type_label?: string; role_label?: string | null }, catalogue?: CircuitCatalogue): string {
    if (step.type === 'role') {
        return step.role_label ?? catalogue?.roles.find((r) => r.name === step.role)?.label ?? step.role ?? 'Rôle à choisir';
    }

    return step.type_label ?? catalogue?.approver_types.find((t) => t.value === step.type)?.label ?? step.type;
}

type Editing = { circuit: ValidationCircuit | null } | null;

/**
 * Circuits de validation réutilisables (07/12/2026, série 2, point 4) : une suite d'étapes, chacune
 * avec son valideur (valideurs du périmètre, responsable du département du document, ou un rôle).
 * Chaque type de document soumis à validation suit un circuit (Types de documents). Personne ne
 * valide son propre dépôt ; une étape sans valideur revient à la Direction.
 */
export function CircuitsCard({ data }: { data: SettingsOverview }) {
    const editable = data.can.documentary;
    const circuits = useValidationCircuits(editable);
    const client = useQueryClient();
    const toast = useToast();
    const [editing, setEditing] = useState<Editing>(null);
    const [deleting, setDeleting] = useState<ValidationCircuit | null>(null);

    const remove = useMutation({
        mutationFn: (id: number) => deleteValidationCircuit(id),
        onSuccess: (message) => {
            void client.invalidateQueries({ queryKey: ['settings'] });
            toast({ tone: 'success', title: message, message: deleting?.name });
            setDeleting(null);
        },
    });

    if (!editable) return null;

    const catalogue = circuits.data;

    return (
        <SettingsCard
            icon={GitBranch}
            title="Circuits de validation"
            aside={
                <Button size="sm" onClick={() => setEditing({ circuit: null })} disabled={!catalogue} icon={<Plus aria-hidden="true" className="size-3.5" />}>
                    Nouveau circuit
                </Button>
            }
        >
            <p className="mb-3 text-[12.5px] text-ink-2">
                Un circuit est une suite d'étapes ; chaque type de document soumis à validation en suit un. À chaque étape, le valideur approuve, demande une correction ou rejette avec un motif.
                Modifier un circuit ne change pas les documents déjà soumis.
            </p>
            {circuits.isError && <FormAlert tone="error">{apiErrorMessage(circuits.error)}</FormAlert>}
            {circuits.isPending && (
                <p className="py-3 text-center text-[12.5px] text-ink-3" role="status">
                    Chargement des circuits
                </p>
            )}
            <ul className="flex flex-col gap-2.5">
                {catalogue?.data.map((circuit) => (
                    <li key={circuit.id} className="rounded-lg border border-line-soft bg-naturel/60 px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <b className="mr-auto text-[13px] font-semibold text-ink">{circuit.name}</b>
                            {circuit.is_default && <Badge tone="gold">Par défaut</Badge>}
                            <span className="text-[11.5px] text-ink-3">{circuit.types > 0 ? `${circuit.types} type${circuit.types > 1 ? 's' : ''}` : 'Aucun type'}</span>
                            <button
                                type="button"
                                aria-label={`Modifier le circuit ${circuit.name}`}
                                onClick={() => setEditing({ circuit })}
                                className="inline-flex size-[28px] items-center justify-center rounded-[7px] text-ink-3 hover:bg-sable hover:text-or-brun"
                            >
                                <Pencil aria-hidden="true" className="size-3.5" />
                            </button>
                            {!circuit.is_default && (
                                <button
                                    type="button"
                                    aria-label={`Supprimer le circuit ${circuit.name}`}
                                    onClick={() => {
                                        remove.reset();
                                        setDeleting(circuit);
                                    }}
                                    className="inline-flex size-[28px] items-center justify-center rounded-[7px] text-ink-3 hover:bg-danger-bg hover:text-danger"
                                >
                                    <Trash2 aria-hidden="true" className="size-3.5" />
                                </button>
                            )}
                        </div>
                        <ol aria-label={`Étapes du circuit ${circuit.name}`} className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11.5px]">
                            {circuit.steps.map((step, index) => (
                                <li key={index} className="inline-flex items-center gap-1 rounded-full border border-line-soft bg-white px-2 py-0.5 text-ink-2">
                                    <span className="font-semibold text-ink tabular-nums">{index + 1}.</span> {step.label}
                                    <span className="text-ink-3">· {approverLabel(step, catalogue)}</span>
                                </li>
                            ))}
                        </ol>
                    </li>
                ))}
            </ul>

            {catalogue && <CircuitDialog editing={editing} catalogue={catalogue} onClose={() => setEditing(null)} />}

            <ConfirmDialog
                open={deleting !== null}
                title="Supprimer le circuit ?"
                subtitle={deleting?.name}
                confirmLabel="Supprimer"
                danger
                loading={remove.isPending}
                onConfirm={() => deleting && remove.mutate(deleting.id)}
                onCancel={() => setDeleting(null)}
            >
                {remove.isError && <FormAlert tone="error">{apiErrorMessage(remove.error)}</FormAlert>}
                <p>Les documents déjà soumis gardent leur circuit. Un circuit encore utilisé par un type de document ne peut pas être supprimé.</p>
            </ConfirmDialog>
        </SettingsCard>
    );
}

type StepDraft = CircuitPayload['steps'][number];

function CircuitDialog({ editing, catalogue, onClose }: { editing: Editing; catalogue: CircuitCatalogue; onClose: () => void }) {
    const client = useQueryClient();
    const toast = useToast();
    const [name, setName] = useState('');
    const [steps, setSteps] = useState<StepDraft[]>([]);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        setError(null);
        if (!editing) return;
        setName(editing.circuit?.name ?? '');
        setSteps(editing.circuit?.steps.map((s) => ({ label: s.label, type: s.type, role: s.role })) ?? [{ label: 'Validation', type: 'perimeter', role: null }]);
    }, [editing]);

    const save = useMutation({
        mutationFn: () => saveValidationCircuit(editing?.circuit?.id ?? null, { name, steps }),
        onSuccess: ({ circuit, message }) => {
            void client.invalidateQueries({ queryKey: ['settings'] });
            toast({ tone: 'success', title: message, message: circuit.name });
            onClose();
        },
        onError: (e) => {
            const fields = serverFieldErrors(e);
            setError(fields ? Object.values(fields)[0]! : apiErrorMessage(e));
        },
    });

    if (!editing) return null;

    const update = (index: number, changes: Partial<StepDraft>) => setSteps((all) => all.map((s, i) => (i === index ? { ...s, ...changes } : s)));
    const move = (index: number, delta: number) =>
        setSteps((all) => {
            const next = [...all];
            const [step] = next.splice(index, 1);
            next.splice(index + delta, 0, step!);

            return next;
        });
    const invalid = name.trim().length < 3 || steps.length === 0 || steps.some((s) => s.label.trim().length < 2 || (s.type === 'role' && !s.role));

    return (
        <Modal
            open
            onClose={onClose}
            icon={GitBranch}
            tone="gold"
            size="lg"
            title={editing.circuit ? `Modifier le circuit « ${editing.circuit.name} »` : 'Nouveau circuit de validation'}
            subtitle="Les étapes se suivent dans l'ordre : le document passe à l'étape suivante quand l'étape en cours est approuvée."
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
                        Annuler
                    </Button>
                    <Button onClick={() => save.mutate()} loading={save.isPending} disabled={invalid}>
                        {editing.circuit ? 'Enregistrer' : 'Créer le circuit'}
                    </Button>
                </>
            }
        >
            {error && <FormAlert tone="error">{error}</FormAlert>}
            <label className="mb-4 block text-xs font-semibold text-ink-2">
                Nom du circuit <b className="text-danger">*</b>
                <input className={`${inputClass} mt-1`} value={name} maxLength={80} placeholder="Ex. : Validation à deux niveaux" onChange={(e) => setName(e.target.value)} />
            </label>

            <h3 className="mb-2 text-[10.5px] font-bold tracking-[1.2px] text-ink-3 uppercase">Étapes</h3>
            <ol className="flex flex-col gap-2">
                {steps.map((step, index) => (
                    <li key={index} className="rounded-lg border border-line-soft bg-naturel/60 p-2.5">
                        <div className="mb-2 flex items-center gap-1">
                            <span className="mr-auto text-[12px] font-bold text-ink">Étape {index + 1}</span>
                            <button
                                type="button"
                                aria-label={`Monter l'étape ${index + 1}`}
                                disabled={index === 0}
                                onClick={() => move(index, -1)}
                                className="inline-flex size-[28px] items-center justify-center rounded-[7px] text-ink-3 hover:bg-sable hover:text-or-brun disabled:opacity-30"
                            >
                                <ArrowUp aria-hidden="true" className="size-3.5" />
                            </button>
                            <button
                                type="button"
                                aria-label={`Descendre l'étape ${index + 1}`}
                                disabled={index === steps.length - 1}
                                onClick={() => move(index, 1)}
                                className="inline-flex size-[28px] items-center justify-center rounded-[7px] text-ink-3 hover:bg-sable hover:text-or-brun disabled:opacity-30"
                            >
                                <ArrowDown aria-hidden="true" className="size-3.5" />
                            </button>
                            <button
                                type="button"
                                aria-label={`Retirer l'étape ${index + 1}`}
                                disabled={steps.length === 1}
                                onClick={() => setSteps((all) => all.filter((_, i) => i !== index))}
                                className="inline-flex size-[28px] items-center justify-center rounded-[7px] text-ink-3 hover:bg-danger-bg hover:text-danger disabled:opacity-30"
                            >
                                <X aria-hidden="true" className="size-3.5" />
                            </button>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                            <label className="text-xs font-semibold text-ink-2">
                                Libellé
                                <input
                                    className={`${inputClass} mt-1`}
                                    aria-label={`Libellé de l'étape ${index + 1}`}
                                    value={step.label}
                                    maxLength={80}
                                    placeholder="Ex. : Contrôle du département"
                                    onChange={(e) => update(index, { label: e.target.value })}
                                />
                            </label>
                            <label className="text-xs font-semibold text-ink-2">
                                Qui valide
                                <Select
                                    aria-label={`Valideur de l'étape ${index + 1}`}
                                    className="mt-1"
                                    value={step.type}
                                    onChange={(e) => update(index, { type: e.target.value as ApproverType, role: null })}
                                >
                                    {catalogue.approver_types.map((t) => (
                                        <option key={t.value} value={t.value}>
                                            {t.label}
                                        </option>
                                    ))}
                                </Select>
                            </label>
                            {step.type === 'role' && (
                                <label className="text-xs font-semibold text-ink-2 sm:col-span-2">
                                    Rôle
                                    <Select aria-label={`Rôle de l'étape ${index + 1}`} className="mt-1" value={step.role ?? ''} onChange={(e) => update(index, { role: e.target.value || null })}>
                                        <option value="">Choisir le rôle qui valide</option>
                                        {catalogue.roles.map((r) => (
                                            <option key={r.name} value={r.name}>
                                                {r.label}
                                            </option>
                                        ))}
                                    </Select>
                                </label>
                            )}
                        </div>
                    </li>
                ))}
            </ol>
            <Button
                className="mt-2.5"
                size="sm"
                variant="secondary"
                disabled={steps.length >= catalogue.max_steps}
                onClick={() => setSteps((all) => [...all, { label: '', type: 'role', role: null }])}
                icon={<Plus aria-hidden="true" className="size-3.5" />}
            >
                Ajouter une étape
            </Button>
            <p className="mt-3 text-[11.5px] text-ink-3">
                Personne ne valide son propre dépôt : une étape dont le seul valideur est le déposant est passée, et une étape sans valideur revient à la Direction. Toutes les décisions sont
                historisées.
            </p>
        </Modal>
    );
}
