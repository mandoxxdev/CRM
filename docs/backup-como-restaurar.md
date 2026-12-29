# Backup: como baixar e como restaurar

Roteiro simples, para quem cuida do sistema em produção. Conferido em 29/12/2026: o backup é baixado pelo próprio sistema,
aberto numa pasta limpa e comparado tabela por tabela com o original, de forma automática, toda vez que a conferência roda.

## O que vai no arquivo

Um arquivo `.zip` com:

- `database.sqlite`: todas as informações do sistema, numa **foto tirada no momento do download**. Pode ser baixado com
  gente usando o sistema; o que for gravado durante o download fica para o próximo backup.
- `uploads/`: anexos, fotos, PDFs e comprovantes enviados pelas telas.
- `backups/`: a cópia automática mais recente feita quando o sistema liga (reserva, para o caso de o arquivo principal estar
  estragado).
- `variaveis-base.json` e os outros arquivos de configuração da pasta de dados.

Fica **de fora**, de propósito: o arquivo com a chave que assina os logins (`.runtime-secrets.json`). Quem tivesse esse
arquivo conseguiria se passar por qualquer usuário. Depois de restaurar em outro servidor, todo mundo entra de novo com a
própria senha.

## Como baixar

Pede o token de backup (variável `BACKUP_TOKEN`, configurada no servidor de produção). Sem ela configurada, o download é
recusado.

```
curl -H "Authorization: Bearer SEU_TOKEN" -o crm-backup.zip https://ENDERECO-DO-SISTEMA/api/backup
```

Guarde o arquivo fora do servidor (outra máquina ou nuvem). Um backup que mora só no mesmo disco do sistema some junto com ele.

## Como restaurar

Não existe botão de restaurar nas telas: a restauração troca todas as informações e é feita por quem administra o servidor.

1. **Pare o sistema** (no Docker: `docker compose stop` ou parar o contêiner). Com o sistema ligado, ele pode gravar por cima.
2. **Guarde a pasta atual** antes de mexer, para poder voltar atrás: copie a pasta de dados inteira (no Docker, o volume
   `/app/server/data`) para outro lugar.
3. **Apague da pasta de dados** `database.sqlite`, `database.sqlite-wal` e `database.sqlite-shm`. O `-wal` e o `-shm` velhos
   misturados com o banco novo estragam o banco.
4. **Descompacte o zip** dentro da pasta de dados, por cima: `database.sqlite`, `uploads/` e o resto voltam para o lugar.
5. **Ligue o sistema** e entre com um usuário administrador. Confira uma tela conhecida (por exemplo, os últimos pedidos de
   compra e as últimas requisições).

Se der errado: pare o sistema, devolva a pasta guardada no passo 2 e ligue de novo.

## Se o banco principal estiver estragado

Dentro do zip, `backups/` tem a cópia automática do último início do sistema (`database-AAAA-MM-DDTHH-MM-SS.sqlite`, com o
`-wal` e o `-shm` do mesmo nome, quando houver). Use-a no lugar do `database.sqlite` do passo 4, renomeando para
`database.sqlite` (e os acompanhantes para `database.sqlite-wal` e `database.sqlite-shm`). Ela tem as informações até a hora
em que o sistema foi ligado pela última vez.
