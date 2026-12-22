// Etapa 379 (RN-379.07, B1907): a senha nova tem no mínimo 8 caracteres (o servidor confere o mesmo número e recusa com a frase dele).
// Vale para criar usuário, trocar a própria senha e o administrador redefinir; a senha antiga mais curta continua entrando até ser trocada.
export const SENHA_MINIMA = 8;
export const LITERAL_SENHA_CURTA = `A senha deve ter pelo menos ${SENHA_MINIMA} caracteres`;
export const LITERAL_NOVA_SENHA_CURTA = `A nova senha deve ter pelo menos ${SENHA_MINIMA} caracteres`;
