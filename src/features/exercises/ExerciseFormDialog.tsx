import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarDays, Layers, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import type { CreatableClient, Exercise } from '@/api/exercises';
import { FormAlert } from '@/components/form/FormAlert';
import { IconInput } from '@/components/form/IconInput';
import { SelectField } from '@/components/form/SelectField';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useCreateExercise } from '@/features/exercises/useExercisesModule';
import { applyServerErrors } from '@/lib/serverErrors';

export const RUBRIQUES = ['1_Pieces', '2_Comptabilite', '3_Fiscal', '4_Social_Paie', '5_CGA', '6_Missions', '7_Courriers_Honoraires'];

const currentYear = new Date().getFullYear();

// Q-10 : année civile, jamais future (l'exercice N+1 s'ouvre automatiquement le 1er janvier).
const schema = z.object({
    client: z.string().min(1, 'Sélectionnez un client.'),
    annee: z
        .string()
        .trim()
        .regex(/^\d{4}$/, 'Saisissez une année sur 4 chiffres (ex. 2025).')
        .refine((value) => Number(value) >= 2000, 'L’année doit être postérieure ou égale à 2000.')
        .refine(
            (value) => Number(value) <= currentYear,
            'Un exercice futur ne se crée pas à la main : il s’ouvre automatiquement le 1er janvier.',
        ),
});

type FormValues = z.infer<typeof schema>;

type ExerciseFormDialogProps = {
    open: boolean;
    clients: CreatableClient[];
    onClose: () => void;
    onCreated: (exercise: Exercise) => void;
};

/** Création manuelle d'un exercice (maquette : openExerciseModal, lot 2.3). */
export function ExerciseFormDialog({ open, clients, onClose, onCreated }: ExerciseFormDialogProps) {
    const mutation = useCreateExercise();
    const [serverError, setServerError] = useState<string | null>(null);

    const {
        register,
        handleSubmit,
        reset,
        setError,
        formState: { errors },
    } = useForm<FormValues>({ resolver: zodResolver(schema) });

    useEffect(() => {
        if (!open) return;
        setServerError(null);
        // L'année en cours est ouverte automatiquement : la saisie manuelle vise surtout les années passées.
        const onlyClient = clients.length === 1 ? clients[0] : undefined;
        reset({ client: onlyClient ? String(onlyClient.id) : '', annee: String(currentYear - 1) });
    }, [open, clients, reset]);

    const onSubmit = handleSubmit((values) => {
        setServerError(null);
        mutation.mutate(
            { clientId: Number(values.client), annee: Number(values.annee) },
            {
                onSuccess: onCreated,
                onError: (error) => setServerError(applyServerErrors(error, setError, ['annee', 'client'] as const)),
            },
        );
    });

    return (
        <Modal
            open={open}
            onClose={onClose}
            icon={Layers}
            tone="gold"
            title="Créer un exercice annuel"
            subtitle="Les 7 rubriques métier sont créées automatiquement"
            note="Création journalisée."
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
                        Annuler
                    </Button>
                    <Button type="submit" form="exercise-form" loading={mutation.isPending} icon={<Plus aria-hidden="true" className="size-4" />}>
                        Créer l’exercice
                    </Button>
                </>
            }
        >
            <form id="exercise-form" onSubmit={onSubmit} noValidate>
                {serverError && <FormAlert tone="error">{serverError}</FormAlert>}

                <FormAlert tone="info">
                    Rubriques créées : <strong className="font-semibold">{RUBRIQUES.join(' · ')}</strong> (structure identique au dossier
                    modèle). L’exercice de l’année en cours est ouvert automatiquement avec chaque client, puis chaque 1er janvier.
                </FormAlert>

                <div className="grid gap-x-3 sm:grid-cols-2">
                    <SelectField label="Client *" error={errors.client?.message} data-autofocus {...register('client')}>
                        <option value="">Sélectionnez un client</option>
                        {clients.map((client) => (
                            <option key={client.id} value={String(client.id)}>
                                {`${client.code} · ${client.name}`}
                            </option>
                        ))}
                    </SelectField>
                    <IconInput
                        label="Année d’exercice *"
                        icon={CalendarDays}
                        inputMode="numeric"
                        maxLength={4}
                        placeholder={String(currentYear - 1)}
                        error={errors.annee?.message}
                        {...register('annee')}
                    />
                </div>
            </form>
        </Modal>
    );
}
