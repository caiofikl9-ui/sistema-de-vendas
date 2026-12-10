using Loja.Api.DTOs;
using Loja.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Loja.Api.Controllers;

[ApiController]
[Route("api/pedidos")]
[Produces("application/json")]
public sealed class PedidosController(IPedidoService servico) : ControllerBase
{
    /// <summary>Lista os pedidos, do mais recente para o mais antigo, com filtros opcionais.</summary>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<PedidoResumoResponse>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<IReadOnlyList<PedidoResumoResponse>>> Listar([FromQuery] FiltroPedidosRequest filtro, CancellationToken ct)
        => Ok(await servico.ListarAsync(filtro, ct));

    [HttpGet("{codPedido:int}")]
    [ProducesResponseType<PedidoDetalheResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PedidoDetalheResponse>> Obter(int codPedido, CancellationToken ct)
        => Ok(await servico.ObterAsync(codPedido, ct));

    /// <summary>Abre um pedido vazio para um cliente já cadastrado.</summary>
    [HttpPost]
    [ProducesResponseType<PedidoDetalheResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<PedidoDetalheResponse>> Criar([FromBody] CriarPedidoRequest request, CancellationToken ct)
    {
        var criado = await servico.CriarAsync(request, ct);
        return CreatedAtAction(nameof(Obter), new { codPedido = criado.CodPedido }, criado);
    }

    /// <summary>Inclui um produto no pedido e baixa o estoque. Se o produto já está no pedido, soma a quantidade.</summary>
    /// <remarks>Devolve o pedido atualizado. Sem estoque suficiente, responde 422 e nada é gravado.</remarks>
    [HttpPost("{codPedido:int}/itens")]
    [ProducesResponseType<PedidoDetalheResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<PedidoDetalheResponse>> AdicionarItem(
        int codPedido, [FromBody] AdicionarItemRequest request, CancellationToken ct)
        => Ok(await servico.AdicionarItemAsync(codPedido, request, ct));

    /// <summary>Altera a quantidade e o preço unitário de um item. O estoque acompanha a diferença.</summary>
    [HttpPut("{codPedido:int}/itens/{codProduto:int}")]
    [ProducesResponseType<PedidoDetalheResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<PedidoDetalheResponse>> AtualizarItem(
        int codPedido, int codProduto, [FromBody] AtualizarItemRequest request, CancellationToken ct)
        => Ok(await servico.AtualizarItemAsync(codPedido, codProduto, request, ct));

    /// <summary>Tira o item do pedido e devolve a quantidade ao estoque.</summary>
    [HttpDelete("{codPedido:int}/itens/{codProduto:int}")]
    [ProducesResponseType<PedidoDetalheResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PedidoDetalheResponse>> RemoverItem(int codPedido, int codProduto, CancellationToken ct)
        => Ok(await servico.RemoverItemAsync(codPedido, codProduto, ct));
}
