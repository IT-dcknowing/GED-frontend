import type { Exercise, ExerciseStatus } from '@/api/exercises';

// Pastilles de statut de la maquette (.ex-chip, .ex-actif, .ex-clos, .ex-archive) ; jamais cliquables.
const STATUS_CHIP: Record<ExerciseStatus, string> = {
    actif: 'border-ok/30 bg-ok-bg text-ok',
    cloture: 'border-contour/60 bg-sable text-[#8a6d10]',
    archive: 'border-[#e0d6c4] bg-[#efeae0] text-[#6b5b3e]',
};

export function ExerciseStatusChip({ exercise, withYear = false }: { exercise: Exercise; withYear?: boolean }) {
    return (
        <span className={`inline-flex rounded-full border px-[9px] py-[3px] text-[11px] font-bold whitespace-nowrap ${STATUS_CHIP[exercise.statut]}`}>
            {withYear ? `${exercise.annee} · ${exercise.statut_label}` : exercise.statut_label}
        </span>
    );
}
