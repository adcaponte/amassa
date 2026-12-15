// A foto de uma INDICAÇÃO, servida QUADRADA (quick 261215-0og, D-06; briefing §5). Depois da pipeline das fotos
// de orçamento (`tratarFotoDeOrcamento`: tipo real, reorientada, até 1600 px, JPEG SEM METADADO), um recorte
// quadrado de 480×480 pelo centro (`fit: cover`) — a etiqueta do site mostra 64 px e não precisa baixar 1600.
// Foto menor que 480 é AMPLIADA para o lado fixo (decisão: toda foto guardada tem o mesmo tamanho; numa miniatura
// de 64 px a ampliação não aparece). Só transforma bytes — gravar é trabalho de `./acoes.ts`.
import sharp from "sharp";

export const LADO_DA_FOTO_DA_INDICACAO = 480;

export async function quadrarFotoDaIndicacao(buffer: Buffer): Promise<Buffer> {
  return (
    sharp(buffer)
      .resize(LADO_DA_FOTO_DA_INDICACAO, LADO_DA_FOTO_DA_INDICACAO, { fit: "cover", position: "centre" })
      .jpeg({ quality: 82, mozjpeg: true })
      // Sem `.withMetadata()`, de propósito: o padrão do sharp descarta todo metadado (EXIF, GPS) — a mesma regra
      // de `lib/orcamentos/fotos.ts`. Não acrescente essa chamada.
      .toBuffer()
  );
}
