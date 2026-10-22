import { GRUPOS_MUSCULARES, type GrupoMuscular } from "@/lib/dominio/constantes";
import {
  SOZINHO,
  combinacaoAposTrocarPrincipal,
  obterCombinacoesValidas,
  rotuloOpcaoCombinacao,
} from "@/lib/dominio/combinacoes";

interface Props {
  principal: GrupoMuscular;
  combinacao: string;
  onChange: (principal: GrupoMuscular, combinacao: string) => void;
  /** Prefixo dos ids/aria-labels; permite várias instâncias na mesma página. */
  id: string;
  /** Versão enxuta (ciclo semanal): sem rótulos visíveis e controles menores. */
  compacto?: boolean;
}

/** Grupo principal + combinação reativa. Trocar o principal redefine a combinação se ela deixar de valer. */
export function SeletorCombinacao({ principal, combinacao, onChange, id, compacto }: Props) {
  const classe = compacto ? "campo h-10 px-2 text-sm" : "campo";
  return (
    <>
      <div>
        {!compacto && (
          <label className="rotulo" htmlFor={`${id}-principal`}>
            Grupo principal
          </label>
        )}
        <select
          id={`${id}-principal`}
          aria-label={compacto ? "Grupo principal" : undefined}
          className={classe}
          value={principal}
          onChange={(e) => {
            const g = e.target.value as GrupoMuscular;
            onChange(g, combinacaoAposTrocarPrincipal(g, combinacao));
          }}
        >
          {GRUPOS_MUSCULARES.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      </div>
      <div>
        {!compacto && (
          <label className="rotulo" htmlFor={`${id}-combinacao`}>
            Combinação
          </label>
        )}
        <select
          id={`${id}-combinacao`}
          aria-label={compacto ? "Combinação" : undefined}
          className={classe}
          value={combinacao}
          onChange={(e) => onChange(principal, e.target.value)}
        >
          {obterCombinacoesValidas(principal).map((c) => (
            <option key={c} value={c}>
              {compacto && c !== SOZINHO ? `+ ${c}` : rotuloOpcaoCombinacao(principal, c)}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
