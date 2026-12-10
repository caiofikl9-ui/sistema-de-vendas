namespace Loja.Api.Exceptions;

/// <summary>Dado de entrada inválido que as anotações do DTO não pegam (ex.: dígito do CNPJ). Vira 400.</summary>
public sealed class ValidacaoException(string mensagem)
    : AppException("Dados inválidos", mensagem, StatusCodes.Status400BadRequest);
