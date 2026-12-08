import { Download, Eye } from 'lucide-react';

import { downloadUrl, formatAmount, type ExplorerDocument } from '@/api/explorer';
import { formatDate } from '@/lib/format';

const EXT_TONE: Record<string, string> = {
    pdf: 'bg-danger-bg text-danger',
    jpg: 'bg-sable text-or-brun',
    jpeg: 'bg-sable text-or-brun',
    png: 'bg-sable text-or-brun',
    tif: 'bg-sable text-or-brun',
    tiff: 'bg-sable text-or-brun',
    xls: 'bg-ok-bg text-ok',
    xlsx: 'bg-ok-bg text-ok',
    ods: 'bg-ok-bg text-ok',
    csv: 'bg-ok-bg text-ok',
};

export function FileBadge({ extension, size = 'sm' }: { extension: string; size?: 'sm' | 'lg' }) {
    const box = size === 'lg' ? 'h-[46px] w-[38px] rounded-[6px] text-[10.5px]' : 'h-[30px] w-[26px] rounded-[4px] text-[8px]';

    return (
        <span
            aria-hidden="true"
            className={`flex shrink-0 items-center justify-center font-bold uppercase ${box} ${EXT_TONE[extension] ?? 'bg-[#f1ede2] text-[#5f5949]'}`}
        >
            {extension.slice(0, 4)}
        </span>
    );
}

const th = 'border-b border-line bg-linear-to-b from-[#fffefa] to-naturel px-3 py-2.5 text-left text-[10.5px] font-bold tracking-[1.2px] whitespace-nowrap text-ink-3 uppercase';

