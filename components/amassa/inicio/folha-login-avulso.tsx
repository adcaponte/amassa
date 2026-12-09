"use client";

import { useRef, useState, type ReactNode } from "react";

import { criarLoginAvulso, editarLoginAvulso, type ResultadoDoLogin } from "@/lib/logins/acoes";
import { TETO_DO_LOGIN, TETO_DO_NOME, TETO_DO_SITE, type CampoDoLogin } from "@/lib/logins/esquemas";
import {
  DICA_FOLHA,
  FRASE_FALHA_AO_SALVAR,
  PLACEHOLDER_LOGIN,
  PLACEHOLDER_NOME,
  PLACEHOLDER_SITE,
  ROTULO_FECHAR,
  ROTULO_LOGIN,
  ROTULO_NOME,
  ROTULO_SALVANDO,
  ROTULO_SALVAR_LOGIN,
  ROTULO_SITE,
  ROTULO_VOLTAR,
  TITULO_FOLHA_EDITAR,
  TITULO_FOLHA_NOVO,
} from "@/lib/logins/textos";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Folha, FolhaCabecalho, FolhaCorpo, FolhaRodape } from "@/components/amassa/folha";

export type ValoresDoLogin = Record<CampoDoLogin, string>;

const VALORES_VAZIOS: ValoresDoLogin = { nome: "", site: "", login: "" };

// A ordem dos campos na tela — e a ordem em que o foco procura o primeiro com erro.
const ORDEM_DOS_CAMPOS: readonly CampoDoLogin[] = ["nome", "site", "login"];

type DescricaoDoCampo = {
  campo: CampoDoLogin;
  rotulo: string;
  placeholder: string;
  teto: number;
  inputMode?: "url";
};

// Exatamente três campos de texto — Nome, Site, Login. NENHUM de senha (decisão do Theo, 09/12/2026):
// o Login é só o lembrete do que se digita para entrar.
const CAMPOS: readonly DescricaoDoCampo[] = [
  { campo: "nome", rotulo: ROTULO_NOME, placeholder: PLACEHOLDER_NOME, teto: TETO_DO_NOME },
  { campo: "site", rotulo: ROTULO_SITE, placeholder: PLACEHOLDER_SITE, teto: TETO_DO_SITE, inputMode: "url" },
  { campo: "login", rotulo: ROTULO_LOGIN, placeholder: PLACEHOLDER_LOGIN, teto: TETO_DO_LOGIN },
];

// Campo nunca menor que 16 px: o `Input` do shadcn traz `md:text-sm` (14 px a partir de 768 px).
const CLASSE_DO_CAMPO = "text-corpo md:text-corpo min-h-[44px]";
const CLASSE_DO_ROTULO = "text-apoio text-tinta font-semibold";

export type FolhaLoginAvulsoProps = {
  // Ausente = "Adicionar login"; presente = "Editar login" daquele id.
  editando?: { id: string; valores: ValoresDoLogin };
  aoFechar: () => void;
  aoSalvar: (modo: "novo" | "editar") => void;
};

