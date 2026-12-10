using Loja.Api.DTOs;

namespace Loja.Api.Services;

public interface IProdutoService
{
    Task<IReadOnlyList<ProdutoResponse>> ListarAsync(CancellationToken ct = default);

    Task<ProdutoResponse> ObterAsync(int codProduto, CancellationToken ct = default);

    Task<ProdutoResponse> CriarAsync(CriarProdutoRequest request, CancellationToken ct = default);
}
