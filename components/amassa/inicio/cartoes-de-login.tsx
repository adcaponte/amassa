"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { removerLoginAvulso } from "@/lib/logins/acoes";
import type { CartaoDeLogin } from "@/lib/logins/cartoes";
import {
  ETIQUETA_FORNECEDOR,
  FRASE_FALHA_AO_REMOVER,
  FRASE_VAZIO_LOGINS,
  ROTULO_ADICIONAR_LOGIN,
  ROTULO_EDITAR,
  ROTULO_EDITAR_NO_CADASTRO,
  ROTULO_LINHA_LOGIN,
  ROTULO_LINHA_SITE,
  ROTULO_REMOVER,
  TITULO_LOGINS,
  TOAST_LOGIN_ADICIONADO,
  TOAST_LOGIN_ATUALIZADO,
  TOAST_LOGIN_REMOVIDO,
  ariaAbrirSite,
  ariaCopiarLogin,
  ariaCopiarSite,
  ariaEditarLogin,
  ariaEditarNoCadastro,
  ariaRemoverLogin,
} from "@/lib/logins/textos";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { BotaoCopiarIcone } from "./botao-copiar-icone";
import { ConfirmarRemoverLogin } from "./confirmar-remover-login";
import { FolhaLoginAvulso } from "./folha-login-avulso";

// As ações de texto dos cartões (44 px), no tom dos links do Início.
const CLASSE_DA_ACAO = cn(
  "text-apoio text-acento inline-flex min-h-[44px] items-center rounded-md px-2 font-semibold underline-offset-4",
  "hover:underline focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
);

type Folha = { modo: "novo" } | { modo: "editar"; cartao: CartaoDeLogin };
type Remocao = { cartao: CartaoDeLogin; pendente: boolean; erro: string | null };

// Uma linha do cartão: o rótulo pequeno, o valor (o site, como link quando `href` é seguro) e o copiar.
function LinhaDoCartao({
  rotulo,
  valor,
  href,
  ariaAbrir,
  ariaCopiar,
  dataTestId,
}: {
  rotulo: string;
  valor: string;
  href?: string | null;
  ariaAbrir?: string;
  ariaCopiar: string;
  dataTestId: string;
}) {
  return (
    <div data-testid={dataTestId} className="flex min-w-0 items-center justify-between gap-2">
      <div className="flex min-w-0 flex-col">
        <span className="text-apoio text-muted-foreground font-semibold tracking-[0.05em] uppercase">{rotulo}</span>
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={ariaAbrir}
            className="text-corpo text-acento focus-visible:ring-ring rounded-sm underline underline-offset-4 [overflow-wrap:anywhere] focus-visible:ring-2 focus-visible:outline-none"
          >
            {valor}
          </a>
        ) : (
          <span className="text-corpo text-foreground select-text [overflow-wrap:anywhere]">{valor}</span>
        )}
      </div>
      <BotaoCopiarIcone valor={valor} rotuloAcessivel={ariaCopiar} />
    </div>
  );
}

