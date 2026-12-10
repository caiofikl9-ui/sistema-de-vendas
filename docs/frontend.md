# Front

As cinco telas, como o estado é gerenciado, os componentes reutilizáveis e as decisões de interface.

Stack: Next.js 16.5.1 (App Router), React 19.3, TypeScript, Tailwind CSS 4, fonte IBM Plex Sans (servida pelo próprio Next, sem chamada ao Google). Nenhuma biblioteca de componentes, de estado ou de máscara: tudo o que a tela usa está no repositório.

## Rotas

Cada tela tem a sua rota, como pede o enunciado.

| Rota | Tela | Componente |
| --- | --- | --- |
| `/` | Pedidos: lista, filtros por cliente e data, modal de novo pedido | `components/pedidos/ListaPedidos.tsx` |
| `/pedidos/[id]/editar` | Tela de pedido: produtos da loja, itens do pedido, total sempre visível | `components/pedidos/EditorPedido.tsx` |
| `/pedidos/[id]` | Detalhamento do pedido | `components/pedidos/DetalhePedido.tsx` |
| `/produtos/novo` | Cadastro de produtos, com a lista dos cadastrados | `components/produtos/CadastroProduto.tsx` |
| `/clientes/novo` | Cadastro de clientes, com a lista dos cadastrados | `components/clientes/CadastroCliente.tsx` |
| qualquer outra | Página não encontrada | `app/not-found.tsx` |

As páginas em `app/` são finas: leem o parâmetro da URL e montam o componente da tela. Nas rotas com `[id]`, o código vem da URL, é conferido por expressão regular (`components/pedidos/codigo.tsx`) e, se não for um número inteiro positivo, a tela mostra "código inválido" sem chamar a API.

![Lista de pedidos](imagens/pedidos.png)

## As telas

### 1. Pedidos (`/`)

- Lista do mais recente para o mais antigo: código, data, cliente, CNPJ com máscara, quantidade de produtos e total.
- Filtro por **cliente** (nome ou CNPJ, com ou sem máscara) e por **período** (De, Até).
- O filtro de texto só dispara quando o usuário para de digitar por 350 ms (`useValorComAtraso`), para não chamar a API a cada tecla.
- Período invertido mostra "A data final vem antes da inicial." no campo e não chama a API.
- Sem pedidos: mensagem com o botão de abrir o primeiro. Sem resultado no filtro: mensagem com "Limpar filtros".
- Cada linha tem "Detalhes" e "Editar".

**Modal de novo pedido.** Mostra os clientes cadastrados. O campo filtra por nome (sem diferenciar acento nem maiúscula) ou por CNPJ, e o usuário clica no cliente: ninguém precisa decorar CNPJ. Digitar o CNPJ completo também vale, com máscara aplicada enquanto digita e o dígito verificador conferido antes de chamar a API. Se o CNPJ está certo mas não há cliente, mostra a mensagem da API e um link "Cadastrar cliente" que leva o CNPJ já preenchido. Se deu certo, fecha o modal, avisa com um toast e leva para a tela de pedido.

![Modal de novo pedido](imagens/novo-pedido.png)

### 2. Tela de pedido (`/pedidos/[id]/editar`)

- À esquerda, os **produtos da loja**, com preço, estoque ("3 em estoque", "Sem estoque") e um campo de quantidade com o botão Adicionar. O produto que já está no pedido mostra "2 no pedido": adicionar de novo soma a essa quantidade.
- À direita, os **itens do pedido**. Quantidade e preço unitário podem ser editados na própria linha. A linha alterada fica destacada, com "Não salvo" e os botões Desfazer e Salvar. Enter salva, Esc desfaz, e sair da linha também salva.
- No celular, os itens vêm antes dos produtos: quem adiciona um produto vê o item entrar sem rolar a lista inteira.
- O **total do pedido** fica sempre visível, numa barra fixa no rodapé da tela. Ele muda a cada tecla, usando o que está sendo digitado (o "rascunho"). Quando a API responde, o total oficial substitui a prévia. Ao lado, a situação: "Tudo salvo", "Salvando…" ou "1 alteração não salva".
- Não existe "salvar pedido": cada alteração é gravada na hora. O botão **Concluir** grava o que ainda estiver em edição, espera a resposta e leva ao detalhamento. Se a API recusar, fica na tela, com o aviso.
- Pedir mais do que o estoque: a API recusa, a tela mostra a mensagem perto do produto e num toast, e o campo volta ao valor gravado.
- Remover pede confirmação: "Monitor sai do pedido e 2 unidades voltam ao estoque." O foco começa em Cancelar, que é o caminho seguro. Clicar em Remover, Desfazer ou Salvar não tira o foco do campo (`onMouseDown` com `preventDefault`), então não dispara antes o salvamento de "saiu da linha". Testado no Chrome; no Safari, que trata o foco no clique de outro jeito, não foi testado.
- O botão Adicionar fica ativo mesmo em produto sem estoque. É de propósito: quem decide é a API, e a mensagem dela explica o motivo. Esconder o botão deixaria o usuário sem saber por quê.

