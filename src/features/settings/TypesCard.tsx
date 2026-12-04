import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileText, Pencil, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { apiErrorMessage } from '@/api/client';
import { createDocumentType, updateDocumentType, type SettingsOverview, type SettingsType } from '@/api/settings';
import { FormAlert } from '@/components/form/FormAlert';
import { Select } from '@/components/form/SelectField';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Switch } from '@/components/ui/Switch';
import { useToast } from '@/components/ui/Toast';
import { SettingsCard } from '@/features/settings/SettingsCard';
import { codeHint } from '@/lib/codes';
import { serverFieldErrors } from '@/lib/serverErrors';

const th = 'border-b border-line bg-linear-to-b from-[#fffefa] to-naturel px-3 py-2.5 text-left text-[10.5px] font-bold tracking-[1.2px] whitespace-nowrap text-ink-3 uppercase';
const inputClass =
    'h-[38px] w-full rounded-[9px] border border-line bg-white px-3 text-[13.5px] placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none';

type Editing = { mode: 'create' } | { mode: 'edit'; type: SettingsType } | null;

/**
 * Types de documents (S1) : modifier le libellé et la validation, désactiver ou réactiver, créer un
 * type. Jamais de suppression ni de changement de code (le code sert au nommage, T5).
 * Depuis le 04/12/2026, tous les types de l'organisation sont affichés dans un seul tableau (plus
 * d'onglets par espace), avec un filtre par catégorie.
 */
export function TypesCard({ data }: { data: SettingsOverview }) {
    const [editing, setEditing] = useState<Editing>(null);
    const [category, setCategory] = useState('');
    const targetLabel = useMemo(() => new Map(data.targets.map((t) => [t.key, t.label])), [data.targets]);
    const rows = category === '' ? data.types : data.types.filter((t) => String(t.category?.id ?? '') === category);
    const categories = data.categories.filter((c) => data.types.some((t) => t.category?.id === c.id));
    const editable = data.can.documentary;

    return (
        <SettingsCard
            icon={FileText}
            title="Types de documents"
            wide
            readOnly={!editable}
            aside={
                <>
                    <Badge tone="sable">{`${data.types.length} types`}</Badge>
                    {editable && (
                        <Button size="sm" onClick={() => setEditing({ mode: 'create' })} icon={<Plus aria-hidden="true" className="size-3.5" />}>
                            Nouveau type
                        </Button>
                    )}
                </>
            }
        >
            <div className="mb-3 flex flex-wrap items-center gap-2">
                <Select aria-label="Filtrer par catégorie" className="w-full sm:w-72" value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="">Toutes les catégories ({data.types.length})</option>
                    {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                            {c.name} ({data.types.filter((t) => t.category?.id === c.id).length})
                        </option>
                    ))}
                </Select>
            </div>
            <div className="-mx-4 overflow-x-auto">
                <table className="w-full border-collapse text-[13px]">
                    <thead>
                        <tr>
                            <th scope="col" className={th}>Code</th>
                            <th scope="col" className={th}>Libellé</th>
                            <th scope="col" className={`${th} hidden md:table-cell`}>Catégorie</th>
                            <th scope="col" className={`${th} hidden xl:table-cell`}>Rangé dans</th>
                            <th scope="col" className={th}>Circuit</th>
                            <th scope="col" className={th}>État</th>
                            <th scope="col" className={th}><span className="sr-only">Action</span></th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((t) => (
                            <tr key={t.id} className={`border-b border-line-soft last:border-b-0 ${t.is_active ? '' : 'opacity-60'}`}>
                                <td className="px-3 py-2">
                                    <span className="inline-flex h-6 items-center rounded-md bg-ebene px-2 font-mono text-[11px] font-semibold whitespace-nowrap text-or-clair">{t.code}</span>
                                </td>
                                <td className="px-3 py-2 font-medium text-ink">{t.name}</td>
                                <td className="hidden px-3 py-2 text-ink-2 md:table-cell">{t.category?.name ?? ''}</td>
                                <td className="hidden px-3 py-2 text-[12px] text-ink-3 xl:table-cell">{t.target ? (targetLabel.get(t.target) ?? t.target) : ''}</td>
                                <td className="px-3 py-2">{t.requires_validation ? <Badge tone="gold">Validation requise</Badge> : <Badge tone="grey">Dépôt direct</Badge>}</td>
                                <td className="px-3 py-2">{t.is_active ? <Badge tone="green">Actif</Badge> : <Badge tone="grey">Désactivé</Badge>}</td>
                                <td className="px-3 py-2 text-right">
                                    {editable && (
                                        <button
                                            type="button"
                                            aria-label={`Modifier le type ${t.code}`}
                                            onClick={() => setEditing({ mode: 'edit', type: t })}
                                            className="inline-flex size-[30px] items-center justify-center rounded-[7px] text-ink-3 hover:bg-sable hover:text-or-brun"
                                        >
                                            <Pencil aria-hidden="true" className="size-3.5" />
                                        </button>
                                    )}
                                </td>
                            </tr>
                        ))}
                        {rows.length === 0 && (
                            <tr>
                                <td colSpan={7} className="px-3 py-6 text-center text-ink-3">
                                    Aucun type dans cette catégorie.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            <TypeDialog editing={editing} data={data} onClose={() => setEditing(null)} />
        </SettingsCard>
    );
}

