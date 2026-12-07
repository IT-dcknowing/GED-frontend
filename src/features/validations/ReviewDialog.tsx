import { CircleCheck, CircleX, Eye, PenLine, RefreshCw, Send, Stamp } from 'lucide-react';
import { useEffect, useState } from 'react';

import { apiErrorMessage } from '@/api/client';
import type { ExplorerDocument } from '@/api/explorer';
import { REJECT_REASON_MIN, type Decision } from '@/api/validations';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { DocumentViewer } from '@/features/explorer/DocumentViewer';
import { useAddVersion } from '@/features/explorer/useExplorer';
import { NewVersionDialog } from '@/features/explorer/VersionDialogs';
import { StatusBadge } from '@/features/validations/StatusBadge';
import { useDecisions, useValidationActions } from '@/features/validations/useValidations';
import { formatDate, formatDateTime } from '@/lib/format';

const REASON_COPY = {
    reject: {
        title: 'Rejeter le document',
        intro: 'le rejet arrête le circuit. Le déposant pourra déposer une nouvelle version, qui repartira de la première étape.',
        field: 'Motif du rejet',
        placeholder: 'Expliquez précisément la raison du rejet',
        confirm: 'Confirmer le rejet',
    },
    correction: {
        title: 'Demander une correction',
        intro: 'le document revient au déposant avec le statut « À corriger ». Une fois corrigé, il repart de la première étape du circuit.',
        field: 'Correction attendue',
        placeholder: 'Décrivez précisément ce qui doit être corrigé',
        confirm: 'Demander la correction',
    },
} as const;

/** Rejet ou demande de correction motivés (RG-10) : 10 caractères au moins. */
function ReasonDialog({
    kind,
    document,
    loading,
    error,
    onConfirm,
    onClose,
}: {
    kind: 'reject' | 'correction';
    document: ExplorerDocument | null;
    loading: boolean;
    error: string | null;
    onConfirm: (reason: string) => void;
    onClose: () => void;
}) {
    const [reason, setReason] = useState('');
    useEffect(() => setReason(''), [document]);
    const tooShort = reason.trim().length < REJECT_REASON_MIN;
    const copy = REASON_COPY[kind];
    const Icon = kind === 'reject' ? CircleX : PenLine;

    return (
        <Modal
            open={document !== null}
            onClose={onClose}
            icon={Icon}
            tone={kind === 'reject' ? 'danger' : 'gold'}
            title={copy.title}
            subtitle={document?.name}
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={loading}>
                        Annuler
                    </Button>
                    <Button
                        variant={kind === 'reject' ? 'danger' : 'primary'}
                        onClick={() => onConfirm(reason)}
                        loading={loading}
                        disabled={tooShort}
                        icon={<Icon aria-hidden="true" className="size-3.5" />}
                    >
                        {copy.confirm}
                    </Button>
                </>
            }
        >
            {error && <FormAlert tone="error">{error}</FormAlert>}
            <p className="mb-3 text-[13px] leading-relaxed text-ink-2">
                <strong>Motif obligatoire :</strong> {copy.intro}
            </p>
            <label className="block">
                <span className="mb-[5px] block text-xs font-semibold text-ink-2">
                    {copy.field} <b className="text-danger">*</b>
                </span>
                <textarea
                    value={reason}
                    maxLength={500}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder={`${copy.placeholder} (${REJECT_REASON_MIN} caractères au moins)`}
                    className="min-h-[90px] w-full rounded-[9px] border border-line bg-white px-3 py-2 text-[13.5px] placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none"
                />
            </label>
        </Modal>
    );
}

