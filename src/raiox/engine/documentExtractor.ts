import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth';
import type { DocumentoFormato } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ExtractedPage {
  pagina: number;
  texto: string;
  usouOcr: boolean;
  confiancaOcr?: number;
  caracteres: number;
}

export interface DocumentExtractionResult {
  formato: DocumentoFormato;
  totalPaginas: number;
  paginasTexto: ExtractedPage[];
  hashConteudo: string;
  avisosOcr: string[];
}

interface TextItemLike {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
}

export async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback determinístico leve
  const bytes = new Uint8Array(buffer);
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function detectFormato(fileName: string): DocumentoFormato {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.docx') || lower.endsWith('.doc')) return 'docx';
  if (lower.endsWith('.txt')) return 'txt';
  return 'pdf';
}

// Reconstroi texto respeitando diagramação em 2 colunas típica do Cebraspe
function buildColumnAwarePageText(items: TextItemLike[], pageWidth: number): string {
  const positioned = items
    .filter((it) => it.str && it.str.trim().length > 0 && Array.isArray(it.transform))
    .map((it) => ({
      str: it.str as string,
      x: it.transform![4],
      y: it.transform![5],
      w: it.width ?? 0,
      h: Math.abs(it.transform![3] || it.height || 10),
    }));

  if (positioned.length === 0) return '';

  // Detecta se a página tem 2 colunas reais (itens relevantes à esquerda e à direita do eixo central)
  const midX = pageWidth / 2;
  const leftItems = positioned.filter((p) => p.x < midX - 18 && p.x + p.w < midX + 24);
  const rightItems = positioned.filter((p) => p.x >= midX - 18);
  const spanningItems = positioned.filter((p) => p.x < midX - 18 && p.x + p.w >= midX + 24);

  const isTwoColumn =
    leftItems.length >= 12 &&
    rightItems.length >= 12 &&
    spanningItems.length < positioned.length * 0.25;

  const groupToLines = (group: typeof positioned): string[] => {
    const sorted = [...group].sort((a, b) => {
      if (Math.abs(a.y - b.y) > 4) return b.y - a.y; // PDF Y cresce para cima
      return a.x - b.x;
    });

    const lines: Array<{ y: number; parts: typeof positioned }> = [];
    for (const item of sorted) {
      const existing = lines.find((l) => Math.abs(l.y - item.y) <= 4.5);
      if (existing) {
        existing.parts.push(item);
      } else {
        lines.push({ y: item.y, parts: [item] });
      }
    }

    return lines
      .sort((a, b) => b.y - a.y)
      .map((line) => {
        const ordered = line.parts.sort((a, b) => a.x - b.x);
        let out = '';
        for (let i = 0; i < ordered.length; i++) {
          const cur = ordered[i];
          if (i > 0) {
            const prev = ordered[i - 1];
            const gap = cur.x - (prev.x + prev.w);
            if (gap > 1.5 && !out.endsWith(' ') && !cur.str.startsWith(' ')) {
              out += ' ';
            }
          }
          out += cur.str;
        }
        return out.replace(/\s+/g, ' ').trim();
      })
      .filter(Boolean);
  };

  if (!isTwoColumn) {
    return groupToLines(positioned).join('\n');
  }

  // Cabeçalhos que cruzam a página ficam no topo, depois coluna esquerda, depois direita
  const topY = Math.max(...positioned.map((p) => p.y)) - 60;
  const headerSpan = spanningItems.filter((p) => p.y >= topY);
  const bodySpan = spanningItems.filter((p) => p.y < topY);

  const leftAll = [...leftItems, ...bodySpan];
  const lines = [
    ...groupToLines(headerSpan),
    ...groupToLines(leftAll),
    ...groupToLines(rightItems),
  ];
  return lines.join('\n');
}