function TypeDialog({ editing, data, onClose }: { editing: Editing; data: SettingsOverview; onClose: () => void }) {
    const client = useQueryClient();
    const toast = useToast();
    const [name, setName] = useState('');
    const [categoryId, setCategoryId] = useState<number | ''>('');
    const [target, setTarget] = useState('');
    const [validation, setValidation] = useState(false);
    const [active, setActive] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        setError(null);
        if (editing?.mode === 'edit') {
            setName(editing.type.name);
            setValidation(editing.type.requires_validation);
            setActive(editing.type.is_active);
        } else if (editing?.mode === 'create') {
            setName('');
            setCategoryId('');
            setTarget('');
            setValidation(false);
            setActive(true);
        }
    }, [editing]);

    const save = useMutation({
        mutationFn: () =>
            editing?.mode === 'edit'
                ? updateDocumentType(editing.type.id, { name: name.trim(), requires_validation: validation, is_active: active })
                : createDocumentType({ document_category_id: Number(categoryId), name, target, requires_validation: validation }),
        onSuccess: (type) => {
            void client.invalidateQueries({ queryKey: ['settings'] });
            void client.invalidateQueries({ queryKey: ['explorer'] });
            toast({ tone: 'success', title: editing?.mode === 'edit' ? 'Type modifié' : 'Type créé', message: `${type.code} · ${type.name}` });
            onClose();
        },
        onError: (e) => {
            const fields = serverFieldErrors(e);
            setError(fields ? Object.values(fields)[0]! : apiErrorMessage(e));
        },
    });

    if (!editing) return null;
    const creating = editing.mode === 'create';
    const targets = data.targets;

    return (
        <Modal
            open
            onClose={onClose}
            icon={FileText}
            tone="gold"
            title={creating ? 'Nouveau type de document' : `Modifier le type ${editing.type.code}`}
            subtitle={creating ? 'Le code est attribué automatiquement et ne se modifie plus : il sert au nommage des fichiers.' : editing.type.name}
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
                        Annuler
                    </Button>
                    <Button
                        onClick={() => save.mutate()}
                        loading={save.isPending}
                        disabled={name.trim().length < 3 || (creating && (!categoryId || !target))}
                    >
                        {creating ? 'Créer le type' : 'Enregistrer'}
                    </Button>
                </>
            }
        >
            {error && <FormAlert tone="error">{error}</FormAlert>}
            <div className="grid gap-3">
                <label className="text-xs font-semibold text-ink-2">
                    Libellé <b className="text-danger">*</b>
                    <input className={`${inputClass} mt-1`} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
                    {creating && <span className="mt-1 block font-normal text-ink-3">Code : {codeHint(name)}</span>}
                </label>
                {creating && (
                    <>
                        <label className="text-xs font-semibold text-ink-2">
                            Catégorie <b className="text-danger">*</b>
                            <Select aria-label="Catégorie" className="mt-1" value={String(categoryId)} onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : '')}>
                                <option value="">Choisir une catégorie</option>
                                {data.categories.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </Select>
                        </label>
                        <label className="text-xs font-semibold text-ink-2">
                            Rangé dans <b className="text-danger">*</b>
                            <Select aria-label="Rangé dans" className="mt-1" value={target} onChange={(e) => setTarget(e.target.value)}>
                                <option value="">Choisir la rubrique de rangement</option>
                                {(['client', 'cabinet'] as const)
                                    .filter((s) => targets.some((t) => t.space === s))
                                    .map((s) => (
                                    <optgroup key={s} label={s === 'client' ? 'Dossiers des clients' : 'Dossiers internes'}>
                                        {targets
                                            .filter((t) => t.space === s)
                                            .map((t) => (
                                                <option key={t.key} value={t.key}>
                                                    {t.label}
                                                </option>
                                            ))}
                                    </optgroup>
                                ))}
                            </Select>
                        </label>
                    </>
                )}
                <div className="flex items-center justify-between gap-3 rounded-lg bg-naturel px-3 py-2">
                    <span className="text-[13px] text-ink">
                        Validation requise
                        <span className="block text-[11.5px] text-ink-3">Les dépôts de ce type passent par le circuit de validation.</span>
                    </span>
                    <Switch label="Validation requise" checked={validation} onChange={setValidation} />
                </div>
                {!creating && (
                    <div className="flex items-center justify-between gap-3 rounded-lg bg-naturel px-3 py-2">
                        <span className="text-[13px] text-ink">
                            Type actif
                            <span className="block text-[11.5px] text-ink-3">Désactivé, il disparaît du dépôt guidé ; les documents existants restent.</span>
                        </span>
                        <Switch label="Type actif" checked={active} onChange={setActive} />
                    </div>
                )}
            </div>
        </Modal>
    );
}
