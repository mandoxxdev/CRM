import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useParams, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getEffectiveUser } from '../../services/permissionsCache';
import { podeGravarConfigAlmox } from '../../utils/systemPermissions';
import api from '../../services/api';
import { useCategoriasMaterial } from '../../hooks/useCategoriasMaterial';
import FornecedoresDoMaterial from '../compras/FornecedoresDoMaterial';
import AnexosDocumento from './AnexosDocumento';
import { resolveMaterialPhotoUrl } from '../../utils/resolveMaterialPhotoUrl';
import { formatLocalizacaoLabel } from '../../utils/localizacaoLabel';
import { toast } from 'react-toastify';
import { FiSave, FiArrowLeft, FiImage, FiRefreshCw } from 'react-icons/fi';
import AvisoDaListaRecusada, { OpcaoForaDaLista } from './AvisoDaListaRecusada';
import { ROTAS_ALMOXARIFADO, AVISO_CADASTRO_NO_COMPRAS, UNIDADES_MATERIAL as UNIDADES } from './rotasCadastroMaterial';
import './Almoxarifado.css';

// Etapa 26: a lista de categorias saiu daqui (era uma de três cópias hardcoded) e passou a vir
// de GET /almoxarifado/categorias, via useCategoriasMaterial.

// Etapa 315: a lista de unidades mora em rotasCadastroMaterial.js (a janela "Novo material" do pedido usa a mesma).

const CLASSES_ABC = ['A', 'B', 'C'];

// Etapa 35 (RN-35.03): legenda da classe ABC. NÃO há definição escrita no projeto — este é o
// significado usual (curva de Pareto) e está marcado como dúvida D-35 em
// docs/compras-novidades-por-etapa.md. Trocar a definição é editar esta constante; o teste e o
// manual do sistema (§2.5) citam o mesmo texto.
export const LEGENDA_ABC = {
  A: 'itens de maior valor ou consumo: poucos itens que concentram a maior parte do valor em estoque; contagem e reposição mais frequentes.',
  B: 'intermediários: valor e giro médios; controle normal.',
  C: 'muitos itens de baixo valor: controle simplificado, contagem menos frequente.',
};

// Cada seção do formulário é um "cartão" com o mesmo visual (Task 6 — reorganização em seções).
const sectionCardStyle = { background: 'var(--gmp-surface)', border: '1px solid var(--gmp-border)', borderRadius: 12, padding: 24 };

// Checkboxes de controle (Etapa 2, Task 4) — a API tolera boolean ou 0/1 (FlagSchema) e o PUT
// normaliza via MATERIAL_BOOL_FIELDS; aqui guardamos boolean puro no state do form.
const CONTROLE_CHECKS = [
  { field: 'controle_lote', label: 'Controle por lote' },
  { field: 'controle_serie', label: 'Controle por número de série', hint: 'Exigirá um número de série por unidade na entrada e na saída' },
  { field: 'controle_validade', label: 'Controle de validade' },
  { field: 'controle_corrida', label: 'Controle de corrida' },
  { field: 'controle_certificado', label: 'Requer certificado' },
  { field: 'requer_inspecao', label: 'Requer inspeção' },
  { field: 'requer_foto', label: 'Requer foto' },
];

// Etapa 125 (D (124), RN-08; B805): as colunas que o PUT leva como LIDAS em `campos_lidos` — as que esta tela mostra e o
// servidor grava, fora os controles de lote/série (`controles_lidos`) e a família/subfamília (`familia_lida`). A mesma lista do
// servidor (services/almoxarifado/camposLidos.js), na ordem da tela; o contrato congelado no plano da Etapa 125.
export const CAMPOS_LIDOS = [
  'codigo', 'nome', 'descricao', 'descricao_tecnica', 'categoria', 'tipo_material', 'material_critico',
  'proprietario_cliente_id', 'fabricante', 'codigo_fabricante', 'marca', 'modelo', 'norma', 'material_construtivo',
  'peso_unitario', 'dimensoes', 'ncm', 'aplicacao', 'especificacoes', 'observacoes', 'unidade', 'quantidade_minima',
  'quantidade_maxima', 'ponto_reposicao', 'lote_economico', 'localizacao_padrao_id', 'controle_validade', 'controle_corrida',
  'controle_certificado', 'requer_inspecao', 'requer_foto', 'classe_abc', 'custo_unitario', 'unidade_compra',
  'fator_conversao_compra', 'fornecedor_principal', 'codigo_fornecedor',
  // Etapa 178 (I4): o CA do EPI — a mesma lista do servidor (camposLidos.js), para o 409 de edicao concorrente cobrir o CA.
  'ca_numero', 'ca_validade',
  // Etapa 323 (RN-323.01): o IPI do cadastro — a mesma lista do servidor.
  'ipi_percentual',
  // Etapa 361 (RN-361.01): os dias de uso do EPI — a mesma lista do servidor.
  'epi_dias_uso',
];

// Etapa 110 (RN-11): a frase sob o "Saldo Inicial" no cadastro novo quando o material tem um controle que o cadastro não
// informa (lote, série), exige inspeção ou é de cliente — o servidor recusa o saldo inicial desses (RN-02).
export const AVISO_SALDO_INICIAL = 'Material com lote, série, inspeção ou de cliente nasce com saldo 0 — a entrada é lançada depois, em Movimentações ou pelo Recebimento.';

// Etapa 192 (RN-192.10): `rotas` decide por onde o formulario fala com o servidor (ver rotasCadastroMaterial.js) — o Compras
// usa as portas dele e esconde foto, saldo inicial e os atalhos para Configuracoes do Almoxarifado.
// Etapa 193 (RN-193.01): `rotas.somenteLeitura` (ROTAS_ALMOXARIFADO_CONSULTA) e a ficha "Ver" do Almoxarifado — o MESMO formulario,
// com tudo desligado (`<fieldset disabled>`), sem Salvar e sem enviar foto: o cadastro e feito em Compras -> Materiais.
// Etapa 254 (RN-254.14): o aviso do formulário de edição pelo Compras para o material marcado "cadastro a completar".
export const AVISO_FORM_CADASTRO_A_COMPLETAR = 'Cadastro a completar: este material foi criado pelo Almoxarifado (sobra ou remessa '
  + 'a terceiros) só com código, nome, unidade e família. Complete o cadastro e salve — ao salvar, o aviso sai.';

// Etapa 263 (RN-263.06 a 08): Descrição, Aplicação e Especificações Técnicas saíram do cadastro (pedido de 25/11/2026). As colunas
// ficam: o material que já tem texto mostra-o só para leitura, e o POST/PUT NÃO manda as três chaves — ausente, o servidor
// preserva o gravado, e a conferência de edição concorrente não recusa um campo que a tela não mostra mais.
export const CAMPOS_RETIRADOS = [
  { campo: 'descricao', rotulo: 'Descrição' },
  { campo: 'aplicacao', rotulo: 'Aplicação' },
  { campo: 'especificacoes', rotulo: 'Especificações Técnicas' },
];

const TextoAntigoSoLeitura = ({ campo, rotulo, valor }) => {
  if (!String(valor || '').trim()) return null;
  return (
    <div className="almox-field almox-form-full" data-testid={`material-retirado-${campo}`}>
      <div className="almox-label">{rotulo} (campo retirado — só leitura)</div>
      <div style={{ whiteSpace: 'pre-wrap', fontSize: '0.85rem', padding: '8px 10px', borderRadius: 8,
        background: 'var(--gmp-surface, #f6f6f6)', border: '1px dashed var(--gmp-border, rgba(0,0,0,0.15))' }}>
        {valor}
      </div>
    </div>
  );
};

