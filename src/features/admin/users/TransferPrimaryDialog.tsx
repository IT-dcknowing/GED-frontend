import { ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';

import type { AdminUser } from '@/api/admin';
import { FormAlert } from '@/components/form/FormAlert';
import { PasswordInput } from '@/components/form/PasswordInput';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { useTransferPrimary } from '@/features/admin/users/useUsersAdmin';
import { applyServerErrors } from '@/lib/serverErrors';

type TransferPrimaryDialogProps = {
    /** null : fenêtre fermée. Compte qui recevra le statut. */
    target: AdminUser | null;
    onClose: () => void;
};

/** Transmission du statut de compte principal (étape B, décision M4). */
export function TransferPrimaryDialog({ target, onClose }: TransferPrimaryDialogProps) {
    const toast = useToast();
    const mutation = useTransferPrimary();
    const [password, setPassword] = useState('');
    const [fieldError, setFieldError] = useState<string | undefined>();
    const [serverError, setServerError] = useState<string | null>(null);

    useEffect(() => {
        if (!target) return;
        setPassword('');
        setFieldError(undefined);
        setServerError(null);
    }, [target]);

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        if (!target) return;
        if (password === '') {
            setFieldError('Saisissez votre mot de passe pour confirmer.');
            return;
        }
        setFieldError(undefined);
        setServerError(null);
        mutation.mutate(
            { id: target.id, currentPassword: password },
            {
                onSuccess: (user) => {
                    toast({ tone: 'success', title: 'Statut transmis', message: `${user.name} est désormais le compte principal.` });
                    onClose();
                },
                onError: (error) =>
                    setServerError(
                        applyServerErrors(
                            error,
                            (field, value) => {
                                if (field === 'current_password') setFieldError(value.message);
                            },
                            ['current_password'] as const,
                        ),
                    ),
            },
        );
    };

    return (
        <Modal
            open={target !== null}
            onClose={onClose}
            icon={ShieldCheck}
            tone="gold"
            title="Transmettre le compte principal"
            subtitle={target ? `${target.name} · ${target.email}` : undefined}
            note="Action journalisée."
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
                        Annuler
                    </Button>
                    <Button type="submit" form="transfer-primary-form" loading={mutation.isPending} icon={<ShieldCheck aria-hidden="true" className="size-4" />}>
                        Transmettre
                    </Button>
                </>
            }
        >
            <form id="transfer-primary-form" onSubmit={submit} noValidate>
                {serverError && <FormAlert tone="error">{serverError}</FormAlert>}
                <FormAlert tone="info">
                    Ce compte deviendra le Super Administrateur principal : il ne pourra être ni désactivé, ni modifié par un autre
                    compte. Votre compte perdra cette protection.
                </FormAlert>
                <PasswordInput
                    label="Votre mot de passe"
                    autoComplete="current-password"
                    data-autofocus
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    error={fieldError}
                />
            </form>
        </Modal>
    );
}
