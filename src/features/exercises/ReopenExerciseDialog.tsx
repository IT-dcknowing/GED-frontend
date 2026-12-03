import { zodResolver } from '@hookform/resolvers/zod';
import { LockOpen } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import type { Exercise } from '@/api/exercises';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useReopenExercise } from '@/features/exercises/useExercisesModule';
import { applyServerErrors } from '@/lib/serverErrors';

const schema = z.object({
    reason: z
        .string()
        .trim()
        .min(10, 'Le motif doit contenir au moins 10 caractères.')
        .max(500, 'Le motif ne doit pas dépasser 500 caractères.'),
});

type FormValues = z.infer<typeof schema>;

type ReopenExerciseDialogProps = {
    /** null : fenêtre fermée. */
    exercise: Exercise | null;
    onClose: () => void;
    onReopened: (exercise: Exercise) => void;
};

/** Réouverture motivée d'un exercice clôturé (lot 2.3, décision E3). */
export function ReopenExerciseDialog({ exercise, onClose, onReopened }: ReopenExerciseDialogProps) {
    const mutation = useReopenExercise();
    const [serverError, setServerError] = useState<string | null>(null);
    const fieldId = useId();

    const {
        register,
        handleSubmit,
        reset,
        setError,
        formState: { errors },
    } = useForm<FormValues>({ resolver: zodResolver(schema) });

    useEffect(() => {
        if (!exercise) return;
        setServerError(null);
        reset({ reason: '' });
    }, [exercise, reset]);

    const onSubmit = handleSubmit((values) => {
        if (!exercise) return;
        setServerError(null);
        mutation.mutate(
            { id: exercise.id, reason: values.reason },
            {
                onSuccess: onReopened,
                onError: (error) => setServerError(applyServerErrors(error, setError, ['reason'] as const)),
            },
        );
    });

    return (
        <Modal
            open={exercise !== null}
            onClose={onClose}
            icon={LockOpen}
            tone="gold"
            title="Rouvrir l’exercice"
            subtitle={exercise ? `${exercise.annee} · ${exercise.client?.name ?? ''}` : undefined}
            note="Le motif est enregistré dans le journal."
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
                        Annuler
                    </Button>
                    <Button type="submit" form="reopen-form" loading={mutation.isPending} icon={<LockOpen aria-hidden="true" className="size-4" />}>
                        Rouvrir l’exercice
                    </Button>
                </>
            }
        >
            <form id="reopen-form" onSubmit={onSubmit} noValidate>
                {serverError && <FormAlert tone="error">{serverError}</FormAlert>}

                <FormAlert tone="info">
                    Le dossier de l’exercice et ses 7 rubriques redeviendront modifiables. L’exercice pourra être clôturé de nouveau.
                </FormAlert>

                <div className="mb-3.5">
                    <label htmlFor={fieldId} className="mb-[5px] block text-xs font-semibold tracking-[0.2px] text-ink-2">
                        Motif de la réouverture *
                    </label>
                    <textarea
                        id={fieldId}
                        rows={4}
                        maxLength={500}
                        placeholder="Ex. Écriture de régularisation demandée par le CGA"
                        data-autofocus
                        aria-invalid={errors.reason ? true : undefined}
                        aria-describedby={errors.reason ? `${fieldId}-erreur` : undefined}
                        className="w-full resize-y rounded-[9px] border border-line bg-white px-3 py-2 text-[13.5px] text-ink placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none aria-invalid:border-danger"
                        {...register('reason')}
                    />
                    {errors.reason && (
                        <p id={`${fieldId}-erreur`} className="mt-1 text-xs text-danger">
                            {errors.reason.message}
                        </p>
                    )}
                </div>
            </form>
        </Modal>
    );
}
