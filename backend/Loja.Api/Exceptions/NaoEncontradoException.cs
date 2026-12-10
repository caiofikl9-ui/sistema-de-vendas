namespace Loja.Api.Exceptions;

/// <summary>O recurso da URL não existe. Vira 404.</summary>
public sealed class NaoEncontradoException(string mensagem)
    : AppException("Não encontrado", mensagem, StatusCodes.Status404NotFound);
