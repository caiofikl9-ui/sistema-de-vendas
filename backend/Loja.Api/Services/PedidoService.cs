using Loja.Api.Data;
using Loja.Api.DTOs;
using Loja.Api.Exceptions;
using Loja.Api.Repositories;
using Loja.Api.Validation;

namespace Loja.Api.Services;

/// <summary>
/// Regras do pedido. O estoque baixa quando o item entra no pedido e volta quando sai,
/// e o valor total é recalculado a cada mudança. Tudo dentro de uma transação:
/// ou a operação inteira vale, ou nada muda.
/// </summary>
public sealed class PedidoService(
    IDbSession sessao,
    IPedidoRepository pedidos,
    IProdutoRepository produtos,
    IClienteRepository clientes) : IPedidoService
{
    public async Task<IReadOnlyList<PedidoResumoResponse>> ListarAsync(FiltroPedidosRequest filtro, CancellationToken ct = default)
    {
        if (filtro.DataInicio > filtro.DataFim)
        {
            throw new ValidacaoException("A data inicial não pode ser depois da data final.");
        }

        // Fora dessa faixa a conta do "dia seguinte" estoura (9999-12-31) e o parâmetro
        // não cabe no tipo de data que vai para o SQL Server (antes de 1753).
        if (ForaDaFaixa(filtro.DataInicio) || ForaDaFaixa(filtro.DataFim))
        {
            throw new ValidacaoException("Use datas entre 01/01/1900 e 31/12/9998.");
        }

        // DataPedido tem hora. Para incluir o último dia inteiro, o fim vira
        // "antes da meia-noite do dia seguinte".
        var inicio = filtro.DataInicio?.ToDateTime(TimeOnly.MinValue);
        var fimExclusivo = filtro.DataFim?.AddDays(1).ToDateTime(TimeOnly.MinValue);

        var encontrados = await pedidos.ListarAsync(inicio, fimExclusivo, filtro.Cliente, ct);
        return encontrados.Select(p => p.ParaResponse()).ToList();
    }

    public async Task<PedidoDetalheResponse> ObterAsync(int codPedido, CancellationToken ct = default)
    {
        var pedido = await pedidos.ObterDetalheAsync(codPedido, ct)
            ?? throw PedidoNaoEncontrado(codPedido);

        return pedido.ParaDetalheResponse();
    }

    public async Task<PedidoDetalheResponse> CriarAsync(CriarPedidoRequest request, CancellationToken ct = default)
    {
        if (!Cnpj.EhValido(request.Cnpj))
        {
            throw new ValidacaoException("CNPJ inválido. Confira os 14 caracteres e os dígitos verificadores.");
        }

        var cliente = await clientes.ObterPorCnpjAsync(Cnpj.Normalizar(request.Cnpj), ct)
            ?? throw new RegraNegocioException(
                "Cliente não cadastrado",
                "Não há cliente cadastrado com este CNPJ. Cadastre o cliente antes de abrir o pedido.");

        var codPedido = await pedidos.CriarAsync(cliente.CodCliente, ct);
        return await ObterAsync(codPedido, ct);
    }

    public async Task<PedidoDetalheResponse> AdicionarItemAsync(int codPedido, AdicionarItemRequest request, CancellationToken ct = default)
    {
        await sessao.EmTransacaoAsync(async () =>
        {
            await BloquearPedidoAsync(codPedido, ct);

            var produto = await produtos.ObterPorIdAsync(request.CodProduto, ct)
                ?? throw new RegraNegocioException("Produto não cadastrado", $"O produto {request.CodProduto} não existe.");

            // O preço unitário nasce do preço atual do produto e fica gravado no item.
            await pedidos.AdicionarOuSomarItemAsync(codPedido, produto.CodProduto, request.Quantidade, produto.Preco, ct);

            if (!await produtos.BaixarEstoqueAsync(produto.CodProduto, request.Quantidade, ct))
            {
                // A exceção desfaz a transação, inclusive o item gravado acima.
                var disponivel = await EstoqueAtualAsync(produto.CodProduto, ct);
                throw new EstoqueInsuficienteException(produto.Nome, request.Quantidade, disponivel);
            }

            await pedidos.RecalcularTotalAsync(codPedido, ct);
            return true;
        }, ct);

        // A leitura do pedido fica fora da transação: dentro dela, o JOIN com Produto
        // esperaria travas de outros pedidos que dividem produtos, e isso fecha um ciclo (deadlock).
        return await ObterAsync(codPedido, ct);
    }

    public async Task<PedidoDetalheResponse> AtualizarItemAsync(int codPedido, int codProduto, AtualizarItemRequest request, CancellationToken ct = default)
    {
        await sessao.EmTransacaoAsync(async () =>
        {
            await BloquearPedidoAsync(codPedido, ct);

            var precoUnitario = Dinheiro.Arredondar(request.PrecoUnitario!.Value);

            var quantidadeAnterior = await pedidos.AtualizarItemAsync(codPedido, codProduto, request.Quantidade, precoUnitario, ct)
                ?? throw new NaoEncontradoException($"O produto {codProduto} não está no pedido {codPedido}.");

            // Só a diferença mexe no estoque: de 2 para 5 baixa 3; de 5 para 2 devolve 3.
            var diferenca = request.Quantidade - quantidadeAnterior;

            if (diferenca > 0 && !await produtos.BaixarEstoqueAsync(codProduto, diferenca, ct))
            {
                var produto = await produtos.ObterPorIdAsync(codProduto, ct);
                // O máximo que este pedido pode ter: o que já era dele mais o que resta na loja.
                var disponivel = quantidadeAnterior + (produto?.Estoque ?? 0);
                throw new EstoqueInsuficienteException(produto?.Nome ?? $"produto {codProduto}", request.Quantidade, disponivel);
            }

            if (diferenca < 0)
            {
                await produtos.DevolverEstoqueAsync(codProduto, -diferenca, ct);
            }

            await pedidos.RecalcularTotalAsync(codPedido, ct);
            return true;
        }, ct);

        // A leitura do pedido fica fora da transação: dentro dela, o JOIN com Produto
        // esperaria travas de outros pedidos que dividem produtos, e isso fecha um ciclo (deadlock).
        return await ObterAsync(codPedido, ct);
    }

    public async Task<PedidoDetalheResponse> RemoverItemAsync(int codPedido, int codProduto, CancellationToken ct = default)
    {
        await sessao.EmTransacaoAsync(async () =>
        {
            await BloquearPedidoAsync(codPedido, ct);

            var quantidadeRemovida = await pedidos.RemoverItemAsync(codPedido, codProduto, ct)
                ?? throw new NaoEncontradoException($"O produto {codProduto} não está no pedido {codPedido}.");

            await produtos.DevolverEstoqueAsync(codProduto, quantidadeRemovida, ct);
            await pedidos.RecalcularTotalAsync(codPedido, ct);
            return true;
        }, ct);

        // A leitura do pedido fica fora da transação: dentro dela, o JOIN com Produto
        // esperaria travas de outros pedidos que dividem produtos, e isso fecha um ciclo (deadlock).
        return await ObterAsync(codPedido, ct);
    }

    private static readonly DateOnly DataMinima = new(1900, 1, 1);
    private static readonly DateOnly DataMaxima = new(9998, 12, 31);

    private static bool ForaDaFaixa(DateOnly? data) => data < DataMinima || data > DataMaxima;

    private async Task BloquearPedidoAsync(int codPedido, CancellationToken ct)
    {
        if (!await pedidos.BloquearParaAlteracaoAsync(codPedido, ct))
        {
            throw PedidoNaoEncontrado(codPedido);
        }
    }

    private async Task<int> EstoqueAtualAsync(int codProduto, CancellationToken ct)
        => (await produtos.ObterPorIdAsync(codProduto, ct))?.Estoque ?? 0;

    private static NaoEncontradoException PedidoNaoEncontrado(int codPedido)
        => new($"Pedido {codPedido} não encontrado.");
}
