/**
 * Etapa 290 (C564, RN-290.12/13) — no calendario de Atividades, o clique no lembrete de proposta abre so a janela do lembrete.
 *
 * Antes: o `onSelectEvent` do calendario abria o editor de atividade para todo evento (e a tela abria tambem a janela do lembrete).
 * Salvar ou excluir o lembrete por esse editor chamava PUT/DELETE /api/atividades/lembrete_<n>, que nao acha linha. O filtro e pela
 * ORIGEM do evento (o lembrete de proposta chega de GET /api/atividades com origem 'lembrete'), nao pelo tipo: uma atividade de verdade
 * pode ter o tipo Lembrete e continua abrindo o editor.
 * O `react-big-calendar` e simulado guardando as props (o clique num evento e a chamada de `onSelectEvent` que ele faria).
 *
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false src/components/CalendarioAtividades.lembrete
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

const mockCal = { props: null };
jest.mock('react-big-calendar', () => ({
  __esModule: true,
  Calendar: (p) => { mockCal.props = p; return null; },
  dateFnsLocalizer: () => ({}),
}));
jest.mock('react-big-calendar/lib/css/react-big-calendar.css', () => ({}), { virtual: true });

const CalendarioAtividades = require('./CalendarioAtividades').default;

const VISITA = { id: 11, titulo: 'VISITA TECNICA 290', tipo: 'visita', origem: 'atividade', status: 'pendente', prioridade: 'media',
  data_agendada: '2026-12-10T10:00', responsavel_id: 4 };
const ATIVIDADE_TIPO_LEMBRETE = { id: 12, titulo: 'LIGAR PARA O CLIENTE 290', tipo: 'lembrete', origem: 'atividade', status: 'pendente',
  prioridade: 'media', data_agendada: '2026-12-11T09:00', responsavel_id: 4 };
const LEMBRETE_PROPOSTA = { id: 'lembrete_42', titulo: 'Lembrete: P-42 - PROPOSTA 290', tipo: 'lembrete', origem: 'lembrete', proposta_id: 42,
  numero_proposta: 'P-42', data_agendada: '2026-12-12', status: 'pendente', prioridade: 'alta', responsavel_id: 4 };

let container; let root; let selecionados;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  selecionados = [];
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function montar() {
  await act(async () => {
    root.render(
      <CalendarioAtividades
        atividades={[VISITA, ATIVIDADE_TIPO_LEMBRETE, LEMBRETE_PROPOSTA]}
        onSelectEvent={(e) => selecionados.push(e.resource.id)}
        view="month" onViewChange={() => {}} date={new Date(2026, 11, 1)} onNavigate={() => {}}
        filtroTipo="todos" onFiltroTipoChange={() => {}} clientes={[]} usuarios={[]}
      />,
    );
  });
}
const evento = (id) => mockCal.props.events.find((e) => e.resource.id === id);
const editorAberto = () => container.textContent.includes('Editar Atividade');

test('[RN-290.12] clique no lembrete de proposta: o editor de atividade nao abre; a tela recebe o clique (abre a janela do lembrete)', async () => {
  await montar();
  expect(evento('lembrete_42')).toBeTruthy(); // a metade positiva: o lembrete esta no calendario
  await act(async () => { mockCal.props.onSelectEvent(evento('lembrete_42')); });
  expect(editorAberto()).toBe(false);
  expect(selecionados).toEqual(['lembrete_42']);
});

test('[RN-290.13] clique numa atividade de verdade: o editor abre com ela, e a tela recebe o clique', async () => {
  await montar();
  await act(async () => { mockCal.props.onSelectEvent(evento(11)); });
  expect(editorAberto()).toBe(true);
  expect(container.querySelector('input[value="VISITA TECNICA 290"]')).toBeTruthy();
  expect(selecionados).toEqual([11]);
});

test('[RN-290.13] atividade de verdade do tipo Lembrete (sem proposta): o editor abre como antes — o filtro e pela origem, nao pelo tipo', async () => {
  await montar();
  await act(async () => { mockCal.props.onSelectEvent(evento(12)); });
  expect(editorAberto()).toBe(true);
  expect(container.querySelector('input[value="LIGAR PARA O CLIENTE 290"]')).toBeTruthy();
  expect(selecionados).toEqual([12]);
});
