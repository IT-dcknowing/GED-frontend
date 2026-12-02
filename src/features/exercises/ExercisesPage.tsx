import { Archive, Layers, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';

import { apiErrorMessage } from '@/api/client';
import { canCreateExercises, type Exercise, type ExerciseFilters, type ExerciseStatus } from '@/api/exercises';
import { FormAlert } from '@/components/form/FormAlert';
import { Select } from '@/components/form/SelectField';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/components/ui/Toast';
import { useCurrentUser } from '@/features/auth/useAuth';
import { ExerciseFormDialog } from '@/features/exercises/ExerciseFormDialog';
import { ExercisesTable } from '@/features/exercises/ExercisesTable';
import { ReopenExerciseDialog } from '@/features/exercises/ReopenExerciseDialog';
import { useCloseExercise, useExercises } from '@/features/exercises/useExercisesModule';

const STATUS_OPTIONS: { value: ExerciseStatus; label: string }[] = [
    { value: 'actif', label: 'Actifs' },
    { value: 'cloture', label: 'Clôturés' },
    { value: 'archive', label: 'Archivés' },
];

/** Module « Exercices annuels » (maquette : vExercises, lot 2.3). */
export function ExercisesPage() {
    const toast = useToast();
    const { data: me } = useCurrentUser();

    const [searchInput, setSearchInput] = useState('');
    const [filters, setFilters] = useState<ExerciseFilters>({ search: '', statut: '', annee: '', page: 1 });
    const exercises = useExercises(filters);
    const closeMutation = useCloseExercise();

    const [creating, setCreating] = useState(false);
    const [toClose, setToClose] = useState<Exercise | null>(null);
    const [toReopen, setToReopen] = useState<Exercise | null>(null);

    // Recherche appliquée 300 ms après la dernière frappe.
    useEffect(() => {
        const timer = setTimeout(
            () => setFilters((current) => (current.search === searchInput.trim() ? current : { ...current, search: searchInput.trim(), page: 1 })),
            300,
        );

        return () => clearTimeout(timer);
    }, [searchInput]);

    const rows = exercises.data?.data ?? [];
    const meta = exercises.data?.meta;
    const years = exercises.data?.years ?? [];
    const creatableClients = exercises.data?.creatable_clients ?? [];
    const canCreate = canCreateExercises(me) && creatableClients.length > 0;
    const restrictedProfile = me?.role?.key === 'stagiaire' || me?.role?.key === 'auditeur';
    const filtered = filters.search !== '' || filters.statut !== '' || filters.annee !== '';

    const confirmClose = () => {
        if (!toClose) return;
        closeMutation.mutate(toClose.id, {
            onSuccess: (closed) => {
                setToClose(null);
                toast({ tone: 'success', title: 'Exercice clôturé', message: `${closed.annee} · ${closed.client?.name ?? ''} : dossier en lecture seule.` });
            },
            onError: (error) => {
                setToClose(null);
                toast({ tone: 'error', title: 'Clôture impossible', message: apiErrorMessage(error) });
            },
        });
    };

    return (
        <div>
            <div className="mb-[18px] flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-[21px] font-extrabold tracking-[-0.2px]">Exercices annuels</h1>
                    <p className="mt-[3px] max-w-[680px] text-[13px] text-ink-2">
                        Un dossier annuel par exercice (RG-06), avec ses 7 rubriques métier : 1_Pieces à 7_Courriers_Honoraires.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {meta && <Badge tone="sable">{`${meta.total} exercice${meta.total > 1 ? 's' : ''}`}</Badge>}
                    {canCreate && (
                        <Button onClick={() => setCreating(true)} icon={<Plus aria-hidden="true" className="size-[15px]" />}>
                            Créer un exercice
                        </Button>
                    )}
                </div>
            </div>

            <section
                aria-label="Exercices annuels"
                className="rounded-xl border border-line-soft bg-white shadow-[0_1px_2px_rgba(26,26,26,0.05),0_2px_8px_-4px_rgba(26,26,26,0.08)]"
            >
                <div className="flex flex-wrap gap-2.5 border-b border-line-soft px-3.5 py-3">
                    <div className="relative min-w-[220px] flex-1">
                        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-[11px] size-[14px] -translate-y-1/2 text-ink-3" />
                        <input
                            type="search"
                            value={searchInput}
                            onChange={(event) => setSearchInput(event.target.value)}
                            placeholder="Rechercher un client (nom ou code)"
                            aria-label="Rechercher un client"
                            className="h-[38px] w-full rounded-[9px] border border-line bg-white pr-3 pl-[34px] text-[13.5px] placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none"
                        />
                    </div>
                    <Select
                        aria-label="Filtrer par statut"
                        className="w-full sm:w-48"
                        value={filters.statut ?? ''}
                        onChange={(event) => setFilters((current) => ({ ...current, statut: event.target.value as ExerciseFilters['statut'], page: 1 }))}
                    >
                        <option value="">Tous les statuts</option>
                        {STATUS_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </Select>
                    <Select
                        aria-label="Filtrer par année"
                        className="w-full sm:w-40"
                        value={filters.annee ?? ''}
                        onChange={(event) => setFilters((current) => ({ ...current, annee: event.target.value, page: 1 }))}
                    >
                        <option value="">Toutes les années</option>
                        {years.map((year) => (
                            <option key={year} value={String(year)}>
                                {year}
                            </option>
                        ))}
                    </Select>
                </div>

                {exercises.isError && (
                    <div className="p-4">
                        <FormAlert tone="error">{apiErrorMessage(exercises.error)}</FormAlert>
                        <Button variant="secondary" onClick={() => void exercises.refetch()}>
                            Réessayer
                        </Button>
                    </div>
                )}

                {exercises.isPending && (
                    <p className="px-4 py-10 text-center text-sm text-ink-3" role="status">
                        Chargement des exercices
                    </p>
                )}

                {exercises.data && rows.length === 0 && (
                    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                        <span className="mb-2 flex size-16 items-center justify-center rounded-[18px] border border-dashed border-contour bg-linear-135 from-sable to-naturel text-or">
                            <Layers aria-hidden="true" className="size-7" />
                        </span>
                        <h2 className="text-[15px] font-bold">Aucun exercice</h2>
                        <p className="max-w-[440px] text-[12.5px] text-ink-2">
                            {restrictedProfile
                                ? 'Votre profil ne donne pas encore accès aux dossiers clients. Les autorisations seront gérées dans un prochain lot.'
                                : filtered
                                  ? 'Aucun exercice ne correspond à votre recherche ou aux filtres choisis.'
                                  : 'Aucun exercice n’est encore ouvert dans votre périmètre. Chaque nouveau client reçoit l’exercice de l’année en cours.'}
                        </p>
                    </div>
                )}

                {rows.length > 0 && (
                    <>
                        <ExercisesTable exercises={rows} onClose={setToClose} onReopen={setToReopen} />
                        {meta && (
                            <Pagination
                                page={meta.current_page}
                                lastPage={meta.last_page}
                                total={meta.total}
                                from={meta.from}
                                to={meta.to}
                                itemsLabel="exercices"
                                onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
                            />
                        )}
                    </>
                )}
            </section>

            <div className="mt-3.5 flex gap-2 rounded-xl border border-contour/60 bg-sable px-3.5 py-2.5 text-[12.5px] text-[#6e5610]">
                <Archive aria-hidden="true" className="mt-px size-4 shrink-0" />
                <span>
                    <strong className="font-semibold">Clôture et archivage (RG-11) :</strong> un exercice se clôture à partir du 1er janvier
                    de l’année suivante ; son dossier passe alors en lecture seule. L’archivage, proposé puis confirmé manuellement,
                    sera disponible avec le module Archives.
                </span>
            </div>

            <ExerciseFormDialog
                open={creating}
                clients={creatableClients}
                onClose={() => setCreating(false)}
                onCreated={(exercise) => {
                    setCreating(false);
                    toast({
                        tone: 'success',
                        title: 'Exercice créé',
                        message: `${exercise.annee} · ${exercise.client?.name ?? ''} : 7 rubriques métier générées.`,
                    });
                }}
            />

            <ConfirmDialog
                open={toClose !== null}
                title="Clôturer l’exercice"
                subtitle={toClose ? `${toClose.annee} · ${toClose.client?.name ?? ''}` : undefined}
                confirmLabel="Clôturer"
                loading={closeMutation.isPending}
                onConfirm={confirmClose}
                onCancel={() => setToClose(null)}
            >
                Le dossier de l’exercice et ses 7 rubriques passeront en lecture seule. Une réouverture restera possible, avec un motif
                enregistré dans le journal.
            </ConfirmDialog>

            <ReopenExerciseDialog
                exercise={toReopen}
                onClose={() => setToReopen(null)}
                onReopened={(exercise) => {
                    setToReopen(null);
                    toast({ tone: 'success', title: 'Exercice rouvert', message: `${exercise.annee} · ${exercise.client?.name ?? ''} : dossier de nouveau modifiable.` });
                }}
            />
        </div>
    );
}
