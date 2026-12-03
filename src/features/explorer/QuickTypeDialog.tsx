import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { useEffect, useState } from 'react';

import { apiErrorMessage } from '@/api/client';
import type { DocumentTypeOption, Space } from '@/api/explorer';
import { createDocumentType, fetchSettings } from '@/api/settings';
import { FormAlert } from '@/components/form/FormAlert';
import { Select } from '@/components/form/SelectField';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Switch } from '@/components/ui/Switch';
import { useToast } from '@/components/ui/Toast';
import { codeHint } from '@/lib/codes';
import { serverFieldErrors } from '@/lib/serverErrors';

const inputClass =
    'h-[38px] w-full rounded-[9px] border border-line bg-white px-3 text-[13.5px] text-ink placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none';

type Props = {
    open: boolean;
    space: Space;
    /** Rubrique proposée par défaut (dossier ouvert ou type déjà choisi). */
    suggestedTarget: string | null;
    /** Catégorie proposée par défaut (celle du type déjà choisi). */
    suggestedCategory: string | null;
    onClose: () => void;
    onCreated: (type: DocumentTypeOption) => void;
};

/**
 * Nouveau type de document depuis le dépôt (bouton « + » à côté du champ « Type de document »).
 * Même création que dans Paramètres : le code est attribué par le serveur à partir du libellé.
 */
export function QuickTypeDialog({ open, space, suggestedTarget, suggestedCategory, onClose, onCreated }: Props) {
    const client = useQueryClient();
    const toast = useToast();
    const options = useQuery({ queryKey: ['settings', 'overview'], queryFn: fetchSettings, enabled: open });
    const [name, setName] = useState('');
    const [categoryId, setCategoryId] = useState<number | ''>('');
    const [target, setTarget] = useState('');
    const [validation, setValidation] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const targets = (options.data?.targets ?? []).filter((t) => t.space === space);
    const categories = options.data?.categories ?? [];

    useEffect(() => {
        if (!open) return;
        setName('');
        setValidation(false);
        setError(null);
        setCategoryId('');
        setTarget('');
    }, [open]);

    // Valeurs proposées dès que les listes sont chargées.
    useEffect(() => {
        if (!open || !options.data) return;
        setTarget((current) => current || (targets.some((t) => t.key === suggestedTarget) ? suggestedTarget! : ''));
        const category = categories.find((c) => c.name === suggestedCategory);
        setCategoryId((current) => current || (category?.id ?? ''));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, options.data]);

    const create = useMutation({
        mutationFn: () => createDocumentType({ document_category_id: Number(categoryId), name, target, requires_validation: validation }),
        onSuccess: (type) => {
            const option: DocumentTypeOption = {
                id: type.id,
                code: type.code,
                name: type.name,
                group: type.category?.name ?? null,
                space: type.space,
                target: type.target,
                cabinet_only: type.cabinet_only,
                requires_validation: type.requires_validation,
            };
            // Ajouté tout de suite à la liste du dépôt, puis rechargé depuis le serveur.
            client.setQueryData<DocumentTypeOption[]>(['explorer', 'types'], (list) => (list ? [...list.filter((t) => t.id !== option.id), option] : [option]));
            void client.invalidateQueries({ queryKey: ['explorer', 'types'] });
            void client.invalidateQueries({ queryKey: ['settings'] });
            toast({ tone: 'success', title: 'Type créé', message: `${type.code} · ${type.name}` });
            onCreated(option);
        },
        onError: (e) => {
            const fields = serverFieldErrors(e);
            setError(fields ? Object.values(fields)[0]! : apiErrorMessage(e));
        },
    });

    const ready = name.trim().length >= 3 && categoryId !== '' && target !== '';

    return (
        <Modal
            open={open}
            onClose={onClose}
            icon={FileText}
            tone="gold"
            title="Nouveau type de document"
            subtitle="Il sera ajouté à la liste et sélectionné pour ce dépôt."
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={create.isPending}>
                        Annuler
                    </Button>
                    <Button onClick={() => create.mutate()} loading={create.isPending} disabled={!ready}>
                        Ajouter le type
                    </Button>
                </>
            }
        >
            {error && <FormAlert tone="error">{error}</FormAlert>}
            {options.isError && <FormAlert tone="error">{apiErrorMessage(options.error)}</FormAlert>}
            {options.isPending && (
                <p className="py-6 text-center text-[13px] text-ink-3" role="status">
                    Chargement des catégories et des rubriques
                </p>
            )}
            {options.data && (
                <div className="grid gap-3">
                    <label className="text-xs font-semibold text-ink-2">
                        Libellé <b className="text-danger">*</b>
                        <input
                            className={`${inputClass} mt-1`}
                            value={name}
                            maxLength={120}
                            placeholder="Exemple : Attestation de régularité fiscale"
                            onChange={(e) => setName(e.target.value)}
                            data-autofocus
                        />
                        <span className="mt-1 block font-normal text-ink-3">Code attribué : {codeHint(name)}</span>
                    </label>
                    <label className="text-xs font-semibold text-ink-2">
                        Catégorie <b className="text-danger">*</b>
                        <Select aria-label="Catégorie" className="mt-1" value={String(categoryId)} onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : '')}>
                            <option value="">Choisir une catégorie</option>
                            {categories.map((c) => (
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
                            {targets.map((t) => (
                                <option key={t.key} value={t.key}>
                                    {t.label}
                                </option>
                            ))}
                        </Select>
                    </label>
                    <div className="flex items-center justify-between gap-3 rounded-lg bg-naturel px-3 py-2">
                        <span className="text-[13px] text-ink">
                            Validation requise
                            <span className="block text-[11.5px] text-ink-3">Les dépôts de ce type passent par le circuit de validation.</span>
                        </span>
                        <Switch label="Validation requise" checked={validation} onChange={setValidation} />
                    </div>
                </div>
            )}
        </Modal>
    );
}
