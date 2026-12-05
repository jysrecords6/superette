import { Modal } from '../ui/Modal';

export function ReceiptPreviewDialog({ lines, onClose }: { lines: string[]; onClose(): void }) {
  return (
    <Modal title="Ticket imprimé (aperçu)" onClose={onClose}>
      <pre className="receipt-preview">{lines.join('\n')}</pre>
    </Modal>
  );
}
