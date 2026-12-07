import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ReceiptPreviewDialog } from './ReceiptPreviewDialog';

describe('ReceiptPreviewDialog', () => {
  it('affiche le logo de la supérette au-dessus du ticket', () => {
    render(<ReceiptPreviewDialog lines={['Le P’tit Marché', 'TOTAL 500 F']} onClose={() => {}} />);
    expect(screen.getByRole('img', { name: 'Logo de la supérette' })).toBeInTheDocument();
    expect(screen.getByText(/TOTAL 500 F/)).toBeInTheDocument();
  });
});
