import { describe, expect, it } from 'vitest'

import { buildInvoiceDocumentData } from '@/lib/invoice-documents'
import { renderInvoiceDocx } from '@/lib/invoice-docx'

function buildDocument(kind: 'PROFORMA' | 'TAX') {
  return buildInvoiceDocumentData({
    kind,
    invoiceNumber: kind === 'TAX' ? 'TI-202612-0001' : 'PI-202612-0001',
    invoiceDate: '2026-12-02',
    client: null,
    departmentName: null,
    contactName: null,
    articles: [],
    subtotal: 0,
    taxAmount: 0,
    taxRate: 0,
    grandTotal: 0,
  })
}

describe('renderInvoiceDocx', () => {
  it('renders a Word document for both invoice kinds', async () => {
    const tax = await renderInvoiceDocx(buildDocument('TAX'))
    const proforma = await renderInvoiceDocx(buildDocument('PROFORMA'))

    expect(tax.subarray(0, 2).toString()).toBe('PK')
    expect(proforma.subarray(0, 2).toString()).toBe('PK')
  })
})