![Tela de pedido](imagens/pedido-editar.png)

### 3. Detalhamento (`/pedidos/[id]`)

Itens com quantidade, preço unitário e subtotal; cartão com o valor total; cartão com os dados do cliente. Botão para editar.

![Detalhamento do pedido](imagens/pedido-detalhe.png)

### 4 e 5. Cadastros (`/produtos/novo`, `/clientes/novo`)

Formulário em cima, lista dos cadastrados embaixo, para o usuário ver o que acabou de criar.

- Validação no navegador antes de enviar (campo vazio, CNPJ com dígito errado, e-mail fora do formato), com a mensagem embaixo do campo.
- Se a API recusar, as mensagens dela vão para os campos certos (`ApiError.campos`). CNPJ repetido (409) aparece no campo CNPJ.
- Sucesso: toast, formulário limpo, lista atualizada.
- Cada cliente da lista tem o atalho "Novo pedido", que abre o modal com o cliente já escolhido.
- `/clientes/novo?cnpj=...` abre o formulário com o CNPJ preenchido (é para onde leva o "Cadastrar cliente" do novo pedido).

![Cadastro de produtos](imagens/produtos.png)

## Estado com hooks

Todo estado de tela é gerenciado com hooks do React, sem biblioteca externa.

### `useConsulta(chave, buscar, { ativa })`

`hooks/useConsulta.ts`. Busca dados da API e guarda o resultado.

- `chave` identifica a busca. Quando muda (filtro novo, outro pedido), a busca roda de novo e a anterior é cancelada com `AbortController`. Resposta atrasada de uma busca velha nunca sobrescreve a nova.
- Enquanto a nova busca não chega, os dados antigos continuam na tela, para ela não piscar.
- Devolve `dados`, `erro`, `carregando`, `recarregar()` e `definir(dados)`. O `definir` troca os dados sem ir ao servidor, usado quando a resposta de uma alteração já traz o estado novo.
- `ativa: false` suspende a busca (usado quando o período do filtro está inválido).

### `usePedido(codPedido)`

`hooks/usePedido.ts`. Estado da tela de pedido: o pedido, os produtos da loja e as três operações de item.

- **Fila de alterações.** As operações vão ao servidor uma de cada vez, na ordem em que o usuário fez. Sem a fila, duas respostas chegando fora de ordem deixariam a tela com o estado mais antigo.
- Cada operação devolve o pedido atualizado pelo servidor, que substitui o estado local. A tela nunca calcula estoque por conta própria.
- Depois de cada operação, deu certo ou não, a lista de produtos é relida, porque o estoque pode ter mudado.
- Devolve `{ ok: true, pedido }` ou `{ ok: false, mensagem }`, para a tela decidir o que mostrar.
- `aguardar()` espera as operações em andamento e devolve `false` se a última foi recusada. O botão Concluir usa para não sair da tela escondendo um erro.

### `useValorComAtraso(valor, atrasoMs = 350)`

`hooks/useValorComAtraso.ts`. Devolve o valor só depois que ele para de mudar. Usado no filtro de cliente.

## Camada de rede

`lib/api/http.ts` é o único lugar do front que chama `fetch`.

- Monta a URL a partir de `NEXT_PUBLIC_API_URL` e dos filtros (ignora filtro vazio).
- Envia e lê JSON, sem cache (`cache: "no-store"`).
- Transforma qualquer falha em `ApiError`, com `status`, `message` pronta para a tela e `campos` (os erros por campo da resposta 400).
- Falha de rede vira "Não foi possível falar com o servidor. Confira se a API está no ar e tente de novo." com status 0.
- Cancelamento (`AbortError`) não é tratado como falha.

`lib/api/recursos.ts` tem uma função por rota (`clientesApi`, `produtosApi`, `pedidosApi`), e `lib/api/tipos.ts` tem os tipos de cada resposta, iguais aos DTOs da API.

## Componentes reutilizáveis

`components/ui/`:

