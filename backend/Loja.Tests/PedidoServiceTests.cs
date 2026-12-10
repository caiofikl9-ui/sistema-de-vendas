using Loja.Api.DTOs;
using Loja.Api.Exceptions;

namespace Loja.Tests;

[Collection(ColecaoBanco.Nome)]
public class PedidoServiceTests(BancoFixture banco) : IAsyncLifetime
{
    private const string CnpjJoao = "11222333000181";
    private const decimal PrecoMonitor = 899.90m;
    private const decimal PrecoTeclado = 79.90m;

    private int _codMonitor;
    private int _codTeclado;

    /// <summary>Antes de cada teste: o cenário do enunciado. João, 5 monitores e 0 teclados.</summary>
    public async Task InitializeAsync()
    {
        await banco.LimparAsync();
        await using var escopo = banco.NovoEscopo();

        await escopo.Clientes.CriarAsync(new CriarClienteRequest
        {
            Cnpj = CnpjJoao,
            Nome = "João da Silva",
            Email = "joao.silva@example.com",
        });

        _codMonitor = (await escopo.Produtos.CriarAsync(new CriarProdutoRequest
        {
            Nome = "Monitor", Preco = PrecoMonitor, Estoque = 5,
        })).CodProduto;

        _codTeclado = (await escopo.Produtos.CriarAsync(new CriarProdutoRequest
        {
            Nome = "Teclado USB", Preco = PrecoTeclado, Estoque = 0,
        })).CodProduto;
    }

    public Task DisposeAsync() => Task.CompletedTask;

    [Fact]
    public async Task Cenario_do_enunciado_dois_monitores_entram_e_o_teclado_e_recusado()
    {
        await using var escopo = banco.NovoEscopo();
        var pedido = await escopo.Pedidos.CriarAsync(new CriarPedidoRequest { Cnpj = "11.222.333/0001-81" });

        Assert.Equal(0m, pedido.ValorTotal);
        Assert.Empty(pedido.Itens);

        var comMonitores = await escopo.Pedidos.AdicionarItemAsync(
            pedido.CodPedido, new AdicionarItemRequest { CodProduto = _codMonitor, Quantidade = 2 });

        Assert.Equal(2 * PrecoMonitor, comMonitores.ValorTotal);
        Assert.Equal(3, await EstoqueAsync(_codMonitor));

        var erro = await Assert.ThrowsAsync<EstoqueInsuficienteException>(() => escopo.Pedidos.AdicionarItemAsync(
            pedido.CodPedido, new AdicionarItemRequest { CodProduto = _codTeclado, Quantidade = 1 }));

        Assert.Equal(422, erro.StatusCode);
        Assert.Equal(1, erro.Solicitado);
        Assert.Equal(0, erro.Disponivel);
        Assert.Contains("Teclado USB", erro.Message);

        // A recusa desfez tudo: o pedido segue só com os monitores e o total não mudou.
        var depois = await escopo.Pedidos.ObterAsync(pedido.CodPedido);
        var item = Assert.Single(depois.Itens);
        Assert.Equal(_codMonitor, item.CodProduto);
        Assert.Equal(2 * PrecoMonitor, depois.ValorTotal);
        Assert.Equal(0, await EstoqueAsync(_codTeclado));
    }

    [Fact]
    public async Task Adicionar_o_mesmo_produto_de_novo_soma_a_quantidade()
    {
        await using var escopo = banco.NovoEscopo();
        var pedido = await NovoPedidoAsync(escopo);

        await escopo.Pedidos.AdicionarItemAsync(pedido, new AdicionarItemRequest { CodProduto = _codMonitor, Quantidade = 2 });
        var atualizado = await escopo.Pedidos.AdicionarItemAsync(pedido, new AdicionarItemRequest { CodProduto = _codMonitor, Quantidade = 1 });

        var item = Assert.Single(atualizado.Itens);
        Assert.Equal(3, item.Quantidade);
        Assert.Equal(3 * PrecoMonitor, atualizado.ValorTotal);
        Assert.Equal(2, await EstoqueAsync(_codMonitor));
    }

    [Fact]
    public async Task Pedir_mais_do_que_o_estoque_e_recusado_e_nada_muda()
    {
        await using var escopo = banco.NovoEscopo();
        var pedido = await NovoPedidoAsync(escopo);

        var erro = await Assert.ThrowsAsync<EstoqueInsuficienteException>(() => escopo.Pedidos.AdicionarItemAsync(
            pedido, new AdicionarItemRequest { CodProduto = _codMonitor, Quantidade = 6 }));

        Assert.Equal(5, erro.Disponivel);
        Assert.Equal(5, await EstoqueAsync(_codMonitor));
        Assert.Empty((await escopo.Pedidos.ObterAsync(pedido)).Itens);
    }

