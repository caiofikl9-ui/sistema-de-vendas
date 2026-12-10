# Segurança

Os controles do sistema, os testes de ataque feitos, o que eles encontraram e foi corrigido, e os riscos que ficam por decisão de escopo.

Todos os testes de ataque rodaram só em `localhost`, contra a própria aplicação, em 10/12/2026.

## Controles

| Área | Controle | Onde |
| --- | --- | --- |
| Injeção de SQL | Todo SQL é parametrizado (Dapper). Nenhum valor do usuário entra no texto do comando. O único SQL montado com texto é o `CREATE DATABASE` do inicializador, com o nome validado por expressão regular e passado por `QUOTENAME`. | `Repositories/`, `Data/DatabaseInitializer.cs` |
| Curinga no LIKE | `%`, `_`, `[` e `\` digitados no filtro são escapados e valem como texto | `PedidoRepository.EscaparLike` |
| Validação de entrada | No servidor, sempre: anotações nos DTOs (tamanho, faixa, formato, 2 casas decimais, caracteres invisíveis) e regras nos serviços (CNPJ, faixa de datas, existência de cliente e produto). A validação do front só avisa antes. | `DTOs/`, `Validation/`, `Services/` |
| Mass assignment | Os DTOs de entrada só têm os campos que o usuário pode mandar. Código, data de cadastro, estoque do item e preço de item novo nunca vêm do cliente. | `DTOs/` |
| Integridade | Chaves, `UNIQUE` e `CHECK` no banco como segunda barreira. Baixa de estoque atômica. Transação em toda alteração de item. | `database/001_schema.sql`, [banco-de-dados.md](banco-de-dados.md) |
| XSS | O React escapa todo texto. Não há `dangerouslySetInnerHTML`, `innerHTML` nem `eval` no código. Links só usam o código numérico do pedido. CSP no front e `default-src 'none'` na API. | `frontend/`, `next.config.ts`, `Program.cs` |
| CORS | Só a origem do front (`Cors:Origens`), só GET, POST, PUT e DELETE, só o cabeçalho `Content-Type`, sem credenciais | `Program.cs` |
| Cabeçalhos | `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, CSP; `Permissions-Policy` no front; HSTS e redirecionamento para HTTPS fora de desenvolvimento; sem cabeçalho `Server` | `Program.cs`, `next.config.ts` |
| Vazamento de erro | Erro inesperado vai para o log com detalhes e sai como "Ocorreu um erro inesperado". Erro de JSON sai como "Formato inválido.", sem nome de tipo interno. Swagger só em desenvolvimento. | `Middleware/` |
| Tamanho de requisição | Corpo limitado a 1 MB (o padrão do Kestrel é 30 MB). Acima disso, 413. | `Program.cs` |
| Segredos | Nenhuma senha no repositório. A connection string de desenvolvimento usa autenticação do Windows. A senha do Docker fica num `.env` ignorado pelo git, com `.env.example` vazio. | `.gitignore`, `.env.example` |
| Dependências | Sem vulnerabilidade conhecida (`dotnet list package --vulnerable --include-transitive` e `npm audit`) | |

## Testes de ataque feitos

### Validação de entrada (mais de 100 casos)

| Grupo | Casos | Resultado |
| --- | --- | --- |
| CNPJ | vazio, curto, longo, dígito errado, todos iguais, letra no dígito verificador, símbolo, dígito de outro alfabeto (`١١222...`), minúsculas, repetido com outra máscara | Todos recusados com 400 ou 409; minúsculas aceitas e gravadas em maiúsculas |
| Nome | vazio, só espaços, 151 caracteres, `" a"`, caractere nulo, espaço de largura zero, inversão de texto (U+202E) | Recusados com 400 (os 3 últimos só depois da correção 4) |
| E-mail | sem `@`, `a@b`, `" @x.com"`, espaço no meio, 255 caracteres | Recusados com 400 (`a@b` só depois da correção 5) |
| Preço e estoque | negativo, acima do limite, `1e40`, `NaN`, texto, 3 casas, estoque decimal, estoque acima de `int` | Recusados com 400 (3 casas só depois da correção 5) |
| Quantidade de item | 0, negativa, acima de `int`, acima de 1.000.000, acima do estoque | 400 ou 422; nada gravado |
| Corpo | vazio, JSON quebrado, array no lugar de objeto, chave duplicada, 70 níveis de aninhamento, `text/plain`, XML, 2 MB, 40 MB | 400, 415 ou 413 (40 MB dava 500 antes da correção 3) |
| URL | código texto, negativo, zero, acima de `int`, `%00`, `../appsettings.json`, `Loja.Api.dll` | 400 ou 404; nenhum arquivo exposto |
| Filtro de data | data inexistente, período invertido, `9999-12-31`, `0001-01-01` | 400 (as datas extremas davam 500 antes da correção 2) |
| Campos extras | `codCliente`, `dataCadastro` no cadastro; `precoUnitario` na inclusão de item | Ignorados |

