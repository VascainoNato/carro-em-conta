import type { TipoAnexo } from '../types/chat.types.ts';

interface Formato { mime: string; extensao: string }
const texto = (b: Buffer, de: number, ate: number) => b.toString('latin1', de, ate);

/** Um DOCX ou XLSX é um zip. Os nomes lá dentro não vão comprimidos, por isso veem-se sem o abrir. */
function documentoOffice(b: Buffer): Formato | null {
  if (texto(b, 0, 4) !== 'PK\x03\x04' || !b.includes('[Content_Types].xml') || /vbaproject\.bin/i.test(b.toString('latin1'))) return null;
  if (b.includes('word/document.xml')) return { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', extensao: 'docx' };
  if (b.includes('xl/workbook.xml')) return { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', extensao: 'xlsx' };
  return null;
}

/** O formato lido do conteúdo, nunca do nome nem do que o navegador diz. null se não for um dos aceites para este tipo. */
export function lerFormato(tipo: TipoAnexo, b: Buffer): Formato | null {
  if (tipo === 'imagem') {
    if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return { mime: 'image/jpeg', extensao: 'jpg' };
    if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', extensao: 'png' };
    return texto(b, 0, 4) === 'RIFF' && texto(b, 8, 12) === 'WEBP' ? { mime: 'image/webp', extensao: 'webp' } : null;
  }
  if (tipo === 'documento') return texto(b, 0, 5) === '%PDF-' ? { mime: 'application/pdf', extensao: 'pdf' } : documentoOffice(b);
  // O mesmo contentor serve para som e para imagem: o tipo escolhido diz como se mostra.
  if (texto(b, 4, 8) === 'ftyp') return tipo === 'video' && texto(b, 8, 10) === 'qt' ? { mime: 'video/quicktime', extensao: 'mov' } : { mime: `${tipo}/mp4`, extensao: tipo === 'audio' ? 'm4a' : 'mp4' };
  if (b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return { mime: `${tipo}/webm`, extensao: 'webm' };
  return tipo === 'audio' && texto(b, 0, 4) === 'OggS' ? { mime: 'audio/ogg', extensao: 'ogg' } : null;
}

/** Excel, CSV ou ZIP. O zip não é aberto: só se confirma que é um. Um Excel com macros é recusado, também com o nome trocado para .zip. */
export function lerFicheiroStock(b: Buffer): Formato | null {
  if (texto(b, 0, 4) === 'PK\x03\x04') {
    if (!b.includes('[Content_Types].xml')) return { mime: 'application/zip', extensao: 'zip' };
    const f = documentoOffice(b);
    return f?.extensao === 'xlsx' ? f : null;
  }
  // Um CSV é texto, com pelo menos duas linhas e colunas separadas. Um byte de controlo diz que é outra coisa.
  const t = b.toString('latin1');
  // eslint-disable-next-line no-control-regex -- é mesmo isso que se procura
  return !/[\x00-\x08\x0e-\x1f]/.test(t) && /^[^\r\n]*[;,\t][^\r\n]*\r?\n./.test(t) && !/^\s*</.test(t.replace(/^\xef\xbb\xbf/, '')) ? { mime: 'text/csv', extensao: 'csv' } : null;
}

/** O nome que a pessoa vê, sem caminhos nem caracteres escondidos, e sempre com a extensão do que o ficheiro é. */
export function limparNome(nome: string, extensao: string): string {
  const base = nome.normalize('NFC').split(/[\\/]/).at(-1)!.replace(/[\p{Cc}\p{Cf}<>:"|?*]/gu, '').replace(/\.[^.]*$/, '').replace(/\s+/g, ' ').trim().slice(0, 100);
  return `${base || 'ficheiro'}.${extensao}`;
}