    [Fact]
    public async Task Aumentar_a_quantidade_baixa_so_a_diferenca_e_diminuir_devolve()
    {
        await using var escopo = banco.NovoEscopo();
        var pedido = await NovoPedidoAsync(escopo);
        await escopo.Pedidos.AdicionarItemAsync(pedido, new AdicionarItemRequest { CodProduto = _codMonitor, Quantidade = 2 });

        var aumentado = await escopo.Pedidos.AtualizarItemAsync(
            pedido, _codMonitor, new AtualizarItemRequest { Quantidade = 5, PrecoUnitario = PrecoMonitor });

        Assert.Equal(5 * PrecoMonitor, aumentado.ValorTotal);
        Assert.Equal(0, await EstoqueAsync(_codMonitor));

        var diminuido = await escopo.Pedidos.AtualizarItemAsync(
            pedido, _codMonitor, new AtualizarItemRequest { Quantidade = 1, PrecoUnitario = PrecoMonitor });

        Assert.Equal(PrecoMonitor, diminuido.ValorTotal);
        Assert.Equal(4, await EstoqueAsync(_codMonitor));
    }

    [Fact]
    public async Task Alterar_o_preco_unitario_recalcula_o_total_sem_mexer_no_produto()
    {
        await using var escopo = banco.NovoEscopo();
        var pedido = await NovoPedidoAsync(escopo);
        await escopo.Pedidos.AdicionarItemAsync(pedido, new AdicionarItemRequest { CodProduto = _codMonitor, Quantidade = 2 });

        var atualizado = await escopo.Pedidos.AtualizarItemAsync(
            pedido, _codMonitor, new AtualizarItemRequest { Quantidade = 2, PrecoUnitario = 850.00m });

        Assert.Equal(1700.00m, atualizado.ValorTotal);
        Assert.Equal(850.00m, Assert.Single(atualizado.Itens).PrecoUnitario);
        Assert.Equal(3, await EstoqueAsync(_codMonitor));

        var precoDoProduto = await banco.ConsultarAsync<decimal>(
            "SELECT Preco FROM dbo.Produto WHERE CodProduto = @Cod", new { Cod = _codMonitor });
        Assert.Equal(PrecoMonitor, precoDoProduto);
    }

    [Fact]
    public async Task Aumentar_alem_do_estoque_e_recusado_e_o_item_fica_como_estava()
    {
        await using var escopo = banco.NovoEscopo();
        var pedido = await NovoPedidoAsync(escopo);
        await escopo.Pedidos.AdicionarItemAsync(pedido, new AdicionarItemRequest { CodProduto = _codMonitor, Quantidade = 2 });

        var erro = await Assert.ThrowsAsync<EstoqueInsuficienteException>(() => escopo.Pedidos.AtualizarItemAsync(
            pedido, _codMonitor, new AtualizarItemRequest { Quantidade = 6, PrecoUnitario = 1.00m }));

        // 2 que já eram do pedido + 3 que restam na loja.
        Assert.Equal(5, erro.Disponivel);

        var depois = await escopo.Pedidos.ObterAsync(pedido);
        var item = Assert.Single(depois.Itens);
        Assert.Equal(2, item.Quantidade);
        Assert.Equal(PrecoMonitor, item.PrecoUnitario);
        Assert.Equal(2 * PrecoMonitor, depois.ValorTotal);
        Assert.Equal(3, await EstoqueAsync(_codMonitor));
    }

    [Fact]
    public async Task Remover_o_item_devolve_o_estoque_e_zera_o_total()
    {
        await using var escopo = banco.NovoEscopo();
        var pedido = await NovoPedidoAsync(escopo);
        await escopo.Pedidos.AdicionarItemAsync(pedido, new AdicionarItemRequest { CodProduto = _codMonitor, Quantidade = 2 });

        var vazio = await escopo.Pedidos.RemoverItemAsync(pedido, _codMonitor);

        Assert.Empty(vazio.Itens);
        Assert.Equal(0m, vazio.ValorTotal);
        Assert.Equal(5, await EstoqueAsync(_codMonitor));

        await Assert.ThrowsAsync<NaoEncontradoException>(() => escopo.Pedidos.RemoverItemAsync(pedido, _codMonitor));
    }

