using Loja.Api.DTOs;
using Loja.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Loja.Api.Controllers;

[ApiController]
[Route("api/produtos")]
[Produces("application/json")]
public sealed class ProdutosController(IProdutoService servico) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<ProdutoResponse>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<ProdutoResponse>>> Listar(CancellationToken ct)
        => Ok(await servico.ListarAsync(ct));

    [HttpGet("{codProduto:int}")]
    [ProducesResponseType<ProdutoResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ProdutoResponse>> Obter(int codProduto, CancellationToken ct)
        => Ok(await servico.ObterAsync(codProduto, ct));

    [HttpPost]
    [ProducesResponseType<ProdutoResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ProdutoResponse>> Criar([FromBody] CriarProdutoRequest request, CancellationToken ct)
    {
        var criado = await servico.CriarAsync(request, ct);
        return CreatedAtAction(nameof(Obter), new { codProduto = criado.CodProduto }, criado);
    }
}