### Injeção

| Ataque no filtro `cliente` | Resultado |
| --- | --- |
| `'` | 200, lista vazia |
| `' OR '1'='1` | 200, lista vazia |
| `a';DROP TABLE Pedido--` | 200, lista vazia; tabela intacta |
| `') UNION SELECT name,1,1,1,1,1 FROM sys.tables--` | 200, lista vazia |
| `%`, `_`, `[` | 200, lista vazia: não viram curinga |
| `' OR 1=1--` na busca de cliente por CNPJ | 200, lista vazia |

### XSS armazenado

Cadastrados um produto chamado `<img src=x onerror=alert(1)>` e um cliente chamado `<script>alert(1)</script>`, com um pedido ligando os dois. As 5 telas foram abertas num navegador automatizado. Em todas, o texto apareceu literalmente, nenhuma imagem `src=x` foi criada, nenhum script foi injetado, e o console ficou sem erros.

### Concorrência

| Teste | Resultado |
| --- | --- |
| 60 inclusões simultâneas de 1 unidade, em 6 pedidos, disputando 10 unidades | Exatamente 10 passaram (200), 50 recusadas (422). Estoque 0, nunca negativo. |
| 90 alterações misturadas (incluir, alterar, remover) ao mesmo tempo nos mesmos itens | Estoque + unidades nos pedidos = 10, sempre. Nenhum total diferente da soma dos itens. |
| 200 inclusões cruzadas em 8 pedidos que dividem 2 produtos | Sem deadlock pela API. O deadlock existia e foi achado na revisão de código (correção 1). |

### Configuração

| Teste | Resultado |
| --- | --- |
| CORS com origem falsa, `null` e parecida (`localhost:3000.evil.example`) | Bloqueado |
| Preflight pedindo o cabeçalho `Authorization` | Não liberado |
| `PATCH`, `TRACE`, `HEAD`, `CONNECT` | 405 |
| Cabeçalhos de segurança em 200, 400 e nas respostas de erro (404, 422) | Presentes. Nas de erro faltavam até a correção 6. |
| Histórico do git | Sem segredo. Autor dos commits com e-mail `noreply` do GitHub. |

### Revisão de código independente

Além dos ataques pela API, uma revisão só de leitura do código foi feita por outro agente, sem receber as conclusões dos testes. Ela achou o deadlock (correção 1), que os ataques pela API não tinham reproduzido, e confirmou as correções 2, 4 e 5.

## Defeitos encontrados e corrigidos

| # | Gravidade | Defeito | Cenário | Correção | Teste que cobre |
| --- | --- | --- | --- | --- | --- |
| 1 | Média | Deadlock entre pedidos que dividem produtos | A inclui o produto P no pedido 1 e B inclui o Q no pedido 2, ao mesmo tempo; os dois pedidos têm P e Q. Um dos vendedores recebia 409. | A leitura do pedido completo saiu de dentro da transação | `Pedidos_que_dividem_produtos_alterados_ao_mesmo_tempo_nao_travam` (falhava 3 em 3 antes) |
| 2 | Média | Data extrema no filtro derrubava a API | `?dataFim=9999-12-31` estourava o "dia seguinte"; `?dataInicio=0001-01-01` não cabia no tipo de data do SQL Server. Resposta 500. | Datas fora de 1900-01-01 a 9998-12-31 dão 400 | `Datas_extremas_no_filtro_sao_recusadas_sem_erro_interno` |
| 3 | Média | Corpo grande dava 500 | Corpo de 40 MB: o Kestrel recusava, mas o tratamento de erro transformava em 500 | Limite de 1 MB e o status do Kestrel (413) respeitado | Teste manual pela API |
| 4 | Baixa | Nome validado antes do `Trim` e com caractere invisível aceito | `" a"` passava como 2 caracteres e gravava "a"; `"A\u0000B"` era gravado | Atributo `[Texto]`: mede sem os espaços das pontas e recusa controle e formatação | `Nome_curto_depois_do_trim_ou_com_caractere_invisivel_e_recusado` |
| 5 | Baixa | Dinheiro arredondado calado e e-mail frouxo | `10.555` virava `10.56` sem aviso; `a@b` era aceito | Atributo `[Centavos]` recusa mais de 2 casas; e-mail com o mesmo formato da tela | `Preco_com_mais_de_duas_casas_e_recusado`, `Email_fora_do_formato_e_recusado` |
| 6 | Baixa | Respostas de erro sem os cabeçalhos de segurança | 404, 409, 422 e 500 saíam sem `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` e CSP: o tratamento de exceção limpa a resposta antes de escrever o erro | Cabeçalhos aplicados no `OnStarting`, logo antes de a resposta sair | Teste manual com `curl` em 200, 404 e 422 |