/** Tableau des documents (maquette : table) : nom renommé, période, tiers, montant, déposant, date. */
export function DocumentsTable({
    documents,
    selectedId,
    folderLabels,
    onSelect,
    onView,
    compact = false,
    checked,
    onCheck,
    cut,
}: {
    documents: ExplorerDocument[];
    selectedId: number | null;
    folderLabels?: Map<number, string>;
    onSelect: (doc: ExplorerDocument) => void;
    onView: (doc: ExplorerDocument) => void;
    /** Fiche ouverte à côté : seuls le nom et les actions restent affichés. */
    compact?: boolean;
    /** Sélection multiple (étape 2, B1) : documents cochés et changement de sélection. */
    checked?: Set<number>;
    onCheck?: (ids: number[], on: boolean) => void;
    /** Documents coupés (Ctrl+X), affichés en grisé. */
    cut?: Set<number>;
}) {
    const selectable = checked !== undefined && onCheck !== undefined;
    const allChecked = selectable && documents.length > 0 && documents.every((d) => checked.has(d.id));
    const someChecked = selectable && documents.some((d) => checked.has(d.id));
    // Classes écrites en entier : Tailwind ne génère que les classes présentes telles quelles dans le code.
    const COLUMNS: Record<string, string> = { md: 'hidden md:table-cell', lg: 'hidden lg:table-cell', xl: 'hidden xl:table-cell' };
    const col = (breakpoint: 'md' | 'lg' | 'xl') => (compact ? 'hidden' : COLUMNS[breakpoint]!);
    return (
        // « relative » : le libellé masqué (sr-only, en position absolue) reste dans le cadre défilant
        // au lieu d'élargir toute la page quand le tableau est plus large que sa colonne.
        <div className="relative overflow-x-auto rounded-xl border border-line-soft bg-white">
            <table className="w-full border-collapse text-[13px]">
                <thead>
                    <tr>
                        {selectable && (
                            <th scope="col" className={`${th} w-[36px] pr-0`}>
                                <input
                                    type="checkbox"
                                    aria-label="Sélectionner tous les documents affichés"
                                    checked={allChecked}
                                    ref={(el) => {
                                        if (el) el.indeterminate = someChecked && !allChecked;
                                    }}
                                    onChange={(event) => onCheck(documents.map((d) => d.id), event.target.checked)}
                                    className="size-[15px] cursor-pointer accent-or"
                                />
                            </th>
                        )}
                        <th scope="col" className={th}>Nom</th>
                        {folderLabels && <th scope="col" className={`${th} ${col('lg')}`}>Dossier</th>}
                        <th scope="col" className={`${th} ${col('md')}`}>Date</th>
                        <th scope="col" className={`${th} ${col('md')}`}>Tiers</th>
                        <th scope="col" className={`${th} ${col('xl')}`}>Montant</th>
                        <th scope="col" className={`${th} ${col('xl')}`}>Déposé par</th>
                        <th scope="col" className={th}><span className="sr-only">Actions</span></th>
                    </tr>
                </thead>
                <tbody>
                    {documents.map((doc) => (
                        <tr
                            key={doc.id}
                            aria-selected={doc.id === selectedId}
                            onClick={() => onSelect(doc)}
                            onDoubleClick={() => onView(doc)}
                            className={`cursor-pointer border-b border-line-soft last:border-b-0 ${doc.id === selectedId || checked?.has(doc.id) ? 'bg-sable' : 'hover:bg-sable/40'} ${cut?.has(doc.id) ? 'opacity-50' : ''}`}
                        >
                            {selectable && (
                                <td className="w-[36px] py-2 pr-0 pl-3" onClick={(event) => event.stopPropagation()}>
                                    <input
                                        type="checkbox"
                                        aria-label={`Sélectionner ${doc.name}`}
                                        checked={checked.has(doc.id)}
                                        onChange={(event) => onCheck([doc.id], event.target.checked)}
                                        className="size-[15px] cursor-pointer accent-or"
                                    />
                                </td>
                            )}
                            <td className="max-w-[360px] px-3 py-2">
                                <span className="flex min-w-0 items-center gap-2">
                                    <FileBadge extension={doc.file?.extension ?? 'pdf'} />
                                    <button type="button" className="min-w-0 truncate text-left font-mono text-[12px] text-ebene" title={doc.name} onClick={() => onSelect(doc)}>
                                        {doc.name}
                                    </button>
                                </span>
                            </td>
                            {folderLabels && <td className={`px-3 py-2 text-ink-3 ${col('lg')}`}>{folderLabels.get(doc.folder_id) ?? ''}</td>}
                            <td className={`px-3 py-2 whitespace-nowrap ${col('md')}`}>{formatDate(doc.document_date)}</td>
                            <td className={`px-3 py-2 ${col('md')}`}>{doc.tiers ?? ''}</td>
                            <td className={`px-3 py-2 whitespace-nowrap tabular-nums ${col('xl')}`}>{formatAmount(doc.amount)}</td>
                            <td className={`px-3 py-2 text-ink-3 ${col('xl')}`}>{doc.depositor ?? ''}</td>
                            <td className="px-2 py-1 text-right whitespace-nowrap" onClick={(event) => event.stopPropagation()}>
                                <button
                                    type="button"
                                    aria-label={`Voir ${doc.name}`}
                                    title="Voir"
                                    onClick={() => onView(doc)}
                                    className="inline-flex size-[30px] items-center justify-center rounded-[7px] text-ink-3 hover:bg-white hover:text-or-brun hover:shadow-[0_0_0_1px_var(--color-line)]"
                                >
                                    <Eye aria-hidden="true" className="size-4" />
                                </button>
                                {doc.can.download && (
                                    <a
                                        href={downloadUrl(doc.id)}
                                        aria-label={`Télécharger ${doc.name}`}
                                        title="Télécharger"
                                        className="inline-flex size-[30px] items-center justify-center rounded-[7px] text-ink-3 hover:bg-white hover:text-or-brun hover:shadow-[0_0_0_1px_var(--color-line)]"
                                    >
                                        <Download aria-hidden="true" className="size-4" />
                                    </a>
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
