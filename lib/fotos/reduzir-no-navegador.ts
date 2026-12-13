// Reduz a foto NO NAVEGADOR antes do envio (13/12/2026: no portfólio, uma foto do celular do Theo não chegou ao
// servidor — "Não deu para enviar essa foto" com a conexão boa, enquanto as outras do mesmo envio subiram).
// Foto de câmera de 50 MP passa dos 20 MB que o Next aceita por requisição, e a recusa acontece antes de
// qualquer código nosso rodar. Reduzida aqui para no máximo 2400 px de lado (o servidor guarda 1600), ela vira
// alguns centenas de KB: cabe sempre e sobe rápido no 4G do ateliê.
//
// O servidor continua sendo a regra (tipo real, tamanho, 1600 px, sem metadado): isto é só conveniência. Se o
// navegador não souber abrir o arquivo (HEIC fora do Safari, por exemplo), vai o original, como antes.
// A parte que decide é pura e testada; a que desenha precisa do navegador.

export const LADO_MAXIMO_NO_ENVIO = 2400;
// Abaixo disso e já pequena em pixels, a foto vai como está — não vale reprocessar.
export const BYTES_QUE_DISPENSAM_REDUCAO = 2_000_000;
const QUALIDADE_JPEG = 0.88;

export function medidasNoEnvio(
  largura: number,
  altura: number,
  bytes: number,
): { largura: number; altura: number } | null {
  if (!(largura > 0) || !(altura > 0)) return null;
  const maior = Math.max(largura, altura);
  if (maior <= LADO_MAXIMO_NO_ENVIO && bytes <= BYTES_QUE_DISPENSAM_REDUCAO) return null;
  const fator = Math.min(1, LADO_MAXIMO_NO_ENVIO / maior);
  return { largura: Math.max(1, Math.round(largura * fator)), altura: Math.max(1, Math.round(altura * fator)) };
}

export async function reduzirFotoNoNavegador(arquivo: File): Promise<File> {
  if (!arquivo.type.startsWith("image/") || arquivo.type === "image/gif") return arquivo;
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return arquivo;
  let imagem: ImageBitmap | null = null;
  try {
    // "from-image": a foto deitada pelo EXIF sai na posição certa (o desenho no canvas descarta o EXIF).
    imagem = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
    const medidas = medidasNoEnvio(imagem.width, imagem.height, arquivo.size);
    if (!medidas) return arquivo;
    const canvas = document.createElement("canvas");
    canvas.width = medidas.largura;
    canvas.height = medidas.altura;
    const contexto = canvas.getContext("2d");
    if (!contexto) return arquivo;
    contexto.drawImage(imagem, 0, 0, medidas.largura, medidas.altura);
    const blob = await new Promise<Blob | null>((resolver) => canvas.toBlob(resolver, "image/jpeg", QUALIDADE_JPEG));
    if (!blob || blob.size >= arquivo.size) return arquivo;
    const nome = arquivo.name.replace(/\.[^.]*$/, "") || "foto";
    return new File([blob], `${nome}.jpg`, { type: "image/jpeg", lastModified: arquivo.lastModified });
  } catch {
    return arquivo;
  } finally {
    imagem?.close();
  }
}
