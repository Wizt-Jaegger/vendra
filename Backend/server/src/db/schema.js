import { formatSqlDateTime } from "../utils/date.js";

/**
 * Valores predeterminados neutros para una instalación nueva o tras restablecer el branding.
 */
export const DEFAULT_BRANDING = {
  server_name: "Vendra Server",
  store_name: "Vendra",
  short_name: "Vendra",
  tagline: "",
  logo_path: null,
  icon_path: null,
  theme_mode: "dark",
  theme_preset: "dracula",
  accent_color: "#06b6d4",
  secondary_color: "#06b6d4",
  currency_code: "MXN",
  currency_symbol: "$",
  currency_locale: "es-MX",
  currency_decimals: 2,
  legal_name: "",
  owner_name: "",
  tax_regime: "",
  tax_id: "",
  address_line1: "",
  address_line2: "",
  phone: "",
  email: "",
  receipt_header: "",
  receipt_footer: "",
};

/**
 * Inicializa las tablas de dominio, índices y la fila única de configuración de marca.
 * Es totalmente idempotente y compatible con bases de datos SQLite migradas desde Laravel.
 *
 * @param {import("./connection.js").DatabaseManager} dbManager - Administrador de conexión SQLite.
 */
export function ensureSchema(dbManager) {
  const db = dbManager.connection;

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      name VARCHAR NOT NULL,
      email VARCHAR NOT NULL UNIQUE,
      imagen VARCHAR NOT NULL DEFAULT 'user-icon-1.png',
      email_verified_at DATETIME,
      password VARCHAR NOT NULL,
      rol VARCHAR CHECK (rol IN ('user', 'admin', 'superAdmin', 'cajero')) NOT NULL DEFAULT 'user',
      remember_token VARCHAR,
      created_at DATETIME,
      updated_at DATETIME
    );

    CREATE TABLE IF NOT EXISTS productos (
      id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      nombre VARCHAR NOT NULL,
      descripcion TEXT,
      cantidad INTEGER NOT NULL DEFAULT 0,
      unidad_medida VARCHAR NOT NULL,
      foto VARCHAR NOT NULL DEFAULT 'images/productos/default.png',
      categoria VARCHAR NOT NULL,
      codigo_barra VARCHAR,
      precio_compra NUMERIC NOT NULL DEFAULT 0,
      precio_venta NUMERIC NOT NULL DEFAULT 0,
      marca VARCHAR,
      proveedor VARCHAR,
      created_at DATETIME,
      updated_at DATETIME
    );

    CREATE TABLE IF NOT EXISTS ventas (
      idVenta INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      idCajero INTEGER NOT NULL,
      idAdmin INTEGER,
      timeOfStart DATETIME,
      timeOfFinish DATETIME,
      statusVenta VARCHAR CHECK (statusVenta IN ('pagada', 'cancelada', 'reembolsada', 'pendiente')) NOT NULL DEFAULT 'pendiente',
      tipoVenta VARCHAR CHECK (tipoVenta IN ('efectivo', 'debito', 'credito', 'transferencia')) NOT NULL DEFAULT 'efectivo',
      Folio VARCHAR,
      Productos TEXT NOT NULL,
      Paquetes TEXT,
      created_at DATETIME,
      updated_at DATETIME
    );

    CREATE TABLE IF NOT EXISTS reembolsos (
      idRembolso INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      idVenta INTEGER NOT NULL,
      idAdmin INTEGER NOT NULL,
      timeAndDate DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      ProductosRembolsados TEXT NOT NULL,
      created_at DATETIME,
      updated_at DATETIME,
      FOREIGN KEY (idVenta) REFERENCES ventas(idVenta) ON DELETE CASCADE,
      FOREIGN KEY (idAdmin) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS proveedores (
      id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      nombre VARCHAR NOT NULL UNIQUE,
      direccion VARCHAR NOT NULL,
      mail VARCHAR,
      whatsapp VARCHAR,
      numeroTelefono VARCHAR,
      created_at DATETIME,
      updated_at DATETIME
    );

    CREATE TABLE IF NOT EXISTS pedidos (
      id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      statusPedido VARCHAR CHECK (statusPedido IN ('pendiente', 'enviado', 'recibido', 'cancelado')) NOT NULL DEFAULT 'pendiente',
      productos TEXT NOT NULL,
      idProveedor INTEGER NOT NULL,
      tipoContacto VARCHAR CHECK (tipoContacto IN ('apiWhatsapp', 'Mail', 'none', 'both')) NOT NULL,
      fechaPedido DATETIME,
      fechaRecibido DATETIME,
      created_at DATETIME,
      updated_at DATETIME,
      FOREIGN KEY (idProveedor) REFERENCES proveedores(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS haciendas (
      id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      rfc VARCHAR NOT NULL,
      periodo_mes INTEGER NOT NULL,
      periodo_anio INTEGER NOT NULL,
      gasto_agua NUMERIC NOT NULL DEFAULT 0,
      gasto_luz NUMERIC NOT NULL DEFAULT 0,
      gasto_internet NUMERIC NOT NULL DEFAULT 0,
      gasto_gas NUMERIC NOT NULL DEFAULT 0,
      gasto_gasolina NUMERIC NOT NULL DEFAULT 0,
      gasto_coche_mantenimiento NUMERIC NOT NULL DEFAULT 0,
      gasto_renta NUMERIC NOT NULL DEFAULT 0,
      gasto_papeleria NUMERIC NOT NULL DEFAULT 0,
      salario_por_empleado NUMERIC NOT NULL DEFAULT 0,
      cuotas_imss NUMERIC NOT NULL DEFAULT 0,
      created_at DATETIME,
      updated_at DATETIME
    );

    CREATE TABLE IF NOT EXISTS paquetes (
      id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      nombre VARCHAR NOT NULL,
      descripcion TEXT,
      productos TEXT NOT NULL,
      precio NUMERIC NOT NULL DEFAULT 0,
      foto VARCHAR NOT NULL DEFAULT 'images/paquetes/default.png',
      activo TINYINT(1) NOT NULL DEFAULT 1,
      created_at DATETIME,
      updated_at DATETIME
    );

    CREATE TABLE IF NOT EXISTS store_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      server_name VARCHAR NOT NULL DEFAULT 'Vendra Server',
      store_name VARCHAR NOT NULL DEFAULT 'Vendra',
      short_name VARCHAR NOT NULL DEFAULT 'Vendra',
      tagline VARCHAR NOT NULL DEFAULT '',
      logo_path VARCHAR,
      icon_path VARCHAR,
      theme_mode VARCHAR NOT NULL DEFAULT 'dark',
      theme_preset VARCHAR NOT NULL DEFAULT 'dracula',
      accent_color VARCHAR NOT NULL DEFAULT '#06b6d4',
      secondary_color VARCHAR NOT NULL DEFAULT '#06b6d4',
      currency_code VARCHAR NOT NULL DEFAULT 'MXN',
      currency_symbol VARCHAR NOT NULL DEFAULT '$',
      currency_locale VARCHAR NOT NULL DEFAULT 'es-MX',
      currency_decimals INTEGER NOT NULL DEFAULT 2,
      legal_name VARCHAR NOT NULL DEFAULT '',
      owner_name VARCHAR NOT NULL DEFAULT '',
      tax_regime VARCHAR NOT NULL DEFAULT '',
      tax_id VARCHAR NOT NULL DEFAULT '',
      address_line1 VARCHAR NOT NULL DEFAULT '',
      address_line2 VARCHAR NOT NULL DEFAULT '',
      phone VARCHAR NOT NULL DEFAULT '',
      email VARCHAR NOT NULL DEFAULT '',
      receipt_header VARCHAR NOT NULL DEFAULT '',
      receipt_footer VARCHAR NOT NULL DEFAULT '',
      updated_at DATETIME
    );

    CREATE TABLE IF NOT EXISTS revoked_tokens (
      jti VARCHAR PRIMARY KEY NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_productos_codigo_barra ON productos(codigo_barra);
    CREATE INDEX IF NOT EXISTS idx_ventas_cajero ON ventas(idCajero);
    CREATE INDEX IF NOT EXISTS idx_ventas_created_at ON ventas(created_at);
    CREATE INDEX IF NOT EXISTS idx_pedidos_proveedor ON pedidos(idProveedor);
    CREATE INDEX IF NOT EXISTS idx_haciendas_periodo ON haciendas(periodo_anio, periodo_mes);
  `);

  const existing = db.prepare("SELECT id FROM store_settings WHERE id = 1").get();
  if (!existing) {
    const now = formatSqlDateTime();
    db.prepare(`
      INSERT INTO store_settings (
        id, server_name, store_name, short_name, tagline,
        logo_path, icon_path, theme_mode, theme_preset, accent_color, secondary_color,
        currency_code, currency_symbol, currency_locale, currency_decimals,
        legal_name, owner_name, tax_regime, tax_id,
        address_line1, address_line2, phone, email,
        receipt_header, receipt_footer, updated_at
      ) VALUES (
        1, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?
      )
    `).run(
      DEFAULT_BRANDING.server_name,
      DEFAULT_BRANDING.store_name,
      DEFAULT_BRANDING.short_name,
      DEFAULT_BRANDING.tagline,
      DEFAULT_BRANDING.logo_path,
      DEFAULT_BRANDING.icon_path,
      DEFAULT_BRANDING.theme_mode,
      DEFAULT_BRANDING.theme_preset,
      DEFAULT_BRANDING.accent_color,
      DEFAULT_BRANDING.secondary_color,
      DEFAULT_BRANDING.currency_code,
      DEFAULT_BRANDING.currency_symbol,
      DEFAULT_BRANDING.currency_locale,
      DEFAULT_BRANDING.currency_decimals,
      DEFAULT_BRANDING.legal_name,
      DEFAULT_BRANDING.owner_name,
      DEFAULT_BRANDING.tax_regime,
      DEFAULT_BRANDING.tax_id,
      DEFAULT_BRANDING.address_line1,
      DEFAULT_BRANDING.address_line2,
      DEFAULT_BRANDING.phone,
      DEFAULT_BRANDING.email,
      DEFAULT_BRANDING.receipt_header,
      DEFAULT_BRANDING.receipt_footer,
      now
    );
  }
}
