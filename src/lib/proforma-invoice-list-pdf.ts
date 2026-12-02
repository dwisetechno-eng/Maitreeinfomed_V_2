/**
 * Landscape PDF summary of proforma invoices.
 *
 * This is the table-style list used by the "Pending List" action on the
 * proforma invoice screen: invoice number, date, client, department, contact
 * person and amount, grouped by client and then department, with subtotals and
 * a grand total. Rows are ordered by PI date inside each department.
 */

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from 'pdf-lib'

import { formatDocumentDate, formatMoney } from '@/lib/invoice-documents'
import { sanitizeWinAnsiText } from '@/lib/pdf-text'

const PAGE_W = 841.89 // A4 landscape
const PAGE_H = 595.28
const MARGIN = 34
const CONTENT_W = PAGE_W - MARGIN * 2
const BOTTOM_LIMIT = MARGIN + 28

const INK = rgb(0.06, 0.09, 0.16)
const MUTED = rgb(0.29, 0.33, 0.41)
const BORDER = rgb(0.79, 0.82, 0.86)
const HEADER_FILL = rgb(0.12, 0.23, 0.54) // Proforma blue
const HEADER_TEXT = rgb(1, 1, 1)
const ZEBRA_FILL = rgb(0.95, 0.97, 1)
const CLIENT_FILL = rgb(0.84, 0.9, 1)
const DEPARTMENT_FILL = rgb(0.92, 0.95, 1)
const SUBTOTAL_FILL = rgb(0.9, 0.94, 1)
const CLIENT_TOTAL_FILL = rgb(0.8, 0.87, 1)
const TOTAL_FILL = rgb(0.72, 0.82, 0.98)
const WHITE = rgb(1, 1, 1)

const BODY_SIZE = 8.5
const BODY_LINE_HEIGHT = 11
const CELL_PADDING_X = 5
const CELL_PADDING_Y = 4
const HEADER_HEIGHT = 21
const CLIENT_HEIGHT = 19
const DEPARTMENT_HEIGHT = 17
const SUBTOTAL_HEIGHT = 20

export type ProformaInvoiceSummaryRow = {
  number: string
  /** Sortable date (ISO or `YYYY-MM-DD`) used to order rows inside a group. */
  date?: string
  dateLabel: string
  client: string
  department: string
  contact: string
  amount: number
}

export type ProformaInvoiceSummaryInput = {
  rows: ProformaInvoiceSummaryRow[]
  title?: string
  subtitle?: string
  generatedAt?: Date
}

export type ProformaInvoiceDepartmentGroup = {
  department: string
  rows: ProformaInvoiceSummaryRow[]
  total: number
}

export type ProformaInvoiceClientGroup = {
  client: string
  departments: ProformaInvoiceDepartmentGroup[]
  total: number
}

type Column = {
  label: string
  width: number
  align: 'left' | 'right'
  value: (row: ProformaInvoiceSummaryRow, index: number) => string
}

const AMOUNT_WIDTH = CONTENT_W - (40 + 95 + 70 + 210 + 145 + 130)

const COLUMNS: Column[] = [
  { label: 'Sl No.', width: 40, align: 'left', value: (_, index) => String(index + 1) },
  { label: 'PI No.', width: 95, align: 'left', value: (row) => row.number },
  { label: 'Date', width: 70, align: 'left', value: (row) => row.dateLabel },
  { label: 'Client', width: 210, align: 'left', value: (row) => row.client },
  { label: 'Department', width: 145, align: 'left', value: (row) => row.department },
  { label: 'Contact Person', width: 130, align: 'left', value: (row) => row.contact },
  {
    label: 'Amount (INR)',
    width: AMOUNT_WIDTH,
    align: 'right',
    value: (row) => formatMoney(row.amount),
  },
]

function sumAmounts(rows: ProformaInvoiceSummaryRow[]): number {
  const total = rows.reduce((sum, row) => sum + (Number.isFinite(row.amount) ? row.amount : 0), 0)

  return Math.round((total + Number.EPSILON) * 100) / 100
}

