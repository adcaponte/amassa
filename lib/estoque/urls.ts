// O endereço da foto de um material (quick 261221-mri) num lugar só — telas e testes montam por aqui. Puro: só o
// prefixo de `lib/rotas/gestao.ts`. O id é o do ARQUIVO (o uuid do nome): trocar a foto muda a URL.
import { rotaDeGestao } from "@/lib/rotas/gestao";

// `mini`: o quadrado de 480 px, feito na hora pela rota, para a grade não baixar fotos de 1600 px no celular.
export function urlDaFotoDoMaterial(fotoId: string, { mini = false }: { mini?: boolean } = {}): string {
  return rotaDeGestao(`/api/estoque/fotos/${fotoId}${mini ? "?mini=1" : ""}`);
}
