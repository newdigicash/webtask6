CREATE TABLE IF NOT EXISTS usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    fechaRegistro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    nombre VARCHAR(100) NOT NULL,
    activo BOOLEAN DEFAULT TRUE,
    rol CHAR(1) NOT NULL,
    ultimoAcceso DATETIME NULL DEFAULT NULL,
    CONSTRAINT chk_usuarios_rol CHECK (rol IN ('A', 'R'))
);

INSERT INTO usuarios (usuario, password, nombre, activo, rol, ultimoAcceso) VALUES ('admin01', 'AQAAAAIAAYagAAAAELVSqHIWbUQtVzuSyX5l3WE0ofR1q2n+SAXdqieSh9trMuVfyjj8s/jJCo5SE9kTuA==', 'Administrador', TRUE, 'A', NULL);