/** Group rows by client → department, ordering by PI date inside each department. */
export function groupProformaSummaryRows(
  rows: ProformaInvoiceSummaryRow[]
): ProformaInvoiceClientGroup[] {
  const sorted = [...rows].sort((a, b) => {
    const dateA = a.date?.trim() || '9999-12-31'
    const dateB = b.date?.trim() || '9999-12-31'
    const byDate = dateA.localeCompare(dateB)

    return byDate !== 0 ? byDate : a.number.localeCompare(b.number)
  })

  const clients = new Map<string, Map<string, ProformaInvoiceSummaryRow[]>>()

  for (const row of sorted) {
    const client = row.client?.trim() || 'Unknown client'
    const department = row.department?.trim() || 'Unassigned department'
    const departments = clients.get(client) ?? new Map<string, ProformaInvoiceSummaryRow[]>()
    const departmentRows = departments.get(department) ?? []

    departmentRows.push(row)
    departments.set(department, departmentRows)
    clients.set(client, departments)
  }

  return [...clients.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([client, departments]) => {
      const departmentGroups = [...departments.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([department, departmentRows]) => ({
          department,
          rows: departmentRows,
          total: sumAmounts(departmentRows),
        }))

      return {
        client,
        departments: departmentGroups,
        total: Math.round(
          (departmentGroups.reduce((sum, group) => sum + group.total, 0) + Number.EPSILON) * 100
        ) / 100,
      }
    })
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = sanitizeWinAnsiText(text).replace(/\s+/g, ' ').trim().split(' ').filter(Boolean)

  if (words.length === 0) {
    return ['']
  }

  const lines: string[] = []
  let line = words[0]

  for (let index = 1; index < words.length; index += 1) {
    const next = `${line} ${words[index]}`

    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      line = next
    } else {
      lines.push(line)
      line = words[index]
    }
  }

  lines.push(line)

  return lines
}

function drawCellText(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  font: PDFFont,
  size: number,
  color = INK
) {
  if (!text) {
    return
  }

  const safe = sanitizeWinAnsiText(text)

  if (!safe) {
    return
  }

  page.drawText(safe, { x, y, size, font, color })
}

function drawPageTitle(
  page: PDFPage,
  y: number,
  title: string,
  subtitle: string,
  generatedLabel: string,
  bold: PDFFont,
  font: PDFFont
): number {
  const titleSize = 16
  const safeTitle = sanitizeWinAnsiText(title)
  const safeSubtitle = sanitizeWinAnsiText(subtitle)
  const titleWidth = bold.widthOfTextAtSize(safeTitle, titleSize)
  const titleX = MARGIN + (CONTENT_W - titleWidth) / 2

  drawCellText(page, safeTitle, titleX, y - titleSize, bold, titleSize)
  page.drawLine({
    start: { x: MARGIN, y: y - titleSize - 6 },
    end: { x: MARGIN + CONTENT_W, y: y - titleSize - 6 },
    thickness: 1.2,
    color: HEADER_FILL,
  })

  let cursor = y - titleSize - 24

  if (subtitle) {
    const subtitleSize = 10
    const subtitleWidth = bold.widthOfTextAtSize(safeSubtitle, subtitleSize)
    drawCellText(
      page,
      safeSubtitle,
      MARGIN + (CONTENT_W - subtitleWidth) / 2,
      cursor,
      bold,
      subtitleSize,
      MUTED
    )
    cursor -= 16
  }

  const generatedSize = 8
  const generatedText = `Generated on ${generatedLabel}`
  const generatedWidth = font.widthOfTextAtSize(generatedText, generatedSize)
  drawCellText(
    page,
    generatedText,
    MARGIN + CONTENT_W - generatedWidth,
    cursor,
    font,
    generatedSize,
    MUTED
  )

  return cursor - 16
}

function drawTableHeader(page: PDFPage, y: number, bold: PDFFont): number {
  page.drawRectangle({
    x: MARGIN,
    y: y - HEADER_HEIGHT,
    width: CONTENT_W,
    height: HEADER_HEIGHT,
    color: HEADER_FILL,
    borderColor: BORDER,
    borderWidth: 0.75,
  })

  let x = MARGIN

  for (const column of COLUMNS) {
    const label = sanitizeWinAnsiText(column.label)
    const labelWidth = bold.widthOfTextAtSize(label, BODY_SIZE)
    const textX =
      column.align === 'right'
        ? x + column.width - CELL_PADDING_X - labelWidth
        : x + CELL_PADDING_X

    drawCellText(page, label, textX, y - 14, bold, BODY_SIZE, HEADER_TEXT)
    x += column.width

    if (x < MARGIN + CONTENT_W) {
      page.drawLine({
        start: { x, y },
        end: { x, y: y - HEADER_HEIGHT },
        thickness: 0.75,
        color: HEADER_TEXT,
      })
    }
  }

  return y - HEADER_HEIGHT
}

