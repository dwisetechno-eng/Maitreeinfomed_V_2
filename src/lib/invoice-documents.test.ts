import { describe, expect, it } from 'vitest'

import { buildInvoiceDocumentData, SELLER_BANK_DETAILS } from '@/lib/invoice-documents'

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

describe('buildInvoiceDocumentData', () => {
  it('includes the seller bank details on the shared model', () => {
    const data = buildDocument('TAX')

    expect(data.bank).toEqual(SELLER_BANK_DETAILS)
    expect(data.bank).toEqual({
      accountName: 'MAITREE INFOMED',
      accountNumber: '002120100008402',
      ifsc: 'TJSB0000002',
    })
  })

  it('keeps the bank details available to proforma documents too', () => {
    expect(buildDocument('PROFORMA').bank).toEqual(SELLER_BANK_DETAILS)
  })
})
