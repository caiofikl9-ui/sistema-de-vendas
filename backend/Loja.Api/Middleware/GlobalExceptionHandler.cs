using Loja.Api.Exceptions;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace Loja.Api.Middleware;

/// <summary>
/// Ponto único que transforma exceção em resposta HTTP no formato ProblemDetails (RFC 9457).
/// Erro previsto sai com a mensagem do domínio. Erro inesperado vai para o log
/// com todos os detalhes e sai para o cliente com um texto genérico.
/// </summary>
public sealed class GlobalExceptionHandler(
    ILogger<GlobalExceptionHandler> logger,
    IProblemDetailsService problemDetailsService) : IExceptionHandler
{
    private const int ErroVitimaDeDeadlock = 1205;
    private const int ErroEstouroAritmetico = 8115;

    public async ValueTask<bool> TryHandleAsync(HttpContext contexto, Exception excecao, CancellationToken ct)
    {
        if (excecao is OperationCanceledException && contexto.RequestAborted.IsCancellationRequested)
        {
            // O cliente desistiu da requisição. Não há a quem responder.
            return true;
        }

        var (status, titulo, detalhe) = excecao switch
        {
            AppException app => (app.StatusCode, app.Titulo, app.Message),

            SqlException { Number: ErroVitimaDeDeadlock } => (
                StatusCodes.Status409Conflict,
                "Operação concorrente",
                "Outra operação alterou os mesmos dados ao mesmo tempo. Tente de novo."),

            // Só com valores extremos: o total do pedido passaria do que a coluna DECIMAL(18,2) guarda.
            SqlException { Number: ErroEstouroAritmetico } => (
                StatusCodes.Status422UnprocessableEntity,
                "Valor acima do limite",
                "O total do pedido passaria do valor máximo aceito. Reduza a quantidade ou o preço."),

            // Corpo grande demais, cabeçalho malformado e afins: o Kestrel já sabe o status certo.
            BadHttpRequestException ruim => (
                ruim.StatusCode,
                ruim.StatusCode == StatusCodes.Status413PayloadTooLarge ? "Requisição grande demais" : "Requisição inválida",
                ruim.StatusCode == StatusCodes.Status413PayloadTooLarge
                    ? "O corpo da requisição passou do limite de 1 MB."
                    : "A requisição não pôde ser lida."),

            _ => (
                StatusCodes.Status500InternalServerError,
                "Erro interno",
                "Ocorreu um erro inesperado. Tente de novo em instantes."),
        };

        if (status >= StatusCodes.Status500InternalServerError)
        {
            logger.LogError(excecao, "Erro não tratado em {Metodo} {Caminho}", contexto.Request.Method, contexto.Request.Path);
        }
        else
        {
            logger.LogInformation("Requisição recusada ({Status}): {Mensagem}", status, excecao.Message);
        }

        contexto.Response.StatusCode = status;

        return await problemDetailsService.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = contexto,
            ProblemDetails = new ProblemDetails { Status = status, Title = titulo, Detail = detalhe },
        });
    }
}
