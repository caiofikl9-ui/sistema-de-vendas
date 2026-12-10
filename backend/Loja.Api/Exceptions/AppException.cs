namespace Loja.Api.Exceptions;

/// <summary>
/// Erro previsto pela aplicação. Carrega o status HTTP e uma mensagem
/// que pode ser mostrada ao usuário. O GlobalExceptionHandler converte em resposta.
/// </summary>
public abstract class AppException(string titulo, string mensagem, int statusCode) : Exception(mensagem)
{
    public string Titulo { get; } = titulo;

    public int StatusCode { get; } = statusCode;
}
