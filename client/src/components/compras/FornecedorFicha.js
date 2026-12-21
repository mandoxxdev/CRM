import React, { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'react-toastify';
import { FiSave, FiSearch, FiLoader, FiImage, FiTrash2 } from 'react-icons/fi';
import api from '../../services/api';
import { mascararTelefoneDigitando, mascararTelefoneCompleto } from '../../utils/telefone';
import {
  somenteDigitos, formatarCNPJ, formatarCNPJCompleto, formatarCEP, validarCNPJ, camposDaConsultaCNPJ, mesclarSoVazios,
  AVISO_CNPJ_INVALIDO, avisoCnpjDuplicado, cnpjSoComDigitos, fornecedoresComMesmoCnpj, nomeNoAvisoCnpj,
} from '../../utils/cnpj';
import { formatarCPF, validarCPF, CPF_INVALIDO, CPF_E_CNPJ } from '../../utils/cpf';
import { emailsForaDoFormato, avisoEmailForaDoFormato } from '../../utils/email';
import { getFotoUrlFornecedor, uploadFotoFornecedor, recusaDaFotoFornecedor, TIPOS_FOTO_FORNECEDOR } from './fotoFornecedor';
import './FornecedorForm.css';

/**
 * O corpo da ficha do fornecedor (Etapa 34), sem cabeçalho de página e sem navegação.
 *
 * Etapa 173 (RN-173.01, RN-173.09): saiu de `FornecedorForm` para servir a dois donos — a página
 * `/compras/fornecedores/novo` e `/editar/:id` (que navega e mostra o toast) e a janela do F2
 * (`FornecedorModal`), aberta de dentro do pedido de compra, da cotação e do grupo homologado, que
 * não pode navegar: o comprador perderia o pedido que estava digitando.
 *
 * Quem decide o que fazer depois de salvar é o chamador: `onSalvo` recebe o corpo enviado com o
 * `id` (o do 201 no cadastro, o da rota na edição) e o `status`. O toast também é do chamador.
 *
 * Regras (grep RN-34 no plano docs/superpowers/plans/2026-10-06-crm-etapa34-ficha-do-fornecedor.md):
 *  - dois telefones: da EMPRESA (`telefone`) e do VENDEDOR (`telefone_vendedor`, coluna nova);
 *    "Contato" virou "Nome do vendedor" (mesma coluna `contato`);
 *  - CNPJ: sair do campo com 14 dígitos válidos consulta sozinho só no cadastro NOVO; a lupa
 *    consulta sempre. Na edição preenche SÓ os campos vazios — o que o usuário digitou fica;
 *  - CEP: sair do campo com 8 dígitos consulta a ViaCEP (proxy /api/cep) e preenche
 *    endereço/cidade/estado, só os vazios;
 *  - o corpo do POST/PUT são as 13 colunas da ficha (+ `status` na edição). O servidor trata
 *    `''` como "limpar", então mandar tudo é o certo aqui — a semântica "ausente não mexe"
 *    existe para o modal antigo, não para esta tela.
 *  - Etapa 263 (RN-263.01 a 04): a FOTO. Mostra a gravada (a mesma do grupo homologado), escolhe/troca com prévia
 *    e envia AO SALVAR, depois de o fornecedor gravar (no cadastro novo o id só existe depois), pela mesma rota do
 *    grupo (`uploadFotoFornecedor`). "Tirar foto" manda `foto: null` no PUT — a chave só vai nesse caso: o
 *    servidor recusa qualquer outro valor, e mandá-la sempre travaria o salvar de quem tem foto. `onSalvo` só
 *    depois do envio (a página navega e o F2 fecha) e o Salvar fica travado até lá (sem segundo POST).
 */

const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR',
  'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

const FORM_VAZIO = {
  razao_social: '', nome_fantasia: '', cnpj: '', cpf: '', inscricao_estadual: '', contato: '', email: '',
  telefone: '', telefone_vendedor: '', endereco: '', cidade: '', estado: '', cep: '', grupo_id: '',
  status: 'ativo',
};

/** As 13 chaves do contrato (seção 4 do design), na ordem do contrato, + o `cpf` da Etapa 192. */
const CHAVES_CONTRATO = [
  'razao_social', 'nome_fantasia', 'cnpj', 'cpf', 'inscricao_estadual', 'contato', 'email', 'telefone',
  'telefone_vendedor', 'endereco', 'cidade', 'estado', 'cep', 'grupo_id',
];

/**
 * Etapa 192 (RN-192.05) — os textos livres saem em maiúsculas. Na tela é o CSS (`fornecedor-maiusculas`,
 * text-transform) que mostra em maiúsculas enquanto digita — trocar o valor a cada tecla jogaria o cursor
 * para o fim de quem corrige no meio. No envio o corpo já vai em maiúsculas (o servidor também converte),
 * para o pedido/cotação que abriu o F2 mostrar o nome como ficou gravado.
 */
const CHAVES_MAIUSCULAS = ['razao_social', 'nome_fantasia', 'inscricao_estadual', 'contato', 'endereco', 'cidade', 'estado'];
const CLASSE_MAIUSCULAS = 'fornecedor-maiusculas';

const texto = (v) => (v == null ? '' : String(v));

/** Linha do GET /:id → estado do formulário (máscaras aplicadas ao carregar). */
function formDoServidor(f) {
  return {
    ...FORM_VAZIO,
    razao_social: texto(f.razao_social),
    nome_fantasia: texto(f.nome_fantasia),
    cnpj: formatarCNPJCompleto(texto(f.cnpj)),
    cpf: texto(f.cpf),
    inscricao_estadual: texto(f.inscricao_estadual),
    contato: texto(f.contato),
    email: texto(f.email),
    telefone: mascararTelefoneCompleto(f.telefone),
    telefone_vendedor: mascararTelefoneCompleto(f.telefone_vendedor),
    endereco: texto(f.endereco),
    cidade: texto(f.cidade),
    estado: texto(f.estado).toUpperCase(),
    cep: formatarCEP(texto(f.cep)),
    grupo_id: f.grupo_id != null ? String(f.grupo_id) : '',
    status: texto(f.status) || 'ativo',
  };
}

/** Sobrescreve com os valores NÃO vazios — é o preenchimento do cadastro novo. */
function sobreporNaoVazios(form, novos) {
  const r = { ...form };
  Object.keys(novos).forEach((k) => {
    if (texto(novos[k]).trim()) r[k] = novos[k];
  });
  return r;
}

const Campo = ({ id, label, children, obrigatorio, className }) => (
  <div className={`form-group${className ? ` ${className}` : ''}`}>
    <label htmlFor={id}>{label}{obrigatorio && <span className="obrigatorio"> *</span>}</label>
    {children}
  </div>
);

const FornecedorFicha = ({
  fornecedorId, grupoIdInicial, grupoTravado = false, onSalvo, onCancelar, autoFocar = false,
}) => {
  const editando = Boolean(fornecedorId);

  // RN-173.08: no grupo homologado a ficha nasce com o grupo escolhido.
  const [form, setForm] = useState(() => (
    grupoIdInicial != null && grupoIdInicial !== '' ? { ...FORM_VAZIO, grupo_id: String(grupoIdInicial) } : FORM_VAZIO
  ));
  const [grupos, setGrupos] = useState([]);
  // Etapa 100 (RN-100.04): so com a lista CARREGADA da para afirmar que um grupo_id "nao esta entre os
  // ativos" — falha ou atraso do GET deixaria um grupo ativo marcado como desativado.
  const [gruposCarregados, setGruposCarregados] = useState(false);
  const [carregando, setCarregando] = useState(editando);
  const [salvando, setSalvando] = useState(false);
  const [buscandoCnpj, setBuscandoCnpj] = useState(false);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [erro, setErro] = useState('');
  const razaoRef = useRef(null);
  // Etapa 263: a foto gravada (nome do arquivo), a escolhida e ainda não enviada, a prévia dela e o "tirar" marcado.
  const [fotoGravada, setFotoGravada] = useState(null);
  const [fotoArquivo, setFotoArquivo] = useState(null);
  const [fotoPrevia, setFotoPrevia] = useState(null);
  const [tirarFoto, setTirarFoto] = useState(false);
  const [erroFoto, setErroFoto] = useState('');
  const fotoInputRef = useRef(null);
  const fotoEscolhaRef = useRef(0);

  const grupoDesativado = gruposCarregados && form.grupo_id !== ''
    && !grupos.some((g) => String(g.id) === String(form.grupo_id));

  useEffect(() => {
    let vivo = true;
    api.get('/compras/grupos')
      .then((r) => { if (vivo) { setGrupos(Array.isArray(r.data) ? r.data : []); setGruposCarregados(true); } })
      .catch(() => { if (vivo) setGrupos([]); });
    return () => { vivo = false; };
  }, []);

  useEffect(() => {
    if (!editando) return undefined;
    let vivo = true;
    setCarregando(true);
    api.get(`/compras/fornecedores/${fornecedorId}`)
      .then((r) => { if (vivo) { setForm(formDoServidor(r.data || {})); setFotoGravada(r.data?.foto_src || null); } })
      .catch((e) => {
        if (vivo) setErro(e?.response?.data?.error || 'Não foi possível carregar o fornecedor');
      })
      .finally(() => { if (vivo) setCarregando(false); });
    return () => { vivo = false; };
  }, [editando, fornecedorId]);

  // Na janela do F2 o cursor vai direto para a razão social (RN-173.01): quem apertou F2 vai digitar.
  useEffect(() => {
    if (autoFocar && !carregando) razaoRef.current?.focus();
  }, [autoFocar, carregando]);

  const set = (campo, valor) => setForm((prev) => ({ ...prev, [campo]: valor }));

  /* ── Etapa 305: aviso de CNPJ (RN-305.07/08, B103) — só aviso, o salvar não muda ── */
  // RN-305.07: 14 dígitos que não conferem avisam na hora; incompleto só depois de sair do campo (digitar de novo esconde).
  const [cnpjSaiu, setCnpjSaiu] = useState(false);
  const [cnpjDuplicados, setCnpjDuplicados] = useState([]);
  const digitosCnpj = somenteDigitos(form.cnpj);
  const cnpjConferivel = digitosCnpj.length > 0 && cnpjSoComDigitos(form.cnpj);
  const cnpjValido = digitosCnpj.length === 14 && validarCNPJ(digitosCnpj);
  const avisoCnpjInvalido = cnpjConferivel && !cnpjValido && (digitosCnpj.length === 14 || cnpjSaiu);
  // RN-305.08: com 14 dígitos válidos (digitados, colados, da consulta ou já gravados ao abrir a edição) procura OUTRO fornecedor
  // com os mesmos dígitos. Falha da leitura = sem aviso; resposta de um CNPJ anterior é ignorada (`vivo`).
  const cnpjParaConferir = cnpjConferivel && cnpjValido ? digitosCnpj : '';
  useEffect(() => {
    setCnpjDuplicados([]);
    if (!cnpjParaConferir) return undefined;
    let vivo = true;
    Promise.resolve()
      .then(() => api.get('/compras/fornecedores'))
      .then((r) => { if (vivo) setCnpjDuplicados(fornecedoresComMesmoCnpj(r?.data, cnpjParaConferir, fornecedorId)); })
      .catch(() => {});
    return () => { vivo = false; };
  }, [cnpjParaConferir, fornecedorId]);

  /* ── Etapa 306: aviso de e-mail fora do formato (RN-306.05/06, B106) — só aviso, o salvar não muda ── */
  // Digitando, não avisa; ao sair do campo, sim. Valor que chega sem digitação (edição aberta, consulta do CNPJ) avisa direto.
  const [emailDigitando, setEmailDigitando] = useState(false);
  const emailsRuins = emailsForaDoFormato(form.email);
  const avisoEmail = !emailDigitando && emailsRuins.length > 0;

  /* ── CNPJ ─────────────────────────────────────────────────────────── */
  const buscarCNPJ = useCallback(async (cnpjMascarado) => {
    const digitos = somenteDigitos(cnpjMascarado);
    if (digitos.length !== 14 || !validarCNPJ(digitos)) {
      toast.error('CNPJ inválido. Verifique os dígitos.');
      return;
    }
    setBuscandoCnpj(true);
    try {
      const resp = await api.get(`/cnpj/${digitos}`);
      const data = resp?.data?.data;
      if (!resp?.data?.success || !data) throw new Error('sem dados');
      const novos = camposDaConsultaCNPJ(data);
      // Edição: só os vazios (RN-34.03). Novo: preenche tudo que a consulta trouxe.
      setForm((prev) => (editando ? mesclarSoVazios(prev, novos) : sobreporNaoVazios(prev, novos)));
    } catch (e) {
      toast.error('Não foi possível consultar o CNPJ');
    } finally {
      setBuscandoCnpj(false);
    }
  }, [editando]);

  // F2 da revisão: no cadastro novo, um segundo blur no MESMO CNPJ re-consultava e sobrepunha o
  // endereço que o usuário já tinha corrigido. O blur só consulta quando o CNPJ mudou; a lupa
  // continua consultando sempre.
  const ultimoCnpjConsultado = useRef('');
  const onBlurCNPJ = () => {
    const digitos = somenteDigitos(form.cnpj);
    if (editando || digitos.length !== 14 || !validarCNPJ(digitos)) return;
    if (ultimoCnpjConsultado.current === digitos) return;
    ultimoCnpjConsultado.current = digitos;
    buscarCNPJ(form.cnpj);
  };

  /* ── CEP ──────────────────────────────────────────────────────────── */
  const buscarCEP = useCallback(async (cepMascarado) => {
    const digitos = somenteDigitos(cepMascarado);
    if (digitos.length !== 8) return;
    setBuscandoCep(true);
    try {
      const resp = await api.get(`/cep/${digitos}`);
      const d = resp?.data || {};
      const novos = {
        endereco: [d.logradouro, d.bairro].map((v) => texto(v).trim()).filter(Boolean).join(', '),
        cidade: texto(d.cidade),
        estado: texto(d.estado).toUpperCase(),
      };
      // Sempre só os vazios (RN-34.04): o CEP completa, não substitui.
      setForm((prev) => mesclarSoVazios(prev, novos));
    } catch (e) {
      if (e?.response?.status === 404) toast.error('CEP não encontrado');
      else toast.error('Não foi possível consultar o CEP');
    } finally {
      setBuscandoCep(false);
    }
  }, []);

  /* ── foto (Etapa 263) ───────────────────────────────────────────── */
  const escolherFoto = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const recusa = recusaDaFotoFornecedor(file);
    if (recusa) {
      // RN-263.02: a anterior (gravada ou já escolhida) continua; o input limpa para a mesma escolha poder ser refeita.
      setErroFoto(recusa);
      e.target.value = '';
      return;
    }
    setErroFoto('');
    setFotoArquivo(file);
    setTirarFoto(false);
    fotoEscolhaRef.current += 1;
    const escolha = fotoEscolhaRef.current;
    const reader = new FileReader();
    reader.onload = (ev) => { if (fotoEscolhaRef.current === escolha) setFotoPrevia(ev.target.result); };
    reader.readAsDataURL(file);
  };

  const tirarAFoto = () => {
    fotoEscolhaRef.current += 1;
    setFotoArquivo(null);
    setFotoPrevia(null);
    setErroFoto('');
    setTirarFoto(true);
    if (fotoInputRef.current) fotoInputRef.current.value = '';
  };

  const urlDaFoto = fotoPrevia || (!tirarFoto && fotoGravada ? getFotoUrlFornecedor(fotoGravada) : null);
  const temFotoNaTela = Boolean(fotoArquivo || urlDaFoto);

  /* ── submit ───────────────────────────────────────────────────────── */
  const handleSubmit = async (e) => {
    e.preventDefault();
    // O submit da janela não pode subir para o <form> do pedido que a abriu: o React propaga
    // eventos pela árvore de componentes mesmo quando o DOM está num portal.
    e.stopPropagation();
    setErro('');
    if (!form.razao_social.trim()) {
      setErro('Razão social é obrigatória');
      return;
    }
    // Etapa 192 (RN-192.02/03): as mesmas recusas do servidor, antes de mandar.
    const temCpf = Boolean(form.cpf.trim());
    if (temCpf && !validarCPF(form.cpf)) {
      setErro(CPF_INVALIDO);
      return;
    }
    if (temCpf && form.cnpj.trim()) {
      setErro(CPF_E_CNPJ);
      return;
    }
    const corpo = {};
    CHAVES_CONTRATO.forEach((k) => {
      let v = k === 'razao_social' ? form[k].trim() : form[k];
      if (CHAVES_MAIUSCULAS.includes(k)) v = texto(v).toLocaleUpperCase('pt-BR');
      corpo[k] = v;
    });
    if (editando) corpo.status = form.status;
    // RN-263.03: a chave só vai para TIRAR (e só se nenhuma foto nova foi escolhida depois — a nova vence).
    if (editando && tirarFoto && !fotoArquivo && fotoGravada) corpo.foto = null;

    setSalvando(true);
    let salvo = null;
    try {
      if (editando) {
        await api.put(`/compras/fornecedores/${fornecedorId}`, corpo);
        salvo = { ...corpo, id: Number(fornecedorId) };
      } else {
        const r = await api.post('/compras/fornecedores', corpo);
        salvo = { ...corpo, id: r?.data?.id, status: 'ativo' };
      }
      // RN-263.01/04: a foto vai depois de o fornecedor gravar; se falhar, o fornecedor fica salvo e a tela diz.
      // Fase 5: o POST sem id (resposta fora do contrato) não perde a foto em silêncio.
      if (fotoArquivo && !salvo.id) toast.error('Foto não pôde ser salva, mas o fornecedor foi salvo');
      if (fotoArquivo && salvo.id) {
        try {
          await uploadFotoFornecedor(salvo.id, fotoArquivo);
        } catch (errFoto) {
          const motivo = errFoto?.response?.data?.error || errFoto?.message;
          toast.error(motivo ? `Foto não pôde ser salva, mas o fornecedor foi salvo: ${motivo}` : 'Foto não pôde ser salva, mas o fornecedor foi salvo');
        }
      }
    } catch (err) {
      setErro(err?.response?.data?.error || err?.message || 'Erro ao salvar fornecedor');
    } finally {
      setSalvando(false);
    }
    if (salvo && onSalvo) onSalvo(salvo);
  };

  return (
    <>
      {erro && <div role="alert" className="fornecedor-form-erro">{erro}</div>}

      {carregando ? (
        <div className="fornecedor-form-carregando">Carregando…</div>
      ) : (
        <form className="fornecedor-form" onSubmit={handleSubmit} noValidate>
          <section className="form-section">
            <h2>Identificação</h2>
            <div className="form-grid">
              <Campo id="fornecedor-razao" label="Razão social" obrigatorio className="span-2">
                <input id="fornecedor-razao" data-testid="fornecedor-razao" type="text" className={CLASSE_MAIUSCULAS} ref={razaoRef}
                  value={form.razao_social} onChange={(e) => set('razao_social', e.target.value)}
                  autoComplete="organization" />
              </Campo>
              <Campo id="fornecedor-fantasia" label="Nome fantasia">
                <input id="fornecedor-fantasia" data-testid="fornecedor-fantasia" type="text" className={CLASSE_MAIUSCULAS}
                  value={form.nome_fantasia} onChange={(e) => set('nome_fantasia', e.target.value)} />
              </Campo>
              <Campo id="fornecedor-cnpj" label="CNPJ">
                <div className="input-com-botao">
                  <input id="fornecedor-cnpj" data-testid="fornecedor-cnpj" type="text" inputMode="numeric"
                    value={form.cnpj} onChange={(e) => { setCnpjSaiu(false); set('cnpj', formatarCNPJ(e.target.value)); }}
                    onBlur={() => { setCnpjSaiu(true); onBlurCNPJ(); }} placeholder="00.000.000/0000-00" maxLength={18}
                    disabled={buscandoCnpj} />
                  <button type="button" className="btn-buscar-cnpj" title="Buscar dados do CNPJ"
                    aria-label="Buscar dados do CNPJ" onClick={() => buscarCNPJ(form.cnpj)}
                    disabled={buscandoCnpj}>
                    {buscandoCnpj ? <FiLoader className="girando" /> : <FiSearch />}
                  </button>
                </div>
                {/* Etapa 305: role="status", não "alert" — o alert é o erro do salvar, e isto não impede salvar (B103). */}
                {avisoCnpjInvalido && (
                  <div role="status" data-testid="aviso-cnpj-invalido" className="fornecedor-aviso-campo">{AVISO_CNPJ_INVALIDO}</div>
                )}
                {cnpjDuplicados.length > 0 && (
                  <div role="status" data-testid="aviso-cnpj-duplicado" className="fornecedor-aviso-campo">
                    {avisoCnpjDuplicado(cnpjDuplicados.map(nomeNoAvisoCnpj).join(', '))}
                  </div>
                )}
              </Campo>
              {/* Etapa 192 (RN-192.01): fornecedor pessoa física. CPF ou CNPJ, não os dois (RN-192.03). */}
              <Campo id="fornecedor-cpf" label="CPF">
                <input id="fornecedor-cpf" data-testid="fornecedor-cpf" type="text" inputMode="numeric"
                  value={form.cpf} onChange={(e) => set('cpf', formatarCPF(e.target.value))}
                  placeholder="000.000.000-00" maxLength={14} />
              </Campo>
              <Campo id="fornecedor-ie" label="Inscrição estadual">
                <input id="fornecedor-ie" data-testid="fornecedor-ie" type="text" className={CLASSE_MAIUSCULAS}
                  value={form.inscricao_estadual} onChange={(e) => set('inscricao_estadual', e.target.value)} />
              </Campo>
              <Campo id="fornecedor-grupo" label="Grupo homologado">
                {/* RN-173.08: aberta do grupo homologado, a ficha cadastra NAQUELE grupo — trocar aqui
                    faria o fornecedor salvo não aparecer na lista que o usuário está olhando. */}
                <select id="fornecedor-grupo" data-testid="fornecedor-grupo" disabled={grupoTravado}
                  value={form.grupo_id} onChange={(e) => set('grupo_id', e.target.value)}>
                  <option value="">Sem grupo</option>
                  {/* Etapa 100 (G1, RN-100.04): desativar o grupo NAO desvincula o fornecedor (B45), e a
                      lista so traz grupos ativos. Sem esta opcao o navegador mostrava "Sem grupo" enquanto
                      o state guardava o id e o salvar o regravava — a tela mentia. */}
                  {grupoDesativado && (
                    <option value={form.grupo_id}>{`Grupo desativado (#${form.grupo_id})`}</option>
                  )}
                  {grupos.map((g) => <option key={g.id} value={String(g.id)}>{g.nome}</option>)}
                </select>
              </Campo>
              {editando && (
                <Campo id="fornecedor-status" label="Status">
                  <select id="fornecedor-status" data-testid="fornecedor-status"
                    value={form.status} onChange={(e) => set('status', e.target.value)}>
                    <option value="ativo">Ativo</option>
                    <option value="inativo">Inativo</option>
                  </select>
                </Campo>
              )}
            </div>
          </section>

          <section className="form-section">
            <h2>Contato</h2>
            <div className="form-grid">
              <Campo id="fornecedor-contato" label="Nome do vendedor">
                <input id="fornecedor-contato" data-testid="fornecedor-contato" type="text" className={CLASSE_MAIUSCULAS}
                  value={form.contato} onChange={(e) => set('contato', e.target.value)} />
              </Campo>
              <Campo id="fornecedor-telefone" label="Telefone da empresa">
                <input id="fornecedor-telefone" data-testid="fornecedor-telefone" type="tel"
                  value={form.telefone} onChange={(e) => set('telefone', mascararTelefoneDigitando(e.target.value))}
                  placeholder="(00) 0000-0000" />
              </Campo>
              <Campo id="fornecedor-telefone-vendedor" label="Telefone do vendedor">
                <input id="fornecedor-telefone-vendedor" data-testid="fornecedor-telefone-vendedor" type="tel"
                  value={form.telefone_vendedor}
                  onChange={(e) => set('telefone_vendedor', mascararTelefoneDigitando(e.target.value))}
                  placeholder="(00) 00000-0000" />
              </Campo>
              <Campo id="fornecedor-email" label="E-mail">
                <input id="fornecedor-email" data-testid="fornecedor-email" type="email"
                  value={form.email} onChange={(e) => { setEmailDigitando(true); set('email', e.target.value); }}
                  onBlur={() => setEmailDigitando(false)} />
                {/* Etapa 306: role="status", como os do CNPJ — não impede salvar (B106). */}
                {avisoEmail && (
                  <div role="status" data-testid="aviso-email-invalido" className="fornecedor-aviso-campo">{avisoEmailForaDoFormato(emailsRuins)}</div>
                )}
              </Campo>
            </div>
          </section>

          <section className="form-section">
            <h2>Endereço</h2>
            <div className="form-grid">
              <Campo id="fornecedor-cep" label="CEP">
                <div className="input-com-botao">
                  <input id="fornecedor-cep" data-testid="fornecedor-cep" type="text" inputMode="numeric"
                    value={form.cep} onChange={(e) => set('cep', formatarCEP(e.target.value.slice(0, 9)))}
                    onBlur={() => buscarCEP(form.cep)} placeholder="00000-000" maxLength={9}
                    disabled={buscandoCep} />
                  <button type="button" className="btn-buscar-cep" title="Buscar endereço pelo CEP"
                    aria-label="Buscar endereço pelo CEP" onClick={() => buscarCEP(form.cep)}
                    disabled={buscandoCep}>
                    {buscandoCep ? <FiLoader className="girando" /> : <FiSearch />}
                  </button>
                </div>
              </Campo>
              <Campo id="fornecedor-endereco" label="Endereço" className="span-2">
                <input id="fornecedor-endereco" data-testid="fornecedor-endereco" type="text" className={CLASSE_MAIUSCULAS}
                  value={form.endereco} onChange={(e) => set('endereco', e.target.value)}
                  placeholder="Logradouro, número - complemento, bairro" />
              </Campo>
              <Campo id="fornecedor-cidade" label="Cidade">
                <input id="fornecedor-cidade" data-testid="fornecedor-cidade" type="text" className={CLASSE_MAIUSCULAS}
                  value={form.cidade} onChange={(e) => set('cidade', e.target.value)} />
              </Campo>
              <Campo id="fornecedor-estado" label="Estado">
                <select id="fornecedor-estado" data-testid="fornecedor-estado"
                  value={form.estado} onChange={(e) => set('estado', e.target.value)}>
                  <option value="">—</option>
                  {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                </select>
              </Campo>
            </div>
          </section>

          {/* Etapa 263 (RN-263.01): a mesma foto do grupo homologado. */}
          <section className="form-section">
            <h2>Foto</h2>
            <div className="fornecedor-foto">
              <div className="fornecedor-foto-quadro">
                {urlDaFoto ? (
                  <img src={urlDaFoto} alt="Foto do fornecedor" data-testid="fornecedor-foto-previa" />
                ) : (
                  <span className="fornecedor-foto-vazia">{tirarFoto && fotoGravada ? 'A foto sai ao salvar' : 'Sem foto'}</span>
                )}
              </div>
              <div className="fornecedor-foto-acoes">
                <label className="btn-secondary fornecedor-foto-escolher" htmlFor="fornecedor-foto-input">
                  <FiImage /> {temFotoNaTela ? 'Trocar foto' : 'Escolher foto'}
                </label>
                <input id="fornecedor-foto-input" data-testid="fornecedor-foto-input" type="file" ref={fotoInputRef}
                  accept={TIPOS_FOTO_FORNECEDOR.join(',')} onChange={escolherFoto} disabled={salvando} hidden />
                {temFotoNaTela && (
                  <button type="button" className="btn-secondary" data-testid="fornecedor-foto-tirar" onClick={tirarAFoto}
                    disabled={salvando}>
                    <FiTrash2 /> Tirar foto
                  </button>
                )}
                <small>JPG, PNG, GIF ou WEBP · até 10 MB. A foto é gravada ao salvar.</small>
                {erroFoto && <div className="fornecedor-foto-erro" data-testid="fornecedor-foto-erro">{erroFoto}</div>}
              </div>
            </div>
          </section>

          <div className="form-actions">
            <button type="button" className="btn-secondary" onClick={onCancelar} disabled={salvando}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={salvando}>
              <FiSave /> {salvando ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </form>
      )}
    </>
  );
};

export default FornecedorFicha;