// A folha "Adicionar login" / "Editar login" (quick 261209-fxm), no molde de `FolhaFornecedor`: tela
// toda no celular, `md:max-w-lg` centrada; a validação é do servidor (o Zod dentro da ação); o erro de
// campo aparece embaixo dele, com o foco no primeiro campo com erro, e a folha continua preenchida.
// Enquanto grava: "Salvando…", os botões desabilitados, `aria-busy` e uma guarda síncrona — um toque
// duplo grava UMA vez. Quem usa monta o componente para abrir e o desmonta para fechar.
export function FolhaLoginAvulso({ editando, aoFechar, aoSalvar }: FolhaLoginAvulsoProps) {
  const [valores, setValores] = useState<ValoresDoLogin>(() => editando?.valores ?? VALORES_VAZIOS);
  const [erros, setErros] = useState<Partial<Record<CampoDoLogin, string>>>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);
  const gravandoAgora = useRef(false);
  const campos = useRef<Partial<Record<CampoDoLogin, HTMLInputElement | null>>>({});

  const titulo = editando ? TITULO_FOLHA_EDITAR : TITULO_FOLHA_NOVO;

  function fechar() {
    if (!gravandoAgora.current) {
      aoFechar();
    }
  }

  async function gravar() {
    if (gravandoAgora.current) {
      return;
    }
    gravandoAgora.current = true;
    setGravando(true);
    setErroGeral(null);

    let resposta: ResultadoDoLogin<{ id: string }>;
    try {
      resposta = editando
        ? await editarLoginAvulso({ id: editando.id, ...valores })
        : await criarLoginAvulso(valores);
    } catch {
      resposta = { ok: false, erro: FRASE_FALHA_AO_SALVAR };
    }

    gravandoAgora.current = false;
    setGravando(false);

    if (resposta.ok) {
      aoSalvar(editando ? "editar" : "novo");
      return;
    }
    const errosDosCampos = resposta.campos ?? {};
    setErros(errosDosCampos);
    const primeiro = ORDEM_DOS_CAMPOS.find((campo) => errosDosCampos[campo] !== undefined);
    if (primeiro) {
      campos.current[primeiro]?.focus();
    } else {
      setErroGeral(resposta.erro);
    }
  }

  function mudar(campo: CampoDoLogin, valor: string) {
    setValores((anteriores) => ({ ...anteriores, [campo]: valor }));
    setErros((anteriores) => ({ ...anteriores, [campo]: undefined }));
  }

  function erroDe(campo: CampoDoLogin): ReactNode {
    const mensagem = erros[campo];
    if (mensagem === undefined) {
      return null;
    }
    return (
      <p id={`login-avulso-erro-${campo}`} role="alert" data-testid={`login-avulso-erro-${campo}`} className="text-apoio text-erro">
        {mensagem}
      </p>
    );
  }

  return (
    <Dialog
      open
      onOpenChange={(aberto) => {
        if (!aberto) {
          fechar();
        }
      }}
    >
      <Folha
        data-testid="folha-login-avulso"
        onOpenAutoFocus={(evento) => {
          evento.preventDefault();
          // Foco inicial no Nome só a partir de 768 px — no celular o teclado não sobe sozinho.
          if (window.matchMedia("(min-width: 768px)").matches) {
            campos.current.nome?.focus();
          }
        }}
      >
        <FolhaCabecalho
          titulo={titulo}
          descricao={DICA_FOLHA}
          descricaoVisivel
          aoFechar={fechar}
          rotuloFechar={ROTULO_FECHAR}
          fecharDesabilitado={gravando}
          dataTestIdFechar="folha-login-avulso-fechar"
          classeTitulo="min-w-0 break-words"
        />

        <form
          noValidate
          onSubmit={(evento) => {
            evento.preventDefault();
            // O diálogo vai para o <body> pelo portal, mas o `submit` do React sobe pela árvore do
            // React — parar aqui (molde de `folha-fornecedor.tsx`).
            evento.stopPropagation();
            void gravar();
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <FolhaCorpo>
            {CAMPOS.map(({ campo, rotulo, placeholder, teto, inputMode }) => (
              <div key={campo} className="flex min-w-0 flex-col gap-2">
                <label htmlFor={`login-avulso-${campo}`} className={CLASSE_DO_ROTULO}>
                  {rotulo}
                </label>
                <Input
                  id={`login-avulso-${campo}`}
                  ref={(elemento) => {
                    campos.current[campo] = elemento;
                  }}
                  data-testid={`login-avulso-${campo}`}
                  type="text"
                  inputMode={inputMode}
                  autoComplete="off"
                  maxLength={teto}
                  placeholder={placeholder}
                  aria-describedby={erros[campo] !== undefined ? `login-avulso-erro-${campo}` : undefined}
                  aria-invalid={erros[campo] !== undefined}
                  value={valores[campo]}
                  onChange={(evento) => mudar(campo, evento.target.value)}
                  className={CLASSE_DO_CAMPO}
                />
                {erroDe(campo)}
              </div>
            ))}
          </FolhaCorpo>

          <FolhaRodape erro={erroGeral} dataTestIdErro="login-avulso-erro-geral" className="gap-2">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                data-testid="login-avulso-voltar"
                disabled={gravando}
                onClick={fechar}
                className="text-corpo h-auto min-h-[52px] px-6 font-semibold"
              >
                {ROTULO_VOLTAR}
              </Button>
              <Button
                type="submit"
                data-testid="login-avulso-salvar"
                disabled={gravando}
                aria-busy={gravando ? "true" : undefined}
                className="text-corpo h-auto min-h-[52px] flex-1 px-6 font-semibold whitespace-normal"
              >
                {gravando ? ROTULO_SALVANDO : ROTULO_SALVAR_LOGIN}
              </Button>
            </div>
          </FolhaRodape>
        </form>
      </Folha>
    </Dialog>
  );
}
