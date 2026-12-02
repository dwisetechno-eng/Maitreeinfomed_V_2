/**
 * Landscape PDF summary of proforma invoices.
 *
 * This is the table-style list used by the "download PDF" actions on the
 * proforma invoice screen: invoice number, date, client, department, contact
 * person and amount. It intentionally does not render the full invoice
 * letterhead or line items.
 */

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'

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
const TOTAL_FILL = rgb(0.86, 0.91, 1)
const WHITE = rgb(1, 1, 1)

const BODY_SIZE = 8.5
const BODY_LINE_HEIGHT = 11
const CELL_PADDING_X = 5
const CELL_PADDING_Y = 4
const HEADER_HEIGHT = 21

export type ProformaInvoiceSummaryRow = {
  number: string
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

function drawTableHeader(
  page: PDFPage,
  y: number,
  bold: PDFFont
): number {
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
  let lineTop = y - CELL_PADDING_Y - BODY_LINE_HEIGHT + 2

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

function drawTotalRow(
  page: PDFPage,
  y: number,
  total: number,
  invoiceCount: number,
  bold: PDFFont
): number {
  const height = 24
  const label = `Total (${invoiceCount} invoice${invoiceCount === 1 ? '' : 's'})`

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

  const title = input.title?.trim() || 'Proforma Invoices'
  const subtitle = input.subtitle?.trim() || ''
  const generatedLabel = formatDocumentDate(
    (input.generatedAt ?? new Date()).toISOString()
  )

  let page = doc.addPage([PAGE_W, PAGE_H])
  let y = PAGE_H - MARGIN
  y = drawPageTitle(page, y, title, subtitle, generatedLabel, bold, font)
  y = drawTableHeader(page, y, bold)

  input.rows.forEach((row, index) => {
    const height = rowHeight(row, index, font)

    if (y - height < BOTTOM_LIMIT) {
      page = doc.addPage([PAGE_W, PAGE_H])
      y = PAGE_H - MARGIN
      y = drawPageTitle(
        page,
        y,
        `${title} (continued)`,
        '',
        generatedLabel,
        bold,
        font
      )
      y = drawTableHeader(page, y, bold)
    }

    drawTableRow(page, y, height, row, index, font)
    y -= height
  })

  const total = input.rows.reduce((sum, row) => sum + (Number.isFinite(row.amount) ? row.amount : 0), 0)

  if (y - 24 < BOTTOM_LIMIT) {
    page = doc.addPage([PAGE_W, PAGE_H])
    y = PAGE_H - MARGIN
    y = drawPageTitle(
      page,
      y,
      `${title} (continued)`,
      '',
      generatedLabel,
      bold,
      font
    )
    y = drawTableHeader(page, y, bold)
  }

  drawTotalRow(page, y, total, input.rows.length, bold)
  drawPageFooters(doc, font)

  const bytes = await doc.save()

  return Buffer.from(bytes)
}
