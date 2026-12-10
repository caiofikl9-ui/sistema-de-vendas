using Loja.Api.DTOs;
using Loja.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Loja.Api.Controllers;

[ApiController]
[Route("api/clientes")]
[Produces("application/json")]
public sealed class ClientesController(IClienteService servico) : ControllerBase
{
    /// <summary>Lista os clientes. Com <c>?cnpj=</c>, devolve só o cliente daquele CNPJ.</summary>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<ClienteResponse>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<ClienteResponse>>> Listar([FromQuery] string? cnpj, CancellationToken ct)
        => Ok(await servico.ListarAsync(cnpj, ct));

    [HttpGet("{codCliente:int}")]
    [ProducesResponseType<ClienteResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ClienteResponse>> Obter(int codCliente, CancellationToken ct)
        => Ok(await servico.ObterAsync(codCliente, ct));

    [HttpPost]
    [ProducesResponseType<ClienteResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ClienteResponse>> Criar([FromBody] CriarClienteRequest request, CancellationToken ct)
    {
        var criado = await servico.CriarAsync(request, ct);
        return CreatedAtAction(nameof(Obter), new { codCliente = criado.CodCliente }, criado);
    }
}
