using System.Reflection;
using Loja.Api.Data;
using Loja.Api.Middleware;
using Loja.Api.Repositories;
using Loja.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding.Metadata;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("Default");
if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException(
        "Connection string 'Default' não configurada. Defina ConnectionStrings:Default " +
        "(appsettings.Development.json ou a variável de ambiente ConnectionStrings__Default).");
}

builder.WebHost.ConfigureKestrel(kestrel =>
{
    // Nenhuma requisição desta API passa de alguns KB. O padrão do Kestrel é 30 MB.
    kestrel.Limits.MaxRequestBodySize = 1024 * 1024;
    // Não anuncia qual servidor responde.
    kestrel.AddServerHeader = false;
});

builder.Services
    .AddControllers(opcoes =>
    {
        // Faz os erros de validação usarem o nome do campo como vai no JSON ("nome", não "Nome").
        opcoes.ModelMetadataDetailsProviders.Add(new SystemTextJsonValidationMetadataProvider());

        // Mensagens de valor inválido na URL (ex.: ?dataInicio=2026-13-40), em português.
        var mensagens = opcoes.ModelBindingMessageProvider;
        mensagens.SetAttemptedValueIsInvalidAccessor((_, _) => "Valor inválido.");
        mensagens.SetValueIsInvalidAccessor(_ => "Valor inválido.");
        mensagens.SetValueMustBeANumberAccessor(_ => "Informe um número.");
        mensagens.SetNonPropertyAttemptedValueIsInvalidAccessor(_ => "Valor inválido.");
    })
    .ConfigureApiBehaviorOptions(opcoes =>
    {
        // Resposta 400 automática do [ApiController], com título em português.
        opcoes.InvalidModelStateResponseFactory = contexto => new BadRequestObjectResult(
            new ValidationProblemDetails(ErrosDeValidacao.Limpar(contexto))
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Dados inválidos",
                Detail = "Revise os campos informados.",
            });
    });

builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(opcoes =>
{
    opcoes.SwaggerDoc("v1", new() { Title = "Loja - API de vendas", Version = "v1" });

    var arquivoXml = Path.Combine(AppContext.BaseDirectory, $"{Assembly.GetExecutingAssembly().GetName().Name}.xml");
    if (File.Exists(arquivoXml))
    {
        opcoes.IncludeXmlComments(arquivoXml);
    }
});

// Só o front cadastrado na configuração pode chamar a API pelo navegador.
var origensPermitidas = builder.Configuration.GetSection("Cors:Origens").Get<string[]>() ?? [];
builder.Services.AddCors(opcoes => opcoes.AddDefaultPolicy(politica => politica
    .WithOrigins(origensPermitidas)
    .WithMethods("GET", "POST", "PUT", "DELETE")
    .WithHeaders("Content-Type")));

// Uma sessão de banco por requisição: os repositórios da mesma requisição
// dividem a conexão e a transação.
builder.Services.AddScoped<IDbSession>(_ => new DbSession(connectionString));

builder.Services.AddScoped<IClienteRepository, ClienteRepository>();
builder.Services.AddScoped<IProdutoRepository, ProdutoRepository>();
builder.Services.AddScoped<IPedidoRepository, PedidoRepository>();

builder.Services.AddScoped<IClienteService, ClienteService>();
builder.Services.AddScoped<IProdutoService, ProdutoService>();
builder.Services.AddScoped<IPedidoService, PedidoService>();

var app = builder.Build();

app.UseExceptionHandler();

app.Use(async (contexto, proximo) =>
{
    // Aplicados no OnStarting, logo antes de a resposta sair. Gravados direto aqui, eles
    // sumiriam nas respostas de erro: o tratamento de exceção limpa a resposta antes de
    // escrever o ProblemDetails (404, 409, 422 e 500 saíam sem estes cabeçalhos).
    contexto.Response.OnStarting(() =>
    {
        var cabecalhos = contexto.Response.Headers;
        cabecalhos.XContentTypeOptions = "nosniff";
        cabecalhos.XFrameOptions = "DENY";
        cabecalhos["Referrer-Policy"] = "no-referrer";

        // As rotas da API só devolvem JSON: nada nelas precisa carregar script, imagem ou frame.
        // A página do Swagger (só em desenvolvimento) fica de fora, porque usa script e estilo próprios.
        if (contexto.Request.Path.StartsWithSegments("/api"))
        {
            cabecalhos.ContentSecurityPolicy = "default-src 'none'; frame-ancestors 'none'";
        }

        return Task.CompletedTask;
    });

    await proximo();
});

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
else
{
    app.UseHsts();
    app.UseHttpsRedirection();
}

app.UseCors();
app.MapControllers();

if (app.Configuration.GetValue<bool>("Database:InicializarAoSubir"))
{
    var inicializador = new DatabaseInitializer(
        connectionString,
        app.Services.GetRequiredService<ILogger<DatabaseInitializer>>());

    await inicializador.InicializarAsync(app.Configuration.GetValue<bool>("Database:AplicarSeed"));
}

app.Run();