function rowHeight(row: ProformaInvoiceSummaryRow, index: number, font: PDFFont): number {
  let maxLines = 1

  for (const column of COLUMNS) {
    const value = column.value(row, index)
    const lines = wrapText(value, font, BODY_SIZE, column.width - CELL_PADDING_X * 2)
    maxLines = Math.max(maxLines, lines.length)
  }

  return maxLines * BODY_LINE_HEIGHT + CELL_PADDING_Y * 2
}

function drawTableRow(
  page: PDFPage,
  y: number,
  height: number,
  row: ProformaInvoiceSummaryRow,
  index: number,
  font: PDFFont
) {
  page.drawRectangle({
    x: MARGIN,
    y: y - height,
    width: CONTENT_W,
    height,
    color: index % 2 === 1 ? ZEBRA_FILL : WHITE,
    borderColor: BORDER,
    borderWidth: 0.75,
  })

  let x = MARGIN
  const lineTop = y - CELL_PADDING_Y - BODY_LINE_HEIGHT + 2

  for (const column of COLUMNS) {
    const lines = wrapText(
      column.value(row, index),
      font,
      BODY_SIZE,
      column.width - CELL_PADDING_X * 2
    )

    let lineY = lineTop

    for (const currentLine of lines) {
      const lineWidth = font.widthOfTextAtSize(currentLine, BODY_SIZE)
      const textX =
        column.align === 'right'
          ? x + column.width - CELL_PADDING_X - lineWidth
          : x + CELL_PADDING_X

      drawCellText(page, currentLine, textX, lineY, font, BODY_SIZE)
      lineY -= BODY_LINE_HEIGHT
    }

    x += column.width

    if (x < MARGIN + CONTENT_W) {
      page.drawLine({
        start: { x, y },
        end: { x, y: y - height },
        thickness: 0.75,
        color: BORDER,
      })
    }
  }
}

function drawBand(
  page: PDFPage,
  y: number,
  height: number,
  label: string,
  fill: RGB,
  font: PDFFont,
  size: number,
  options?: { amount?: number; indent?: number; color?: RGB }
): number {
  page.drawRectangle({
    x: MARGIN,
    y: y - height,
    width: CONTENT_W,
    height,
    color: fill,
    borderColor: BORDER,
    borderWidth: 0.75,
  })

  const baseline = y - height + (height - size) / 2 + 1
  const color = options?.color ?? INK
  drawCellText(page, label, MARGIN + 8 + (options?.indent ?? 0), baseline, font, size, color)

  if (options?.amount !== undefined) {
    const text = formatMoney(options.amount)
    const width = font.widthOfTextAtSize(text, size)
    drawCellText(page, text, MARGIN + CONTENT_W - CELL_PADDING_X - width, baseline, font, size, color)
  }

  return y - height
}

function drawTotalRow(
  page: PDFPage,
  y: number,
  total: number,
  invoiceCount: number,
  bold: PDFFont
): number {
  const height = 24
  const label = `Grand Total (${invoiceCount} invoice${invoiceCount === 1 ? '' : 's'})`

  page.drawRectangle({
    x: MARGIN,
    y: y - height,
    width: CONTENT_W,
    height,
    color: TOTAL_FILL,
    borderColor: BORDER,
    borderWidth: 0.75,
  })

  drawCellText(page, label, MARGIN + CELL_PADDING_X, y - 16, bold, 9)
  drawCellText(
    page,
    formatMoney(total),
    MARGIN + CONTENT_W - CELL_PADDING_X - bold.widthOfTextAtSize(formatMoney(total), 9),
    y - 16,
    bold,
    9
  )

  return y - height
}

