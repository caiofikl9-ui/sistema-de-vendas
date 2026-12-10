using Loja.Api.DTOs;
using Loja.Api.Exceptions;
using Loja.Api.Repositories;

namespace Loja.Api.Services;

public sealed class ProdutoService(IProdutoRepository produtos) : IProdutoService
{
    public async Task<IReadOnlyList<ProdutoResponse>> ListarAsync(CancellationToken ct = default)
    {
        var todos = await produtos.ListarAsync(ct);
        return todos.Select(p => p.ParaResponse()).ToList();
    }

    public async Task<ProdutoResponse> ObterAsync(int codProduto, CancellationToken ct = default)
    {
        var produto = await produtos.ObterPorIdAsync(codProduto, ct)
            ?? throw new NaoEncontradoException($"Produto {codProduto} não encontrado.");

        return produto.ParaResponse();
    }

    public async Task<ProdutoResponse> CriarAsync(CriarProdutoRequest request, CancellationToken ct = default)
    {
        // Os dois campos são [Required]; o controller só chega aqui com eles preenchidos.
        var criado = await produtos.CriarAsync(
            request.Nome.Trim(),
            Dinheiro.Arredondar(request.Preco!.Value),
            request.Estoque!.Value,
            ct);

        return criado.ParaResponse();
    }
}
