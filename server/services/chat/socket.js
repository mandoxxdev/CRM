const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { LITERAL_SESSAO_ENCERRADA, idDoTokenValido } = require('../systemPermissions');
const { ALGORITMOS, CODIGO_SENHA_TROCADA, LITERAL_SENHA_TROCADA, tokenDaSenhaAtual } = require('../tokenSessao');

/**
 * Etapa 132 (C271): o que o servidor manda ao socket de quem ficou sem linha ativa (desativado ou apagado) antes de o
 * desconectar — o client (`client/src/services/chatSocket.js`) sai para `/login?sessao_encerrada=1`, como no 401 da 131.
 */
const PAYLOAD_SESSAO_ENCERRADA = Object.freeze({ error: LITERAL_SESSAO_ENCERRADA, code: 'USUARIO_INATIVO' });
const PAYLOAD_SENHA_TROCADA = Object.freeze({ error: LITERAL_SENHA_TROCADA, code: CODIGO_SENHA_TROCADA });

// A regua da "linha ativa" e a do enrichUserFromDb (131): ativo = 1 exato — 0, NULL, 'true' e a linha apagada ficam de fora.
function lerLinhaAtiva(db, userId) {
  return new Promise((resolve, reject) => {
    db.get('SELECT * FROM usuarios WHERE id = ? AND ativo = 1', [userId], (err, row) => (err ? reject(err) : resolve(row || null)));
  });
}

