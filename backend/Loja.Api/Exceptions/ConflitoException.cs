namespace Loja.Api.Exceptions;

/// <summary>O pedido conflita com o que já está gravado (ex.: CNPJ repetido). Vira 409.</summary>
public sealed class ConflitoException(string mensagem)
    : AppException("Conflito", mensagem, StatusCodes.Status409Conflict);
