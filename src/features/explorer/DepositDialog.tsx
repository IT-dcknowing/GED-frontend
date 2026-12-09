import { Plus, Share2, Stamp, Upload, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';

import { apiErrorMessage } from '@/api/client';
import { DEPOSIT_BATCH_SIZE, PartialDepositError, fetchValidators, folderLabel, formatSize, type DocumentTypeOption, type ExplorerClient, type Space } from '@/api/explorer';
import { FormAlert } from '@/components/form/FormAlert';
import { Select } from '@/components/form/SelectField';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { hasPermission, isEnterprise, useCurrentUser } from '@/features/auth/useAuth';
import { FileBadge } from '@/features/explorer/DocumentsTable';
import { QuickTypeDialog } from '@/features/explorer/QuickTypeDialog';
import { RecipientPicker } from '@/features/explorer/RecipientPicker';
import { ancestors, buildIndex, findTarget, flatten } from '@/features/explorer/tree';
import { useDeposit, useDepositRules, useDocumentTypes, useTree } from '@/features/explorer/useExplorer';
import { serverFieldErrors } from '@/lib/serverErrors';

/** Sélecteur des valideurs (09/12/2026) : comptes qui peuvent valider un document de ce dossier. */
const VALIDATOR_LABELS = {
    selected: 'Valideurs choisis',
    search: 'Rechercher un valideur',
    list: 'Valideurs possibles',
    placeholder: 'Rechercher par nom, département ou rôle',
    loading: 'Chargement des valideurs',
    empty: 'Aucun autre compte ne peut valider un document de ce dossier.',
    noMatch: 'Aucun valideur ne correspond.',
    max: (max: number) => `${max} valideurs au plus`,
};

export type DepositPreset = { space: Space; clientId: number | null; folderId: number | null; files: File[] };

const today = () => new Date().toISOString().slice(0, 10);
const inputClass =
    'h-[38px] w-full rounded-[9px] border border-line bg-white px-3 text-[13.5px] text-ink placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none';

/** Même règle que le serveur (décision X4), pour l'aperçu du nom. */
function slug(value: string, fallback: string): string {
    const s = value.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');

    return s ? s.slice(0, 80) : fallback;
}

function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: React.ReactNode }) {
    return (
        <label className="block">
            <span className="mb-[5px] block text-xs font-semibold text-ink-2">
                {label} {required && <b className="text-danger">*</b>}
            </span>
            {children}
            {hint && <span className="mt-1 block text-[11.5px] text-ink-3">{hint}</span>}
        </label>
    );
}

/**
 * Dépôt guidé (maquette : « Déposer un document ») : chaque dépôt précise le type de document, qui
 * détermine le dossier de rangement ; le fichier est renommé automatiquement.
 */
