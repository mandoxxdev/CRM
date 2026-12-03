import { xmlLegivel } from './Revisao';

test('xmlLegivel: quebra e recua por tag, sem mudar o conteudo', () => {
  const xml = '<?xml version="1.0"?><nfeProc><NFe><ide><nNF>6710</nNF><serie>1</serie></ide><emit><CNPJ>1</CNPJ></emit></NFe></nfeProc>';
  expect(xmlLegivel(xml)).toBe([
    '<?xml version="1.0"?>', '<nfeProc>', '  <NFe>', '    <ide>', '      <nNF>6710</nNF>', '      <serie>1</serie>', '    </ide>',
    '    <emit>', '      <CNPJ>1</CNPJ>', '    </emit>', '  </NFe>', '</nfeProc>',
  ].join('\n'));
  expect(xmlLegivel(xml).replace(/\n\s*/g, '')).toBe(xml);
});
