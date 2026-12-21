// O jsPDF 4 carrega o leitor de PNG (fast-png), que usa TextEncoder/TextDecoder ao importar. Todo navegador os tem; o jsdom do Jest nao.
// So o ambiente de teste e completado aqui: nada disto vai para o build.
import { TextEncoder, TextDecoder } from 'util';

if (typeof global.TextEncoder === 'undefined') global.TextEncoder = TextEncoder;
if (typeof global.TextDecoder === 'undefined') global.TextDecoder = TextDecoder;