async function runOcrOnPdfPage(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  page: any,
  onProgress?: (msg: string) => void
): Promise<{ text: string; confidence: number }> {
  const viewport = page.getViewport({ scale: 2.0 });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) return { text: '', confidence: 0 };

  await page.render({ canvasContext: ctx, viewport }).promise;
  onProgress?.('Executando OCR em português (Tesseract.js)...');

  const Tesseract = await import('tesseract.js');
  const result = await Tesseract.recognize(canvas, 'por', {
    logger: () => undefined,
  });

  return {
    text: (result.data.text || '').trim(),
    confidence: Math.round(result.data.confidence || 0),
  };
}

export async function extractDocumentContent(
  file: File,
  options?: {
    enableOcr?: boolean;
    onProgress?: (progressPct: number, message: string) => void;
  }
): Promise<DocumentExtractionResult> {
  const formato = detectFormato(file.name);
  const buffer = await file.arrayBuffer();
  const hashConteudo = await computeSha256Hex(buffer);
  const avisosOcr: string[] = [];

  if (formato === 'txt') {
    options?.onProgress?.(40, 'Lendo arquivo TXT...');
    const text = new TextDecoder('utf-8').decode(buffer);
    const pages = text.split(/\f+/).map((chunk, idx) => {
      const cleaned = chunk.trim();
      return {
        pagina: idx + 1,
        texto: cleaned,
        usouOcr: false,
        caracteres: cleaned.length,
      };
    });
    options?.onProgress?.(100, 'Arquivo TXT extraído.');
    return {
      formato,
      totalPaginas: pages.length,
      paginasTexto: pages,
      hashConteudo,
      avisosOcr,
    };
  }

  if (formato === 'docx') {
    options?.onProgress?.(40, 'Extraindo texto de DOCX...');
    const res = await mammoth.extractRawText({ arrayBuffer: buffer });
    const raw = (res.value || '').trim();
    options?.onProgress?.(100, 'Arquivo DOCX extraído.');
    return {
      formato,
      totalPaginas: 1,
      paginasTexto: [
        {
          pagina: 1,
          texto: raw,
          usouOcr: false,
          caracteres: raw.length,
        },
      ],
      hashConteudo,
      avisosOcr,
    };
  }

  // PDF com pdfjs-dist + OCR condicional para páginas digitalizadas/imagem
  options?.onProgress?.(5, 'Abrindo PDF com leitor estrutural...');
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const totalPaginas = pdf.numPages;
  const paginasTexto: ExtractedPage[] = [];

  for (let p = 1; p <= totalPaginas; p++) {
    const pct = Math.round((p / totalPaginas) * 90);
    options?.onProgress?.(pct, `Lendo página ${p} de ${totalPaginas}...`);

    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 1.0 });
    const textContent = await page.getTextContent();
    let texto = buildColumnAwarePageText(textContent.items as TextItemLike[], viewport.width);
    let usouOcr = false;
    let confiancaOcr: number | undefined;

    // Se a página tem pouquíssimo texto selecionável, trata como digitalizada e aciona OCR
    if (texto.length < 40 && options?.enableOcr !== false && typeof document !== 'undefined') {
      try {
        const ocr = await runOcrOnPdfPage(page, (m) =>
          options?.onProgress?.(pct, `Página ${p}/${totalPaginas}: ${m}`)
        );
        if (ocr.text.length > texto.length) {
          texto = ocr.text;
          usouOcr = true;
          confiancaOcr = ocr.confidence;
          if (ocr.confidence < 75) {
            avisosOcr.push(
              `Página ${p}: OCR com confiança moderada/baixa (${ocr.confidence}%) — revisar texto extraído.`
            );
          }
        }
      } catch {
        avisosOcr.push(`Página ${p}: falha ao executar OCR automático na página digitalizada.`);
      }
    }

    paginasTexto.push({
      pagina: p,
      texto,
      usouOcr,
      confiancaOcr,
      caracteres: texto.length,
    });
  }

  options?.onProgress?.(100, `Extração concluída (${totalPaginas} páginas).`);

  return {
    formato,
    totalPaginas,
    paginasTexto,
    hashConteudo,
    avisosOcr,
  };
}