const MaterialAlmoxarifadoForm = ({ rotas = ROTAS_ALMOXARIFADO }) => {
  const somenteLeitura = !!rotas.somenteLeitura;
  const { user } = useAuth();
  // Etapa 126 (C261, RN-11; Fase 2 M5): "cadastre em Configuracoes" so para quem o SERVIDOR deixa cadastrar familia e localizacao —
  // o administrador do sistema sem perfil abria a tela pelo canConfigureAlmox e recebia 403 la. Os outros: "solicite a um administrador".
  const isAdmin = podeGravarConfigAlmox(getEffectiveUser(user));
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isEdit = !!id;
  // Etapa 310 (RN-AM.01/04): os anexos do material — incluidos e removidos no Compras (rotas proprias, 50 MB); na consulta do
  // Almoxarifado, so ver e baixar (rotas do almoxarifado, que recusam incluir e remover anexo de material).
  const portaAnexosCompras = useMemo(() => (rotas.modulo === 'compras' && id ? {
    listar: `/compras/materiais/cadastro/${id}/anexos`,
    enviar: `/compras/materiais/cadastro/${id}/anexos`,
    arquivo: (anexoId) => `/compras/materiais/cadastro/${id}/anexos/${anexoId}/arquivo`,
    remover: (anexoId) => `/compras/materiais/cadastro/${id}/anexos/${anexoId}`,
    podeEditar: !somenteLeitura,
    accept: 'application/pdf,image/jpeg,image/png,image/webp,.xlsx,.docx,'
      + 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    limiteMb: 50,
    permissoes: rotas.api.permissoes,
  } : null), [rotas.modulo, id, somenteLeitura]);
  const fileInputRef = useRef();
  // Conta as escolhas de foto: o FileReader de uma escolha cuja foto foi RECUSADA nao repinta o preview.
  const fotoTentativaRef = useRef(0);
  // Etapa 116 (C233, RN-06): os controles de lote e serie DE QUANDO O MATERIAL FOI CARREGADO — vao no PUT como
  // `controles_lidos`, e o servidor recusa (409) o salvar que desfaria o controle que outra pessoa mudou enquanto o
  // formulario estava aberto. Ref, e nao o state: marcar a caixa antes de salvar muda o `form`, nao o que foi lido.
  const controlesLidosRef = useRef(null);
  // Etapa 124 (D (123), RN-07): o mesmo para a família e a subfamília — vão no PUT como `familia_lida`, e o servidor recusa
  // (409) o salvar que desfaria a família ou a subfamília que outra pessoa mudou depois que o formulário abriu.
  const familiaLidaRef = useRef(null);
  // Etapa 125 (D (124), RN-08): o mesmo para os outros campos — os valores CRUS do material carregado (como o GET devolveu:
  // null fica null, número fica número; chave ausente vai null), em `campos_lidos`. Editar o formulário não muda o lido.
  const camposLidosRef = useRef(null);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [localizacoes, setLocalizacoes] = useState([]);
  const [almoxarifados, setAlmoxarifados] = useState([]);
  // Filtro de apoio para achar a localização: NÃO vai no payload, só estreita o select
  // abaixo. Localização continua opcional, então este campo também é.
  const [almoxSelecionado, setAlmoxSelecionado] = useState('');
  const [familias, setFamilias] = useState([]);
  // Etapa 100 (G10, RN-100.06b): a família GRAVADA no material, como veio do servidor. É ela — e
  // não `form.familia_id`, que muda quando o usuário escolhe — que decide se o select destrava.
  const [familiaGravadaId, setFamiliaGravadaId] = useState('');
  // Fase 5 (X6): o nome do dono gravado (do detalhe), para mostrar sem pedir a lista de clientes (desde a 193, so na consulta).
  const [donoNome, setDonoNome] = useState(null);
  // Etapa 254 (RN-254.14): o material criado pelo Almoxarifado (sobra/remessa) que ainda não foi completado — o aviso só no Compras.
  const [cadastroACompletar, setCadastroACompletar] = useState(false);
  const [loadingFamilias, setLoadingFamilias] = useState(true);
  const [loadingLocalizacoes, setLoadingLocalizacoes] = useState(true);
  const [localizacaoInativa, setLocalizacaoInativa] = useState(null);
  const [materialLocInfo, setMaterialLocInfo] = useState(null);
  const [fotoPreview, setFotoPreview] = useState(null);
  const [uploadingFoto, setUploadingFoto] = useState(false);
  const [savedId, setSavedId] = useState(null);
  // Etapa 8: lista de clientes da seção "Propriedade". Vem de /clientes (rota core, fora do
  // módulo) — por isso a falha não trava a tela: sem a lista o select fica só com "GMP (estoque
  // próprio)" e o cadastro de material continua funcionando, que é o caminho comum.
  // Etapa 156 (RN-156.02, C366): a falha continua sem travar o cadastro, mas deixa de ser calada — o erro fica guardado e o aviso sob
  // o seletor diz o motivo (o portao das listas, o banco ocupado); o dono atual fora da lista aparece como "Cliente #<id> — fora da lista".
  const [clientes, setClientes] = useState([]);
  const [erroClientes, setErroClientes] = useState(null);
  // Etapa 26 (RN-01): o catálogo do cliente, ponto único de busca compartilhado com as duas
  // telas de listagem.
  const { categorias, erro: erroCategorias } = useCategoriasMaterial(rotas.api.categorias);
  // Etapa 216 (RN-216.01): o Tipo de Material vem do cadastro de tipos (Compras -> Tipos de Material), pela porta do modulo. O hook
  // das categorias serve: o GET devolve linhas com `nome`.
  const { categorias: tiposMaterial, linhas: tiposMaterialLinhas } = useCategoriasMaterial(rotas.api.tiposMaterial);
  // Etapa 238 (RN-238.02): o tipo ligado por `tipo_material_id` (o formulario nao o edita) — uma das marcas de EPI do servidor.
  const [tipoMaterialIdGravado, setTipoMaterialIdGravado] = useState(null);

  const [form, setForm] = useState({
    codigo: '',
    nome: '',
    descricao: '',
    // Etapa 26 (RN-07): NASCE VAZIO. O default era 'CONSUMÍVEL', que não está no catálogo —
    // todo material criado sem tocar no campo nascia fora dele, em silêncio. Descartado usar a
    // primeira do catálogo: classificaria material como 'Aço carbono' por acidente de ordenação
    // alfabética, que é a mesma mentira com outra roupa.
    categoria: '',
    unidade: 'UN',
    familia_id: searchParams.get('familia_id') || '',
    // Etapa 37 (RN-37.07): o link "Adicionar item" da subfamília (aba Famílias) traz os dois.
    // Se a sub da URL não for filha da família da URL, `loadFamilias` zera — ver lá.
    subfamilia_id: searchParams.get('subfamilia_id') || '',
    localizacao_padrao_id: '',
    quantidade_atual: '',
    quantidade_minima: '',
    quantidade_maxima: '',
    custo_unitario: '',
    fornecedor_principal: '',
    codigo_fornecedor: '',
    ncm: '',
    // Etapa 323 (RN-323.01): a aliquota de IPI do cadastro, que o pedido de compra sugere. '' = sem IPI (vai null).
    ipi_percentual: '',
    especificacoes: '',
    observacoes: '',

    // ── Classificação adicional (Etapa 2, Task 4/6) ──
    tipo_material: '',
    material_critico: false,

    // ── Propriedade (Etapa 8) ──
    // '' = GMP (estoque próprio). O servidor guarda NULL nesse caso — proprietario_cliente_id
    // é NÚMERO ou null, nunca uma flag 0/1 como os campos de controle acima.
    proprietario_cliente_id: '',

    // ── Dados técnicos ──
    fabricante: '',
    codigo_fabricante: '',
    peso_unitario: '',
    dimensoes: '',
    material_construtivo: '',
    norma: '',
    marca: '',
    modelo: '',
    aplicacao: '',
    descricao_tecnica: '',

    // ── EPI (Etapa 178, RN-178.01/04): o Certificado de Aprovação que a entrega exige vigente. Vazio vira null no payload. ──
    ca_numero: '',
    ca_validade: '',
    // Etapa 361 (RN-361.01, B1783): os dias de uso do EPI (a troca prevista na ficha). Vazio vira null no payload.
    epi_dias_uso: '',

    // ── Estoque e reposição ──
    ponto_reposicao: '',
    lote_economico: '',

    // ── Controles ──
    controle_lote: false,
    controle_serie: false,
    controle_validade: false,
    controle_corrida: false,
    controle_certificado: false,
    requer_inspecao: false,
    requer_foto: false,

    // ── Unidades e custos ──
    // Etapa 35 (RN-35.01): `unidade_consumo` e `fator_conversao_consumo` saíram do state de
    // propósito. O spread `...form` no submit leva TODA chave do state, e '' na chave faria o
    // PUT gravar vazio por cima do que está no banco; sem a chave o servidor preserva a coluna.
    classe_abc: '',
    unidade_compra: '',
    fator_conversao_compra: ''
  });

  useEffect(() => {
    loadLocalizacoes();
    loadAlmoxarifados();
    loadFamilias();
    if (isEdit) {
      loadMaterial();
    } else if (searchParams.get('familia_id')) {
      loadProximoCodigo(searchParams.get('familia_id'));
    } else {
      loadProximoCodigo();
    }
  }, [id]);

  // Flag `cancelado` (padrão do módulo): o material pode ser trocado pela navegação antes da
  // resposta chegar, e um setState depois do unmount é warning — e com CI=true, erro de build.
  // Fase 5 (X6): `GET /clientes` exige Comercial/Almoxarifado/Operacional e o comprador so com o Compras tomava erro no seletor.
  // Etapa 193 (RN-193.05): cada porta diz de onde vem a lista (`rotas.api.clientes`; no Compras, a lista minima sob o gate do
  // cadastro). Sem seletor (`rotas.proprietario` false — a consulta do Almoxarifado) a lista nao e pedida.
  useEffect(() => {
    if (!rotas.proprietario) return undefined;
    let cancelado = false;
    api.get(rotas.api.clientes)
      .then((r) => { if (!cancelado) { setClientes(Array.isArray(r.data) ? r.data : []); setErroClientes(null); } })
      .catch((e) => { if (!cancelado) { setClientes([]); setErroClientes(e); } });
    return () => { cancelado = true; };
  }, [rotas.proprietario, rotas.api.clientes]);

  const loadFamilias = async () => {
    setLoadingFamilias(true);
    try {
      const res = await api.get(rotas.api.familias);
      const lista = res.data || [];
      setFamilias(lista);
      // RN-37.07: "S fora de R → ignorada" NÃO acontece sozinho. O <select> exibiria "— nenhuma —"
      // (S não está nas opções) enquanto o state guardaria S e o submit mandaria `subfamilia_id: S`
      // → 400 "Subfamília inválida". A limpeza é AQUI, com a lista em mãos — não num
      // `useEffect([familias])` sem guarda, que rodaria com a lista vazia e apagaria o S válido
      // antes da resposta chegar. Só no cadastro: na edição a sub vem do próprio material.
      if (!isEdit) {
        setForm(f => {
          if (!f.subfamilia_id) return f;
          const filhaDaFamilia = lista.some(x => String(x.id) === String(f.subfamilia_id)
            && String(x.parent_id) === String(f.familia_id));
          return filhaDaFamilia ? f : { ...f, subfamilia_id: '' };
        });
      }
    } catch (err) {
      const status = err.response?.status;
      if (status === 403) {
        toast.error(rotas.modulo === 'compras'
          ? 'Sem permissão para cadastrar material. Solicite acesso a um administrador.'
          : 'Sem permissão no módulo Almoxarifado. Solicite acesso a um administrador.');
      } else {
        toast.error('Erro ao carregar famílias. Reinicie o servidor e tente novamente.');
      }
    } finally {
      setLoadingFamilias(false);
    }
  };

  const loadAlmoxarifados = async () => {
    try {
      const res = await api.get(rotas.api.almoxarifados);
      setAlmoxarifados(res.data || []);
    } catch { /* silencioso: sem a lista o select fica vazio e a localização segue editável */ }
  };

  const loadLocalizacoes = async () => {
    setLoadingLocalizacoes(true);
    try {
      const res = await api.get(rotas.api.localizacoes);
      setLocalizacoes(res.data || []);
    } catch {
      toast.error('Erro ao carregar localizações');
    } finally {
      setLoadingLocalizacoes(false);
    }
  };

  const localizacoesOptions = useMemo(() => {
    const options = [...localizacoes];
    if (localizacaoInativa && !options.some(l => l.id === localizacaoInativa.id)) {
      options.push(localizacaoInativa);
    }
    return options.sort((a, b) => {
      const setorCmp = (a.setor || '').localeCompare(b.setor || '', 'pt-BR');
      if (setorCmp !== 0) return setorCmp;
      const parentCmp = (a.parent_id || 0) - (b.parent_id || 0);
      if (parentCmp !== 0) return parentCmp;
      const subCmp = (a.subgrupo || '').localeCompare(b.subgrupo || '', 'pt-BR');
      if (subCmp !== 0) return subCmp;
      return (a.codigo || '').localeCompare(b.codigo || '', 'pt-BR');
    });
  }, [localizacoes, localizacaoInativa]);

  const almoxarifadosAtivos = useMemo(
    () => almoxarifados.filter(a => a.ativo !== 0),
    [almoxarifados]
  );

  // Etapa 26, RN-04 — o cerne desta etapa, e o ponto onde ela pode estragar dado do cliente.
  //
  // O <select> é CONTROLADO por state. Quando o valor do state não está entre as opções, o React
  // não dispara onChange e o navegador exibe a PRIMEIRA opção: a tela mostra 'Aço carbono'
  // enquanto o payload segue mandando 'CONSUMÍVEL'. Reproduzido nesta base — o material 78 do
  // teste (categoria 'MATERIAL DE SOLDA') exibia 'CONSUMÍVEL'. A tela mente sobre o que está no
  // banco, o que é pior que trocar o valor: não deixa rastro de erro.
  //
  // Por isso o valor gravado entra na lista quando não está no catálogo, ROTULADO. Descartado
  // bloquear o salvamento nesse caso: impediria corrigir o preço de um material só porque a
  // categoria dele é antiga.
  const categoriasOpcoes = useMemo(() => {
    const opcoes = categorias.map((nome) => ({ valor: nome, rotulo: nome }));
    const atual = form.categoria;
    if (atual && !categorias.includes(atual)) {
      opcoes.push({ valor: atual, rotulo: `${atual} (fora de catálogo)` });
    }
    return opcoes;
  }, [categorias, form.categoria]);

  // Etapa 216 (RN-216.01/02): as opcoes do Tipo de Material. O valor gravado casa com a lista sem acento e sem caixa (desde a 210 os
  // textos subiram para maiusculo: 'CONSUMÍVEL' e o 'Consumível' da lista); casando, o select mostra o item da lista e o salvar sem
  // mexer mantem o gravado. Nao casando, o gravado entra ROTULADO '(fora da lista)', como a categoria fora de catalogo.
  const tipoMaterialSelect = useMemo(() => {
    const norm = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
    const opcoes = tiposMaterial.map((nome) => ({ valor: nome, rotulo: nome }));
    const atual = form.tipo_material;
    if (!atual) return { opcoes, valor: '' };
    const igual = tiposMaterial.find((nome) => norm(nome) === norm(atual));
    if (igual) return { opcoes, valor: igual };
    return { opcoes: [...opcoes, { valor: atual, rotulo: `${atual} (fora da lista)` }], valor: atual };
  }, [tiposMaterial, form.tipo_material]);

  // Etapa 238 (RN-238.02): Nº e Validade do CA so para EPI, pelas mesmas marcas do servidor (RN-178.01, `epiService.ehEpiSql`), lidas
  // do formulario como esta: o tipo escolhido com a marca `is_epi` no cadastro, o tipo escrito 'EPI', a categoria 'EPIs', ou o tipo
  // ligado por `tipo_material_id`. Fora disso os campos somem — e o valor continua no `form` e vai no salvar (RN-238.03).
  const ehEpi = useMemo(() => {
    const norm = (v) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
    const marcado = (t) => t && Number(t.is_epi) === 1;
    if (norm(form.tipo_material) === 'epi' || norm(form.categoria) === 'epis') return true;
    if (form.tipo_material && marcado(tiposMaterialLinhas.find((t) => norm(t.nome) === norm(form.tipo_material)))) return true;
    return !!tipoMaterialIdGravado && marcado(tiposMaterialLinhas.find((t) => Number(t.id) === tipoMaterialIdGravado));
  }, [form.tipo_material, form.categoria, tiposMaterialLinhas, tipoMaterialIdGravado]);

  // Sem categoria o cadastro não conclui (RN-07), então a falha de carga precisa ser dita — ao
  // contrário dos filtros das listagens, onde o catálogo é conveniência.
  useEffect(() => {
    if (erroCategorias) toast.error('Erro ao carregar as categorias. Recarregue a página.');
  }, [erroCategorias]);

  // Opções estreitadas pelo almoxarifado escolhido. A localização já vinculada ao material
  // entra sempre — mesmo inativa ou de outro almoxarifado — para a edição nunca perder o
  // vínculo existente sem o usuário perceber.
  const localizacoesVisiveis = useMemo(() => {
    if (!almoxSelecionado) return localizacoesOptions;
    return localizacoesOptions.filter(l =>
      String(l.almoxarifado_id ?? '') === String(almoxSelecionado)
      || String(l.id) === String(form.localizacao_padrao_id)
    );
  }, [localizacoesOptions, almoxSelecionado, form.localizacao_padrao_id]);

  // Pré-seleciona o almoxarifado: o da localização do material em edição, ou o único
  // cadastrado. Só age enquanto o usuário não escolheu nada.
  useEffect(() => {
    if (almoxSelecionado || !almoxarifados.length) return;
    const locAtual = localizacoes.find(l => String(l.id) === String(form.localizacao_padrao_id));
    if (locAtual?.almoxarifado_id != null) {
      setAlmoxSelecionado(String(locAtual.almoxarifado_id));
      return;
    }
    if (almoxarifadosAtivos.length === 1) setAlmoxSelecionado(String(almoxarifadosAtivos[0].id));
  }, [almoxarifados, almoxarifadosAtivos, localizacoes, form.localizacao_padrao_id, almoxSelecionado]);

  useEffect(() => {
    if (!materialLocInfo || loadingLocalizacoes) return;
    const found = localizacoes.some(l => l.id === materialLocInfo.id);
    if (!found) {
      setLocalizacaoInativa({
        id: materialLocInfo.id,
        codigo: materialLocInfo.label?.split(' — ')[0] || `LOC-${materialLocInfo.id}`,
        descricao: materialLocInfo.label,
        setor: null,
        ativo: 0,
      });
    } else {
      setLocalizacaoInativa(null);
    }
  }, [materialLocInfo, localizacoes, loadingLocalizacoes]);

  const loadMaterial = async () => {
    setLoading(true);
    try {
      const res = await api.get(rotas.api.material(id));
      const m = res.data;
      setFamiliaGravadaId(m.familia_id ? String(m.familia_id) : '');
      setTipoMaterialIdGravado(m.tipo_material_id ? Number(m.tipo_material_id) : null);
      setDonoNome(m.proprietario_cliente_nome || null);
      setCadastroACompletar(Number(m.cadastro_a_completar) === 1);
      controlesLidosRef.current = { controle_lote: !!m.controle_lote, controle_serie: !!m.controle_serie };
      familiaLidaRef.current = {
        familia_id: m.familia_id ? Number(m.familia_id) : null,
        subfamilia_id: m.subfamilia_id ? Number(m.subfamilia_id) : null,
      };
      camposLidosRef.current = Object.fromEntries(CAMPOS_LIDOS.map((c) => [c, m[c] ?? null]));
      setForm({
        codigo: m.codigo || '',
        nome: m.nome || '',
        descricao: m.descricao || '',
        // Etapa 26: sem fallback para 'CONSUMÍVEL'. O material carregado mostra a categoria que
        // ESTÁ gravada nele — inclusive fora do catálogo (RN-04) — e vazio continua vazio.
        categoria: m.categoria || '',
        unidade: m.unidade || 'UN',
        familia_id: m.familia_id ? String(m.familia_id) : '',
        subfamilia_id: m.subfamilia_id ? String(m.subfamilia_id) : '',
        localizacao_padrao_id: m.localizacao_padrao_id ? String(m.localizacao_padrao_id) : '',
        quantidade_atual: m.quantidade_atual ?? '',
        quantidade_minima: m.quantidade_minima ?? '',
        quantidade_maxima: m.quantidade_maxima ?? '',
        custo_unitario: m.custo_unitario ?? '',
        fornecedor_principal: m.fornecedor_principal || '',
        codigo_fornecedor: m.codigo_fornecedor || '',
        ncm: m.ncm || '',
        ipi_percentual: m.ipi_percentual ?? '',
        especificacoes: m.especificacoes || '',
        observacoes: m.observacoes || '',

        tipo_material: m.tipo_material || '',
        material_critico: !!m.material_critico,

        // Etapa 8: número ou null — NUNCA `!!m.…` nem `=== 1` (o padrão das flags acima não
        // vale aqui; cliente de id 1 viraria `true` e cairia no ramo errado do select).
        proprietario_cliente_id: m.proprietario_cliente_id ? String(m.proprietario_cliente_id) : '',

        fabricante: m.fabricante || '',
        codigo_fabricante: m.codigo_fabricante || '',
        peso_unitario: m.peso_unitario ?? '',
        dimensoes: m.dimensoes || '',
        material_construtivo: m.material_construtivo || '',
        norma: m.norma || '',
        marca: m.marca || '',
        modelo: m.modelo || '',
        aplicacao: m.aplicacao || '',
        descricao_tecnica: m.descricao_tecnica || '',

        ponto_reposicao: m.ponto_reposicao ?? '',
        lote_economico: m.lote_economico ?? '',

        controle_lote: !!m.controle_lote,
        controle_serie: !!m.controle_serie,
        controle_validade: !!m.controle_validade,
        controle_corrida: !!m.controle_corrida,
        controle_certificado: !!m.controle_certificado,
        requer_inspecao: !!m.requer_inspecao,
        requer_foto: !!m.requer_foto,

        classe_abc: m.classe_abc || '',
        unidade_compra: m.unidade_compra || '',
        fator_conversao_compra: m.fator_conversao_compra ?? '',
        ca_numero: m.ca_numero || '',
        // O input date so aceita AAAA-MM-DD; a coluna DATE pode chegar com hora — fica o prefixo.
        ca_validade: typeof m.ca_validade === 'string' ? m.ca_validade.slice(0, 10) : '',
        epi_dias_uso: m.epi_dias_uso ?? '',
        // Etapa 35: unidade_consumo/fator_conversao_consumo NÃO entram — a tela não os mostra
        // mais e a chave omitida no PUT preserva o que o material já tinha gravado.
      });
      if (m.localizacao_padrao_id) {
        setMaterialLocInfo({ id: m.localizacao_padrao_id, label: m.localizacao });
      } else {
        setMaterialLocInfo(null);
        setLocalizacaoInativa(null);
      }
      if (m.foto) setFotoPreview(resolveMaterialPhotoUrl(m.foto));
      setSavedId(m.id);
    } catch {
      toast.error('Erro ao carregar material');
      navigate(rotas.tela.lista);
    } finally {
      setLoading(false);
    }
  };

  const loadProximoCodigo = async (familiaId) => {
    try {
      const params = familiaId ? { familia_id: familiaId } : {};
      const res = await api.get(rotas.api.proximoCodigo, { params });
      setForm(f => ({ ...f, codigo: res.data.codigo }));
    } catch {
      /* silently fail */
    }
  };

  // Cascata família → subfamília (Etapa 2, Task 3/6): família select mostra só raízes
  // (parent_id === null); subfamília mostra as filhas (parent_id === familia_id selecionada).
  // Trocar a família invalida a subfamília escolhida anteriormente (pode não ser filha da nova).
  const familiasRaiz = useMemo(() => familias.filter(f => f.parent_id === null || f.parent_id === undefined), [familias]);
  const subfamiliasDisponiveis = useMemo(() => {
    if (!form.familia_id) return [];
    return familias.filter(f => String(f.parent_id) === String(form.familia_id));
  }, [familias, form.familia_id]);
  // F1 da revisao da Etapa 37: id gravado que nao esta entre as subs ATIVAS da familia (so em
  // edicao, e so depois de a lista chegar — antes disso a ausencia e por carregamento).
  const subfamiliaInativa = useMemo(() => {
    if (!isEdit || !form.subfamilia_id || familias.length === 0) return null;
    return subfamiliasDisponiveis.some(s => String(s.id) === String(form.subfamilia_id)) ? null : form.subfamilia_id;
  }, [isEdit, form.subfamilia_id, familias.length, subfamiliasDisponiveis]);

  // Etapa 100 (G10, RN-100.06b): material LEGADO gravado pela API com a subfamília no `familia_id`.
  // O servidor passou a recusar subfamília como família em valor NOVO, mas o legado continua
  // editável (o PUT só revalida quando a família muda). Sem destravar o select, ninguém o
  // corrigiria pela tela — o select fica travado na edição. Só a sub ATIVA é reconhecida (a lista
  // traz só ativas); legado com sub inativa continua travado, declarado.
  const familiaLegadaSub = useMemo(() => {
    if (!isEdit || !familiaGravadaId) return false;
    return familias.some(f => String(f.id) === familiaGravadaId && f.parent_id !== null && f.parent_id !== undefined);
  }, [isEdit, familiaGravadaId, familias]);

  const handleFamiliaChange = (familiaId) => {
    setForm(f => ({ ...f, familia_id: familiaId, subfamilia_id: '' }));
    if (!isEdit && familiaId) {
      loadProximoCodigo(familiaId);
    }
  };

  const set = (field, val) => setForm(f => ({ ...f, [field]: val }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (somenteLeitura) return;
    if (!form.codigo || !form.nome) {
      toast.error('Código e nome são obrigatórios');
      return;
    }
    if (!isEdit && !form.familia_id) {
      toast.error('Selecione a família do material');
      return;
    }
    // Etapa 26, RN-07. Não basta o campo nascer vazio: `createMaterial` (materialService.js:179)
    // faz `categoria: categoria || 'OUTROS'`, então mandar vazio trocaria "nasce CONSUMÍVEL" por
    // "nasce OUTROS" — as duas fora do catálogo, e a segunda ainda por cima escolhida pelo
    // servidor sem aparecer na tela. Nem o plano nem o design tinham visto esse fallback.
    //
    // A trava é só do vazio, e vale também na edição (o PUT grava o '' como está, deixando o
    // material sem classificação nenhuma). Categoria FORA do catálogo continua salvando normal:
    // a decisão 3 do design descartou de propósito bloquear o save por causa dela.
    if (!form.categoria) {
      toast.error('Selecione a categoria do material');
      return;
    }
    // Etapa 2 (Task 4): espelha no cliente a invariante que o servidor valida via superRefine —
    // evita um round-trip só para descobrir que faltou o número. Etapa 38 (RN-38.04): a mensagem
    // fala como a tela ("quantas UN há em 1 CX"), sem a palavra "fator", que o time não entendeu.
    if (form.unidade_compra && !(Number(form.fator_conversao_compra) > 0)) {
      toast.error(`Informe quantas ${form.unidade} há em 1 ${form.unidade_compra}`);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        familia_id: form.familia_id ? parseInt(form.familia_id, 10) : null,
        // null explícito (nunca ''): '' cairia no ramo "ausente" da coerção do servidor e
        // preservaria a subfamília antiga no PUT em vez de limpar o vínculo.
        subfamilia_id: form.subfamilia_id ? parseInt(form.subfamilia_id, 10) : null,
        localizacao_padrao_id: form.localizacao_padrao_id
          ? parseInt(form.localizacao_padrao_id, 10)
          : null,
        // classe_abc é z.enum(['A','B','C']) no servidor — '' não é um valor válido do enum
        // nem null, então precisa virar null explícito aqui (mesmo padrão dos FKs acima).
        // Fix pós-review (Critical): sem isso, TODO submit — criar material sem escolher
        // classe, ou editar qualquer material existente (nenhum tem classe ainda) — quebrava
        // com 400, porque o form sempre manda a chave (default '' no state).
        classe_abc: form.classe_abc || null,
        // Etapa 8: null explícito (nunca ''), mesmo motivo dos FKs acima — '' cai no ramo
        // "ausente" da coerção do servidor e o PUT PRESERVARIA o dono antigo, que é o oposto do
        // que o usuário pediu ao escolher "GMP (estoque próprio)".
        proprietario_cliente_id: form.proprietario_cliente_id ? Number(form.proprietario_cliente_id) : null,
        // Revisão da 38: sem unidade de compra a frase some da tela, mas o número digitado antes
        // continuava no state e viajava no payload (número órfão; no PUT, '' preservaria o antigo).
        // null explícito limpa nos dois casos — mesmo padrão dos FKs acima.
        fator_conversao_compra: form.unidade_compra ? form.fator_conversao_compra : null,
        // Etapa 178 (contrato I4): vazio vira null explicito — '' no PUT cairia no "ausente" e preservaria o CA antigo.
        ca_numero: String(form.ca_numero || '').trim() || null,
        ca_validade: form.ca_validade || null,
        // Etapa 361 (RN-361.01): vazio vira null explicito — '' no PUT cairia no "ausente" e preservaria o prazo antigo.
        epi_dias_uso: form.epi_dias_uso === '' || form.epi_dias_uso == null ? null : form.epi_dias_uso,
        // Etapa 323 (RN-323.01): vazio vira null explicito — '' no PUT cairia no "ausente" e preservaria o IPI antigo.
        ipi_percentual: form.ipi_percentual === '' || form.ipi_percentual == null ? null : form.ipi_percentual,
      };
      delete payload.localizacao;
      // Etapa 263 (RN-263.08): os campos retirados não viajam — ausentes, o servidor preserva o texto gravado.
      CAMPOS_RETIRADOS.forEach(({ campo }) => { delete payload[campo]; });
      // Etapa 192: o Compras nao lanca saldo (o campo nem aparece) — sem a chave o servidor nao ve saldo inicial.
      if (!rotas.saldoInicial) delete payload.quantidade_atual;
      // Fase 5 (X6): quem nao tem o seletor (desde a 193, so a consulta, que nem salva) nao manda o dono — sem a chave o servidor
      // preserva o gravado.
      if (!rotas.proprietario) delete payload.proprietario_cliente_id;

      let res;
      if (isEdit) {
        if (controlesLidosRef.current) payload.controles_lidos = controlesLidosRef.current;
        if (familiaLidaRef.current) payload.familia_lida = familiaLidaRef.current;
        if (camposLidosRef.current) payload.campos_lidos = camposLidosRef.current;
        res = await api.put(rotas.api.material(id), payload);
        toast.success('Material atualizado!');
      } else {
        res = await api.post(rotas.api.criar, payload);
        toast.success('Material cadastrado!');
        setSavedId(res.data.id);
      }

      // Upload da foto pendente
      if (rotas.foto && fileInputRef.current?.files?.[0] && (savedId || res.data?.id)) {
        await uploadFoto(savedId || res.data.id, fileInputRef.current.files[0]);
      }

      navigate(rotas.tela.lista);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao salvar material');
    } finally {
      setSaving(false);
    }
  };

  // `edicao`: { previewAnterior } quando o upload e o IMEDIATO da edicao (handleFotoChange);
  // ausente no upload pendente do cadastro (handleSubmit, depois de o material ser criado).
  const uploadFoto = async (materialId, file, edicao = null) => {
    setUploadingFoto(true);
    try {
      const fd = new FormData();
      fd.append('foto', file);
      const res = await api.post(rotas.api.foto(materialId), fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setFotoPreview(resolveMaterialPhotoUrl(res.data.foto_url));
    } catch (err) {
      // Etapa 86 (RN-86.04): o servidor agora responde JSON tambem aqui (413 "Arquivo grande demais
      // (máximo 10 MB)", 400 do filtro de formato). Mostra o motivo quando ele vier; corpo que nao
      // e JSON (proxy, HTML) cai no texto de antes.
      const motivo = typeof err?.response?.data?.error === 'string' ? err.response.data.error.trim() : '';
      // Revisao adversarial da 86: na EDICAO o material ja existia — "o material foi criado" era
      // falso. E a foto recusada nao pode continuar na tela como se tivesse sido salva: o preview
      // volta para a foto anterior (invalidando o FileReader ainda pendente, senao ele repintaria a
      // recusada depois) e o input e limpo, senao o "Salvar" enviaria o MESMO arquivo de novo e o
      // usuario veria um segundo toast.
      const base = edicao ? 'Foto não pôde ser salva' : 'Foto não pôde ser salva, mas o material foi criado';
      toast.error(motivo ? `${base}: ${motivo}` : base);
      if (edicao) {
        fotoTentativaRef.current += 1;
        setFotoPreview(edicao.previewAnterior);
      }
    } finally {
      // Na edicao o upload ja foi feito (ou recusado) aqui; deixar o arquivo no input faria o
      // handleSubmit envia-lo outra vez.
      if (edicao && fileInputRef.current) fileInputRef.current.value = '';
      setUploadingFoto(false);
    }
  };

  const handleFotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const previewAnterior = fotoPreview;
    fotoTentativaRef.current += 1;
    const tentativa = fotoTentativaRef.current;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (fotoTentativaRef.current === tentativa) setFotoPreview(ev.target.result);
    };
    reader.readAsDataURL(file);

    if (isEdit && id && !somenteLeitura) {
      uploadFoto(id, file, { previewAnterior });
    }
  };

  if (loading) {
    return (
      <div className="almox-page">
        <div className="almox-loading"><FiRefreshCw style={{ animation: 'spin 1s linear infinite' }} size={20} /> Carregando...</div>
      </div>
    );
  }

  return (
    <div className="almox-page">
      <div className="almox-header">
        <div>
          <h1>{somenteLeitura ? 'Material' : isEdit ? 'Editar Material' : 'Novo Material'}</h1>
          <p>{rotas.subtitulo}</p>
        </div>
        <div className="almox-header-actions">
          <button className="btn-almox-secondary" onClick={() => navigate(rotas.tela.lista)}>
            <FiArrowLeft size={14} /> Voltar
          </button>
        </div>
      </div>

      {somenteLeitura && (
        <div className="almox-empty" data-testid="material-somente-leitura" role="note"
          style={{ padding: '10px 14px', marginBottom: 16, textAlign: 'left' }}>
          {AVISO_CADASTRO_NO_COMPRAS}
        </div>
      )}

      {isEdit && cadastroACompletar && rotas.modulo === 'compras' && !somenteLeitura && (
        <div className="almox-empty" data-testid="material-cadastro-a-completar" role="note"
          style={{ padding: '10px 14px', marginBottom: 16, textAlign: 'left', color: 'var(--gmp-warning)' }}>
          {AVISO_FORM_CADASTRO_A_COMPLETAR}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {/* RN-193.01: na consulta, o fieldset desliga todos os campos de uma vez (o mesmo formulario, nenhum que escape). */}
        <fieldset disabled={somenteLeitura} data-testid="material-form-campos"
          style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: 24, alignItems: 'start' }}>

          {/* Coluna principal */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

            {/* Identificação */}
            <div style={sectionCardStyle}>
              <div className="almox-section-title">Identificação</div>
              <div className="almox-form-grid">
                <div className="almox-field">
                  <label className="almox-label">Código<span className="required">*</span></label>
                  <input className="almox-input" value={form.codigo} onChange={e => set('codigo', e.target.value)}
                    placeholder="PAR-001" required style={{ fontFamily: 'monospace' }} />
                  {!isEdit && form.familia_id && (
                    <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                      Código gerado com prefixo da família
                    </small>
                  )}
                </div>
                <div className="almox-field">
                  <label className="almox-label">Nome do Material<span className="required">*</span></label>
                  <input className="almox-input" value={form.nome} onChange={e => set('nome', e.target.value)}
                    placeholder="Nome completo do material" required />
                </div>
                <TextoAntigoSoLeitura campo="descricao" rotulo="Descrição" valor={form.descricao} />
                <div className="almox-field almox-form-full">
                  <label className="almox-label">Descrição Técnica</label>
                  <textarea className="almox-textarea" value={form.descricao_tecnica} onChange={e => set('descricao_tecnica', e.target.value)}
                    placeholder="Detalhamento técnico complementar..." rows={3} />
                </div>
              </div>
            </div>

            {/* Classificação */}
            <div style={sectionCardStyle}>
              <div className="almox-section-title">Classificação</div>
              <div className="almox-form-grid">
                <div className="almox-field">
                  <label className="almox-label">Família<span className="required">*</span></label>
                  {loadingFamilias ? (
                    <div style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)', padding: '10px 0' }}>Carregando famílias...</div>
                  ) : familiasRaiz.length === 0 ? (
                    <div style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)', padding: '8px 12px', background: 'var(--gmp-bg)', border: '1px solid var(--gmp-border)', borderRadius: 8 }}>
                      Nenhuma família cadastrada
                      {/* Etapa 211 (RN-211.01): no Compras, o lugar de cadastrar familia e Compras -> Familias. */}
                      {rotas.tela?.familias ? (
                        <> — cadastre em{' '}
                          <Link to={rotas.tela.familias} style={{ color: '#4facfe' }}>Compras → Famílias</Link>
                        </>
                      ) : isAdmin && rotas.linksConfiguracao ? (
                        <> — cadastre em{' '}
                          <Link to="/almoxarifado/configuracoes?tab=familias" style={{ color: '#4facfe' }}>Configurações → Famílias</Link>
                        </>
                      ) : (
                        <> — solicite a um administrador</>
                      )}
                    </div>
                  ) : (
                    <select
                      className="almox-form-select"
                      value={form.familia_id}
                      onChange={e => handleFamiliaChange(e.target.value)}
                      required={!isEdit}
                      disabled={isEdit && !!form.familia_id && !familiaLegadaSub}
                    >
                      <option value="">Selecione a família...</option>
                      {familiasRaiz.map(fam => (
                        <option key={fam.id} value={String(fam.id)}>
                          {fam.codigo} — {fam.nome}
                        </option>
                      ))}
                    </select>
                  )}
                  {isEdit && form.familia_id && !familiaLegadaSub && (
                    <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                      A família não pode ser alterada após o cadastro.
                    </small>
                  )}
                  {familiaLegadaSub && (
                    <small data-testid="aviso-familia-legada" style={{ color: 'var(--gmp-warning, #b45309)', fontSize: '0.75rem' }}>
                      Este material está gravado com uma subfamília no lugar da família — escolha a família principal e depois a subfamília.
                    </small>
                  )}
                </div>
                <div className="almox-field">
                  <label className="almox-label">Subfamília</label>
                  <select
                    className="almox-form-select"
                    value={form.subfamilia_id}
                    onChange={e => set('subfamilia_id', e.target.value)}
                    disabled={!form.familia_id || (subfamiliasDisponiveis.length === 0 && !subfamiliaInativa)}
                  >
                    <option value="">— nenhuma —</option>
                    {/* F1 da revisao da Etapa 37: em edicao, a sub gravada pode ter sido INATIVADA
                        (o GET de familias so traz ativas). Sem esta opcao o select dizia
                        "— nenhuma —" mas o PUT mandava o id antigo, e o usuario nao tinha como
                        ver nem limpar. A opcao diz a verdade e deixa o select habilitado. */}
                    {subfamiliaInativa && (
                      <option value={String(subfamiliaInativa)}>(subfamília inativa)</option>
                    )}
                    {subfamiliasDisponiveis.map(sub => (
                      <option key={sub.id} value={String(sub.id)}>
                        {sub.codigo} — {sub.nome}
                      </option>
                    ))}
                  </select>
                  {form.familia_id && subfamiliasDisponiveis.length === 0 && !subfamiliaInativa && (
                    <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                      Esta família não tem subfamílias cadastradas.
                    </small>
                  )}
                </div>
                <div className="almox-field">
                  <label className="almox-label" htmlFor="material-categoria">Categoria</label>
                  <select
                    id="material-categoria"
                    className="almox-form-select"
                    value={form.categoria}
                    onChange={e => set('categoria', e.target.value)}
                  >
                    <option value="">Selecione…</option>
                    {categoriasOpcoes.map(c => <option key={c.valor} value={c.valor}>{c.rotulo}</option>)}
                  </select>
                </div>
                <div className="almox-field">
                  <label className="almox-label" htmlFor="material-tipo-material">Tipo de Material</label>
                  <select id="material-tipo-material" className="almox-form-select" value={tipoMaterialSelect.valor}
                    onChange={e => set('tipo_material', e.target.value)}>
                    <option value="">Selecione…</option>
                    {tipoMaterialSelect.opcoes.map(t => <option key={t.valor} value={t.valor}>{t.rotulo}</option>)}
                  </select>
                </div>
                <div className="almox-field almox-form-full">
                  <label className="almox-checkbox-field">
                    <input type="checkbox" checked={form.material_critico}
                      onChange={e => set('material_critico', e.target.checked)} />
                    Material crítico
                  </label>
                </div>
              </div>
            </div>

            {/* Propriedade (Etapa 8) — é AQUI que o material de cliente nasce. Não há tela
                separada de "cadastrar material de cliente": ele é material normal com dono. */}
            <div style={sectionCardStyle}>
              <div className="almox-section-title">Propriedade</div>
              <div className="almox-form-grid">
                <div className="almox-field">
                  <label className="almox-label" htmlFor="material-proprietario">Proprietário</label>
                  {!rotas.proprietario ? (
                    // Etapa 193 (RN-193.05): so a consulta do Almoxarifado mostra o dono sem o seletor. O Compras (Fase 5 X6 da 192 o
                    // deixava so leitura) voltou a ter o seletor, com a lista minima `/compras/materiais/aux/clientes`.
                    <>
                      <div className="almox-input" data-testid="material-proprietario-somente-leitura" aria-readonly="true">
                        {form.proprietario_cliente_id
                          ? (donoNome || `Cliente #${form.proprietario_cliente_id}`)
                          : 'GMP (estoque próprio)'}
                      </div>
                    </>
                  ) : (<>
                  <select
                    id="material-proprietario"
                    className="almox-form-select"
                    value={form.proprietario_cliente_id}
                    onChange={e => set('proprietario_cliente_id', e.target.value)}
                  >
                    <option value="">GMP (estoque próprio)</option>
                    <OpcaoForaDaLista valor={form.proprietario_cliente_id} lista={clientes} rotulo="Cliente" />
                    {clientes.map(c => (
                      <option key={c.id} value={String(c.id)}>{c.razao_social || c.nome_fantasia}</option>
                    ))}
                  </select>
                  <AvisoDaListaRecusada erro={erroClientes} nome="clientes" />
                  </>)}
                  <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem', display: 'block', marginTop: 2 }}>
                    Material de cliente só sai com OS ou projeto desse mesmo cliente, exige número
                    de documento no recebimento e não entra na reposição, na sugestão de compra
                    nem no valor do estoque próprio.
                  </small>
                </div>
              </div>
            </div>

            {/* Dados técnicos */}
            <div style={sectionCardStyle}>
              <div className="almox-section-title">Dados Técnicos</div>
              <div className="almox-form-grid">
                <div className="almox-field">
                  <label className="almox-label">Fabricante</label>
                  <input className="almox-input" value={form.fabricante} onChange={e => set('fabricante', e.target.value)}
                    placeholder="Nome do fabricante" />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Código no Fabricante</label>
                  <input className="almox-input" value={form.codigo_fabricante} onChange={e => set('codigo_fabricante', e.target.value)}
                    placeholder="Cód. do item no fabricante" />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Marca</label>
                  <input className="almox-input" value={form.marca} onChange={e => set('marca', e.target.value)}
                    placeholder="Marca" />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Modelo</label>
                  <input className="almox-input" value={form.modelo} onChange={e => set('modelo', e.target.value)}
                    placeholder="Modelo" />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Norma Técnica</label>
                  <input className="almox-input" value={form.norma} onChange={e => set('norma', e.target.value)}
                    placeholder="Ex.: NBR 1234" />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Material Construtivo</label>
                  <input className="almox-input" value={form.material_construtivo} onChange={e => set('material_construtivo', e.target.value)}
                    placeholder="Ex.: Aço inox 304" />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Peso Unitário (kg)</label>
                  <input className="almox-input" type="number" min="0" step="0.001"
                    value={form.peso_unitario} onChange={e => set('peso_unitario', e.target.value)} placeholder="0,000" />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Dimensões</label>
                  <input className="almox-input" value={form.dimensoes} onChange={e => set('dimensoes', e.target.value)}
                    placeholder="Ex.: 100x50x30mm" />
                </div>
                <div className="almox-field">
                  <label className="almox-label">NCM</label>
                  <input className="almox-input" value={form.ncm} onChange={e => set('ncm', e.target.value)}
                    placeholder="0000.00.00" maxLength={10} />
                </div>
                {/* Etapa 323 (RN-323.01): o IPI do cadastro — o pedido de compra já nasce o item com ele (e continua trocável lá). */}
                <div className="almox-field">
                  <label className="almox-label" htmlFor="material-ipi">IPI (%)</label>
                  <input id="material-ipi" data-testid="material-ipi" className="almox-input" type="number" min="0" max="100"
                    step="0.01" value={form.ipi_percentual} onChange={e => set('ipi_percentual', e.target.value)}
                    placeholder="Sem IPI no cadastro" title="Sugerido no pedido de compra ao incluir este material" />
                </div>
                {ehEpi && (<>
                  <div className="almox-field">
                    <label className="almox-label" htmlFor="material-ca-numero">Nº do CA</label>
                    <input id="material-ca-numero" className="almox-input" value={form.ca_numero}
                      onChange={e => set('ca_numero', e.target.value)} placeholder="Número do Certificado de Aprovação"
                      aria-describedby="material-ca-explicacao" />
                  </div>
                  <div className="almox-field">
                    <label className="almox-label" htmlFor="material-ca-validade">Validade do CA</label>
                    <input id="material-ca-validade" className="almox-input" type="date" value={form.ca_validade}
                      onChange={e => set('ca_validade', e.target.value)} aria-describedby="material-ca-explicacao" />
                  </div>
                  {/* Etapa 361 (RN-361.01, B1783): os dias de uso — a ficha do colaborador mostra a troca prevista (data da entrega + dias). */}
                  <div className="almox-field">
                    <label className="almox-label" htmlFor="material-epi-dias-uso">Dias de uso do EPI</label>
                    <input id="material-epi-dias-uso" data-testid="material-epi-dias-uso" className="almox-input" type="number" min="1"
                      max="3650" step="1" value={form.epi_dias_uso} onChange={e => set('epi_dias_uso', e.target.value)}
                      placeholder="Sem prazo de troca" aria-describedby="material-epi-dias-explicacao" />
                  </div>
                  <p id="material-ca-explicacao" className="almox-form-full"
                    style={{ margin: '-4px 0 4px', fontSize: 12, color: 'var(--text-secondary, #64748b)' }}>
                    CA é o Certificado de Aprovação do EPI (equipamento de proteção individual): o número e a data de validade que constam
                    no certificado. Só vale para material do tipo EPI.
                  </p>
                  <p id="material-epi-dias-explicacao" className="almox-form-full"
                    style={{ margin: '-4px 0 4px', fontSize: 12, color: 'var(--text-secondary, #64748b)' }}>
                    Dias de uso: em quantos dias o EPI entregue deve ser trocado. A ficha do colaborador mostra a data de troca e a central de
                    alertas avisa quando ela chega. Vazio, sem prazo de troca.
                  </p>
                </>)}
                <TextoAntigoSoLeitura campo="aplicacao" rotulo="Aplicação" valor={form.aplicacao} />
                <TextoAntigoSoLeitura campo="especificacoes" rotulo="Especificações Técnicas" valor={form.especificacoes} />
                <div className="almox-field almox-form-full">
                  <label className="almox-label">Observações Gerais</label>
                  <textarea className="almox-textarea" value={form.observacoes} onChange={e => set('observacoes', e.target.value)}
                    placeholder="Instruções de armazenamento, validade, cuidados especiais..." rows={3} />
                </div>
              </div>
            </div>

            {/* Estoque e reposição */}
            <div style={sectionCardStyle}>
              <div className="almox-section-title">Estoque e Reposição</div>
              <p style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)', margin: '0 0 16px' }}>
                O estoque mínimo gera alertas no dashboard e na lista quando o saldo ficar baixo.
              </p>
              <div className="almox-form-grid almox-form-grid-3">
                <div className="almox-field">
                  <label className="almox-label">Unidade de Medida</label>
                  <select className="almox-form-select" value={form.unidade} onChange={e => set('unidade', e.target.value)}>
                    {UNIDADES.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
                {rotas.saldoInicial && (
                <div className="almox-field">
                  <label className="almox-label">{isEdit ? 'Quantidade Atual' : 'Saldo Inicial'}</label>
                  <input className="almox-input" type="number" min="0" step="1"
                    value={form.quantidade_atual} onChange={e => set('quantidade_atual', e.target.value)}
                    placeholder="0" disabled={isEdit} title={isEdit ? 'Use Movimentações para alterar o saldo' : ''} />
                  {isEdit && <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>Use "Movimentações" para ajustar</small>}
                  {/* Etapa 110 (RN-11): o servidor recusa o saldo inicial desses quatro (RN-02) — a frase avisa antes,
                      sem travar o campo: quem decide é o servidor. */}
                  {!isEdit && (form.controle_lote || form.controle_serie || form.requer_inspecao || form.proprietario_cliente_id) && (
                    <small data-testid="aviso-saldo-inicial" style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                      {AVISO_SALDO_INICIAL}
                    </small>
                  )}
                </div>
                )}
                <div className="almox-field">
                  <label className="almox-label">Estoque Mínimo</label>
                  <input className="almox-input" type="number" min="0" step="1"
                    value={form.quantidade_minima} onChange={e => set('quantidade_minima', e.target.value)} placeholder="0" />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Estoque Máximo</label>
                  <input className="almox-input" type="number" min="0" step="1"
                    value={form.quantidade_maxima} onChange={e => set('quantidade_maxima', e.target.value)} placeholder="0" />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Ponto de Reposição</label>
                  <input className="almox-input" type="number" min="0" step="1"
                    value={form.ponto_reposicao} onChange={e => set('ponto_reposicao', e.target.value)} placeholder="0" />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Lote Econômico</label>
                  <input className="almox-input" type="number" min="0" step="1"
                    value={form.lote_economico} onChange={e => set('lote_economico', e.target.value)} placeholder="0" />
                </div>
                <div className="almox-field almox-form-full">
                  <label className="almox-label">Localização no estoque</label>
                  {loadingLocalizacoes ? (
                    <div style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)', padding: '10px 0' }}>
                      Carregando localizações...
                    </div>
                  ) : localizacoes.length === 0 && !localizacaoInativa ? (
                    <div style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)', padding: '8px 12px', background: 'var(--gmp-bg)', border: '1px solid var(--gmp-border)', borderRadius: 8 }}>
                      Nenhuma localização cadastrada
                      {isAdmin && rotas.linksConfiguracao ? (
                        <> — cadastre em{' '}
                          <Link to="/almoxarifado/configuracoes?tab=localizacoes" style={{ color: '#4facfe' }}>Configurações → Localizações</Link>
                        </>
                      ) : (
                        <> — solicite a um administrador</>
                      )}
                    </div>
                  ) : (
                    <>
                      {almoxarifadosAtivos.length > 1 && (
                        <select
                          className="almox-form-select"
                          style={{ marginBottom: 8 }}
                          value={almoxSelecionado}
                          onChange={e => {
                            setAlmoxSelecionado(e.target.value);
                            // a localização anterior é de outro depósito — não faz sentido manter
                            set('localizacao_padrao_id', '');
                          }}
                        >
                          <option value="">Selecione o almoxarifado...</option>
                          {almoxarifadosAtivos.map(a => (
                            <option key={a.id} value={String(a.id)}>{a.codigo} — {a.nome}</option>
                          ))}
                        </select>
                      )}
                      <select
                        className="almox-form-select"
                        value={form.localizacao_padrao_id}
                        onChange={e => set('localizacao_padrao_id', e.target.value)}
                        disabled={almoxarifadosAtivos.length > 1 && !almoxSelecionado}
                      >
                        <option value="">
                          {almoxarifadosAtivos.length > 1 && !almoxSelecionado
                            ? 'Escolha o almoxarifado primeiro...'
                            : 'Selecione uma localização...'}
                        </option>
                        {localizacoesVisiveis.map(loc => (
                          <option key={loc.id} value={String(loc.id)}>
                            {formatLocalizacaoLabel(loc, localizacoesOptions, almoxarifados)}
                            {loc.ativo === 0 ? ' (inativa)' : ''}
                          </option>
                        ))}
                      </select>
                      {almoxSelecionado && localizacoesVisiveis.length === 0 && (
                        <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                          Este almoxarifado ainda não tem localizações cadastradas.
                        </small>
                      )}
                      {localizacaoInativa && localizacaoInativa.ativo === 0 && form.localizacao_padrao_id === String(localizacaoInativa.id) && (
                        <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                          Localização atual está inativa — selecione outra ou mantenha.
                        </small>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Controles */}
            <div style={sectionCardStyle}>
              <div className="almox-section-title">Controles</div>
              <div className="almox-form-grid almox-form-grid-3">
                {CONTROLE_CHECKS.map(({ field, label, hint }) => (
                  <div key={field}>
                    <label className="almox-checkbox-field">
                      <input type="checkbox" checked={form[field]}
                        onChange={e => set(field, e.target.checked)} />
                      {label}
                    </label>
                    {hint && <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem', display: 'block', marginTop: 2 }}>{hint}</small>}
                  </div>
                ))}
              </div>
            </div>

            {/* Unidades e custos */}
            <div style={sectionCardStyle}>
              <div className="almox-section-title">Unidades e Custos</div>
              <div className="almox-form-grid">
                <div className="almox-field">
                  <label className="almox-label">Classe ABC</label>
                  <select className="almox-form-select" value={form.classe_abc} onChange={e => set('classe_abc', e.target.value)}>
                    <option value="">— não classificado —</option>
                    {CLASSES_ABC.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  {/* Etapa 35 (RN-35.03): o select sozinho não dizia o que A, B e C significam. */}
                  <ul className="almox-legenda-abc">
                    {CLASSES_ABC.map(c => (
                      <li key={c}><strong>{c}</strong> — {LEGENDA_ABC[c]}</li>
                    ))}
                    <li className="almox-legenda-abc-rodape">Classificação manual, definida por quem analisa consumo e valor.</li>
                  </ul>
                </div>
                <div className="almox-field">
                  <label className="almox-label">Custo Unitário (R$)</label>
                  <input className="almox-input" type="number" min="0" step="0.01"
                    value={form.custo_unitario} onChange={e => set('custo_unitario', e.target.value)} placeholder="0,00" />
                </div>
                {/* Etapa 38 (RN-38.01/02): o time não entendeu "fator de conversão" (resposta do
                    André à D-35b: o sistema NÃO converte, e as legendas da Etapa 35 confundiram).
                    A tela deixa de usar a palavra: o campo é a pergunta "Como é comprado" e, se a
                    resposta é uma unidade diferente, a frase que a pessoa diria — "1 CX contém
                    [ 12 ] UN" — com o número dentro dela. O state e o payload continuam sendo
                    `unidade_compra` + `fator_conversao_compra` (RN-38.03): coluna e Zod ficam. */}
                <div className="almox-field">
                  <label className="almox-label">Como é comprado</label>
                  {/* Revisão da 38: a própria unidade de medida não é opção ("1 UN contém [] UN"
                      não faz sentido — a opção vazia já é esse caso). */}
                  <select className="almox-form-select" value={form.unidade_compra} onChange={e => set('unidade_compra', e.target.value)}>
                    <option value="">— na própria unidade de medida ({form.unidade}) —</option>
                    {UNIDADES.filter(u => u !== form.unidade).map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                  {form.unidade_compra && (
                    <>
                      <p className="almox-help almox-frase-compra">
                        1 {form.unidade_compra} contém{' '}
                        <input className="almox-input almox-input-inline" type="number" min="0" step="0.0001"
                          value={form.fator_conversao_compra}
                          onChange={e => set('fator_conversao_compra', e.target.value)}
                          aria-label={`Quantidade de ${form.unidade} em 1 ${form.unidade_compra}`}
                          aria-required="true"
                          data-testid="material-qtd-por-compra" />
                        {' '}{form.unidade}
                      </p>
                      <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                        Obrigatório. O estoque conta sempre em {form.unidade}; este número é só informação para quem compra.
                      </small>
                    </>
                  )}
                </div>
                {/* Etapa 212 (RN-212.04): "Fornecedor Principal" e "Código no Fornecedor" sairam da tela — viraram a secao
                    "Fornecedores deste material" (abaixo, no Compras). O ESTADO continua com os dois (e a lista CAMPOS_LIDOS, que
                    tem de bater com a do servidor): o PUT segue mandando o valor lido, e nada gravado e apagado (Fase 2, achado 7). */}
              </div>
            </div>

            {/* Etapa 212 (RN-212.01): os fornecedores do material — so no Compras, e so com o material ja gravado. */}
            {rotas.modulo === 'compras' && (
              <div style={sectionCardStyle}>
                {isEdit ? (
                  <FornecedoresDoMaterial materialId={id} somenteLeitura={somenteLeitura}
                    textoAntigo={{ fornecedor: form.fornecedor_principal, codigo: form.codigo_fornecedor }} />
                ) : (
                  <>
                    <div className="almox-section-title">Fornecedores deste material</div>
                    <p style={{ fontSize: '0.85rem', color: 'var(--gmp-text-light)', margin: 0 }} data-testid="fornecedores-depois-de-salvar">
                      Salve o material para vincular os fornecedores (cada um com o seu código).
                    </p>
                  </>
                )}
              </div>
            )}

            {/* Etapa 310 (RN-AM.01 a 04): documentos que acompanham o material (manuais, desenhos, certificados). */}
            {(rotas.modulo === 'compras' || somenteLeitura) && (
              <div style={sectionCardStyle} data-testid="secao-anexos-material">
                <div className="almox-section-title">Anexos</div>
                {isEdit ? (
                  <AnexosDocumento entidade="material" entidadeId={id} titulo={null} somenteLeitura={somenteLeitura}
                    porta={portaAnexosCompras} />
                ) : (
                  <p style={{ fontSize: '0.85rem', color: 'var(--gmp-text-light)', margin: 0 }} data-testid="anexos-depois-de-salvar">
                    Salve o material para anexar os documentos dele.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Coluna lateral — foto + ações */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, position: 'sticky', top: 80 }}>

            {/* Foto — desde a Etapa 193 (RN-193.04) tambem no Compras; na consulta do Almoxarifado so a imagem, sem enviar. */}
            {rotas.foto && (
            <div style={{ background: 'var(--gmp-surface)', border: '1px solid var(--gmp-border)', borderRadius: 12, padding: 20 }}>
              <div className="almox-section-title" style={{ marginTop: 0 }}>Foto do Produto</div>
              <div className="almox-foto-upload-area">
                {!somenteLeitura && <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFotoChange} />}
                {fotoPreview ? (
                  <img src={fotoPreview} alt="Preview" className="almox-foto-preview" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                ) : (
                  <div>
                    <FiImage size={32} style={{ opacity: 0.4, display: 'block', margin: '0 auto 8px' }} />
                    <div style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)' }}>
                      {somenteLeitura ? 'Sem foto' : (<>Clique para adicionar foto<br />JPG, PNG, WEBP · max 10MB</>)}
                    </div>
                  </div>
                )}
              </div>
              {uploadingFoto && (
                <div style={{ textAlign: 'center', fontSize: '0.8rem', color: 'var(--gmp-text-light)', marginTop: 8 }}>
                  Enviando foto...
                </div>
              )}
            </div>
            )}

            {/* Botões (na consulta nao ha o que salvar: o Voltar do cabecalho leva de volta a lista) */}
            {!somenteLeitura && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button type="submit" className="btn-almox-primary" disabled={saving} style={{ justifyContent: 'center' }}>
                <FiSave size={14} /> {saving ? 'Salvando...' : isEdit ? 'Atualizar Material' : 'Cadastrar Material'}
              </button>
              <button type="button" className="btn-almox-secondary" style={{ justifyContent: 'center' }}
                onClick={() => navigate(rotas.tela.lista)}>
                <FiArrowLeft size={14} /> Cancelar
              </button>
            </div>
            )}
          </div>
        </div>
        </fieldset>
      </form>
    </div>
  );
};

export default MaterialAlmoxarifadoForm;