export function DepositDialog({
    preset,
    clients,
    cabinetAvailable,
    onClose,
    onDone,
}: {
    preset: DepositPreset | null;
    clients: ExplorerClient[];
    cabinetAvailable: boolean;
    onClose: () => void;
    onDone: (result: { space: Space; clientId: number | null; folderId: number; count: number; firstId: number | null }) => void;
}) {
    const types = useDocumentTypes();
    const rules = useDepositRules(preset !== null);
    const deposit = useDeposit();
    const fileInput = useRef<HTMLInputElement>(null);

    // Entreprise (02/12/2026) : dépôt dans l'espace interne uniquement, nommé avec le code de l'entreprise.
    const { data: me } = useCurrentUser();
    const enterprise = isEnterprise(me);
    const internalLabel = me?.company?.internal_space_label ?? 'Espace Cabinet';
    const [space, setSpace] = useState<Space>(enterprise ? 'cabinet' : 'client');
    const [clientId, setClientId] = useState<number | null>(null);
    const [typeId, setTypeId] = useState<number | null>(null);
    const [exercise, setExercise] = useState<number | null>(null);
    const [subId, setSubId] = useState<number | null>(null);
    const [cabFolderId, setCabFolderId] = useState<number | null>(null);
    const [files, setFiles] = useState<File[]>([]);
    const [date, setDate] = useState(today());
    const [tiers, setTiers] = useState('');
    const [label, setLabel] = useState('');
    const [amount, setAmount] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [over, setOver] = useState(false);
    const [prefilled, setPrefilled] = useState(false);
    // Type soumis à validation : transmis au circuit (par défaut) ou gardé en brouillon.
    const [submitNow, setSubmitNow] = useState(true);
    // Valideurs choisis (09/12/2026, facultatif) : sans choix, le circuit du type s'applique.
    const [validators, setValidators] = useState<number[]>([]);
    // Partage nominatif (série 2, point 6.1) : consultation seule, distinct de la validation.
    const [shareWith, setShareWith] = useState<number[]>([]);
    const canShare = hasPermission(me, 'documents.upload') || hasPermission(me, 'documents.edit');
    // Exemple du champ Tiers : le nom de l'organisation connectée (Paramètres › Identité).
    const orgName = me?.company?.short_name || me?.company?.name || '';
    // Bouton « + » du type de document : réservé aux comptes qui gèrent les types (Paramètres).
    const [newTypeOpen, setNewTypeOpen] = useState(false);
    const canCreateType = hasPermission(me, 'settings.documentary');

    const tree = useTree(space, space === 'client' ? clientId : null);
    const index = useMemo(() => buildIndex(tree.data?.folders ?? []), [tree.data]);
    const client = clients.find((c) => c.id === clientId);
    const spaceTypes = (types.data ?? []).filter((t) => t.space === space);
    const type = spaceTypes.find((t) => t.id === typeId);

    // Ouverture : on repart des valeurs du dossier courant.
    useEffect(() => {
        if (!preset) return;
        setSpace(enterprise ? 'cabinet' : preset.space);
        setClientId(preset.clientId);
        setFiles(preset.files);
        setLabel(preset.files.length === 1 ? preset.files[0]!.name.replace(/\.[^.]+$/, '') : '');
        setTypeId(null);
        setSubId(null);
        setCabFolderId(null);
        setExercise(clients.find((c) => c.id === preset.clientId)?.exercises[0] ?? null);
        setDate(today());
        setTiers('');
        setAmount('');
        setError(null);
        setPrefilled(false);
        setSubmitNow(true);
        setShareWith([]);
        setValidators([]);
    }, [preset, clients]);

    // Type, exercice et sous-dossier proposés à partir du dossier ouvert.
    useEffect(() => {
        if (!preset || prefilled || !types.data || !tree.data || preset.folderId === null) return;
        const chain = ancestors(index, preset.folderId);
        const year = chain.find((f) => f.model_key === 'ex');
        const keys = chain.map((f) => f.model_key).filter(Boolean) as string[];
        const normalized = keys.map((k) => k);
        let best: DocumentTypeOption | undefined;
        for (const t of spaceTypes) {
            if (t.target && normalized.includes(t.target) && (!best || (t.target.length > (best.target?.length ?? 0)))) best = t;
        }
        if (year) setExercise(Number(year.name.slice(3)));
        if (best) {
            setTypeId(best.id);
            const base = findTarget(index, best.target, year ? Number(year.name.slice(3)) : exercise);
            if (preset.space === 'cabinet') setCabFolderId(preset.folderId);
            else if (base && base.id !== preset.folderId) setSubId(preset.folderId);
        } else if (preset.space === 'cabinet') {
            setCabFolderId(preset.folderId);
        }
        setPrefilled(true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [preset, prefilled, types.data, tree.data]);

    const base = space === 'client' && type ? findTarget(index, type.target, exercise) : undefined;
    const subOptions = base ? flatten(index, base.id) : [];
    const cabOptions = space === 'cabinet' ? flatten(index).filter(({ folder }) => folder.accepts_documents) : [];
    const target = space === 'cabinet' ? (cabFolderId ? index.byId.get(cabFolderId) : undefined) : subId ? index.byId.get(subId) : base;
    const targetId = target?.id ?? null;
    // Autre dossier de destination : les valideurs possibles changent, le choix repart de zéro.
    useEffect(() => setValidators([]), [targetId]);
    const owner = space === 'cabinet' ? (enterprise ? (me?.company?.code ?? 'CAB') : 'CAB') : (client?.code ?? 'CLIENT');
    const nameFor = (file: File | null) => {
        const lib = files.length <= 1 && label.trim() ? label : file ? file.name.replace(/\.[^.]+$/, '') : 'document';
        const ext = file ? (file.name.match(/\.([^.]+)$/)?.[1] ?? 'pdf').toLowerCase() : 'pdf';

        return `${date}_${owner}_${type?.code ?? 'TYPE'}_${slug(tiers, 'Divers')}_${slug(lib, 'document')}.${ext}`;
    };

    const addFiles = (list: FileList | null) => {
        if (!list) return;
        const next = [...files, ...Array.from(list)];
        setFiles(next);
        if (next.length === 1 && !label) setLabel(next[0]!.name.replace(/\.[^.]+$/, ''));
    };

    const onDrop = (event: DragEvent) => {
        event.preventDefault();
        setOver(false);
        addFiles(event.dataTransfer.files);
    };

    const submit = () => {
        setError(null);
        if (files.length === 0) return setError('Ajoutez au moins un fichier.');
        if (space === 'client' && !clientId) return setError('Choisissez le client.');
        if (!type) return setError('Précisez le type de document.');
        if (space === 'cabinet' && !cabFolderId && !findTarget(index, type.target, null)) return setError('Choisissez le dossier de rangement.');
        if (space === 'client' && !base) return setError(type.target?.startsWith('ex/') ? 'Choisissez un exercice ouvert pour ce client.' : 'Rubrique introuvable pour ce client.');

        deposit.mutate(
            {
                space,
                client_id: space === 'client' ? clientId : null,
                document_type_id: type.id,
                exercise: type.target?.startsWith('ex/') ? exercise : null,
                folder_id: space === 'cabinet' ? (cabFolderId ?? findTarget(index, type.target, null)?.id ?? null) : subId,
                document_date: date,
                tiers,
                label: files.length === 1 ? label : '',
                amount: space === 'client' ? amount : '',
                files,
                submit: type.requires_validation ? submitNow : undefined,
                validators: type.requires_validation && validators.length ? validators : undefined,
                share_with: shareWith.length ? shareWith : undefined,
            },
            {
                onSuccess: ({ documents, folderId }) =>
                    onDone({ space, clientId: space === 'client' ? clientId : null, folderId, count: documents.length, firstId: documents.length === 1 ? documents[0]!.id : null }),
                onError: (e) => {
                    // Lots de 20 fichiers : ceux déjà enregistrés quittent la liste, pour ne pas être redéposés.
                    if (e instanceof PartialDepositError) {
                        const fields = serverFieldErrors(e.reason);
                        setFiles((list) => list.slice(e.deposited));
                        setError(
                            `${e.deposited} fichier(s) déposé(s). Le lot suivant a été refusé : ${fields ? Object.values(fields)[0]! : apiErrorMessage(e.reason)} Les fichiers restants sont toujours dans la liste.`,
                        );
                        return;
                    }
                    const fields = serverFieldErrors(e);
                    setError(fields ? Object.values(fields)[0]! : apiErrorMessage(e));
                },
            },
        );
    };

    const groups = [...new Set(spaceTypes.map((t) => t.group ?? 'Autres'))];

    // Rubrique proposée pour un nouveau type : celle du type choisi, sinon celle du dossier ouvert.
    const suggestionFolder = space === 'cabinet' ? (cabFolderId ?? preset?.folderId ?? null) : preset?.space === space ? (preset?.folderId ?? null) : null;
    const suggestedTarget =
        type?.target ??
        (suggestionFolder !== null
            ? (ancestors(index, suggestionFolder)
                  .map((f) => f.model_key)
                  .filter((k): k is string => Boolean(k))
                  .sort((a, b) => b.length - a.length)[0] ?? null)
            : null);

    const onTypeCreated = (created: DocumentTypeOption) => {
        setNewTypeOpen(false);
        setTypeId(created.id);
        setSubId(null);
        if (space === 'cabinet') setCabFolderId(findTarget(index, created.target, null)?.id ?? cabFolderId);
    };
    const pathLabel = target
        ? ancestors(index, target.id)
              .filter((f) => f.kind !== 'client')
              .map(folderLabel)
              .join(' › ')
        : null;

    return (
        <Modal
            open={preset !== null}
            onClose={onClose}
            icon={Upload}
            tone="gold"
            size="lg"
            title="Déposer un document"
            subtitle="Chaque dépôt précise le type de document et sa destination."
            note={error || !rules.data ? undefined : `Formats acceptés : ${rules.data.formats.map((f) => f.toUpperCase()).join(', ')} (${rules.data.max_mb} Mo au plus).`}
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={deposit.isPending}>
                        Annuler
                    </Button>
                    <Button onClick={submit} loading={deposit.isPending} icon={<Upload aria-hidden="true" className="size-4" />}>
                        Déposer
                    </Button>
                </>
            }
        >
            <div className="grid gap-3.5">
                {error && <FormAlert tone="error">{error}</FormAlert>}
                {deposit.progress !== null && <DepositProgress percent={deposit.progress} count={files.length} />}

                <div>
                    <span className="mb-[5px] block text-xs font-semibold text-ink-2">
                        Fichier(s) <b className="text-danger">*</b>
                    </span>
                    <div className="grid gap-1.5">
                        {files.map((file, i) => (
                            <div key={`${file.name}-${i}`} className="flex items-center gap-2 rounded-[8px] border border-line px-2 py-1.5 text-[12.5px]">
                                <FileBadge extension={(file.name.match(/\.([^.]+)$/)?.[1] ?? '').toLowerCase()} />
                                <span className="min-w-0 flex-1 truncate">{file.name}</span>
                                <span className="text-ink-3">{formatSize(file.size)}</span>
                                <button type="button" aria-label={`Retirer ${file.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))} className="text-ink-3 hover:text-danger">
                                    <X aria-hidden="true" className="size-4" />
                                </button>
                            </div>
                        ))}
                        <button
                            type="button"
                            onClick={() => fileInput.current?.click()}
                            onDragOver={(event) => {
                                event.preventDefault();
                                setOver(true);
                            }}
                            onDragLeave={() => setOver(false)}
                            onDrop={onDrop}
                            className={`rounded-[8px] border-[1.5px] border-dashed p-3 text-center text-[13px] ${over ? 'border-or bg-sable text-or-brun' : 'border-contour bg-naturel text-ink-2'}`}
                        >
                            <Upload aria-hidden="true" className="mr-1 inline size-3.5 align-[-2px]" />
                            {files.length ? 'Ajouter d\'autres fichiers' : <><b className="text-ink">Choisir des fichiers</b> ou les glisser ici</>}
                        </button>
                        <input ref={fileInput} type="file" multiple hidden onChange={(event) => { addFiles(event.target.files); event.target.value = ''; }} />
                    </div>
                    {files.length > DEPOSIT_BATCH_SIZE && (
                        <p className="mt-1.5 text-[11.5px] text-ink-3">
                            {files.length} fichiers : ils seront envoyés en {Math.ceil(files.length / DEPOSIT_BATCH_SIZE)} lots de {DEPOSIT_BATCH_SIZE} au plus.
                        </p>
                    )}
                </div>

                {cabinetAvailable && !enterprise && (
                    <fieldset>
                        <legend className="mb-[5px] text-xs font-semibold text-ink-2">
                            Destination <b className="text-danger">*</b>
                        </legend>
                        <div className="grid grid-cols-2 gap-2">
                            {(
                                [
                                    ['client', 'Dossier client', 'Pièce d\'un client du cabinet'],
                                    ['cabinet', 'Gestion interne', 'Document du cabinet lui-même'],
                                ] as const
                            ).map(([key, title, text]) => (
                                <button
                                    key={key}
                                    type="button"
                                    aria-pressed={space === key}
                                    onClick={() => {
                                        setSpace(key);
                                        setTypeId(null);
                                        setSubId(null);
                                        setCabFolderId(null);
                                    }}
                                    className={`rounded-[10px] border-[1.5px] px-3 py-2.5 text-left ${space === key ? 'border-or bg-sable' : 'border-line bg-white hover:border-contour'}`}
                                >
                                    <b className="block text-[13.5px] text-ebene">{title}</b>
                                    <small className="text-xs text-ink-3">{text}</small>
                                </button>
                            ))}
                        </div>
                    </fieldset>
                )}

                {space === 'client' && (
                    <Field label="Client" required>
                        <Select
                            value={clientId ?? ''}
                            onChange={(event) => {
                                const id = Number(event.target.value) || null;
                                setClientId(id);
                                setSubId(null);
                                setExercise(clients.find((c) => c.id === id)?.exercises[0] ?? null);
                            }}
                        >
                            <option value="">Choisir le client</option>
                            {clients.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name} · {c.code}
                                </option>
                            ))}
                        </Select>
                    </Field>
                )}

                <Field label="Type de document" required hint={space === 'client' ? 'Le type détermine le dossier de rangement chez le client.' : undefined}>
                    <div className="flex gap-2">
                    <Select
                        className="min-w-0 flex-1"
                        value={typeId ?? ''}
                        onChange={(event) => {
                            const id = Number(event.target.value) || null;
                            setTypeId(id);
                            setSubId(null);
                            const t = spaceTypes.find((x) => x.id === id);
                            if (space === 'cabinet' && t) setCabFolderId(findTarget(index, t.target, null)?.id ?? null);
                        }}
                    >
                        <option value="">{types.isPending ? 'Chargement des types de documents…' : 'Choisir le type de document'}</option>
                        {groups.map((group) => (
                            <optgroup key={group} label={group}>
                                {spaceTypes
                                    .filter((t) => (t.group ?? 'Autres') === group)
                                    .map((t) => (
                                        <option key={t.id} value={t.id}>
                                            {t.name}
                                        </option>
                                    ))}
                            </optgroup>
                        ))}
                    </Select>
                    {canCreateType && (
                        <button
                            type="button"
                            title="Ajouter un type de document"
                            aria-label="Ajouter un type de document"
                            onClick={(event) => {
                                event.preventDefault();
                                setNewTypeOpen(true);
                            }}
                            className="inline-flex size-[38px] shrink-0 items-center justify-center rounded-[9px] border border-line bg-white text-or-brun hover:border-or hover:bg-sable"
                        >
                            <Plus aria-hidden="true" className="size-4" />
                        </button>
                    )}
                    </div>
                </Field>
                {types.isError && (
                    <div className="-mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-danger" role="alert">
                        La liste des types de documents n'a pas pu être chargée : {apiErrorMessage(types.error)}
                        <button type="button" onClick={() => void types.refetch()} className="font-semibold text-or-brun underline">
                            Réessayer
                        </button>
                    </div>
                )}
                {types.data && spaceTypes.length === 0 && (
                    <p className="-mt-1.5 text-[12px] text-ink-3" role="status">
                        {canCreateType
                            ? "Aucun type de document n'est disponible pour cet espace : ajoutez-en un avec le bouton « + »."
                            : "Aucun type de document n'est disponible pour cet espace : demandez au responsable GED d'en créer un dans Paramètres."}
                    </p>
                )}

                {space === 'client' && client && type?.target?.startsWith('ex/') && (
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="Exercice">
                            <Select value={exercise ?? ''} onChange={(event) => { setExercise(Number(event.target.value) || null); setSubId(null); }}>
                                {client.exercises.length === 0 && <option value="">Aucun exercice ouvert</option>}
                                {client.exercises.map((y) => (
                                    <option key={y} value={y}>
                                        Exercice {y}
                                    </option>
                                ))}
                            </Select>
                        </Field>
                        {subOptions.length > 0 && base && (
                            <Field label="Sous-dossier">
                                <Select value={subId ?? ''} onChange={(event) => setSubId(Number(event.target.value) || null)}>
                                    <option value="">Directement dans « {base.name} »</option>
                                    {subOptions.map(({ folder, depth }) => (
                                        <option key={folder.id} value={folder.id}>
                                            {'  '.repeat(depth)}
                                            {folder.name}
                                        </option>
                                    ))}
                                </Select>
                            </Field>
                        )}
                    </div>
                )}

                {space === 'client' && type && !type.target?.startsWith('ex/') && subOptions.length > 0 && base && (
                    <Field label="Sous-dossier">
                        <Select value={subId ?? ''} onChange={(event) => setSubId(Number(event.target.value) || null)}>
                            <option value="">Directement dans « {base.name} »</option>
                            {subOptions.map(({ folder, depth }) => (
                                <option key={folder.id} value={folder.id}>
                                    {'  '.repeat(depth)}
                                    {folder.name}
                                </option>
                            ))}
                        </Select>
                    </Field>
                )}

                {space === 'cabinet' && (
                    <Field label="Dossier de rangement" required hint="Proposé à partir du type ; vous pouvez choisir un autre dossier ou un sous-dossier.">
                        <Select value={cabFolderId ?? ''} onChange={(event) => setCabFolderId(Number(event.target.value) || null)}>
                            <option value="">Choisir le dossier</option>
                            {cabOptions.map(({ folder, depth }) => (
                                <option key={folder.id} value={folder.id}>
                                    {'  '.repeat(depth)}
                                    {folderLabel(folder)}
                                </option>
                            ))}
                        </Select>
                    </Field>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Date du document">
                        <input type="date" className={inputClass} value={date} onChange={(event) => setDate(event.target.value || today())} />
                    </Field>
                    <Field label="Tiers (fournisseur, banque…)">
                        <input className={inputClass} value={tiers} maxLength={120} placeholder={orgName ? `ex. ${orgName}` : 'Nom du tiers'} onChange={(event) => setTiers(event.target.value)} />
                    </Field>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                    {files.length <= 1 && (
                        <Field label="Libellé">
                            <input className={inputClass} value={label} maxLength={160} placeholder="ex. Abonnement fibre mars" onChange={(event) => setLabel(event.target.value)} />
                        </Field>
                    )}
                    {space === 'client' && (
                        <Field label="Montant TTC (FCFA)">
                            <input className={inputClass} inputMode="numeric" value={amount} placeholder="facultatif" onChange={(event) => setAmount(event.target.value)} />
                        </Field>
                    )}
                </div>

                {type && (
                    <section aria-label="Transmission pour validation" className="rounded-[10px] border border-line-soft px-3 py-2.5">
                        <h3 className="mb-1 flex items-center gap-1.5 text-xs font-bold text-ink">
                            <Stamp aria-hidden="true" className="size-3.5 text-or-brun" /> Transmission pour validation
                        </h3>
                        {type.requires_validation ? (
                            <>
                                <p className="text-[12.5px] text-ink-2">
                                    Ce type suit le circuit <b className="font-semibold text-ink">« {type.circuit?.name ?? 'Validation standard'} »</b>
                                    {type.circuit?.steps.length ? ` : ${type.circuit.steps.map((label, i) => `${i + 1}. ${label}`).join(' → ')}` : ''}. Le document est
                                    transmis automatiquement aux valideurs de la première étape ; personne ne valide son propre dépôt.
                                </p>
                                {target && (
                                    <div className="mt-2.5">
                                        <p className="mb-1.5 text-[12.5px] font-semibold text-ink">
                                            Valideurs <span className="font-normal text-ink-3">(facultatif)</span>
                                        </p>
                                        <RecipientPicker
                                            key={target.id}
                                            value={validators}
                                            onChange={setValidators}
                                            enabled={preset !== null}
                                            source={{ key: ['documents', 'validators', target.id], load: () => fetchValidators(target.id) }}
                                            labels={VALIDATOR_LABELS}
                                        />
                                        <p className="mt-1.5 text-[12px] text-ink-3">
                                            {validators.length === 0
                                                ? 'Sans choix, le document part aux valideurs prévus par le circuit.'
                                                : validators.length === 1
                                                  ? 'Seule la personne choisie recevra et validera ce document à la première étape.'
                                                  : 'Les personnes choisies sont prévenues ; la validation de l’une d’elles suffit pour la première étape.'}
                                        </p>
                                    </div>
                                )}
                                <label className="mt-2 flex items-center gap-2 text-[13px] text-ink">
                                    <input type="checkbox" className="accent-or" checked={!submitNow} onChange={(event) => setSubmitNow(!event.target.checked)} />
                                    Garder en brouillon (transmettre plus tard)
                                </label>
                            </>
                        ) : (
                            <p className="text-[12.5px] text-ink-2">Aucune validation pour ce type : le document est classé directement.</p>
                        )}
                    </section>
                )}

                {canShare && (
                    <section aria-label="Partage avec des collaborateurs" className="rounded-[10px] border border-line-soft px-3 py-2.5">
                        <h3 className="mb-1 flex items-center gap-1.5 text-xs font-bold text-ink">
                            <Share2 aria-hidden="true" className="size-3.5 text-or-brun" /> Partager avec des collaborateurs <span className="font-normal text-ink-3">(facultatif)</span>
                        </h3>
                        <p className="mb-2 text-[12px] text-ink-3">
                            Consultation seule, pour les collaborateurs choisis. Le partage ne transmet pas le document pour validation et ne donne aucun droit de modification.
                        </p>
                        <RecipientPicker value={shareWith} onChange={setShareWith} enabled={preset !== null} />
                    </section>
                )}

                <div className="grid gap-[5px] rounded-[10px] bg-naturel px-3 py-2.5 text-[12.5px]">
                    <span className="text-[11px] font-semibold tracking-[0.4px] text-ink-3 uppercase">Sera rangé dans</span>
                    {pathLabel ? (
                        <span className="font-semibold text-ebene">
                            {space === 'cabinet' ? internalLabel : client?.name} › {pathLabel}
                        </span>
                    ) : (
                        <span className="text-ink-3">Complétez le type et la destination.</span>
                    )}
                    <span className="text-[11px] font-semibold tracking-[0.4px] text-ink-3 uppercase">Nom{files.length > 1 ? 's' : ''} après renommage</span>
                    <span className="grid gap-0.5">
                        {(files.length ? files : [null]).slice(0, 3).map((file, i) => (
                            <code key={i} className="font-mono text-[11.5px] break-all">
                                {nameFor(file)}
                            </code>
                        ))}
                        {files.length > 3 && <span className="text-ink-3">+ {files.length - 3} autre(s)</span>}
                    </span>
                </div>
            </div>
            {canCreateType && (
                <QuickTypeDialog
                    open={newTypeOpen}
                    space={space}
                    suggestedTarget={suggestedTarget}
                    suggestedCategory={type?.group ?? null}
                    onClose={() => setNewTypeOpen(false)}
                    onCreated={onTypeCreated}
                />
            )}
        </Modal>
    );
}


/** Progression du dépôt (08/12/2026) : envoi des fichiers, puis enregistrement par le serveur. */
function DepositProgress({ percent, count }: { percent: number; count: number }) {
    const saving = percent >= 100;

    return (
        <div className="rounded-[10px] border border-contour/60 bg-sable px-3 py-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[12.5px] font-semibold text-ink">
                <span>{saving ? `Enregistrement ${count > 1 ? 'des documents' : 'du document'}…` : `Envoi ${count > 1 ? `de ${count} fichiers` : 'du fichier'}…`}</span>
                <span className="text-or-brun tabular-nums">{saving ? '' : `${percent} %`}</span>
            </div>
            <div
                role="progressbar"
                aria-label="Progression du dépôt"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                className="h-1.5 overflow-hidden rounded-full bg-white"
            >
                <div className={`h-full rounded-full bg-or transition-[width] duration-200 ${saving ? 'animate-pulse' : ''}`} style={{ width: `${percent}%` }} />
            </div>
        </div>
    );
}
