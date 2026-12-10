namespace Loja.Api.Exceptions;

/// <summary>O dado é bem formado, mas uma regra da loja impede a operação. Vira 422.</summary>
public class RegraNegocioException(string titulo, string mensagem)
    : AppException(titulo, mensagem, StatusCodes.Status422UnprocessableEntity);
