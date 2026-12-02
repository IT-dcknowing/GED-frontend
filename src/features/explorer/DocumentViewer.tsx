import { ArrowLeft, Download } from 'lucide-react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';

import { downloadUrl, previewUrl, type ExplorerDocument } from '@/api/explorer';

/**
 * Visionneuse plein écran (maquette : .viewer). PDF, images et texte sont affichés par le
 * navigateur à partir de l'API (droits contrôlés, consultation journalisée) ; les autres formats
 * se téléchargent.
 */
export function DocumentViewer({ document, onClose }: { document: ExplorerDocument; onClose: () => void }) {
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        const overflow = window.document.body.style.overflow;
        window.document.body.style.overflow = 'hidden';

        return () => {
            window.removeEventListener('keydown', onKey);
            window.document.body.style.overflow = overflow;
        };
    }, [onClose]);

    const file = document.file;
    const isImage = file?.mime_type.startsWith('image/');

    return createPortal(
        <div role="dialog" aria-modal="true" aria-label={`Visionneuse : ${document.name}`} className="fixed inset-0 z-[110] flex flex-col bg-[#2b2a26]">
            <div className="flex items-center gap-2.5 bg-ebene px-3.5 py-2.5 text-white">
                <button type="button" onClick={onClose} aria-label="Fermer la visionneuse" className="inline-flex size-8 items-center justify-center rounded-lg text-contour hover:bg-white/10">
                    <ArrowLeft aria-hidden="true" className="size-4" />
                </button>
                <span className="min-w-0 flex-1 truncate font-mono text-[12px]">{document.name}</span>
                {document.can.download && (
                    <a href={downloadUrl(document.id)} className="inline-flex h-[30px] items-center gap-[7px] rounded-lg bg-or px-2.5 text-xs font-semibold text-ebene hover:bg-or-clair">
                        <Download aria-hidden="true" className="size-3.5" /> <span className="hidden sm:inline">Télécharger</span>
                    </a>
                )}
            </div>
            <div className="flex min-h-0 flex-1 items-stretch justify-center overflow-auto p-3 sm:p-6">
                {!file?.previewable ? (
                    <p className="mt-16 max-w-md text-center text-sm text-[#dfe4e1]">
                        Aperçu non disponible pour les fichiers .{file?.extension}. Téléchargez le document pour l'ouvrir dans son application.
                    </p>
                ) : isImage ? (
                    <img src={previewUrl(document.id)} alt={document.label} className="max-h-full max-w-full self-center bg-white object-contain shadow-[0_4px_18px_rgba(0,0,0,0.35)]" />
                ) : (
                    <iframe title={document.name} src={previewUrl(document.id)} className="h-full w-full max-w-[1000px] rounded-sm bg-white shadow-[0_4px_18px_rgba(0,0,0,0.35)]" />
                )}
            </div>
        </div>,
        window.document.body,
    );
}