    [Fact]
    public async Task Dois_vendedores_disputando_a_ultima_unidade_so_um_leva()
    {
        // Deixa 1 monitor no estoque e abre dois pedidos.
        int pedidoA, pedidoB;
        await using (var preparo = banco.NovoEscopo())
        {
            var reserva = await NovoPedidoAsync(preparo);
            await preparo.Pedidos.AdicionarItemAsync(reserva, new AdicionarItemRequest { CodProduto = _codMonitor, Quantidade = 4 });
            pedidoA = await NovoPedidoAsync(preparo);
            pedidoB = await NovoPedidoAsync(preparo);
        }

        // Cada tarefa tem a própria conexão, como duas requisições HTTP simultâneas.
        async Task<bool> TentarAsync(int codPedido)
        {
            await using var escopo = banco.NovoEscopo();
            try
            {
                await escopo.Pedidos.AdicionarItemAsync(codPedido, new AdicionarItemRequest { CodProduto = _codMonitor, Quantidade = 1 });
                return true;
            }
            catch (EstoqueInsuficienteException)
            {
                return false;
            }
        }

        var resultados = await Task.WhenAll(
            Task.Run(() => TentarAsync(pedidoA)),
            Task.Run(() => TentarAsync(pedidoB)));

        Assert.Equal(1, resultados.Count(conseguiu => conseguiu));
        Assert.Equal(0, await EstoqueAsync(_codMonitor));
    }

    [Fact]
    public async Task Nao_abre_pedido_para_cnpj_sem_cadastro()
    {
        await using var escopo = banco.NovoEscopo();

        var erro = await Assert.ThrowsAsync<RegraNegocioException>(
            () => escopo.Pedidos.CriarAsync(new CriarPedidoRequest { Cnpj = "12ABC34501DE35" }));

        Assert.Equal(422, erro.StatusCode);
        Assert.Equal(0, await banco.ConsultarAsync<int>("SELECT COUNT(*) FROM dbo.Pedido"));
    }

    [Fact]
    public async Task Alterar_pedido_que_nao_existe_devolve_nao_encontrado()
    {
        await using var escopo = banco.NovoEscopo();

        await Assert.ThrowsAsync<NaoEncontradoException>(() => escopo.Pedidos.AdicionarItemAsync(
            999_999, new AdicionarItemRequest { CodProduto = _codMonitor, Quantidade = 1 }));

        Assert.Equal(5, await EstoqueAsync(_codMonitor));
    }

    [Fact]
    public async Task Lista_filtra_por_cliente_e_por_data()
    {
        await using var escopo = banco.NovoEscopo();

        await escopo.Clientes.CriarAsync(new CriarClienteRequest
        {
            Cnpj = "12ABC34501DE35",
            Nome = "Maria Souza",
            Email = "maria@example.com",
        });

        await NovoPedidoAsync(escopo);
        await escopo.Pedidos.CriarAsync(new CriarPedidoRequest { Cnpj = "12ABC34501DE35" });

        var hoje = DateOnly.FromDateTime(DateTime.Now);

        var todos = await escopo.Pedidos.ListarAsync(new FiltroPedidosRequest());
        var porNome = await escopo.Pedidos.ListarAsync(new FiltroPedidosRequest { Cliente = "joão" });
        var porCnpjComMascara = await escopo.Pedidos.ListarAsync(new FiltroPedidosRequest { Cliente = "12.ABC" });
        var deHoje = await escopo.Pedidos.ListarAsync(new FiltroPedidosRequest { DataInicio = hoje, DataFim = hoje });
        var deOntem = await escopo.Pedidos.ListarAsync(new FiltroPedidosRequest { DataFim = hoje.AddDays(-1) });
        var curingaNaoCasaTudo = await escopo.Pedidos.ListarAsync(new FiltroPedidosRequest { Cliente = "%" });

        Assert.Equal(2, todos.Count);
        Assert.Equal("João da Silva", Assert.Single(porNome).NomeCliente);
        Assert.Equal("Maria Souza", Assert.Single(porCnpjComMascara).NomeCliente);
        Assert.Equal(2, deHoje.Count);
        Assert.Empty(deOntem);
        Assert.Empty(curingaNaoCasaTudo);

        await Assert.ThrowsAsync<ValidacaoException>(() => escopo.Pedidos.ListarAsync(
            new FiltroPedidosRequest { DataInicio = hoje, DataFim = hoje.AddDays(-1) }));
    }

