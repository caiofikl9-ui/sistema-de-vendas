# Testes

Os testes automatizados, o que cada um prova e o roteiro de teste manual das telas.

## Como rodar

```bash
cd backend
dotnet test
```

São 52 casos, em cerca de 2 segundos. Os testes de regra de negócio rodam contra um SQL Server de verdade, num banco separado (`LojaVendas_Test`) que os próprios testes criam com os mesmos scripts da aplicação.

- Por padrão: instância local com autenticação do Windows (`Server=localhost;Database=LojaVendas_Test;Trusted_Connection=True;TrustServerCertificate=True;`).
- Outro servidor: defina `LOJA_TEST_CONNECTION`. Por segurança, o nome do banco precisa terminar em `_Test`; se não terminar, os testes recusam rodar, porque apagam os dados antes de cada caso.

### Por que banco real e não mock

As regras mais importantes deste sistema estão no SQL: o `UPDATE` que confere e baixa o estoque no mesmo comando, as travas da transação, o `UNIQUE` do CNPJ, os `CHECK`. Um repositório falso passaria nos testes mesmo com o SQL errado. Com o banco real, o teste de concorrência dispara transações de verdade umas contra as outras.

Os testes que usam o banco ficam numa coleção só (`[Collection("Banco de testes")]`) e rodam um de cada vez, porque dividem o mesmo banco. Dentro de um teste, as tarefas simultâneas rodam em paralelo de propósito.

## O que cada teste prova

### `CnpjTests` (17 casos, sem banco)

| Teste | Prova |
| --- | --- |
| `Aceita_cnpj_numerico_valido_com_ou_sem_mascara` | `11222333000181`, com máscara e com espaços em volta |
| `Aceita_cnpj_alfanumerico_valido` | O exemplo da Receita Federal (`12ABC34501DE35`), com máscara e em minúsculas |
| `Recusa_cnpj_invalido` | Dígito errado (primeiro e segundo), alfanumérico com dígito errado, todos iguais, 13 e 15 caracteres, letra no dígito verificador, símbolo, vazio e nulo |
| `Normalizar_tira_a_mascara_e_poe_maiusculas` | A normalização usada antes de gravar e de buscar |

### `ValidacaoTests` (15 casos, sem banco)

As regras dos DTOs, como o `[ApiController]` aplica antes de o controller rodar.

| Teste | Prova |
| --- | --- |
| `Cliente_valido_passa` | Um cadastro normal não é recusado |
| `Nome_curto_depois_do_trim_ou_com_caractere_invisivel_e_recusado` | `" a"`, caractere nulo, espaço de largura zero, inversão de texto |
| `Email_fora_do_formato_e_recusado` | `a@b`, `" @x.com"`, espaço no meio, `@@`, caractere de controle |
| `Email_valido_passa` | Endereço com ponto, `+` e espaços nas pontas |
| `Preco_com_mais_de_duas_casas_e_recusado` | `10.555` e `0.001`, no produto e no item |
| `Preco_com_duas_casas_ou_zeros_a_direita_passa` | `10.50` e `10.500` são aceitos |

### `ClienteServiceTests` (4 casos, banco real)

| Teste | Prova |
| --- | --- |
| `Cadastra_com_mascara_e_grava_sem_mascara` | O CNPJ vai para o banco só com os 14 caracteres |
| `Recusa_cnpj_repetido_mesmo_com_mascara_diferente` | O `UNIQUE` do banco vira 409 |
| `Recusa_cnpj_com_digito_verificador_errado` | Nada é gravado |
| `Busca_por_cnpj_aceita_mascara` | A busca normaliza antes de consultar |

### `PedidoServiceTests` (16 casos, banco real)

Antes de cada teste, o banco volta ao cenário do enunciado: João da Silva, 5 monitores, 0 teclados.

| Teste | Prova |
| --- | --- |
| `Cenario_do_enunciado_dois_monitores_entram_e_o_teclado_e_recusado` | O cenário inteiro: 2 monitores entram, total R$ 1.799,80, estoque 3; o teclado é recusado e nada muda |
| `Adicionar_o_mesmo_produto_de_novo_soma_a_quantidade` | Uma linha só por produto, quantidade somada |
| `Pedir_mais_do_que_o_estoque_e_recusado_e_nada_muda` | Pedido, item e estoque intactos depois da recusa |
| `Aumentar_a_quantidade_baixa_so_a_diferenca_e_diminuir_devolve` | De 2 para 5 baixa 3; de 5 para 1 devolve 4 |
| `Alterar_o_preco_unitario_recalcula_o_total_sem_mexer_no_produto` | O preço muda no item e no total, não no cadastro |
| `Aumentar_alem_do_estoque_e_recusado_e_o_item_fica_como_estava` | Quantidade, preço e estoque intactos |
| `Remover_o_item_devolve_o_estoque_e_zera_o_total` | Estoque de volta a 5, total 0 |
| `Dois_vendedores_disputando_a_ultima_unidade_so_um_leva` | Duas vendas simultâneas da última unidade: uma passa, outra recebe estoque insuficiente; estoque 0, nunca -1 |
| `Pedidos_que_dividem_produtos_alterados_ao_mesmo_tempo_nao_travam` | 80 inclusões simultâneas em 4 pedidos que dividem 2 produtos: sem deadlock, estoque e totais certos |
| `Nao_abre_pedido_para_cnpj_sem_cadastro` | 422 e nenhum pedido criado |
| `Alterar_pedido_que_nao_existe_devolve_nao_encontrado` | 404 e estoque intacto |
| `Lista_filtra_por_cliente_e_por_data` | Filtro por nome, por CNPJ com máscara, por dia, sem resultado para ontem, `%` não vira curinga, período invertido recusado |
| `Filtro_so_de_letras_procura_no_nome_e_nao_no_comeco_do_cnpj` | "ab" não encontra o cliente de CNPJ `AB...`; "AB.12", com dígito, encontra |
| `Datas_extremas_no_filtro_sao_recusadas_sem_erro_interno` | `9999-12-31`, `0001-01-01` e `1700-01-01` dão erro de validação, não erro interno |