// A coluna "Logins" da seção "Informações e logins" do Início (quick 261209-fxm, 09/12/2026). Recebe os
// cartões já montados no servidor (`montarCartoesDeLogin`): os fornecedores ativos com Site ou Login
// (editar é no cadastro — o link leva à ficha) e os logins avulsos (adicionar, editar e remover aqui,
// com confirmação). Depois de cada ação que deu certo: o toast e `router.refresh()` — o servidor relê.
// Nenhum campo de senha em lugar nenhum.
export function CartoesDeLogin({ cartoes }: { cartoes: CartaoDeLogin[] }) {
  const router = useRouter();
  const [folha, setFolha] = useState<Folha | null>(null);
  const [remocao, setRemocao] = useState<Remocao | null>(null);
  const [confirmacaoAberta, setConfirmacaoAberta] = useState(false);

  function aoSalvar(modo: "novo" | "editar") {
    setFolha(null);
    toast(modo === "novo" ? TOAST_LOGIN_ADICIONADO : TOAST_LOGIN_ATUALIZADO);
    router.refresh();
  }

  function pedirRemocao(cartao: CartaoDeLogin) {
    setRemocao({ cartao, pendente: false, erro: null });
    setConfirmacaoAberta(true);
  }

  async function confirmarRemocao() {
    if (remocao === null || remocao.pendente) {
      return;
    }
    const { cartao } = remocao;
    setRemocao({ cartao, pendente: true, erro: null });
    let ok = false;
    try {
      const resposta = await removerLoginAvulso({ id: cartao.id });
      ok = resposta.ok;
      if (!resposta.ok) {
        setRemocao({ cartao, pendente: false, erro: resposta.erro });
      }
    } catch {
      setRemocao({ cartao, pendente: false, erro: FRASE_FALHA_AO_REMOVER });
    }
    if (ok) {
      setRemocao({ cartao, pendente: false, erro: null });
      setConfirmacaoAberta(false);
      toast(TOAST_LOGIN_REMOVIDO);
      router.refresh();
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-apoio text-muted-foreground font-semibold tracking-[0.05em] uppercase">{TITULO_LOGINS}</h3>
        <Button
          type="button"
          variant="outline"
          data-testid="inicio-adicionar-login"
          onClick={() => setFolha({ modo: "novo" })}
          className="text-corpo h-auto min-h-[44px] gap-2 px-4 font-semibold"
        >
          <Plus aria-hidden="true" />
          {ROTULO_ADICIONAR_LOGIN}
        </Button>
      </div>

      {cartoes.length === 0 ? (
        <p data-testid="inicio-logins-vazio" className="text-corpo text-muted-foreground">
          {FRASE_VAZIO_LOGINS}
        </p>
      ) : (
        <ul data-testid="inicio-logins" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {cartoes.map((cartao) => (
            <li
              key={cartao.chave}
              data-testid="inicio-login-cartao"
              data-origem={cartao.origem}
              data-id={cartao.id}
              className="border-border flex min-w-0 flex-col gap-2 rounded-lg border p-3"
            >
              <div className="flex min-w-0 flex-wrap items-baseline gap-2">
                <span className="text-corpo text-foreground font-semibold [overflow-wrap:anywhere]">{cartao.nome}</span>
                {cartao.origem === "fornecedor" ? (
                  <span className="text-apoio bg-muted text-muted-foreground rounded-full px-2 py-0.5">
                    {ETIQUETA_FORNECEDOR}
                  </span>
                ) : null}
              </div>

              {cartao.site !== null ? (
                <LinhaDoCartao
                  rotulo={ROTULO_LINHA_SITE}
                  valor={cartao.site}
                  href={cartao.siteHref}
                  ariaAbrir={ariaAbrirSite(cartao.nome)}
                  ariaCopiar={ariaCopiarSite(cartao.nome)}
                  dataTestId="inicio-login-site"
                />
              ) : null}
              {cartao.login !== null ? (
                <LinhaDoCartao
                  rotulo={ROTULO_LINHA_LOGIN}
                  valor={cartao.login}
                  ariaCopiar={ariaCopiarLogin(cartao.nome)}
                  dataTestId="inicio-login-login"
                />
              ) : null}

              <div className="flex flex-wrap justify-end gap-1">
                {cartao.origem === "fornecedor" && cartao.editarHref !== null ? (
                  <Link
                    href={cartao.editarHref}
                    aria-label={ariaEditarNoCadastro(cartao.nome)}
                    data-testid="inicio-login-editar-no-cadastro"
                    className={CLASSE_DA_ACAO}
                  >
                    {ROTULO_EDITAR_NO_CADASTRO}
                  </Link>
                ) : (
                  <>
                    <button
                      type="button"
                      aria-label={ariaEditarLogin(cartao.nome)}
                      data-testid="inicio-login-editar"
                      onClick={() => setFolha({ modo: "editar", cartao })}
                      className={CLASSE_DA_ACAO}
                    >
                      {ROTULO_EDITAR}
                    </button>
                    <button
                      type="button"
                      aria-label={ariaRemoverLogin(cartao.nome)}
                      data-testid="inicio-login-remover"
                      onClick={() => pedirRemocao(cartao)}
                      className={cn(CLASSE_DA_ACAO, "text-erro")}
                    >
                      {ROTULO_REMOVER}
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {folha !== null ? (
        <FolhaLoginAvulso
          editando={
            folha.modo === "editar"
              ? {
                  id: folha.cartao.id,
                  valores: {
                    nome: folha.cartao.nome,
                    site: folha.cartao.site ?? "",
                    login: folha.cartao.login ?? "",
                  },
                }
              : undefined
          }
          aoFechar={() => setFolha(null)}
          aoSalvar={aoSalvar}
        />
      ) : null}

      <ConfirmarRemoverLogin
        aberto={confirmacaoAberta}
        nome={remocao?.cartao.nome ?? null}
        pendente={remocao?.pendente ?? false}
        erro={remocao?.erro ?? null}
        aoConfirmar={() => void confirmarRemocao()}
        aoVoltar={() => setConfirmacaoAberta(false)}
      />
    </div>
  );
}
