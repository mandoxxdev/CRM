import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import { hojeLocalISO } from '../../utils/dataLocal';
import { formatarMoedaBR, lerValorBR } from '../../utils/moeda';
import { formatDateBR } from '../../utils/formatDate';
import { faltaDa, formatarReais, fraseDoErro, pagamentosDa, reaisNaFrase } from './tiposDeConta';
import '../compras/FornecedorModal.css';
import '../compras/FornecedorForm.css';

const centavos = (v) => Math.round((Number(v) || 0) * 100);
/** Vazio vale zero; texto que nao e valor -> null. */
const lerOpcional = (texto) => (String(texto || '').trim() === '' ? 0 : lerValorBR(texto));

/**
 * Financeiro 1 e 3 (RN-F1.05/06, RN-F3.01 a 09) — a janela "Pagar" / "Receber". O valor vem com o que falta (pagar tudo, como antes) e pode
 * ser menor (a baixa em parte); juros/multa e desconto sao opcionais, e o total pago de fato aparece embaixo. Se a conta ja tem pagamentos,
 * eles aparecem com **Desfazer** em cada um. A recusa do servidor aparece dentro da janela. Esc fecha, o Tab nao sai dela, o clique no
 * fundo nao fecha, e o foco volta ao botao.
 */
const BaixaModal = ({ tipo, conta, onFeita, onDesfeito, onFechar }) => {
  const falta = faltaDa(conta, tipo);
  const [data, setData] = useState(hojeLocalISO());
  const [valor, setValor] = useState(formatarMoedaBR(falta));
  const [juros, setJuros] = useState('');
  const [desconto, setDesconto] = useState('');
  const [pagamentos, setPagamentos] = useState([]);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const janelaRef = useRef(null);
  const enviandoRef = useRef(false);
  const fecharRef = useRef(onFechar);
  fecharRef.current = onFechar;

  useEffect(() => {
    const antes = document.activeElement;
    const campo = janelaRef.current.querySelector('input');
    campo.focus();
    const aoTeclar = (e) => {
      if (e.key === 'Escape') { fecharRef.current(); return; }
      if (e.key !== 'Tab') return;
      const focaveis = [...janelaRef.current.querySelectorAll('button, input')].filter((x) => !x.disabled);
      const [primeiro, ultimo] = [focaveis[0], focaveis[focaveis.length - 1]];
      const dentro = janelaRef.current.contains(document.activeElement);
      if (e.shiftKey && (!dentro || document.activeElement === primeiro)) { e.preventDefault(); ultimo.focus(); }
      if (!e.shiftKey && (!dentro || document.activeElement === ultimo)) { e.preventDefault(); primeiro.focus(); }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => {
      window.removeEventListener('keydown', aoTeclar);
      if (antes && document.contains(antes) && antes.focus) antes.focus();
    };
  }, []);

  useEffect(() => {
    if (!pagamentosDa(conta, tipo)) return undefined;
    let vale = true;
    api.get(`/financeiro/${tipo.rota}/${conta.id}`)
      .then((r) => { if (vale) setPagamentos((r.data && r.data.pagamentos) || []); })
      .catch(() => {}); // sem a lista, a janela ainda paga
    return () => { vale = false; };
  }, [conta, tipo]);

  const principal = lerValorBR(valor);
  const j = lerOpcional(juros);
  const d = lerOpcional(desconto);
  const total = principal !== null && j !== null && d !== null ? (centavos(principal) + centavos(j) - centavos(d)) / 100 : null;

  const confirmar = async (e) => {
    e.preventDefault();
    if (enviandoRef.current) return;
    if (!data) { setErro(`Informe a ${tipo.data}.`); return; }
    if (data > hojeLocalISO()) { setErro(`A ${tipo.data} não pode ser futura.`); return; }
    if (principal === null || principal <= 0) { setErro(`Informe o valor do ${tipo.lancamento}, maior que zero.`); return; }
    if (centavos(principal) > centavos(falta)) { setErro(`O valor passa do que falta ${tipo.verbo}: ${reaisNaFrase(falta)}.`); return; }
    if (j === null) { setErro('Informe os juros ou a multa em reais, como 12,50.'); return; }
    if (d === null) { setErro('Informe o desconto em reais, como 12,50.'); return; }
    if (centavos(d) > centavos(principal) + centavos(j)) { setErro('O desconto não pode ser maior que o valor mais os juros.'); return; }
    setErro('');
    // o valor so vai quando nao e o que falta: sem ele, o servidor paga o restante (a baixa total de antes)
    const corpo = { data, updated_at: conta.updated_at };
    if (centavos(principal) !== centavos(falta)) corpo.valor = principal;
    if (j) corpo.juros = j;
    if (d) corpo.desconto = d;
    enviandoRef.current = true;
    setSalvando(true);
    try {
      const r = await api.post(`/financeiro/${tipo.rota}/${conta.id}/baixa`, corpo);
      onFeita(r && r.data);
    } catch (err) {
      setErro(fraseDoErro(err));
      enviandoRef.current = false;
      setSalvando(false);
    }
  };

  const desfazer = async (p) => {
    if (enviandoRef.current) return;
    if (!window.confirm(`Desfazer o ${tipo.lancamento} de ${reaisNaFrase(p.principal)} de ${formatDateBR(p.data)}?`)) return;
    enviandoRef.current = true;
    setSalvando(true);
    try {
      await api.delete(`/financeiro/${tipo.rota}/${conta.id}/pagamentos/${p.id}`);
      onDesfeito();
    } catch (err) {
      setErro(fraseDoErro(err));
      enviandoRef.current = false;
      setSalvando(false);
    }
  };

  const dinheiro = (id, rotulo, v, setV, obrigatorio) => (
    <div className="form-group">
      <label htmlFor={id}>{rotulo}{obrigatorio && <> <span className="obrigatorio">*</span></>}</label>
      <input id={id} type="text" inputMode="decimal" value={v} placeholder="0,00" onChange={(e) => setV(e.target.value)}
        onBlur={() => { const x = lerValorBR(v); if (String(v).trim() && x !== null) setV(formatarMoedaBR(x)); }} />
    </div>
  );

  return createPortal(
    <div className="fornecedor-modal-overlay">
      <div ref={janelaRef} className="fornecedor-modal" style={{ maxWidth: pagamentos.length > 0 ? 700 : 560 }} role="dialog" aria-modal="true" aria-labelledby="baixa-titulo" data-testid="baixa-modal">
        <div className="fornecedor-modal-topo">
          <h2 id="baixa-titulo">{`${tipo.acao} conta`}</h2>
          <button type="button" className="fornecedor-modal-fechar" onClick={onFechar} aria-label="Fechar">×</button>
        </div>
        <div className="fornecedor-modal-corpo">
          <form className="fornecedor-form" onSubmit={confirmar} noValidate>
            <p className="baixa-resumo">
              <strong>{conta.descricao}</strong>{conta[tipo.pessoa] ? ` — ${conta[tipo.pessoa]}` : ''}<br />
              <span className="baixa-valor">{formatarReais(conta.valor)}</span>
              {centavos(falta) !== centavos(conta.valor) && <><br /><span data-testid="baixa-falta">{`Falta ${tipo.verbo}: ${formatarReais(falta)}`}</span></>}
            </p>
            {pagamentos.length > 0 && (
              <div className="baixa-pagamentos-rolagem"><table className="baixa-pagamentos" data-testid="baixa-pagamentos">
                <thead><tr><th>Data</th><th>Valor</th><th>Juros/multa</th><th>Desconto</th><th>{tipo.total}</th><th>Quem</th><th /></tr></thead>
                <tbody>
                  {pagamentos.map((p) => (
                    <tr key={p.id}>
                      <td>{formatDateBR(p.data)}</td><td>{formatarReais(p.principal)}</td><td>{p.juros ? formatarReais(p.juros) : '-'}</td>
                      <td>{p.desconto ? formatarReais(p.desconto) : '-'}</td><td>{formatarReais(p.valor_pago)}</td><td>{p.usuario_nome || '-'}</td>
                      <td><button type="button" className="btn-secondary" disabled={salvando} onClick={() => desfazer(p)}>Desfazer</button></td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            )}
            <div className="form-group">
              <label htmlFor="baixa-data">{tipo.rotuloData} <span className="obrigatorio">*</span></label>
              <input id="baixa-data" type="date" min="2000-01-01" max={hojeLocalISO()} value={data} onChange={(e) => setData(e.target.value)} />
            </div>
            {dinheiro('baixa-valor', `Valor do ${tipo.lancamento}`, valor, setValor, true)}
            {dinheiro('baixa-juros', 'Juros ou multa', juros, setJuros)}
            {dinheiro('baixa-desconto', 'Desconto', desconto, setDesconto)}
            <p className="baixa-total" data-testid="baixa-total">{`${tipo.total}: ${total === null ? '-' : formatarReais(total)}`}</p>
            {erro && <p className="fornecedor-form-erro" role="alert">{erro}</p>}
            <div className="form-actions">
              <button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button>
              <button type="submit" className="btn-primary" disabled={salvando}>{salvando ? 'Salvando...' : tipo.acao}</button>
            </div>
          </form>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default BaixaModal;