/** Progression du circuit : étapes passées, étape en cours, étapes à venir. */
function CircuitSteps({ document }: { document: ExplorerDocument }) {
    const v = document.validation;
    const steps = v?.steps ?? [];
    if (steps.length === 0) return null;
    const active = ['attente', 'verification'].includes(document.status);
    const position = v?.step ?? 1;

    return (
        <ol aria-label="Étapes du circuit" className="mb-4 flex flex-wrap items-center gap-1.5 text-[11.5px]">
            {steps.map((label, index) => {
                const n = index + 1;
                const done = document.status === 'valide' || (active && n < position);
                const current = active && n === position;

                return (
                    <li
                        key={`${n}-${label}`}
                        aria-current={current ? 'step' : undefined}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold ${current ? 'border-or bg-sable text-ebene' : done ? 'border-ok/30 bg-ok-bg text-ok' : 'border-line-soft bg-naturel text-ink-3'}`}
                    >
                        <span className="tabular-nums">{n}.</span> {label}
                        {current && v?.step_fallback && <span className="font-normal">(Direction)</span>}
                    </li>
                );
            })}
        </ol>
    );
}

/**
 * Examen du document (maquette : openReviewModal) : informations, historique des décisions,
 * actions selon les droits (prendre en charge, rejeter, approuver, soumettre, corriger).
 */
export function ReviewDialog({ document, onClose }: { document: ExplorerDocument | null; onClose: () => void }) {
    const toast = useToast();
    const actions = useValidationActions();
    const addVersion = useAddVersion();
    const [current, setCurrent] = useState<ExplorerDocument | null>(document);
    const [error, setError] = useState<string | null>(null);
    const [reasonKind, setReasonKind] = useState<'reject' | 'correction' | null>(null);
    const [reasonError, setReasonError] = useState<string | null>(null);
    const [correcting, setCorrecting] = useState(false);
    const [versionError, setVersionError] = useState<string | null>(null);
    const [viewing, setViewing] = useState(false);

    useEffect(() => {
        setCurrent(document);
        setError(null);
    }, [document]);

    if (!current) return null;

    const decisions = <Decisions documentId={current.id} />;
    const busy = actions.take.isPending || actions.approve.isPending || actions.submit.isPending;
    const askReason = (kind: 'reject' | 'correction') => {
        setReasonError(null);
        setReasonKind(kind);
    };
    const done = (result: { document: ExplorerDocument; message: string }, tone: 'success' | 'info' | 'error' = 'success') => {
        setCurrent(result.document);
        setError(null);
        toast({ tone, title: result.message, message: result.document.name });
    };
    const fail = (e: unknown) => setError(apiErrorMessage(e));

    const canValidate = Boolean(current.can.validate);
    const canCorrect = ['rejete', 'correction'].includes(current.status) && Boolean(current.validation?.own_deposit) && Boolean(current.can.add_version);
    const steps = current.validation?.steps ?? [];
    const multiStep = steps.length > 1;
    const rows: [string, string][] = [
        ['Déposant', [current.depositor, formatDateTime(current.deposited_at)].filter(Boolean).join(', ')],
        [current.space === 'cabinet' ? 'Espace' : 'Client', current.space === 'cabinet' ? 'Espace Cabinet' : current.client ? `${current.client.code} · ${current.client.name}` : ''],
        ...(current.client?.departments?.length ? ([['Département', current.client.departments.join(', ')]] as [string, string][]) : []),
        ['Type', current.type ? `${current.type.name} (${current.type.code})` : ''],
        ['Date du document', formatDate(current.document_date)],
        ['Version', `v${current.versions_count}`],
        ...(current.validation?.validator ? ([['Valideur', current.validation.validator]] as [string, string][]) : []),
        ...(multiStep && current.validation?.step && ['attente', 'verification'].includes(current.status)
            ? ([['Étape en cours', `${current.validation.step}/${steps.length} · ${current.validation.step_label ?? ''}`]] as [string, string][])
            : []),
    ];

    return (
        <>
            <Modal
                open={reasonKind === null && !correcting && !viewing}
                onClose={onClose}
                icon={Stamp}
                tone="gold"
                size="lg"
                title="Examen du document"
                subtitle={current.name}
                note={canValidate && current.validation?.own_deposit === false ? 'Chaque décision est historisée avec son auteur et sa date.' : undefined}
                footer={
                    <>
                        <Button variant="secondary" onClick={onClose}>
                            Fermer
                        </Button>
                        {current.can.submit && (
                            <Button onClick={() => actions.submit.mutate(current.id, { onSuccess: (r) => done(r), onError: fail })} loading={actions.submit.isPending} icon={<Send aria-hidden="true" className="size-3.5" />}>
                                {current.status === 'correction' ? 'Soumettre de nouveau' : 'Soumettre à validation'}
                            </Button>
                        )}
                        {canCorrect && (
                            <Button onClick={() => { setVersionError(null); setCorrecting(true); }} icon={<RefreshCw aria-hidden="true" className="size-3.5" />}>
                                Corriger et soumettre
                            </Button>
                        )}
                        {canValidate && current.status === 'attente' && (
                            <Button variant="dark" onClick={() => actions.take.mutate(current.id, { onSuccess: (r) => done(r, 'info'), onError: fail })} disabled={busy} loading={actions.take.isPending} icon={<Eye aria-hidden="true" className="size-3.5" />}>
                                Prendre en charge
                            </Button>
                        )}
                        {canValidate && (
                            <Button variant="danger" onClick={() => askReason('reject')} disabled={busy} icon={<CircleX aria-hidden="true" className="size-3.5" />}>
                                Rejeter
                            </Button>
                        )}
                        {canValidate && (
                            <Button variant="secondary" onClick={() => askReason('correction')} disabled={busy} icon={<PenLine aria-hidden="true" className="size-3.5" />}>
                                Demander une correction
                            </Button>
                        )}
                        {canValidate && (
                            <Button onClick={() => actions.approve.mutate(current.id, { onSuccess: (r) => done(r), onError: fail })} disabled={busy} loading={actions.approve.isPending} icon={<CircleCheck aria-hidden="true" className="size-3.5" />}>
                                {multiStep && (current.validation?.step ?? 1) < steps.length ? 'Approuver cette étape' : 'Approuver'}
                            </Button>
                        )}
                    </>
                }
            >
                {error && <FormAlert tone="error">{error}</FormAlert>}
                {current.status === 'rejete' && current.validation?.reject_reason && (
                    <FormAlert tone="error">
                        <strong>Rejeté, motif :</strong> {current.validation.reject_reason}
                    </FormAlert>
                )}
                {current.status === 'correction' && current.validation?.reject_reason && (
                    <FormAlert tone="info">
                        <strong>Correction demandée :</strong> {current.validation.reject_reason}
                    </FormAlert>
                )}
                {current.validation?.own_deposit && ['attente', 'verification'].includes(current.status) && (
                    <p className="mb-3 rounded-lg border border-line-soft bg-naturel px-3 py-2 text-[12.5px] text-ink-2">
                        Vous ne pouvez pas valider votre propre dépôt : un autre valideur de votre périmètre s'en charge.
                    </p>
                )}
                <div className="mb-4 flex flex-wrap items-center gap-2">
                    <StatusBadge document={current} />
                    <Button size="sm" variant="secondary" onClick={() => setViewing(true)} icon={<Eye aria-hidden="true" className="size-3.5" />}>
                        Voir le document
                    </Button>
                </div>
                <CircuitSteps document={current} />
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-[12.5px]">
                    {rows
                        .filter(([, value]) => value)
                        .map(([label, value]) => (
                            <div key={label} className="contents">
                                <dt className="text-ink-3">{label}</dt>
                                <dd className="font-medium break-words text-ink">{value}</dd>
                            </div>
                        ))}
                </dl>
                <h3 className="mt-5 mb-2 border-t border-line-soft pt-3 text-[10.5px] font-bold tracking-[1.2px] text-ink-3 uppercase">Historique des décisions</h3>
                {decisions}
            </Modal>

            <ReasonDialog
                kind={reasonKind ?? 'reject'}
                document={reasonKind !== null ? current : null}
                loading={actions.reject.isPending || actions.correction.isPending}
                error={reasonError}
                onClose={() => setReasonKind(null)}
                onConfirm={(reason) =>
                    (reasonKind === 'correction' ? actions.correction : actions.reject).mutate(
                        { id: current.id, reason },
                        {
                            onSuccess: (r) => {
                                setReasonKind(null);
                                done(r, reasonKind === 'correction' ? 'info' : 'error');
                            },
                            onError: (e) => setReasonError(apiErrorMessage(e)),
                        },
                    )
                }
            />

            <NewVersionDialog
                document={correcting ? current : null}
                loading={addVersion.isPending}
                error={versionError}
                onClose={() => setCorrecting(false)}
                onSubmit={(file, note) =>
                    addVersion.mutate(
                        { id: current.id, file, note },
                        {
                            onSuccess: (r) => {
                                setCorrecting(false);
                                done({ document: r.document, message: `${r.message} Document soumis à nouveau.` });
                            },
                            onError: (e) => setVersionError(apiErrorMessage(e)),
                        },
                    )
                }
            />

            {viewing && <DocumentViewer document={current} onClose={() => setViewing(false)} />}
        </>
    );
}

const DECISION_TONES: Partial<Record<Decision['action'], string>> = {
    rejet: 'border-danger/25 bg-danger-bg',
    validation: 'border-ok/25 bg-ok-bg',
    etape_validee: 'border-ok/20 bg-ok-bg/60',
    correction: 'border-contour/60 bg-sable',
};

function Decisions({ documentId }: { documentId: number }) {
    const { data, isLoading, isError } = useDecisions(documentId);

    if (isLoading) return <p className="text-[12.5px] text-ink-3">Chargement de l'historique</p>;
    if (isError) return <p className="text-[12.5px] text-danger">L'historique n'a pas pu être chargé.</p>;
    if (!data?.length) return <p className="text-[12.5px] text-ink-3">Aucune décision enregistrée pour l'instant.</p>;

    return (
        <ol aria-label="Historique des décisions" className="flex flex-col gap-2">
            {data.map((d) => (
                <li key={d.id} className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-[12.5px] ${DECISION_TONES[d.action] ?? 'border-line-soft bg-naturel'}`}>
                    <span className="shrink-0 font-bold text-ink">
                        {d.label}
                        {d.step_label && <span className="block text-[11px] font-medium text-ink-3">Étape {d.step} · {d.step_label}</span>}
                    </span>
                    <span className="min-w-0 flex-1 text-ink-2">
                        <b className="font-semibold text-ink">{d.user ?? (d.action === 'etape_passee' ? 'Automatique' : 'Compte supprimé')}</b>, {formatDateTime(d.created_at)} · v{d.version}
                        {d.reason && <span className="block">Motif : {d.reason}</span>}
                    </span>
                </li>
            ))}
        </ol>
    );
}
