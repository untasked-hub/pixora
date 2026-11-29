import { exportSpec, type Design, type Page, type ExportFormat, type ExportScale } from './design'
import { buildExportSvg, buildEmbeddedFontCss, collectDesignFonts, embedFontsInSvg, resolveImagesToDataUrls } from './exportFidelity'
import { publishSpec, type PublishFormat } from './exportOptions'
import { writePdf, type PdfPage } from './pdf'
import { createZip, pageExportFilename, type ZipEntry } from './zip'

export function downloadBlob(blob: Blob, name: string) {
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}

export async function renderExportPage(
  design: Design, page: Page, images: Record<string, string>,
  format: ExportFormat, quality: number, scale: ExportScale, transparent = false,
): Promise<Blob> {
  const spec = exportSpec(format, quality, scale)
  const [resolved, fonts] = await Promise.all([
    resolveImagesToDataUrls(page, images),
    buildEmbeddedFontCss(collectDesignFonts(page)),
  ])
  const source = embedFontsInSvg(buildExportSvg(design, page, resolved, transparent), fonts)
  const svg = new Blob([source], { type: 'image/svg+xml;charset=utf-8' })
  if (spec.vector) return svg

  const url = URL.createObjectURL(svg)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(design.width * spec.scale)
    canvas.height = Math.round(design.height * spec.scale)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas unavailable.')
    if (format === 'jpeg') {
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
    }
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => {
      if (blob?.type === spec.mime) resolve(blob)
      else reject(new Error(`${spec.label} export is unavailable at this size in this browser.`))
    }, spec.mime, spec.quality))
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function publishExport(
  design: Design, images: Record<string, string>, indices: number[],
  format: PublishFormat, scale: ExportScale, quality: number, transparent: boolean,
  filename: string, archive = indices.length > 1,
) {
  const spec = publishSpec(format, quality, scale)
  const render = (index: number) => renderExportPage(
    design, design.pages[index], images, format === 'pdf' ? 'jpeg' : format,
    format === 'pdf' ? 90 : Math.max(60, quality), spec.scale, spec.transparent && transparent,
  )
  if (format === 'pdf') {
    const pages: PdfPage[] = []
    for (const index of indices) {
      pages.push({
        jpeg: new Uint8Array(await (await render(index)).arrayBuffer()),
        width: design.width, height: design.height,
        pixelWidth: Math.round(design.width * spec.scale), pixelHeight: Math.round(design.height * spec.scale),
      })
    }
    downloadBlob(new Blob([writePdf(pages)], { type: 'application/pdf' }), filename + '.pdf')
  } else if (archive) {
    const entries: ZipEntry[] = []
    for (const index of indices) {
      entries.push({
        name: pageExportFilename(filename, index, design.pages.length, spec.scale, spec.ext),
        data: new Uint8Array(await (await render(index)).arrayBuffer()),
      })
    }
    downloadBlob(new Blob([Uint8Array.from(createZip(entries))], { type: 'application/zip' }), filename + '.zip')
  } else {
    downloadBlob(await render(indices[0]), filename + '.' + spec.ext)
  }
}
