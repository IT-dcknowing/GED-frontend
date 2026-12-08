import { useQueryClient } from '@tanstack/react-query';
import type { LucideIcon } from 'lucide-react';
import { Briefcase, Camera, CircleCheck, CircleX, KeyRound, LogOut, Monitor, Phone, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';

import type { CurrentUser } from '@/api/auth';
import { apiErrorMessage } from '@/api/client';
import { FormAlert } from '@/components/form/FormAlert';
import { IconInput } from '@/components/form/IconInput';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FullPageStatus } from '@/components/ui/FullPageStatus';
import { notify } from '@/components/ui/Toast';
import { ChangePasswordForm } from '@/features/auth/ChangePasswordForm';
import { useCurrentUser } from '@/features/auth/useAuth';
import { useCloseSessions, useLogins, useRemovePhoto, useSessions, useUpdateProfile, useUploadPhoto } from '@/features/profile/useProfile';
import { formatDate, formatDateTime } from '@/lib/format';

const ACCEPTED = 'image/jpeg,image/png,image/webp';
const MAX_BYTES = 2 * 1024 * 1024;

/**
 * Mon profil (08/12/2026) : photo, informations du compte et sécurité (mot de passe, sessions
 * ouvertes, dernières connexions). Remplace la page « Modifier mon mot de passe ».
 */
export function ProfilePage() {
    const { data: user } = useCurrentUser();

    if (!user) return <FullPageStatus />;

    return (
        <div className="w-full">
            <div className="mb-[18px]">
                <h1 className="text-[21px] font-extrabold tracking-[-0.2px]">Mon profil</h1>
                <p className="mt-[3px] text-[13px] text-ink-2">
                    Votre photo, vos coordonnées et la sécurité de votre compte. Le nom, l'adresse e-mail et le rôle sont gérés par l'administrateur.
                </p>
            </div>

            <div className="grid gap-4">
                <IdentitySection user={user} />
                <InformationSection key={`${user.phone ?? ''}|${user.job_title ?? ''}`} user={user} />
                <SecuritySection />
            </div>
        </div>
    );
}

function Section({ id, icon: Icon, title, children, aside }: { id: string; icon: LucideIcon; title: string; children: ReactNode; aside?: ReactNode }) {
    return (
        <section
            aria-labelledby={id}
            className="rounded-xl border border-line-soft bg-white shadow-[0_1px_2px_rgba(26,26,26,0.05),0_2px_8px_-4px_rgba(26,26,26,0.08)]"
        >
            <div className="flex items-center gap-2 border-b border-line-soft px-4 py-3.5">
                <h2 id={id} className="flex flex-1 items-center gap-2 text-[14.5px] font-bold">
                    <Icon aria-hidden="true" className="size-4 text-or-brun" />
                    {title}
                </h2>
                {aside}
            </div>
            <div className="p-4">{children}</div>
        </section>
    );
}

