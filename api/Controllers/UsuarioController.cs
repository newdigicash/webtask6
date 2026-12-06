using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.AspNetCore.Antiforgery;
using LoginApi.Models;

namespace LoginApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class UsuarioController : ControllerBase
{
    private const string SessionCookieName = "sesion_usuario";
    private const int SessionDurationMinutes = 5;

    private readonly AppDbContext _context;
    private readonly IConfiguration _configuration;
    private readonly PasswordHasher<Usuario> _passwordHasher = new();

    public UsuarioController(AppDbContext context, IConfiguration configuration)
    {
        _context = context;
        _configuration = configuration;
    }

    public record LoginRequest(string Usuario, string Password);

    public record RegisterRequest(string Usuario, string Password, string Nombre, string Rol);

    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Usuario) ||
            string.IsNullOrWhiteSpace(request.Password) ||
            string.IsNullOrWhiteSpace(request.Nombre))
        {
            return BadRequest(new { mensaje = "Usuario, contraseña y nombre son obligatorios." });
        }

        var rolNormalizado = request.Rol?.Trim().ToUpperInvariant();
        if (rolNormalizado is not ("A" or "R"))
        {
            return BadRequest(new { mensaje = "El rol debe ser 'A' o 'R'." });
        }

        var usuarioNormalizado = request.Usuario.Trim();
        var existe = await _context.Usuarios
            .AnyAsync(u => u.User == usuarioNormalizado, ct);

        if (existe)
        {
            return Conflict(new { mensaje = "El nombre de usuario ya existe." });
        }

        var nuevoUsuario = new Usuario
        {
            User = usuarioNormalizado,
            Nombre = request.Nombre.Trim(),
            Rol = rolNormalizado,
            Activo = true,
            FechaRegistro = DateTime.UtcNow,
            UltimoAcceso = null
        };

        // aplica hash a la clave
        nuevoUsuario.Password = _passwordHasher.HashPassword(nuevoUsuario, request.Password);

        _context.Usuarios.Add(nuevoUsuario);
        await _context.SaveChangesAsync(ct);

        return CreatedAtAction(nameof(ValidarSesion), new { }, new
        {
            id = nuevoUsuario.Id,
            usuario = nuevoUsuario.User,
            nombre = nuevoUsuario.Nombre,
            rol = nuevoUsuario.Rol,
            activo = nuevoUsuario.Activo
        });
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request,[FromServices] IAntiforgery antiforgery, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Usuario) || string.IsNullOrWhiteSpace(request.Password))
        {
            return BadRequest(new { mensaje = "Debe ingresar usuario y contraseña." });
        }

        var usuarioNormalizado = request.Usuario.Trim();
        var usuario = await _context.Usuarios
            .FirstOrDefaultAsync(u => u.User == usuarioNormalizado, ct);

        if (usuario is null)
        {
            return Unauthorized(new { estado = "invalido", mensaje = "Credenciales incorrectas." });
        }

        if (usuario.Activo != true)
        {
            return Unauthorized(new { estado = "inactivo", mensaje = "El usuario está inactivo." });
        }

        var verificacion = _passwordHasher.VerifyHashedPassword(usuario, usuario.Password, request.Password);
        if (verificacion == PasswordVerificationResult.Failed)
        {
            return Unauthorized(new { estado = "invalido", mensaje = "Credenciales incorrectas." });
        }

        // Si el hash era de un formato antiguo pero válido, se re-hashea de forma transparente.
        if (verificacion == PasswordVerificationResult.SuccessRehashNeeded)
        {
            usuario.Password = _passwordHasher.HashPassword(usuario, request.Password);
        }

        var ahoraUtc = DateTime.UtcNow;
        usuario.UltimoAcceso = ahoraUtc;
        await _context.SaveChangesAsync(ct);

        var expiracionUtc = ahoraUtc.AddMinutes(SessionDurationMinutes);
        var token = GenerarTokenSesion(usuario, ahoraUtc, expiracionUtc);

        Response.Cookies.Append(SessionCookieName, token, CrearOpcionesCookie(expiracionUtc));

        var antiforgeryTokens = antiforgery.GetAndStoreTokens(HttpContext);

        return Ok(new
        {
            estado = "autenticado",
            nombre = usuario.Nombre,
            rol = usuario.Rol,
            xsrfToken = antiforgeryTokens.RequestToken
        });
    }

    [HttpGet("validar-sesion")]
    public async Task<IActionResult> ValidarSesion(CancellationToken ct)
    {
        if (!Request.Cookies.TryGetValue(SessionCookieName, out var token) || string.IsNullOrWhiteSpace(token))
        {
            return Unauthorized(new { estado = "caducada", mensaje = "Sesión caducada o inexistente." });
        }

        var validacion = ValidarTokenSesion(token);
        if (!validacion.EsValido)
        {
            EliminarCookieSesion();
            return Unauthorized(new
            {
                estado = "caducada",
                mensaje = validacion.EsExpirado ? "La sesión ha caducado." : "La sesión no es válida."
            });
        }

        var usuario = await _context.Usuarios
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == validacion.UsuarioId, ct);

        if (usuario is null || usuario.Activo != true)
        {
            EliminarCookieSesion();
            return Unauthorized(new { estado = "caducada", mensaje = "La sesión ha caducado." });
        }

        return Ok(new
        {
            estado = "activa",
            nombre = usuario.Nombre,
            rol = usuario.Rol
        });
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout([FromServices] IAntiforgery antiforgery)
    //public IActionResult Logout()
    {
        await antiforgery.ValidateRequestAsync(HttpContext);

        EliminarCookieSesion();
        return Ok(new { estado = "cerrada", mensaje = "Sesión cerrada." });
    }

    private string GenerarTokenSesion(Usuario usuario, DateTime emitidoUtc, DateTime expiracionUtc)
    {
        var claveSecreta = ObtenerClaveSecreta();
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(claveSecreta));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, usuario.Id.ToString()),
            new Claim(ClaimTypes.NameIdentifier, usuario.Id.ToString()),
            new Claim(ClaimTypes.Name, usuario.Nombre),
            new Claim(ClaimTypes.Role, usuario.Rol),
            new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };

        var descriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(claims),
            NotBefore = emitidoUtc,
            IssuedAt = emitidoUtc,
            Expires = expiracionUtc,
            SigningCredentials = credentials
        };

        var handler = new JwtSecurityTokenHandler();
        var jwt = handler.CreateToken(descriptor);
        return handler.WriteToken(jwt);
    }

    private (bool EsValido, bool EsExpirado, int UsuarioId) ValidarTokenSesion(string token)
    {
        var claveSecreta = ObtenerClaveSecreta();
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(claveSecreta));

        var parametros = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = key,
            ValidateIssuer = false,
            ValidateAudience = false,
            ValidateLifetime = true,
            // Sin margen adicional para respetar exactamente los 5 minutos configurados.
            ClockSkew = TimeSpan.Zero
        };

        var handler = new JwtSecurityTokenHandler();
        try
        {
            var principal = handler.ValidateToken(token, parametros, out _);
            var idClaim = principal.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? principal.FindFirst(JwtRegisteredClaimNames.Sub)?.Value;

            if (!int.TryParse(idClaim, out var usuarioId))
            {
                return (false, false, 0);
            }

            return (true, false, usuarioId);
        }
        catch (SecurityTokenExpiredException)
        {
            return (false, true, 0);
        }
        catch (SecurityTokenException)
        {
            return (false, false, 0);
        }
    }

    private string ObtenerClaveSecreta()
    {
        // Configura Jwt:Key en appsettings / variables de entorno con al menos 32 caracteres.
        var secret = _configuration["Jwt:Key"];
        if (string.IsNullOrWhiteSpace(secret) || secret.Length < 32)
        {
            throw new InvalidOperationException("Debe configurar 'Jwt:Key' con al menos 32 caracteres.");
        }

        return secret;
    }

    private CookieOptions CrearOpcionesCookie(DateTime expiracionUtc)
    {
        var esHttps = Request.IsHttps;

        return new CookieOptions
        {
            HttpOnly = true,
            Expires = new DateTimeOffset(expiracionUtc, TimeSpan.Zero),
            MaxAge = TimeSpan.FromMinutes(SessionDurationMinutes),
            Path = "/",
            // Si frontend y backend están en distintos orígenes sobre HTTP, ajustar SameSite y Secure según corresponda.
            SameSite = esHttps ? SameSiteMode.None : SameSiteMode.Lax,
            Secure = esHttps
        };
    }

    private void EliminarCookieSesion()
    {
        Response.Cookies.Delete(SessionCookieName, new CookieOptions
        {
            HttpOnly = true,
            Path = "/",
            SameSite = Request.IsHttps ? SameSiteMode.None : SameSiteMode.Lax,
            Secure = Request.IsHttps
        });
    }
}