function drawPageFooters(doc: PDFDocument, font: PDFFont) {
  const pages = doc.getPages()
  const total = pages.length

  pages.forEach((page, index) => {
    const label = `Page ${index + 1} of ${total}`
    const width = font.widthOfTextAtSize(label, 7.5)

    page.drawText(label, {
      x: MARGIN + CONTENT_W - width,
      y: MARGIN - 12,
      size: 7.5,
      font,
      color: MUTED,
    })

    page.drawText('Maitree Infomed', {
      x: MARGIN,
      y: MARGIN - 12,
      size: 7.5,
      font,
      color: MUTED,
    })
  })
}

export async function renderProformaInvoiceListPdf(
  input: ProformaInvoiceSummaryInput
): Promise<Buffer> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)

  const title = input.title?.trim() || 'Pending List'
  const subtitle = input.subtitle?.trim() || ''
  const generatedLabel = formatDocumentDate(
    (input.generatedAt ?? new Date()).toISOString()
  )

  let page = doc.addPage([PAGE_W, PAGE_H])
  let y = PAGE_H - MARGIN
  y = drawPageTitle(page, y, title, subtitle, generatedLabel, bold, font)
  y = drawTableHeader(page, y, bold)

  const startContinuationPage = () => {
    page = doc.addPage([PAGE_W, PAGE_H])
    y = PAGE_H - MARGIN
    y = drawPageTitle(page, y, `${title} (continued)`, '', generatedLabel, bold, font)
    y = drawTableHeader(page, y, bold)
  }

  const needsRoom = (height: number) => y - height < BOTTOM_LIMIT

  let serial = 0

  for (const client of groupProformaSummaryRows(input.rows)) {
    // Keep the client band together with its first department and row.
    if (needsRoom(CLIENT_HEIGHT + DEPARTMENT_HEIGHT + 24)) {
      startContinuationPage()
    }

    y = drawBand(page, y, CLIENT_HEIGHT, `Client: ${client.client}`, CLIENT_FILL, bold, 9)

    for (const department of client.departments) {
      if (needsRoom(DEPARTMENT_HEIGHT + 24)) {
        startContinuationPage()
        y = drawBand(
          page,
          y,
          CLIENT_HEIGHT,
          `Client: ${client.client} (continued)`,
          CLIENT_FILL,
          bold,
          9
        )
      }

      y = drawBand(
        page,
        y,
        DEPARTMENT_HEIGHT,
        `Department: ${department.department}`,
        DEPARTMENT_FILL,
        bold,
        8.5,
        { indent: 10 }
      )

      for (const row of department.rows) {
        serial += 1
        const index = serial - 1
        const height = rowHeight(row, index, font)

        if (needsRoom(height)) {
          startContinuationPage()
          y = drawBand(
            page,
            y,
            CLIENT_HEIGHT,
            `Client: ${client.client} - ${department.department} (continued)`,
            CLIENT_FILL,
            bold,
            8.5
          )
        }

        drawTableRow(page, y, height, row, index, font)
        y -= height
      }

      if (needsRoom(SUBTOTAL_HEIGHT)) {
        startContinuationPage()
        y = drawBand(
          page,
          y,
          CLIENT_HEIGHT,
          `Client: ${client.client} - ${department.department} (continued)`,
          CLIENT_FILL,
          bold,
          8.5
        )
      }

      y = drawBand(
        page,
        y,
        SUBTOTAL_HEIGHT,
        `Subtotal - ${department.department}`,
        SUBTOTAL_FILL,
        bold,
        8.5,
        { amount: department.total, indent: 10 }
      )
    }

    if (needsRoom(SUBTOTAL_HEIGHT)) {
      startContinuationPage()
      y = drawBand(
        page,
        y,
        CLIENT_HEIGHT,
        `Client: ${client.client} (continued)`,
        CLIENT_FILL,
        bold,
        9
      )
    }

    y = drawBand(
      page,
      y,
      SUBTOTAL_HEIGHT,
      `Total - ${client.client}`,
      CLIENT_TOTAL_FILL,
      bold,
      9,
      { amount: client.total }
    )
  }

  if (needsRoom(24)) {
    startContinuationPage()
  }

  drawTotalRow(page, y, sumAmounts(input.rows), input.rows.length, bold)
  drawPageFooters(doc, font)

  const bytes = await doc.save()

  return Buffer.from(bytes)
}
