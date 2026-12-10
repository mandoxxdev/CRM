/**
 * Etapa 324 (RN-324.07, B131) — o editor "Dividir entre destinos", dentro de "detalhes" do item do pedido de compra.
 *
 * Cada linha: Destino (OS da lista, departamento da lista ou Estoque geral), Quantidade e o Custo (quantidade × preço unitário do
 * item, só mostrado: o servidor calcula de novo na leitura). Embaixo, quanto falta distribuir. O item dividido não tem a OS do item
 * (a coluna OS da linha mostra "dividido"); "Desfazer divisão" volta ao item de um destino só.
 */
import React from 'react';
import { FiPlus, FiTrash2 } from 'react-icons/fi';
import {
  TIPOS_DE_DESTINO, novoDestino, faltaDistribuir, somaDosDestinos, custoDaParte, formatarQtd, estaDividido,
} from './regrasDaDivisao';

const formatarReais = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v) || 0);

/** A situação da divisão em uma frase. */
export function literalSituacao(item) {
  const falta = faltaDistribuir(item);
  const un = item.unidade || 'UN';
  if (falta > 0) return `Falta distribuir ${formatarQtd(falta)} ${un}.`;
  if (falta < 0) return `Os destinos passaram ${formatarQtd(-falta)} ${un} da quantidade do item.`;
  return `Distribuído: ${formatarQtd(somaDosDestinos(item.destinos))} ${un}, igual à quantidade do item.`;
}

/**
 * Props: `item` (a linha da tela), `osDisponiveis` (as OS que o item pode escolher: `[{ id, numero_os, cliente_nome }]`),
 * `setores` (`[{ id, nome }]`), `disabled`, `onChange(destinos)`, `osDoItem` (o id da OS que o item tinha, para o 1o destino).
 */
export default function DivisaoDoItem({ item, osDisponiveis, setores, disabled, onChange, osDoItem }) {
  const mid = item.material_id;
  const destinos = item.destinos || [];
  const trocar = (chave, campos) => onChange(destinos.map((d) => (d.chave === chave ? { ...d, ...campos } : d)));

  if (!estaDividido(item)) {
    return (
      <div className="pedido-form-divisao">
        <button
          type="button"
          className="btn-secondary"
          data-testid={`dividir-item-${mid}`}
          disabled={disabled}
          onClick={() => onChange([osDoItem
            ? novoDestino({ tipo: 'os', os_id: String(osDoItem.id), os_numero: String(osDoItem.numero_os || ''), quantidade: String(item.quantidade || '') })
            : novoDestino({ tipo: 'estoque', quantidade: String(item.quantidade || '') })])}
        >
          Dividir entre destinos
        </button>
        <small> várias OS, um departamento ou o estoque geral, cada um com a sua quantidade (o fornecedor continua vendo um item só)</small>
      </div>
    );
  }

  const falta = faltaDistribuir(item);
  return (
    <div className="pedido-form-divisao" data-testid={`divisao-item-${mid}`}>
      <span className="pedido-form-divisao-titulo">Destinos deste item</span>
      <table className="pedido-form-divisao-tabela">
        <thead><tr><th>Destino</th><th>Quantidade</th><th>Custo</th><th aria-label="Remover" /></tr></thead>
        <tbody>
          {destinos.map((d, i) => {
            const osNaLista = osDisponiveis.some((o) => String(o.id) === String(d.os_id));
            const setorNaLista = setores.some((s) => s.nome === d.setor);
            return (
              <tr key={d.chave}>
                <td>
                  <select
                    data-testid={`destino-tipo-${mid}-${i}`}
                    className="filter-select"
                    aria-label={`Tipo do destino ${i + 1}`}
                    disabled={disabled}
                    value={d.tipo}
                    onChange={(ev) => trocar(d.chave, { tipo: ev.target.value, os_id: '', os_numero: '', setor: '' })}
                  >
                    {TIPOS_DE_DESTINO.map((t) => <option key={t.valor} value={t.valor}>{t.rotulo}</option>)}
                  </select>
                  {d.tipo === 'os' && (
                    <select
                      data-testid={`destino-os-${mid}-${i}`}
                      className="filter-select"
                      aria-label={`OS do destino ${i + 1}`}
                      disabled={disabled}
                      value={d.os_id}
                      onChange={(ev) => {
                        const os = osDisponiveis.find((o) => String(o.id) === ev.target.value);
                        trocar(d.chave, { os_id: ev.target.value, os_numero: os ? String(os.numero_os || '') : '' });
                      }}
                    >
                      <option value="">Escolha a OS</option>
                      {d.os_id !== '' && !osNaLista && <option value={d.os_id}>{`OS ${d.os_numero || `#${d.os_id}`} (gravada)`}</option>}
                      {osDisponiveis.map((o) => (
                        <option key={o.id} value={String(o.id)}>{o.cliente_nome ? `${o.numero_os} — ${o.cliente_nome}` : o.numero_os}</option>
                      ))}
                    </select>
                  )}
                  {d.tipo === 'setor' && (
                    <select
                      data-testid={`destino-setor-${mid}-${i}`}
                      className="filter-select"
                      aria-label={`Departamento do destino ${i + 1}`}
                      disabled={disabled}
                      value={d.setor}
                      onChange={(ev) => trocar(d.chave, { setor: ev.target.value })}
                    >
                      <option value="">Escolha o departamento</option>
                      {d.setor !== '' && !setorNaLista && <option value={d.setor}>{`${d.setor} (gravado)`}</option>}
                      {setores.map((s) => <option key={s.id} value={s.nome}>{s.nome}</option>)}
                    </select>
                  )}
                </td>
                <td>
                  <input
                    data-testid={`destino-qtd-${mid}-${i}`}
                    type="number"
                    min="0"
                    step="any"
                    aria-label={`Quantidade do destino ${i + 1}`}
                    disabled={disabled}
                    value={d.quantidade}
                    onChange={(ev) => trocar(d.chave, { quantidade: ev.target.value })}
                    style={{ width: 90 }}
                  />
                  {' '}{item.unidade || 'UN'}
                </td>
                <td data-testid={`destino-custo-${mid}-${i}`}>{formatarReais(custoDaParte(d.quantidade, item.valor_unitario))}</td>
                <td>
                  <button
                    type="button"
                    className="btn-icon btn-danger"
                    data-testid={`destino-remover-${mid}-${i}`}
                    title="Tirar este destino"
                    disabled={disabled}
                    onClick={() => onChange(destinos.filter((x) => x.chave !== d.chave))}
                  >
                    <FiTrash2 />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p data-testid={`divisao-situacao-${mid}`} className={falta === 0 ? 'pedido-form-divisao-ok' : 'pedido-form-divisao-falta'}>
        {literalSituacao(item)}
      </p>
      <div className="pedido-form-divisao-acoes">
        <button
          type="button"
          className="btn-secondary"
          data-testid={`destino-adicionar-${mid}`}
          disabled={disabled}
          onClick={() => onChange([...destinos, novoDestino({ quantidade: falta > 0 ? String(falta) : '' })])}
        >
          <FiPlus /> Destino
        </button>
        <button
          type="button"
          className="btn-secondary"
          data-testid={`desfazer-divisao-${mid}`}
          disabled={disabled}
          onClick={() => onChange([])}
        >
          Desfazer divisão
        </button>
      </div>
    </div>
  );
}
