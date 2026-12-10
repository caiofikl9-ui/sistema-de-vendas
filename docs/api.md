# API

Referência das 12 rotas, com exemplos de entrada e saída, regras de validação e erros. Com a API rodando em desenvolvimento, a mesma referência está navegável no Swagger: http://localhost:5080/swagger.

- Base: `http://localhost:5080`
- Formato: JSON (`Content-Type: application/json`), nomes em camelCase
- Datas de saída: ISO 8601 sem fuso (`2026-12-10T14:32:05`), na hora do servidor do banco
- Datas de entrada (filtros): `aaaa-mm-dd`
- Dinheiro: número com até 2 casas (`899.90`)
- Corpo máximo: 1 MB
- Sem autenticação: o enunciado não pede (ver [seguranca.md](seguranca.md#riscos-que-ficam))

## Formato dos erros

Todo erro sai no formato ProblemDetails (RFC 9457), com texto em português pronto para mostrar ao usuário.

Erro de regra (404, 409, 422):

```json
{
  "type": "https://tools.ietf.org/html/rfc4918#section-11.2",
  "title": "Estoque insuficiente",
  "status": 422,
  "detail": "Estoque insuficiente de \"Teclado USB\": solicitado 1, disponível 0."
}
```

Erro de validação de campo (400), com as mensagens por campo em `errors`:

```json
{
  "title": "Dados inválidos",
  "status": 400,
  "detail": "Revise os campos informados.",
  "errors": {
    "email": ["Informe um e-mail válido, como nome@empresa.com.br."],
    "nome": ["Use de 2 a 150 caracteres."]
  }
}
```

| Status | Quando |
| --- | --- |
| 200 | Consulta ou alteração de item feita |
| 201 | Cadastro feito. O cabeçalho `Location` aponta para o recurso criado. |
| 400 | Campo inválido, JSON malformado, CNPJ com dígito errado, período de datas inválido |
| 404 | Cliente, produto, pedido ou item não encontrado. Também para código não numérico na URL. |
| 405 | Método que a rota não aceita (ex.: `DELETE /api/pedidos/1`) |
| 409 | CNPJ já cadastrado; ou duas operações simultâneas que o banco não conseguiu ordenar (rara; tente de novo) |
| 413 | Corpo acima de 1 MB |
| 415 | Corpo sem `Content-Type: application/json` |
| 422 | Regra de negócio: cliente não cadastrado, produto inexistente, estoque insuficiente, total acima do limite |
| 500 | Erro inesperado. Sai com texto genérico; o detalhe fica só no log do servidor. |

Quando o JSON chega malformado ou com tipo errado (texto no lugar de número), o campo aparece em `errors` com "Formato inválido.". Corpo vazio aparece como `"corpo": ["Envie os dados em JSON."]`.

---

## Clientes

### `GET /api/clientes`

Lista todos os clientes, por nome.

```http
GET /api/clientes
```

```json
[
  {
    "codCliente": 1,
    "cnpj": "11222333000181",
    "nome": "João da Silva",
    "email": "joao.silva@example.com",
    "dataCadastro": "2026-12-10T13:12:18"
  }
]
```

### `GET /api/clientes?cnpj={cnpj}`

Busca exata por CNPJ, com ou sem máscara. Devolve uma lista com 0 ou 1 cliente. CNPJ que não tem 14 caracteres depois de tirar a máscara devolve lista vazia.

```http
GET /api/clientes?cnpj=11.222.333/0001-81
```

### `GET /api/clientes/{codCliente}`

Um cliente. 404 se não existir.

### `POST /api/clientes`

Cadastra um cliente.

```http
POST /api/clientes
Content-Type: application/json

{
  "cnpj": "12.ABC.345/01DE-35",
  "nome": "Maria Souza Informática",
  "email": "maria@example.com"
}
```

Resposta `201 Created`, com `Location: /api/clientes/2`:

```json
{
  "codCliente": 2,
  "cnpj": "12ABC34501DE35",
  "nome": "Maria Souza Informática",
  "email": "maria@example.com",
  "dataCadastro": "2026-12-10T14:01:44"
}
```

| Campo | Regra | Erro |
| --- | --- | --- |
| `cnpj` | Obrigatório. Até 18 caracteres (14 com a máscara). 12 posições com letras ou números e 2 dígitos verificadores corretos. Minúsculas viram maiúsculas. Gravado sem máscara. | 400 |
| `nome` | Obrigatório. De 2 a 150 caracteres, contados sem os espaços das pontas. Sem caracteres invisíveis (controle ou formatação). Gravado sem os espaços das pontas. | 400 |
| `email` | Obrigatório. Até 254 caracteres. Formato `algo@dominio.ext`, sem espaço no meio. | 400 |
| CNPJ repetido | Mesmo que digitado com outra máscara | 409 |

Campos que não estão na tabela acima (como `codCliente` ou `dataCadastro`) são ignorados: o banco gera os dois.

---

## Produtos

### `GET /api/produtos`

Lista todos os produtos, por nome, com o estoque atual.

```json
[
  { "codProduto": 1, "nome": "Monitor", "preco": 899.90, "estoque": 5 },
  { "codProduto": 2, "nome": "Teclado USB", "preco": 79.90, "estoque": 0 }
]
```

### `GET /api/produtos/{codProduto}`

Um produto. 404 se não existir.

### `POST /api/produtos`

```http
POST /api/produtos
Content-Type: application/json

{ "nome": "Mouse sem fio", "preco": 129.90, "estoque": 8 }
```

Resposta `201 Created`, com `Location: /api/produtos/3`:

```json
{ "codProduto": 3, "nome": "Mouse sem fio", "preco": 129.90, "estoque": 8 }
```

| Campo | Regra | Erro |
| --- | --- | --- |
| `nome` | Obrigatório. De 2 a 150 caracteres sem os espaços das pontas, sem caracteres invisíveis. | 400 |
| `preco` | Obrigatório. De 0 a 9.999.999,99. No máximo 2 casas decimais: `10.555` é recusado, não arredondado. | 400 |
| `estoque` | Obrigatório. Inteiro de 0 a 1.000.000. | 400 |

Preço 0 é aceito (brinde). Nomes de produto repetidos são aceitos: o diagrama não tem restrição de unicidade no nome.

---

## Pedidos

### `GET /api/pedidos`

Lista os pedidos, do mais recente para o mais antigo. Todos os filtros são opcionais e podem ser combinados.

```http
GET /api/pedidos?cliente=joão&dataInicio=2026-12-01&dataFim=2026-12-10
```

| Filtro | Regra |
| --- | --- |
| `cliente` | Trecho do nome (sem diferenciar maiúscula) ou começo do CNPJ, com ou sem máscara. Até 150 caracteres. `%`, `_` e `[` valem como texto, não como curinga. |
| `dataInicio` | Primeiro dia, inclusive. `aaaa-mm-dd`. |
| `dataFim` | Último dia, inclusive (o pedido das 23:59 entra). `aaaa-mm-dd`. |

Erros: 400 se a data for inválida, se `dataInicio` vier depois de `dataFim`, ou se a data estiver fora de 01/01/1900 a 31/12/9998.

```json
[
  {
    "codPedido": 1,
    "dataPedido": "2026-12-10T14:05:12",
    "valorTotal": 1799.80,
    "codCliente": 1,
    "nomeCliente": "João da Silva",
    "cnpjCliente": "11222333000181",
    "quantidadeItens": 1
  }
]
```

`quantidadeItens` é o número de produtos diferentes no pedido, não a soma das unidades.

### `GET /api/pedidos/{codPedido}`

O pedido completo, com cliente e itens. 404 se não existir.

```json
{
  "codPedido": 1,
  "dataPedido": "2026-12-10T14:05:12",
  "valorTotal": 1799.80,
  "cliente": {
    "codCliente": 1,
    "cnpj": "11222333000181",
    "nome": "João da Silva",
    "email": "joao.silva@example.com",
    "dataCadastro": "2026-12-10T13:12:18"
  },
  "itens": [
    {
      "codProduto": 1,
      "nomeProduto": "Monitor",
      "quantidade": 2,
      "precoUnitario": 899.90,
      "subtotal": 1799.80
    }
  ]
}
```

### `POST /api/pedidos`

Abre um pedido vazio para um cliente já cadastrado. Os itens entram depois, um a um.

```http
POST /api/pedidos
Content-Type: application/json

{ "cnpj": "11.222.333/0001-81" }
```

Resposta `201 Created`, com `Location: /api/pedidos/1` e o pedido no mesmo formato do `GET` (total 0, sem itens).

| Situação | Status |
| --- | --- |
| CNPJ ausente, com mais de 18 caracteres ou com dígito errado | 400 |
| CNPJ válido, mas sem cliente cadastrado | 422 "Cliente não cadastrado" |

### `POST /api/pedidos/{codPedido}/itens`

Inclui um produto no pedido e baixa o estoque. Se o produto já está no pedido, soma a quantidade e mantém o preço negociado. O preço unitário de um item novo é o preço atual do produto.

```http
POST /api/pedidos/1/itens
Content-Type: application/json

{ "codProduto": 1, "quantidade": 2 }
```

Resposta `200 OK` com o pedido completo já atualizado, para a tela não precisar de outra chamada.

| Situação | Status |
| --- | --- |
| `quantidade` fora de 1 a 1.000.000, ou `codProduto` menor que 1 | 400 |
| Pedido não existe | 404 |
| Produto não existe | 422 "Produto não cadastrado" |
| Estoque menor que a quantidade | 422, com o nome do produto, o pedido e o disponível. Nada é gravado. |

Um campo `precoUnitario` enviado aqui é ignorado: o preço de um item novo sempre vem do cadastro do produto. Para mudar o preço, use o `PUT`.

### `PUT /api/pedidos/{codPedido}/itens/{codProduto}`

Altera a quantidade e o preço unitário de um item. Mexe no estoque só pela diferença.

```http
PUT /api/pedidos/1/itens/1
Content-Type: application/json

{ "quantidade": 3, "precoUnitario": 850.00 }
```

Resposta `200 OK` com o pedido completo (aqui, total R$ 2.550,00).

| Campo | Regra |
| --- | --- |
| `quantidade` | Obrigatório. De 1 a 1.000.000. Para zerar, remova o item. |
| `precoUnitario` | Obrigatório. De 0 a 9.999.999,99, até 2 casas. Vale só para este pedido; o cadastro do produto não muda. |

| Situação | Status |
| --- | --- |
| Campo inválido | 400 |
| Pedido não existe, ou o produto não está no pedido | 404 |
| Aumento maior que o estoque | 422. O disponível informado é o que o pedido já tem mais o que resta na loja. O item fica como estava. |

Os dois campos vão sempre inteiros. Se duas pessoas editarem o mesmo item ao mesmo tempo, vale a última gravação (ver [seguranca.md](seguranca.md#riscos-que-ficam)).

### `DELETE /api/pedidos/{codPedido}/itens/{codProduto}`

Remove o item e devolve as unidades ao estoque. Resposta `200 OK` com o pedido atualizado (não 204, para a tela receber o novo total). 404 se o pedido não existe ou o produto não está nele.

---

## O cenário do enunciado, com `curl`

```bash
API=http://localhost:5080

# 1. Abre o pedido do João
curl -s -X POST $API/api/pedidos -H "Content-Type: application/json" \
     -d '{"cnpj":"11.222.333/0001-81"}'
# => 201, "codPedido": 1, "valorTotal": 0.00

# 2. Dois monitores: entram
curl -s -X POST $API/api/pedidos/1/itens -H "Content-Type: application/json" \
     -d '{"codProduto":1,"quantidade":2}'
# => 200, "valorTotal": 1799.80

# 3. Um teclado: recusado
curl -s -X POST $API/api/pedidos/1/itens -H "Content-Type: application/json" \
     -d '{"codProduto":2,"quantidade":1}'
# => 422, "Estoque insuficiente de \"Teclado USB\": solicitado 1, disponível 0."

# 4. O estoque do monitor caiu para 3
curl -s $API/api/produtos/1
# => "estoque": 3
```

## Cabeçalhos de toda resposta

| Cabeçalho | Valor | Para quê |
| --- | --- | --- |
| `X-Content-Type-Options` | `nosniff` | O navegador não tenta adivinhar o tipo do conteúdo |
| `X-Frame-Options` | `DENY` | Ninguém embute a API num frame |
| `Referrer-Policy` | `no-referrer` | Não vaza a URL de origem |
| `Content-Security-Policy` | `default-src 'none'; frame-ancestors 'none'` | Só nas rotas `/api`: JSON não precisa carregar nada |
| `Strict-Transport-Security` | padrão do ASP.NET | Fora de desenvolvimento, junto com o redirecionamento para HTTPS |

A API não envia o cabeçalho `Server`. O CORS libera só as origens de `Cors:Origens`, com os métodos GET, POST, PUT e DELETE e o cabeçalho `Content-Type`.