    [Fact]
    public async Task Filtro_so_de_letras_procura_no_nome_e_nao_no_comeco_do_cnpj()
    {
        await using var escopo = banco.NovoEscopo();

        // CNPJ alfanumérico que começa com letras.
        await escopo.Clientes.CriarAsync(new CriarClienteRequest
        {
            Cnpj = "AB123456000110",
            Nome = "Padaria Sol",
            Email = "padaria@example.com",
        });
        await escopo.Pedidos.CriarAsync(new CriarPedidoRequest { Cnpj = "AB123456000110" });

        // "ab" não está em nenhum nome: não pode casar com o CNPJ que começa com AB.
        var soLetras = await escopo.Pedidos.ListarAsync(new FiltroPedidosRequest { Cliente = "ab" });
        // Com um dígito, o texto passa a valer também como começo de CNPJ.
        var comDigito = await escopo.Pedidos.ListarAsync(new FiltroPedidosRequest { Cliente = "AB.12" });

        Assert.Empty(soLetras);
        Assert.Equal("Padaria Sol", Assert.Single(comDigito).NomeCliente);
    }

    [Theory]
    [InlineData("9999-12-31", null)]   // o "dia seguinte" do fim estouraria o DateOnly
    [InlineData(null, "0001-01-01")]   // não cabe no tipo de data do SQL Server
    [InlineData("1700-01-01", null)]
    public async Task Datas_extremas_no_filtro_sao_recusadas_sem_erro_interno(string? fim, string? inicio)
    {
        await using var escopo = banco.NovoEscopo();

        var filtro = new FiltroPedidosRequest
        {
            DataInicio = inicio is null ? null : DateOnly.Parse(inicio),
            DataFim = fim is null ? null : DateOnly.Parse(fim),
        };

        await Assert.ThrowsAsync<ValidacaoException>(() => escopo.Pedidos.ListarAsync(filtro));
    }

    [Fact]
    public async Task Pedidos_que_dividem_produtos_alterados_ao_mesmo_tempo_nao_travam()
    {
        // Dois pedidos com os dois produtos. Cada vendedor mexe num produto diferente, ao mesmo tempo.
        // A leitura do pedido completo fica fora da transação, então não há ciclo de espera (deadlock).
        int codP, codQ;
        await using (var preparo = banco.NovoEscopo())
        {
            codP = (await preparo.Produtos.CriarAsync(new CriarProdutoRequest { Nome = "Produto P", Preco = 1, Estoque = 1000 })).CodProduto;
            codQ = (await preparo.Produtos.CriarAsync(new CriarProdutoRequest { Nome = "Produto Q", Preco = 1, Estoque = 1000 })).CodProduto;
        }

        var pedidos = new List<int>();
        for (var i = 0; i < 4; i++)
        {
            await using var escopo = banco.NovoEscopo();
            var pedido = await NovoPedidoAsync(escopo);
            await escopo.Pedidos.AdicionarItemAsync(pedido, new AdicionarItemRequest { CodProduto = codP, Quantidade = 1 });
            await escopo.Pedidos.AdicionarItemAsync(pedido, new AdicionarItemRequest { CodProduto = codQ, Quantidade = 1 });
            pedidos.Add(pedido);
        }

        var tarefas = Enumerable.Range(0, 80).Select(async i =>
        {
            await using var escopo = banco.NovoEscopo();
            var produto = i % 2 == 0 ? codP : codQ;
            await escopo.Pedidos.AdicionarItemAsync(pedidos[i % 4], new AdicionarItemRequest { CodProduto = produto, Quantidade = 1 });
        });

        await Task.WhenAll(tarefas);

        Assert.Equal(1000 - 4 - 40, await EstoqueAsync(codP));
        Assert.Equal(1000 - 4 - 40, await EstoqueAsync(codQ));
        Assert.Equal(0, await banco.ConsultarAsync<int>("""
            SELECT COUNT(*) FROM dbo.Pedido p
            WHERE p.ValorTotal <> (SELECT COALESCE(SUM(Quantidade * PrecoUnitario), 0) FROM dbo.ItensPedido WHERE CodPedido = p.CodPedido)
            """));
    }

    private static async Task<int> NovoPedidoAsync(Escopo escopo)
        => (await escopo.Pedidos.CriarAsync(new CriarPedidoRequest { Cnpj = CnpjJoao })).CodPedido;

    private Task<int> EstoqueAsync(int codProduto)
        => banco.ConsultarAsync<int>("SELECT Estoque FROM dbo.Produto WHERE CodProduto = @Cod", new { Cod = codProduto });
}
