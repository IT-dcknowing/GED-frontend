import { Lock, LockOpen } from 'lucide-react';

import type { Exercise } from '@/api/exercises';
import { ExerciseStatusChip } from '@/features/exercises/ExerciseStatusChip';
import { formatDate } from '@/lib/format';

type ExercisesTableProps = {
    exercises: Exercise[];
    onClose: (exercise: Exercise) => void;
    onReopen: (exercise: Exercise) => void;
};

const headerClass =
    'sticky top-0 border-b border-line bg-linear-to-b from-[#fffefa] to-naturel px-3 py-2.5 text-left text-[10.5px] font-bold tracking-[1.2px] whitespace-nowrap text-ink-3 uppercase';
const iconButton =
    'inline-flex size-[30px] items-center justify-center rounded-lg border border-transparent text-ink-2 hover:border-line hover:bg-sable hover:text-or-brun';

function closingCell(exercise: Exercise): { main: string; detail: string | null } {
    if (exercise.statut === 'actif') {
        return {
            main: `Ouvert le ${formatDate(exercise.opened_on)}`,
            detail: exercise.reopened_at ? `Rouvert le ${formatDate(exercise.reopened_at)}` : null,
        };
    }

    return { main: `Clôturé le ${formatDate(exercise.date_cloture)}`, detail: exercise.cloture_par ? `par ${exercise.cloture_par.name}` : null };
}

/** Tableau des exercices (maquette : vExercises, lot 2.3). */
export function ExercisesTable({ exercises, onClose, onReopen }: ExercisesTableProps) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[13px]">
                <thead>
                    <tr>
                        <th scope="col" className={headerClass}>
                            Code
                        </th>
                        <th scope="col" className={headerClass}>
                            Client
                        </th>
                        <th scope="col" className={headerClass}>
                            Exercice
                        </th>
                        <th scope="col" className={headerClass}>
                            Statut
                        </th>
                        <th scope="col" className={`${headerClass} text-right`}>
                            Documents
                        </th>
                        <th scope="col" className={`${headerClass} text-right`}>
                            Clôture
                        </th>
                        <th scope="col" className={headerClass}>
                            Archivage
                        </th>
                        <th scope="col" className={`${headerClass} text-right`}>
                            Actions
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {exercises.map((exercise) => {
                        const closing = closingCell(exercise);
                        const label = `l’exercice ${exercise.annee} de ${exercise.client?.name ?? 'ce client'}`;

                        return (
                            <tr key={exercise.id} className="border-b border-line-soft last:border-b-0 hover:bg-sable/45">
                                <td className="px-3 py-2.5 align-top whitespace-nowrap">
                                    <span className="inline-flex rounded-md bg-ebene px-2 py-[3px] font-mono text-[11px] font-semibold tracking-[0.3px] whitespace-nowrap text-or-clair">
                                        {exercise.client?.code}
                                    </span>
                                </td>
                                <td className="px-3 py-2.5 align-top text-[13.5px] font-semibold text-ebene">{exercise.client?.name}</td>
                                <td className="px-3 py-2.5 align-top font-display text-[13.5px] font-bold">{exercise.annee}</td>
                                <td className="px-3 py-2.5 align-top">
                                    <ExerciseStatusChip exercise={exercise} />
                                </td>
                                <td
                                    className="px-3 py-2.5 text-right align-top text-[12.5px] text-ink-2 tabular-nums"
                                    title={exercise.documents_count === null ? 'Disponible avec le module Documents' : undefined}
                                >
                                    {exercise.documents_count ?? '—'}
                                </td>
                                <td className="px-3 py-2.5 text-right align-top text-[12px] whitespace-nowrap text-ink-2">
                                    {closing.main}
                                    {closing.detail && (
                                        <span
                                            className="mt-0.5 block text-[11.5px] text-ink-3"
                                            title={exercise.statut === 'actif' ? (exercise.reopen_reason ?? undefined) : undefined}
                                        >
                                            {closing.detail}
                                        </span>
                                    )}
                                </td>
                                <td className="px-3 py-2.5 align-top text-[12.5px] text-ink-2">
                                    {exercise.archive ? (
                                        <>
                                            {exercise.archive.state === 'archive' ? 'Archivé' : 'Proposé'} le {formatDate(exercise.archive.at)}
                                            {exercise.archive.by && <span className="mt-0.5 block text-[11.5px] text-ink-3">par {exercise.archive.by}</span>}
                                        </>
                                    ) : (
                                        '—'
                                    )}
                                </td>
                                <td className="px-3 py-2.5 text-right align-top whitespace-nowrap">
                                    <span className="inline-flex items-center gap-0.5">
                                        {exercise.can?.close && (
                                            <button
                                                type="button"
                                                onClick={() => onClose(exercise)}
                                                aria-label={`Clôturer ${label}`}
                                                title="Clôturer l’exercice"
                                                className={iconButton}
                                            >
                                                <Lock aria-hidden="true" className="size-[15px]" />
                                            </button>
                                        )}
                                        {exercise.can?.reopen && (
                                            <button
                                                type="button"
                                                onClick={() => onReopen(exercise)}
                                                aria-label={`Rouvrir ${label}`}
                                                title="Rouvrir l’exercice"
                                                className={iconButton}
                                            >
                                                <LockOpen aria-hidden="true" className="size-[15px]" />
                                            </button>
                                        )}
                                    </span>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