// join_conversa e typing: a linha ativa (com a versao da senha) e a participacao numa leitura so.
function lerSituacaoNaConversa(db, conversaId, userId) {
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT u.*, EXISTS (SELECT 1 FROM chat_participantes WHERE conversa_id = ? AND usuario_id = u.id) AS participa
         FROM usuarios u WHERE u.id = ? AND u.ativo = 1`,
      [conversaId, userId],
      (err, row) => (err ? reject(err) : resolve({ linha: row || null, participa: !!(row && row.participa) }))
    );
  });
}

/** O aviso para o socket que nao vale mais (sem linha ativa, ou aberto com a senha de antes); null = vale. */
function avisoDeSaida(user, linha) {
  if (!linha) return PAYLOAD_SESSAO_ENCERRADA;
  return tokenDaSenhaAtual(user, linha) ? null : PAYLOAD_SENHA_TROCADA;
}

function encerrarSocket(socket, aviso) {
  socket.emit('sessao_encerrada', aviso);
  socket.disconnect(true);
}

const RELER_MS = [1000, 3000, 10000, 30000]; // a ultima se repete

/**
 * Etapa 84 (RN-84.05): o token do handshake vem so do `auth` (o que o client manda,
 * `client/src/services/chatSocket.js`) ou do header `Authorization: Bearer`. A query do handshake
 * NAO e lida: no transporte polling ela vira URL (`/socket.io/?token=...`) e o token vazaria em log
 * de proxy e de servidor — o mesmo motivo de o `authenticateToken` ter deixado de aceitar `?token=`.
 */
function tokenDoHandshake(handshake) {
  const h = handshake || {};
  return (h.auth && h.auth.token)
    || (h.headers && h.headers.authorization && h.headers.authorization.replace(/^Bearer\s+/i, ''))
    || null;
}

/**
 * Middleware do `io.use`: exportado para o teste exercitar com sockets falsos (a regua por fonte
 * deixava passar `socket.handshake['query']` e `socket.request._query`).
 */
function criarAuthSocket(jwtSecret, db) {
  // Etapa 132: sem o banco o handshake voltaria a ser "so o token" (o desativado entrando por 24 h) — numa fiacao errada isso
  // tem de quebrar no boot, nao passar em silencio.
  if (!db) throw new Error('criarAuthSocket: db obrigatorio');
  return function authSocket(socket, next) {
    const token = tokenDoHandshake(socket.handshake);

    if (!token) {
      return next(new Error('Token não fornecido'));
    }

    jwt.verify(token, jwtSecret, { algorithms: ALGORITMOS }, (err, user) => {
      if (err) return next(new Error('Token inválido'));
      const recusar = ({ error, code }) => {
        const e = new Error(error);
        e.data = { code };
        return next(e);
      };
      if (!user || !idDoTokenValido(user.id)) return recusar(PAYLOAD_SESSAO_ENCERRADA);
      lerLinhaAtiva(db, user.id).then((linha) => {
        const aviso = avisoDeSaida(user, linha);
        if (aviso) return recusar(aviso);
        socket.user = user;
        return next();
      }, (dbErr) => {
        // Etapa 132 (RN-01): banco com erro (BUSY ou outro) -> conecta, como antes. Recusar aqui deixaria um usuario ATIVO
        // sem tempo real ate o proximo clique no chat (o socket.io-client nao reconecta depois de recusa no middleware).
        // O conteudo continua atras do join_conversa, que rele a linha e nao deixa o desativado entrar.
        // Ate a linha ser lida o socket nao recebe nada (nem a sala do usuario): ver `conferirDepois`.
        console.warn('[chat socket] handshake:', dbErr && dbErr.message);
        socket.user = user;
        socket.semConferencia = true;
        return next();
      });
    });
  };
}

function initChatSocket(httpServer, db, jwtSecret) {
  const io = new Server(httpServer, {
    cors: {
      origin: true,
      credentials: true,
    },
    path: '/socket.io',
  });

  io.use(criarAuthSocket(jwtSecret, db));

  io.on('connection', (socket) => {
    const userId = socket.user.id;
    // Etapa 132 (M5): a sala pelo numero, a mesma chave de encerrarSocketsDoUsuario.
    const entrarNaSala = () => socket.join(`user:${Number(userId)}`);

    // O handshake passou com o banco em erro: rele ate conseguir; so entao entra na sala, ou sai com o aviso.
    const conferirDepois = (vez) => {
      setTimeout(async () => {
        if (!socket.connected) return;
        try {
          const aviso = avisoDeSaida(socket.user, await lerLinhaAtiva(db, userId));
          if (aviso) encerrarSocket(socket, aviso); else entrarNaSala();
        } catch (e) {
          conferirDepois(vez + 1);
        }
      }, RELER_MS[Math.min(vez, RELER_MS.length - 1)]).unref();
    };
    if (socket.semConferencia) conferirDepois(0); else entrarNaSala();

    socket.on('join_conversa', async (conversaId) => {
      try {
        const id = Number(conversaId);
        if (!id) return;
        // Etapa 132 (RN-02): rele a linha — o socket pode ter passado no handshake antes de o usuario ser desativado
        // (ou com o banco ocupado). Sem linha ativa: sessao_encerrada e fora, sem entrar.
        const { linha, participa } = await lerSituacaoNaConversa(db, id, userId);
        const aviso = avisoDeSaida(socket.user, linha);
        if (aviso) return encerrarSocket(socket, aviso);
        if (participa) socket.join(`conversa:${id}`);
      } catch (e) {
        console.error('[chat socket] join_conversa:', e.message);
      }
    });

    socket.on('leave_conversa', (conversaId) => {
      socket.leave(`conversa:${Number(conversaId)}`);
    });

    socket.on('typing', async (payload) => {
      try {
        // Etapa 132 (Fase 5 r1): sem payload a desestruturacao lancava fora do try (erro nao tratado no log a cada evento).
        const { conversa_id, typing } = payload || {};
        const id = Number(conversa_id);
        if (!id) return;
        const { linha, participa } = await lerSituacaoNaConversa(db, id, userId);
        const aviso = avisoDeSaida(socket.user, linha);
        if (aviso) return encerrarSocket(socket, aviso);
        if (!participa) return;
        socket.to(`conversa:${id}`).emit('typing', {
          conversa_id: id,
          usuario_id: userId,
          typing: !!typing,
        });
      } catch (e) {
        console.error('[chat socket] typing:', e.message);
      }
    });
  });

  function encerrarSocketsDoUsuario(userId) {
    const sala = `user:${Number(userId)}`;
    io.in(sala).emit('sessao_encerrada', PAYLOAD_SESSAO_ENCERRADA);
    io.in(sala).disconnectSockets(true);
  }

  /**
   * A senha foi trocada: derruba os sockets abertos com o token velho. Trocada por OUTRA pessoa (o administrador), com o aviso — a tela
   * sai para o login. Trocada pela propria, sem ele: a aba que trocou guarda o token novo e volta sozinha; os outros aparelhos tentam
   * voltar com o velho e o handshake os recusa com SENHA_TROCADA.
   */
  function encerrarSocketsDaSenhaAntiga(userId, { avisar }) {
    const sala = `user:${Number(userId)}`;
    if (avisar) io.in(sala).emit('sessao_encerrada', PAYLOAD_SENHA_TROCADA);
    io.in(sala).disconnectSockets(true);
  }

  return {
    io,
    encerrarSocketsDaSenhaAntiga,
    async emitNewMessage(conversaId, message) {
      io.to(`conversa:${conversaId}`).emit('nova_mensagem', message);
      const participants = await new Promise((resolve, reject) => {
        db.all(
          'SELECT usuario_id FROM chat_participantes WHERE conversa_id = ?',
          [conversaId],
          (err, rows) => (err ? reject(err) : resolve(rows || []))
        );
      });
      for (const p of participants) {
        io.to(`user:${p.usuario_id}`).emit('conversa_atualizada', { conversa_id: conversaId });
      }
    },
    emitMessageRead(conversaId, payload) {
      io.to(`conversa:${conversaId}`).emit('mensagem_lida', payload);
    },
    /**
     * Etapa 132 (RN-04): derruba na hora todos os sockets do usuario (PATCH de status com ativo 0, DELETE), com o aviso de
     * sessao encerrada. O id e normalizado: '05' acharia a sala `user:05`, vazia.
     */
    encerrarSocketsDoUsuario,
    /**
     * Etapa 132 (RN-04): para o PUT, em que o `ativo` vem cru do corpo (NULL, 'true', 0) — so a releitura diz o que ficou.
     * Sem linha ativa -> como acima. Erro na releitura -> derruba SEM o aviso (Fase 2 I1): o ativo derrubado por engano nao e
     * deslogado, reconecta no proximo gesto e o handshake rele; o desativado nao fica recebendo a conversa em que ja estava.
     * Resolve sempre (nunca rejeita: o index.js nao trata unhandledRejection).
     */
    async encerrarSocketsSeInativo(userId) {
      const id = Number(userId);
      try {
        if (!(await lerLinhaAtiva(db, id))) encerrarSocketsDoUsuario(id);
      } catch (e) {
        console.warn('[chat socket] encerrar:', e && e.message);
        try { io.in(`user:${id}`).disconnectSockets(true); } catch (e2) { /* nada a fazer */ }
      }
    },
  };
}

module.exports = {
  initChatSocket, tokenDoHandshake, criarAuthSocket, PAYLOAD_SESSAO_ENCERRADA,
};
