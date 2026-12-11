// Ordem das categorias num seletor que mostra "Área · Categoria" (pedido do Theo, 11/12/2026: "coloca
// a área na frente e a categoria depois, assim todas Geral vão ficar em sequência"). Módulo puro: recebe
// o rótulo da área já resolvido por quem chama (cada módulo tem a sua cópia de ROTULO_AREA, D-15).

export function ordenarPorAreaENome<T extends { nome: string; area: string }>(
  categorias: readonly T[],
  rotuloDaArea: (area: T["area"]) => string,
): T[] {
  return [...categorias].sort(
    (a, b) =>
      rotuloDaArea(a.area).localeCompare(rotuloDaArea(b.area), "pt-BR") ||
      a.nome.localeCompare(b.nome, "pt-BR"),
  );
}