Ajustes menores feitos junto:

- Mensagens de erro de JSON e de URL em português, sem nome de tipo interno (`System.Nullable` etc.).
- Estouro do total do pedido (erro 8115 do SQL Server, só com valores extremos) responde 422, não 500.
- Cabeçalho `Server: Kestrel` removido.
- O log deixou de registrar erros esperados (404, 409, 422) como falha com pilha de chamadas. Erros 500 continuam com tudo.
- O SQL Server do Docker passa a usar o fuso de Brasília (`TZ: America/Sao_Paulo`), para a data do pedido sair na hora local.

## Revisão pelo OWASP Top 10 (2021)

| Item | Situação |
| --- | --- |
| A01 Controle de acesso quebrado | Não há controle de acesso: o enunciado não pede login. Ver riscos abaixo. |
| A02 Falhas de criptografia | Não há dado sensível guardado (sem senha, cartão ou documento pessoal). HTTPS e HSTS configurados para fora de desenvolvimento. |
| A03 Injeção | SQL parametrizado, `LIKE` escapado, React escapando texto. Testado com os ataques acima. |
| A04 Design inseguro | Regras de estoque e total garantidas no banco, com transação e restrições. Concorrência testada. |
| A05 Configuração insegura | Swagger só em desenvolvimento, cabeçalhos de segurança, CORS restrito, limite de corpo, erros sem detalhe interno. `AllowedHosts` aberto (ver riscos). |
| A06 Componentes vulneráveis | Nenhuma vulnerabilidade conhecida no NuGet e no npm em 10/12/2026. |
| A07 Falhas de autenticação | Não se aplica: não há autenticação. |
| A08 Integridade de software e dados | `package-lock.json` versionado; restrições do banco protegem os dados. |
| A09 Falhas de log e monitoramento | Erro inesperado registrado com método, caminho e pilha. Não há monitoramento ou alerta. |
| A10 SSRF | A API não faz requisição a endereço vindo do usuário. |

## Riscos que ficam

Decisões de escopo, registradas para não parecerem esquecimento:

| Risco | Por que ficou | O que fazer antes de produção |
| --- | --- | --- |
| Sem login nem autorização | O enunciado não pede. Qualquer um que alcance a API pode usá-la. | Autenticação (ex.: cookie de sessão ou JWT) e papéis por usuário |
| Sem limite de requisições | Fora do escopo do teste | `AddRateLimiter` do ASP.NET por IP ou por usuário |
| `AllowedHosts: "*"` | Desenvolvimento local | Fixar o domínio real |
| Duas abas no mesmo item: vale a última | Resolver exige uma coluna de versão (`rowversion`), fora do diagrama do enunciado. O estoque continua certo; só a quantidade ou o preço da outra aba se perde. | `rowversion` no pedido ou no item, com `If-Match` e resposta 409 |
| Pedido abandonado segura estoque | Sem coluna de status no diagrama | Status do pedido e prazo de reserva |
| CSP do front com `'unsafe-inline'` em scripts | O Next.js precisa disso sem nonce | CSP com nonce gerado por requisição, no `middleware` do Next |
| Usuário do banco é administrador | Nos dois caminhos de desenvolvimento (conta do Windows ou `sa` do Docker) | Usuário com permissão só de leitura e escrita nas 4 tabelas |
| HTTPS não testado com certificado real | Tudo rodou em `http://localhost` | Testar atrás do proxy ou do serviço de hospedagem |

## Como repetir as verificações

```bash
# Testes automatizados (inclui concorrência e validação)
cd backend && dotnet test

# Vulnerabilidades conhecidas
dotnet list backend/Loja.sln package --vulnerable --include-transitive
cd frontend && npm audit

# Cabeçalhos da API (com ela rodando), numa resposta normal e numa de erro
curl -sI http://localhost:5080/api/produtos
curl -s -D - -o /dev/null http://localhost:5080/api/pedidos/999999

# CORS com origem falsa: a resposta não pode ter Access-Control-Allow-Origin
curl -s -D - -o /dev/null http://localhost:5080/api/produtos -H "Origin: http://evil.example"

# Injeção no filtro: deve voltar 200 e lista vazia
curl -s "http://localhost:5080/api/pedidos?cliente=%27%20OR%20%271%27%3D%271"
```
