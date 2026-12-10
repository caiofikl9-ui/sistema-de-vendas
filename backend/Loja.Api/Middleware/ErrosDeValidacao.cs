using System.Text.Json;
using Microsoft.AspNetCore.Mvc;

namespace Loja.Api.Middleware;

/// <summary>
/// Prepara os erros de validação para sair na resposta 400.
/// O erro de JSON malformado vem do System.Text.Json em inglês e com nome de tipo interno
/// ("could not be converted to System.Nullable`1[System.Decimal]"): sai só "Formato inválido."
/// </summary>
public static class ErrosDeValidacao
{
    public static Dictionary<string, string[]> Limpar(ActionContext contexto)
    {
        var parametros = contexto.ActionDescriptor.Parameters.Select(p => p.Name).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var erros = new Dictionary<string, List<string>>();

        foreach (var (chave, entrada) in contexto.ModelState)
        {
            if (entrada.Errors.Count == 0)
            {
                continue;
            }

            // "The request field is required." só repete, com o nome do parâmetro do método, o erro de JSON.
            if (parametros.Contains(chave) && contexto.ModelState.Count > 1)
            {
                continue;
            }

            var (campo, mensagens) = chave switch
            {
                "" => ("corpo", new[] { "Envie os dados em JSON." }),
                "$" => ("corpo", new[] { "JSON malformado ou com tipo errado." }),
                _ when chave.StartsWith("$.") => (JsonNamingPolicy.CamelCase.ConvertName(chave[2..]), new[] { "Formato inválido." }),
                _ => (JsonNamingPolicy.CamelCase.ConvertName(chave), entrada.Errors.Select(e => e.ErrorMessage).ToArray()),
            };

            if (!erros.TryGetValue(campo, out var lista))
            {
                erros[campo] = lista = [];
            }

            lista.AddRange(mensagens.Where(m => !lista.Contains(m)));
        }

        return erros.ToDictionary(par => par.Key, par => par.Value.ToArray());
    }
}