| Componente | O que faz |
| --- | --- |
| `Button` | Variantes `primary`, `secondary`, `ghost`, `danger`; tamanhos `md`, `sm`; estado `carregando` com indicador girando e o botão desativado. `estiloDeBotao()` aplica o mesmo visual a um `Link`. |
| `Input` | Rótulo, dica, erro ligado ao campo por `aria-describedby` e `aria-invalid`, prefixo (ex.: "R$"). |
| `CnpjInput` | Máscara progressiva `00.000.000/0000-00`, aceitando letras nas 12 primeiras posições. |
| `MoneyInput` | Dinheiro digitado da direita para a esquerda, como em caixa de banco: digitar `12990` mostra `129,90`. Trabalha em centavos inteiros, sem erro de ponto flutuante. |
| `IntegerInput` | Só dígitos, com limite de tamanho. |
| `Modal` | Sobre o `<dialog>` nativo: o navegador prende o foco, fecha com Esc, devolve o foco a quem abriu e bloqueia o resto da página. |
| `ConfirmDialog` | Confirmação para ação crítica. Cancelar vem primeiro no foco. |
| `ToastProvider`, `useToast` | Avisos de sucesso (4,5 s) e erro (9 s), no máximo 3 na tela, anunciados ao leitor de tela por `aria-live`. |
| `DataTable` | Tabela no desktop e cartões no celular (abaixo de 768 px), com a mesma definição de colunas. |
| `Card`, `PageHeader`, `estiloLink` | Estrutura das páginas |
| `Carregando`, `Vazio`, `ErroDeCarga`, `AvisoDeErro`, `Badge` | Os estados de cada tela: carregando (esqueleto), vazio (com ação), erro (com "Tentar de novo") |

## Formatação e máscaras

`lib/format/`:

| Arquivo | Funções |
| --- | --- |
| `cnpj.ts` | `limparCnpj`, `formatarCnpj`, `cnpjValido`: a mesma regra da API (módulo 11, ASCII menos 48), para avisar antes de enviar |
| `moeda.ts` | `formatarMoeda` (R$ 1.799,80), `formatarDecimal`, `formatarInteiro`, conversão de e para centavos |
| `data.ts` | `formatarData`, `formatarDataHora` (pt-BR), `formatarCodigoPedido` (`#00007`) |

A validação do front é só para avisar mais cedo. A API valida tudo de novo.

## Acessibilidade e celular

- Link "Ir para o conteúdo" no topo, para quem navega por teclado.
- Todo campo tem rótulo. Os campos de quantidade têm nome único para o leitor de tela ("Quantidade de Monitor a adicionar", "Quantidade de Monitor no pedido").
- Erros com `role="alert"`, carregamento com `role="status"`, toasts com `aria-live`.
- Foco visível em todos os elementos interativos.
- Alvos de toque de pelo menos 44 px no celular.
- Testado em 1440 px e 375 px, sem rolagem horizontal.
- `prefers-reduced-motion` respeitado. Só há duas animações curtas: a entrada do modal e a do toast.

![Tela de pedido no celular](imagens/pedido-editar-celular.png)

## Particularidades do Next.js 16

Pontos que diferem de versões anteriores e que aparecem no código:

- **`params` é uma Promise.** Nas rotas `[id]`, a página lê o código dentro de um `<Suspense>` (`params.then(...)`), como o Next 16 exige com `cacheComponents` ligado.
- **`usePathname` no cabeçalho** (para destacar o link ativo) também fica dentro de `<Suspense>`, com o menu sem destaque como reserva.
- **A rota anterior fica escondida na página** ao navegar (componente `Activity`). Isso causou um defeito real: o modal de novo pedido continuava aberto na rota escondida e deixava a página nova sem resposta. A correção: o `Modal` fecha o `<dialog>` quando sai da tela, e o modal de novo pedido fecha antes de navegar.
- Os tipos `PageProps<'/rota'>` são gerados por `npx next typegen` (o `next dev` e o `next build` também geram).

## Cabeçalhos de segurança

Em `next.config.ts`, para todas as páginas:

| Cabeçalho | Valor |
| --- | --- |
| `Content-Security-Policy` | `default-src 'self'`; scripts e estilos só do próprio site (com `'unsafe-inline'`, que o Next exige sem nonce); imagens do site e `data:`; `connect-src` só o site e a API; `frame-ancestors 'none'`; `base-uri` e `form-action` só o site |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | câmera, microfone e localização desligados |

Em desenvolvimento a CSP também libera `'unsafe-eval'` e `ws:`, que o recarregamento automático do Next usa.

## Comandos

```bash
cd frontend
npm install
npm run dev      # desenvolvimento, http://localhost:3000
npm run lint     # ESLint
npx next typegen && npx tsc --noEmit # checagem de tipos (o typegen cria os tipos das rotas num clone novo)
npm run build    # build de produção
npm start        # serve o build de produção
```
