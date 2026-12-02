import { Archive, LockOpen, Undo2, X } from 'lucide-react';
import { useEffect, useState } from 'react';

import { ARCHIVE_REASON_MIN, type ArchiveExercise } from '@/api/archives';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

const label = (e: ArchiveExercise) => `Exercice ${e.year} · ${e.client?.name ?? ''}`;

/**
 * Confirmation d'archivage (maquette : confirmArchive) : case à cocher obligatoire avant le
 * passage en lecture seule (RG-11), réversible seulement par une réouverture motivée (RG-12).
 */
export function ConfirmArchiveDialog({
    exercise,
    loading,
    error,
    onConfirm,
    onClose,
}: {
    exercise: ArchiveExercise | null;
    loading: boolean;
    error: string | null;
    onConfirm: () => void;
    onClose: () => void;
}) {
    const [checked, setChecked] = useState(false);
    useEffect(() => setChecked(false), [exercise]);

    return (
        <Modal
            open={exercise !== null}
            onClose={onClose}
            icon={Archive}
            tone="gold"
            title="Confirmer l'archivage ?"
            subtitle={exercise ? label(exercise) : undefined}
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={loading}>
                        Annuler
                    </Button>
                    <Button onClick={onConfirm} loading={loading} disabled={!checked} icon={<Archive aria-hidden="true" className="size-3.5" />}>
                        Confirmer l'archivage
                    </Button>
                </>
            }
        >
            {error && <FormAlert tone="error">{error}</FormAlert>}
            {exercise && (
                <p className="mb-3 text-[13px] leading-relaxed text-ink-2">
                    Après confirmation, l'exercice <strong>{exercise.year}</strong> et ses {exercise.documents} document(s) restent en <strong>lecture seule</strong>.
                    L'opération est journalisée et n'est réversible que par une réouverture exceptionnelle motivée (RG-12). Proposition de{' '}
                    {exercise.proposal?.by ?? 'compte supprimé'}.
                </p>
            )}
            <label className="flex items-start gap-2 text-[13px] text-ink">
                <input type="checkbox" className="mt-0.5 accent-or" checked={checked} onChange={(event) => setChecked(event.target.checked)} />
                Je confirme le passage en lecture seule de cet exercice
            </label>
        </Modal>
    );
}

export type ReasonKind = 'withdraw' | 'refuse' | 'reopen';

const REASON_TEXT: Record<ReasonKind, { title: string; rule: string; field: string; placeholder: string; button: string }> = {
    withdraw: {
        title: 'Retirer la proposition',
        rule: "L'exercice redevient candidat à l'archivage. Le motif est journalisé.",
        field: 'Motif du retrait',
        placeholder: 'ex. contrôle fiscal annoncé, pièces à compléter',
        button: 'Retirer la proposition',
    },
    refuse: {
        title: 'Refuser la proposition',
        rule: "L'exercice redevient candidat à l'archivage. L'auteur de la proposition retrouvera le motif dans le journal.",
        field: 'Motif du refus',
        placeholder: 'ex. pièces justificatives à compléter',
        button: 'Refuser la proposition',
    },
    reopen: {
        title: 'Réouverture exceptionnelle',
        rule: "Règle RG-12 : la réouverture d'un dossier archivé doit être autorisée, motivée et journalisée. L'exercice redevient « clôturé ».",
        field: 'Motif de la réouverture',
        placeholder: 'ex. correction demandée par le commissaire aux comptes',
        button: 'Autoriser la réouverture',
    },
};

/** Retrait, refus ou réouverture : motif de 10 caractères au moins. */
export function ReasonDialog({
    kind,
    exercise,
    loading,
    error,
    onConfirm,
    onClose,
}: {
    kind: ReasonKind;
    exercise: ArchiveExercise | null;
    loading: boolean;
    error: string | null;
    onConfirm: (reason: string) => void;
    onClose: () => void;
}) {
    const [reason, setReason] = useState('');
    useEffect(() => setReason(''), [exercise, kind]);
    const text = REASON_TEXT[kind];
    const Icon = kind === 'reopen' ? LockOpen : kind === 'withdraw' ? Undo2 : X;

    return (
        <Modal
            open={exercise !== null}
            onClose={onClose}
            icon={Icon}
            tone={kind === 'refuse' ? 'danger' : 'gold'}
            title={text.title}
            subtitle={exercise ? label(exercise) : undefined}
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={loading}>
                        Annuler
                    </Button>
                    <Button
                        variant={kind === 'refuse' ? 'danger' : 'primary'}
                        onClick={() => onConfirm(reason)}
                        loading={loading}
                        disabled={reason.trim().length < ARCHIVE_REASON_MIN}
                        icon={<Icon aria-hidden="true" className="size-3.5" />}
                    >
                        {text.button}
                    </Button>
                </>
            }
        >
            {error && <FormAlert tone="error">{error}</FormAlert>}
            <p className="mb-3 text-[13px] leading-relaxed text-ink-2">{text.rule}</p>
            <label className="block">
                <span className="mb-[5px] block text-xs font-semibold text-ink-2">
                    {text.field} <b className="text-danger">*</b>
                </span>
                <textarea
                    value={reason}
                    maxLength={500}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder={`${text.placeholder} (${ARCHIVE_REASON_MIN} caractères au moins)`}
                    className="min-h-[90px] w-full rounded-[9px] border border-line bg-white px-3 py-2 text-[13.5px] placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none"
                />
            </label>
        </Modal>
    );
}
