using Loja.Api.DTOs;
using Loja.Api.Exceptions;
using Loja.Api.Repositories;
using Loja.Api.Validation;

namespace Loja.Api.Services;

public sealed class ClienteService(IClienteRepository clientes) : IClienteService
{
    public async Task<IReadOnlyList<ClienteResponse>> ListarAsync(string? cnpj, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(cnpj))
        {
            var todos = await clientes.ListarAsync(ct);
            return todos.Select(c => c.ParaResponse()).ToList();
        }

        var normalizado = Cnpj.Normalizar(cnpj);
        if (normalizado.Length != Cnpj.Tamanho)
        {
            return [];
        }

        var cliente = await clientes.ObterPorCnpjAsync(normalizado, ct);
        return cliente is null ? [] : [cliente.ParaResponse()];
    }

    public async Task<ClienteResponse> ObterAsync(int codCliente, CancellationToken ct = default)
    {
        var cliente = await clientes.ObterPorIdAsync(codCliente, ct)
            ?? throw new NaoEncontradoException($"Cliente {codCliente} não encontrado.");

        return cliente.ParaResponse();
    }

    public async Task<ClienteResponse> CriarAsync(CriarClienteRequest request, CancellationToken ct = default)
    {
        if (!Cnpj.EhValido(request.Cnpj))
        {
            throw new ValidacaoException("CNPJ inválido. Confira os 14 caracteres e os dígitos verificadores.");
        }

        // Grava sem máscara. A máscara é assunto da tela.
        var criado = await clientes.CriarAsync(
            Cnpj.Normalizar(request.Cnpj),
            request.Nome.Trim(),
            request.Email.Trim(),
            ct);

        return criado.ParaResponse();
    }
}
