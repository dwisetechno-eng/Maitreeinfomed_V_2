import { describe, expect, it } from 'vitest'

import { renderProformaInvoiceListPdf } from '@/lib/proforma-invoice-list-pdf'

describe('renderProformaInvoiceListPdf', () => {
  it('renders a valid PDF for the invoice list', async () => {
    const buffer = await renderProformaInvoiceListPdf({
      title: 'Proforma Invoices',
      subtitle: 'Pending for Tax Invoice',
      rows: [
        {
          number: 'PI-202612-0001',
          dateLabel: '02-Dec-26',
          client: 'USV Private Limited',
          department: 'Cardiology',
          contact: 'Dr. A. Sharma',
          amount: 19800,
        },
        {
          number: 'PI-202612-0002',
          dateLabel: '03-Dec-26',
          client: 'USV Private Limited',
          department: 'Neurology',
          contact: '—',
          amount: 23600,
        },
      ],
    })

    expect(buffer.subarray(0, 4).toString()).toBe('%PDF')
    expect(buffer.length).toBeGreaterThan(1000)
  })

  it('renders an empty list without throwing', async () => {
    const buffer = await renderProformaInvoiceListPdf({ rows: [] })

    expect(buffer.subarray(0, 4).toString()).toBe('%PDF')
  })

  it('renders names containing non-breaking hyphens and accents', async () => {
    const buffer = await renderProformaInvoiceListPdf({
      rows: [
        {
          number: 'PI-202612-0003',
          dateLabel: '04-Dec-26',
          client: 'Anti\u2011Inflammatory Therapeutics',
          department: 'M\u00fcller & S\u00f8n',
          contact: 'caf\u00e9',
          amount: 5000,
        },
      ],
    })

    expect(buffer.subarray(0, 4).toString()).toBe('%PDF')
  })
})