/** Photo de profil et identité du compte (lecture seule). */
function IdentitySection({ user }: { user: CurrentUser }) {
    const input = useRef<HTMLInputElement>(null);
    const upload = useUploadPhoto();
    const remove = useRemovePhoto();
    const [error, setError] = useState<string | null>(null);

    const onFile = (file: File | undefined) => {
        if (!file) return;
        setError(null);

        // Contrôles immédiats ; le serveur vérifie de nouveau et réencode l'image.
        if (!ACCEPTED.split(',').includes(file.type)) {
            setError('Formats acceptés : JPG, PNG ou WebP.');
            return;
        }
        if (file.size > MAX_BYTES) {
            setError('La photo dépasse 2 Mo.');
            return;
        }

        upload.mutate(file, {
            onSuccess: (result) => notify({ tone: 'success', title: result.message }),
            onError: (e) => setError(apiErrorMessage(e)),
        });
    };

    const facts: Array<[string, string]> = [
        ['Adresse e-mail', user.email],
        ['Rôle', user.role?.label ?? 'Aucun rôle attribué'],
        ['Département', user.department?.name ?? '—'],
        ['Organisation', user.company?.name ?? 'Plateforme'],
        ['Compte créé le', formatDate(user.created_at) || '—'],
        ['Dernière connexion', formatDateTime(user.last_login_at) || '—'],
    ];

    return (
        <Section id="profil-identite" icon={UserRound} title="Photo et identité">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                <div className="flex flex-col items-center gap-2.5 sm:w-44">
                    <Avatar name={user.name} photoUrl={user.photo_url} size={96} className={upload.isPending ? 'opacity-60' : ''} />
                    <input
                        ref={input}
                        type="file"
                        accept={ACCEPTED}
                        className="sr-only"
                        aria-label="Choisir une photo de profil"
                        onChange={(e) => {
                            onFile(e.target.files?.[0]);
                            e.target.value = '';
                        }}
                    />
                    <div className="flex flex-wrap justify-center gap-1.5">
                        <Button size="sm" variant="secondary" loading={upload.isPending} icon={<Camera className="size-3.5" />} onClick={() => input.current?.click()}>
                            {user.photo_url ? 'Changer' : 'Ajouter une photo'}
                        </Button>
                        {user.photo_url && (
                            <Button
                                size="sm"
                                variant="ghost"
                                loading={remove.isPending}
                                icon={<Trash2 className="size-3.5" />}
                                onClick={() =>
                                    remove.mutate(undefined, {
                                        onSuccess: (result) => notify({ tone: 'success', title: result.message }),
                                        onError: (e) => setError(apiErrorMessage(e)),
                                    })
                                }
                            >
                                Retirer
                            </Button>
                        )}
                    </div>
                    <p className="text-center text-[11.5px] text-ink-3">JPG, PNG ou WebP, 2 Mo au plus. Recadrée en carré.</p>
                </div>

                <div className="min-w-0 flex-1">
                    <p className="text-[17px] font-bold text-ebene">{user.name}</p>
                    {user.job_title && <p className="text-[13px] text-or-brun">{user.job_title}</p>}
                    {error && (
                        <div className="mt-3">
                            <FormAlert tone="error">{error}</FormAlert>
                        </div>
                    )}
                    <dl className="mt-3 grid gap-x-6 gap-y-2.5 sm:grid-cols-2 xl:grid-cols-3">
                        {facts.map(([label, value]) => (
                            <div key={label} className="min-w-0">
                                <dt className="text-[11.5px] font-semibold tracking-[0.2px] text-ink-3">{label}</dt>
                                <dd className="truncate text-[13.5px] text-ink">{value}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </div>
        </Section>
    );
}

/** Coordonnées modifiables par le titulaire : téléphone et fonction. */
function InformationSection({ user }: { user: CurrentUser }) {
    const update = useUpdateProfile();
    const [phone, setPhone] = useState(user.phone ?? '');
    const [jobTitle, setJobTitle] = useState(user.job_title ?? '');
    const [errors, setErrors] = useState<{ phone?: string; job_title?: string; form?: string }>({});
    const dirty = phone.trim() !== (user.phone ?? '') || jobTitle.trim() !== (user.job_title ?? '');

    const onSubmit = (event: FormEvent) => {
        event.preventDefault();
        setErrors({});
        update.mutate(
            { phone: phone.trim() || null, job_title: jobTitle.trim() || null },
            {
                onSuccess: (result) => notify({ tone: 'success', title: result.message }),
                onError: (e) => {
                    const fields = (e as { response?: { status?: number; data?: { errors?: Record<string, string[]> } } }).response;
                    if (fields?.status === 422 && fields.data?.errors) {
                        setErrors({ phone: fields.data.errors.phone?.[0], job_title: fields.data.errors.job_title?.[0] });
                    } else {
                        setErrors({ form: apiErrorMessage(e) });
                    }
                },
            },
        );
    };

    return (
        <Section id="profil-informations" icon={Briefcase} title="Mes informations">
            <form onSubmit={onSubmit} noValidate>
                {errors.form && <FormAlert tone="error">{errors.form}</FormAlert>}
                <div className="grid gap-x-4 sm:grid-cols-2">
                    <IconInput
                        label="Téléphone"
                        icon={Phone}
                        type="tel"
                        autoComplete="tel"
                        maxLength={30}
                        placeholder="+225 07 00 00 00 00"
                        value={phone}
                        error={errors.phone}
                        onChange={(e) => setPhone(e.target.value)}
                    />
                    <IconInput
                        label="Fonction"
                        icon={Briefcase}
                        autoComplete="organization-title"
                        maxLength={120}
                        placeholder="Assistante comptable"
                        value={jobTitle}
                        error={errors.job_title}
                        onChange={(e) => setJobTitle(e.target.value)}
                    />
                </div>
                <div className="flex justify-end">
                    <Button type="submit" loading={update.isPending} disabled={!dirty}>
                        Enregistrer
                    </Button>
                </div>
            </form>
        </Section>
    );
}

/** Mot de passe, sessions ouvertes et dernières connexions. */
function SecuritySection() {
    const queryClient = useQueryClient();

    return (
        <Section id="profil-securite" icon={ShieldCheck} title="Sécurité">
            <div className="grid gap-6 lg:grid-cols-2">
                <div>
                    <h3 className="mb-2.5 flex items-center gap-2 text-[13px] font-bold text-ebene">
                        <KeyRound aria-hidden="true" className="size-3.5 text-or-brun" />
                        Mot de passe
                    </h3>
                    <p className="mb-3 text-[12.5px] text-ink-2">Après la modification, vos sessions ouvertes sur d'autres appareils sont fermées.</p>
                    <ChangePasswordForm
                        currentLabel="Mot de passe actuel"
                        submitLabel="Enregistrer le nouveau mot de passe"
                        onSuccess={() => {
                            notify({ tone: 'success', title: 'Mot de passe modifié', message: 'Vos autres sessions ont été fermées.' });
                            void queryClient.invalidateQueries({ queryKey: ['profile'] });
                        }}
                    />
                </div>
                <div className="grid content-start gap-6">
                    <SessionsList />
                    <LoginsList />
                </div>
            </div>
        </Section>
    );
}

function SessionsList() {
    const { data, isPending, isError } = useSessions();
    const close = useCloseSessions();
    const others = data?.data.filter((session) => !session.current).length ?? 0;

    const run = (key?: string) =>
        close.mutate(key, {
            onSuccess: (result) => notify({ tone: 'success', title: result.message }),
            onError: (e) => notify({ tone: 'error', title: 'Session non fermée', message: apiErrorMessage(e) }),
        });

    return (
        <div>
            <div className="mb-2.5 flex items-center gap-2">
                <h3 className="flex flex-1 items-center gap-2 text-[13px] font-bold text-ebene">
                    <Monitor aria-hidden="true" className="size-3.5 text-or-brun" />
                    Sessions ouvertes
                </h3>
                {others > 0 && (
                    <Button size="sm" variant="secondary" icon={<LogOut className="size-3.5" />} onClick={() => run()}>
                        Fermer les autres sessions
                    </Button>
                )}
            </div>
            {isPending ? (
                <p className="text-[12.5px] text-ink-3">Chargement…</p>
            ) : isError ? (
                <p className="text-[12.5px] text-danger">Les sessions n'ont pas pu être chargées.</p>
            ) : !data?.available ? (
                <p className="text-[12.5px] text-ink-3">La liste des sessions n'est pas disponible sur ce serveur.</p>
            ) : (
                <ul className="divide-y divide-line-soft rounded-[10px] border border-line-soft">
                    {data.data.map((session) => (
                        <li key={session.key} className="flex items-center gap-2.5 px-3 py-2.5">
                            <div className="min-w-0 flex-1">
                                <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                                    {session.device}
                                    {session.current && <Badge tone="green">Cette session</Badge>}
                                </p>
                                <p className="text-[11.5px] text-ink-3">
                                    {session.ip ?? 'Adresse inconnue'} · active le {formatDateTime(session.last_activity)}
                                </p>
                            </div>
                            {!session.current && (
                                <Button size="sm" variant="ghost" aria-label={`Fermer la session ${session.device}`} onClick={() => run(session.key)}>
                                    Fermer
                                </Button>
                            )}
                        </li>
                    ))}
                    {data.data.length === 0 && <li className="px-3 py-2.5 text-[12.5px] text-ink-3">Aucune session enregistrée.</li>}
                </ul>
            )}
        </div>
    );
}

function LoginsList() {
    const { data, isPending, isError } = useLogins();

    return (
        <div>
            <h3 className="mb-2.5 flex items-center gap-2 text-[13px] font-bold text-ebene">
                <ShieldCheck aria-hidden="true" className="size-3.5 text-or-brun" />
                Dernières connexions
            </h3>
            {isPending ? (
                <p className="text-[12.5px] text-ink-3">Chargement…</p>
            ) : isError ? (
                <p className="text-[12.5px] text-danger">L'historique n'a pas pu être chargé.</p>
            ) : data.length === 0 ? (
                <p className="text-[12.5px] text-ink-3">Aucune connexion enregistrée.</p>
            ) : (
                <ul className="grid gap-1.5">
                    {data.map((login) => (
                        <li key={login.id} className="flex items-center gap-2 text-[12.5px]">
                            {login.success ? (
                                <CircleCheck aria-label="Réussie" className="size-3.5 shrink-0 text-ok" />
                            ) : (
                                <CircleX aria-label="Échouée" className="size-3.5 shrink-0 text-danger" />
                            )}
                            <span className="text-ink">{formatDateTime(login.at)}</span>
                            <span className="truncate text-ink-3">
                                {login.device} · {login.ip ?? 'adresse inconnue'}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
            <p className="mt-2 text-[11.5px] text-ink-3">Une connexion que vous ne reconnaissez pas ? Changez votre mot de passe et prévenez l'administrateur.</p>
        </div>
    );
}
