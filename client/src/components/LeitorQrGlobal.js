import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import { criarDetectorDeRajada, haFormularioOuJanela } from '../utils/leitorQrGlobal';
import { destinoDoTextoLido, AVISO_CAIXA } from '../utils/scannerDestino';

export const AVISO_NAO_E_ETIQUETA =
  'O leitor leu um QR que não é etiqueta do almoxarifado (ou o leitor está com o teclado configurado errado) — por segurança, nada foi aberto.';
export const AVISO_FORMULARIO_OU_JANELA =
  'Leitura do QR não aberta: há um formulário ou uma janela aberta nesta tela. Se a leitura era para um campo, clique nele e leia de novo.';

/**
 * Etapa 291 (item 2 de leitor-usb.md) — o leitor de QR por USB funciona em qualquer tela, sem abrir o Scanner.
 *
 * Sem tela: ouve o teclado na CAPTURA do `window` (antes do React, que escuta no #root, e dos atalhos do Layout, na
 * bolha do `window`). A rajada do leitor (RN-291.01/02, `criarDetectorDeRajada`) que termina em Enter fora de um campo
 * abre a etiqueta pela mesma regra da camera e do campo do Scanner (`destinoDoTextoLido`: caixa corrigida + RN-01).
 * Com o foco num campo nada acontece (RN-291.03, B1693); num formulario ou com janela aberta, nao abre (RN-291.08, B1694).
 * O Enter da rajada e as teclas dela a partir do `http` sao segurados (RN-291.04, RN-291.10).
 */
export default function LeitorQrGlobal() {
  const navigate = useNavigate();
  const { user } = useAuth();
  // por ref: o `navigate` do React Router muda a cada troca de tela — como dependencia do efeito, o ouvinte sairia e
  // voltaria a cada navegacao (Fase 2, achado 4)
  const navigateRef = useRef(navigate);
  const userRef = useRef(user);
  navigateRef.current = navigate;
  userRef.current = user;

  useEffect(() => {
    const detector = criarDetectorDeRajada();
    const segurar = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const aoTeclar = (e) => {
      if (!userRef.current) return; // RN-291.09: sem sessao (tela de login), nada
      const r = detector.tecla(e);
      if (!r) return;
      segurar(e); // RN-291.10 (teclas da rajada) e RN-291.04/05/08 (o Enter dela)
      if (!r.texto) return;
      if (haFormularioOuJanela(e.target, document)) {
        toast.info(AVISO_FORMULARIO_OU_JANELA);
        return;
      }
      const lido = destinoDoTextoLido(r.texto);
      if (!lido) {
        toast.info(AVISO_NAO_E_ETIQUETA);
        return;
      }
      if (lido.forma) toast.warning(AVISO_CAIXA[lido.forma]);
      navigateRef.current(lido.destino);
    };
    window.addEventListener('keydown', aoTeclar, true);
    // RN-291.07: sair com o MESMO `true` — sem ele nada sai, e o StrictMode deixa dois ouvintes
    return () => window.removeEventListener('keydown', aoTeclar, true);
  }, []);

  return null;
}
