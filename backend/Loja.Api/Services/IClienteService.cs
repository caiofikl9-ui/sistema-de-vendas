using Loja.Api.DTOs;

namespace Loja.Api.Services;

public interface IClienteService
{
    /// <param name="cnpj">Opcional. Com ele, devolve só o cliente daquele CNPJ (ou lista vazia).</param>
    Task<IReadOnlyList<ClienteResponse>> ListarAsync(string? cnpj, CancellationToken ct = default);

    Task<ClienteResponse> ObterAsync(int codCliente, CancellationToken ct = default);

    Task<ClienteResponse> CriarAsync(CriarClienteRequest request, CancellationToken ct = default);
}