## Outras verificações automáticas

```bash
cd backend
dotnet build Loja.sln                                          # 0 avisos, 0 erros
dotnet list Loja.sln package --vulnerable --include-transitive # nenhum pacote vulnerável

cd ../frontend
npx next typegen && npx tsc --noEmit   # tipos (o typegen cria os tipos das rotas num clone novo)
npm run lint       # ESLint
npm run build      # build de produção
npm audit          # nenhuma vulnerabilidade
```

## Roteiro de teste manual

Com a API e o front rodando e o banco no estado inicial (ver o README).

### Pedidos e cenário do enunciado

1. Abra http://localhost:3000. A lista está vazia, com o botão "Novo pedido".
2. Clique em "Novo pedido". Esperado: a lista mostra João da Silva. Digite `joa`: ele continua na lista (a busca ignora acento).
3. Digite `11222333000182` (dígito errado) e aperte Enter. Esperado: "CNPJ inválido", sem chamar a API.
4. Digite `12ABC34501DE35`. Esperado: máscara `12.ABC.345/01DE-35` e, ao enviar, "Não há cliente cadastrado..." com o link "Cadastrar cliente", que abre o cadastro com esse CNPJ preenchido.
5. Digite `jo`, clique em João da Silva e em "Abrir pedido para João". Esperado: toast de sucesso e a tela de pedido aberta.
6. Adicione 2 monitores. Esperado: total R$ 1.799,80; o monitor mostra "3 em estoque" e "2 no pedido".
7. Adicione 1 teclado. Esperado: "Estoque insuficiente de "Teclado USB": solicitado 1, disponível 0." O total não muda.
8. No item Monitor, digite o preço `850,00`. Esperado: o total muda para R$ 1.700,00 enquanto digita; a linha mostra "Não salvo" e o rodapé "1 alteração não salva". Clique em Desfazer: volta a R$ 899,90, sem chamar a API. Digite de novo e clique em Salvar (ou Enter): gravado, rodapé "Tudo salvo".
9. Mude a quantidade para 9 e aperte Enter. Esperado: recusado ("solicitado 9, disponível 5"), o campo volta para 2 e o total para R$ 1.700,00.
10. Mude a quantidade para 4, clique em Remover e depois em Cancelar. Esperado: nada é enviado e o 4 continua na linha. Aperte Esc: volta para 2. Remova de novo e confirme. Esperado: só a remoção é enviada; total R$ 0,00; o monitor volta a "5 em estoque".
11. Adicione 1 monitor, mude a quantidade para 3 e clique em Concluir. Esperado: a alteração é gravada e o detalhamento abre com 3 monitores.
12. Volte à lista. Esperado: o pedido aparece com o total atual.

### Filtros

13. Filtre por "joão", por "11.222" e por um nome que não existe. Esperado: o pedido aparece nos dois primeiros; no terceiro, "Nenhum pedido com esses filtros".
14. Ponha "De" depois de "Até". Esperado: "A data final vem antes da inicial."

### Cadastros

15. Em Produtos, envie o formulário vazio. Esperado: mensagem embaixo de cada campo.
16. Cadastre "Mouse sem fio", preço digitando `12990` (aparece `129,90`), estoque 8. Esperado: toast e o produto na lista.
17. Em Clientes, tente o CNPJ `11.222.333/0001-81`. Esperado: "Já existe um cliente cadastrado com este CNPJ." no campo CNPJ.
18. Cadastre o CNPJ `12.ABC.345/01DE-35` com e-mail `a@b`. Esperado: e-mail recusado. Corrija e envie: cadastrado. Na linha do cliente, "Novo pedido" abre o modal com ele já escolhido.

### Erros e casos de borda

19. Abra `/pedidos/999`. Esperado: "Pedido 999 não encontrado."
20. Abra `/pedidos/abc/editar`. Esperado: mensagem de código inválido, sem chamar a API.
21. Pare a API e recarregue a lista. Esperado: "Não foi possível falar com o servidor..." com "Tentar de novo".

### Celular

22. No navegador, simule 375 px de largura. Esperado: sem rolagem horizontal; tabelas viram cartões; na tela de pedido, os itens vêm antes dos produtos e o total fica numa barra fixa no rodapé.

## O que não tem teste automatizado

- **As telas.** Não há testes de componente nem de ponta a ponta no front. As telas foram verificadas com o roteiro acima, num navegador automatizado, em 1440 e 375 px.
- **Os controllers e o middleware.** São cobertos pelos testes manuais da API (ver [seguranca.md](seguranca.md)), não por testes de integração HTTP.
- **O caminho com Docker** do README. O `docker-compose.yml` foi validado na sintaxe, mas o contêiner não foi subido.
