import { LOGO_BANNER } from '../app/brand/logos';
import { Modal } from '../ui/Modal';

export function ReceiptPreviewDialog({ lines, onClose }: { lines: string[]; onClose(): void }) {
  return (
    <Modal title="Ticket imprimé (aperçu)" onClose={onClose}>
      <div className="receipt-preview">
        <img className="receipt-logo" src={LOGO_BANNER} alt="Logo de la supérette" />
        <pre>{lines.join('\n')}</pre>
      </div>
    </Modal>
  );
}
