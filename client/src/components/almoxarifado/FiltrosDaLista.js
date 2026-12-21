import React, { useEffect, useMemo, useState } from 'react';
import { avisoDoPeriodoInvertido, dataPronta } from '../../utils/periodo';

/**
 * Etapa 377 (RN-377.01 a .05; B1862 a B1865) — os filtros das listas do Almoxarifado (Movimentações, Devoluções, Histórico de inspeções,
 * Remessas a terceiros): o material pelo código ou nome, o fornecedor/terceiro onde existe e o período De/Até. Quem filtra é o servidor,
 * sobre a lista inteira; a tela só manda os parâmetros.
 *
 * `params` é null enquanto o período estiver invertido: a lista fica a do último filtro válido, com o aviso (a frase do servidor). O ano
 * pela metade (0002, 0020 enquanto se digita) não filtra. O texto espera 300 ms parado antes de buscar.
 */
const VAZIO = { busca: '', fornecedor: '', data_inicio: '', data_fim: '' };

export function useFiltrosDaLista({ chaveFornecedor = 'fornecedor', espera = 300 } = {}) {
  const [filtros, setFiltros] = useState(VAZIO);
  const [assentados, setAssentados] = useState(VAZIO);
  useEffect(() => {
    const t = setTimeout(() => setAssentados(filtros), espera);
    return () => clearTimeout(t);
  }, [filtros, espera]);
  const aviso = avisoDoPeriodoInvertido({ data_inicio: dataPronta(filtros.data_inicio), data_fim: dataPronta(filtros.data_fim) });
  const params = useMemo(() => {
    const p = {
      busca: assentados.busca.trim(),
      [chaveFornecedor]: assentados.fornecedor.trim(),
      data_inicio: dataPronta(assentados.data_inicio),
      data_fim: dataPronta(assentados.data_fim),
    };
    if (avisoDoPeriodoInvertido(p)) return null;
    Object.keys(p).forEach((k) => { if (!p[k]) delete p[k]; });
    return p;
  }, [assentados, chaveFornecedor]);
  const set = (campo, valor) => setFiltros((f) => ({ ...f, [campo]: valor }));
  const limpar = () => { setFiltros(VAZIO); setAssentados(VAZIO); };
  const ativo = Object.values(filtros).some((v) => String(v).trim());
  return { filtros, set, limpar, aviso, params, ativo };
}

/** A barra: o que a tela tem a mais (tipo, OS, status) vem em `children`, antes dos campos comuns. */
export function FiltrosDaLista({ f, material = true, fornecedor = null, children, outrosAtivos = false, onLimpar }) {
  return (
    <>
      <div className="almox-filters almox-filtros-da-lista">
        {children}
        {material && (
          <input className="almox-input almox-filtro-texto" type="search" aria-label="Filtrar por material" placeholder="Material (código ou nome)"
            value={f.filtros.busca} onChange={(e) => f.set('busca', e.target.value)} />
        )}
        {fornecedor && (
          <input className="almox-input almox-filtro-texto" type="search" aria-label={`Filtrar por ${fornecedor.toLowerCase()}`}
            placeholder={fornecedor} value={f.filtros.fornecedor} onChange={(e) => f.set('fornecedor', e.target.value)} />
        )}
        {[['data_inicio', 'De'], ['data_fim', 'Até']].map(([k, rotulo]) => (
          <label key={k} className="almox-filtro-data">
            {rotulo}
            <input type="date" className="almox-input" aria-label={rotulo === 'De' ? 'Data inicial' : 'Data final'}
              value={f.filtros[k]} onChange={(e) => f.set(k, e.target.value)} />
          </label>
        ))}
        {(f.ativo || outrosAtivos) && (
          <button type="button" className="btn-almox-secondary" onClick={() => { f.limpar(); if (onLimpar) onLimpar(); }}>Limpar filtros</button>
        )}
      </div>
      {f.aviso && <p className="almox-aviso-periodo" role="alert" data-testid="periodo-invertido">{f.aviso}</p>}
    </>
  );
}
