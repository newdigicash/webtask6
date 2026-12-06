using System;
using System.Collections.Generic;

namespace LoginApi.Models;

public partial class Usuario
{
    public int Id { get; set; }

    public string User { get; set; } = null!;

    public string Password { get; set; } = null!;

    public DateTime FechaRegistro { get; set; }

    public string Nombre { get; set; } = null!;

    public bool? Activo { get; set; }

    public string Rol { get; set; } = null!;

    public DateTime? UltimoAcceso { get; set; }
}
