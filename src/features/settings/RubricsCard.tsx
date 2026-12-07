import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';

import { apiErrorMessage } from '@/api/client';
import { updateRubricAccess, type SettingsOverview } from '@/api/settings';
import { FormAlert } from '@/components/form/FormAlert';
import { Select } from '@/components/form/SelectField';
import { useToast } from '@/components/ui/Toast';
import { LockedNote, SettingRow, SettingsCard } from '@/features/settings/SettingsCard';

/**
 * Confidentialité des rubriques de l'espace interne (07/12/2026, série 2, point 5) : chaque rubrique
 * est ouverte à tous les membres ou restreinte (Administrateur, Direction, Responsable GED et comptes
 * habilités). Le serveur applique le choix partout : arborescence, documents, recherche, téléchargement.
 */
export function RubricsCard({ data }: { data: SettingsOverview }) {
    const editable = data.can.documentary;
    const client = useQueryClient();
    const toast = useToast();
    const save = useMutation({
        mutationFn: ({ id, level }: { id: number; level: 'tous' | 'restreint' }) => updateRubricAccess(id, level),
        onSuccess: ({ message }) => {
            void client.invalidateQueries({ queryKey: ['settings'] });
            void client.invalidateQueries({ queryKey: ['explorer'] });
            toast({ tone: 'success', title: 'Confidentialité enregistrée', message });
        },
    });

    if (data.rubrics.length === 0) return null;

    return (
        <SettingsCard icon={ShieldCheck} title="Confidentialité des rubriques" readOnly={!editable}>
            {save.isError && <FormAlert tone="error">{apiErrorMessage(save.error)}</FormAlert>}
            <p className="mb-2 text-[12.5px] text-ink-2">
                Restreinte : visible seulement par l'Administrateur, la Direction, le Responsable GED et les comptes habilités (Utilisateurs › Accès). Les sous-dossiers suivent leur rubrique.
            </p>
            {data.rubrics.map((rubric) => (
                <SettingRow
                    key={rubric.id}
                    title={`${rubric.code ? `${rubric.code} ` : ''}${rubric.name}`}
                    hint={rubric.permission ? "Ouverte aussi aux comptes qui ont la permission d'espace correspondante" : undefined}
                >
                    {rubric.locked ? (
                        <LockedNote>Tous les membres</LockedNote>
                    ) : (
                        <Select
                            aria-label={`Accès à la rubrique ${rubric.name}`}
                            className="w-44"
                            value={rubric.access_level ?? 'restreint'}
                            disabled={!editable || save.isPending}
                            onChange={(e) => save.mutate({ id: rubric.id, level: e.target.value as 'tous' | 'restreint' })}
                        >
                            <option value="tous">Tous les membres</option>
                            <option value="restreint">Restreinte</option>
                        </Select>
                    )}
                </SettingRow>
            ))}
        </SettingsCard>
    );
}
