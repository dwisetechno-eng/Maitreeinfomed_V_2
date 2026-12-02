import { describe, expect, it } from 'vitest'

import type { ArticleRequestRow } from '@/lib/article-request-meta'
import { buildInvoiceDocumentData } from '@/lib/invoice-documents'
import { renderTaxInvoiceProofPdf } from '@/lib/invoice-proof-pdf'

describe('renderTaxInvoiceProofPdf', () => {
  it('renders descriptions and client names containing non-breaking hyphens', async () => {
    const article = {
      id: 'article-1',
      client_id: null,
      department_id: null,
      vendor_id: null,
      quantity: 1,
      status_code: null,
      proforma_invoice_id: null,
      tax_invoice_id: null,
      request_date: null,
      notes: null,
      created_at: null,
      rate: 0,
      article_title: 'IL\u201117A inhibitors in severe asthma',
    } as ArticleRequestRow

    const data = buildInvoiceDocumentData({
      kind: 'TAX',
      invoiceNumber: 'TI-202612-0001',
      invoiceDate: '2026-12-02',
      client: {
        company_name: 'USV\u2011Private Limited',
        location: null,
        address: null,
        city: null,
        state: null,
        gstin: null,
        email: null,
        phone: null,
      },
      departmentName: 'Cardiology',
      contactName: 'Dr. A. Sharma',
      articles: [article],
      subtotal: 1000,
      taxAmount: 180,
      taxRate: 18,
      grandTotal: 1180,
    })

    const buffer = await renderTaxInvoiceProofPdf(data)

    expect(buffer.subarray(0, 4).toString()).toBe('%PDF')
  })
})
