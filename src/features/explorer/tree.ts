import type { ExplorerFolder } from '@/api/explorer';

/** Index d'une arborescence reçue à plat : enfants, ancêtres, totaux de documents. */
export type TreeIndex = {
    byId: Map<number, ExplorerFolder>;
    children: Map<number | null, ExplorerFolder[]>;
    total: Map<number, number>;
};

export function buildIndex(folders: ExplorerFolder[]): TreeIndex {
    const byId = new Map(folders.map((f) => [f.id, f]));
    const children = new Map<number | null, ExplorerFolder[]>();

    for (const folder of folders) {
        const key = folder.parent_id !== null && byId.has(folder.parent_id) ? folder.parent_id : null;
        children.set(key, [...(children.get(key) ?? []), folder]);
    }

    const total = new Map<number, number>();
    const sum = (folder: ExplorerFolder): number => {
        const value = folder.documents_count + (children.get(folder.id) ?? []).reduce((n, child) => n + sum(child), 0);
        total.set(folder.id, value);

        return value;
    };
    (children.get(null) ?? []).forEach(sum);

    return { byId, children, total };
}

export function ancestors(index: TreeIndex, id: number | null): ExplorerFolder[] {
    const out: ExplorerFolder[] = [];
    let current = id !== null ? index.byId.get(id) : undefined;

    while (current) {
        out.unshift(current);
        current = current.parent_id !== null ? index.byId.get(current.parent_id) : undefined;
    }

    return out;
}

/** Liste à plat dans l'ordre d'affichage, avec le niveau d'indentation. */
export function flatten(index: TreeIndex, from: number | null = null, depth = 0): { folder: ExplorerFolder; depth: number }[] {
    return (index.children.get(from) ?? []).flatMap((folder) => [{ folder, depth }, ...flatten(index, folder.id, depth + 1)]);
}

export function height(index: TreeIndex, id: number): number {
    const kids = index.children.get(id) ?? [];

    return kids.length === 0 ? 0 : 1 + Math.max(...kids.map((k) => height(index, k.id)));
}

/** Dossier de rangement d'un type : la rubrique du modèle, dans l'exercice choisi si besoin. */
export function findTarget(index: TreeIndex, target: string | null, exercise: number | null): ExplorerFolder | undefined {
    if (!target) return undefined;
    const all = [...index.byId.values()];

    if (target.startsWith('ex/')) {
        const year = all.find((f) => f.model_key === 'ex' && f.name === `EX_${exercise}`);
        if (!year) return undefined;

        return all.find((f) => f.model_key === target && ancestors(index, f.id).some((a) => a.id === year.id));
    }

    return all.find((f) => f.model_key === target);
}
