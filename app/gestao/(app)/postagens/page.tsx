import { MARCA } from "@/conteudo/marca";
import { exigirUsuario } from "@/lib/auth/exigir-usuario";
import { hojeEmBrasilia } from "@/lib/financeiro/formato";
import { listarPessoasDaCasa } from "@/lib/lembretes/consultas";
import { listarAssuntos, listarEventosPublicos, listarPostagens } from "@/lib/postagens/consultas";
import { GestaoDasPostagens } from "@/components/amassa/postagens/gestao-das-postagens";

// `/gestao/postagens` (quick 261223-2bh; `Claude outputs/postagens/`): o planejamento do que vai para o Instagram,
// mês a mês — o calendário e as ideias sem data. Só a gestão vê; nada daqui vai para o site e nada é publicado
// sozinho. Item do menu lateral logo depois de Agenda (no celular, pelo Início; nunca na barra de baixo).
// `exigirUsuario()` é a primeira instrução. "Hoje" nasce aqui, em Brasília, e desce por prop.
export default async function PaginaPostagens() {
  const usuario = await exigirUsuario();
  const [postagens, eventos, assuntos, pessoas] = await Promise.all([
    listarPostagens(),
    listarEventosPublicos(),
    listarAssuntos(),
    listarPessoasDaCasa(),
  ]);

  return (
    <GestaoDasPostagens
      postagens={postagens}
      eventos={eventos}
      assuntos={assuntos}
      pessoas={pessoas}
      usuarioId={usuario.id}
      hoje={hojeEmBrasilia(new Date())}
      instagram={MARCA.instagramUsuario}
    />
  );
}
