import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import { startServer } from "../src/index.js";
import { createZipBuffer, readZipBuffer } from "../src/utils/zip.js";

describe("Vendra Node.js + SQLite Backend — Paridad API y Seguridad", () => {
  let tmpRoot;
  let instance;
  let baseUrl;

  let superToken;
  let adminToken;
  let cajeroToken;
  let superUser;
  let cajeroUser;
  let productoIdA;
  let productoIdB;
  let paqueteId;
  let proveedorId;
  let ventaId;

  before(async () => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "vendra-test-"));
    instance = await startServer({
      port: 0,
      host: "127.0.0.1",
      dataDir: tmpRoot,
      jwtSecret: "test-secret-super-seguro-de-prueba-123456",
    });
    baseUrl = `http://127.0.0.1:${instance.port}`;
  });

  after(async () => {
    if (instance) {
      await instance.close();
    }
    if (tmpRoot && fs.existsSync(tmpRoot)) {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  /**
   * Realiza una petición JSON al servidor de pruebas devolviendo estado y cuerpo parseado.
   */
  async function apiJson(method, endpoint, { token, body } = {}) {
    const headers = { Accept: "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";

    const res = await fetch(`${baseUrl}${endpoint}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    return { status: res.status, data, headers: res.headers };
  }

  it("1. Health, configuración inicial y compatibilidad de hash bcrypt $2y$", async () => {
    const health = await apiJson("GET", "/api/health");
    assert.equal(health.status, 200);
    assert.equal(health.data.status, "ok");
    assert.equal(health.data.needs_initial_setup, true);

    const setup = await apiJson("POST", "/api/setup/initial-admin", {
      body: {
        name: "Owner Principal",
        email: "owner@test.local",
        password: "password123",
        password_confirmation: "password123",
        imagen: "user-icon-1.png",
        theme_preset: "dracula",
        accent_color: "#8be9fd",
      },
    });
    assert.equal(setup.status, 201);
    assert.equal(setup.data.user.rol, "superAdmin");
    assert.equal(setup.data.user.password, undefined);
    assert.equal(setup.data.branding.theme_preset, "dracula");
    assert.equal(setup.data.branding.accent_color, "#8be9fd");
    superToken = setup.data.token;
    superUser = setup.data.user;

    // Segundo intento de setup inicial debe ser rechazado (409)
    const secondSetup = await apiJson("POST", "/api/setup/initial-admin", {
      body: {
        name: "Intruso",
        email: "hacker@test.local",
        password: "password123",
        password_confirmation: "password123",
      },
    });
    assert.equal(secondSetup.status, 409);

    // Simular un hash $2y$ heredado de Laravel y verificar login exitoso
    const laravelHash = bcrypt.hashSync("laravelPass99", 10).replace(/^\$2[ab]\$/, "$2y$");
    instance.dbManager.connection
      .prepare(
        "INSERT INTO users (name, email, imagen, password, rol) VALUES (?, ?, ?, ?, ?)"
      )
      .run("Legacy Admin", "legacy@test.local", "user-icon-2.png", laravelHash, "admin");

    const legacyLogin = await apiJson("POST", "/api/login", {
      body: { email: "legacy@test.local", password: "laravelPass99" },
    });
    assert.equal(legacyLogin.status, 201);
    assert.equal(legacyLogin.data.user.rol, "admin");
    adminToken = legacyLogin.data.token;
  });

  it("2. Control de roles, protección de rutas sin token y revocación en logout", async () => {
    // Crear cajero como superAdmin
    const createdCajero = await apiJson("POST", "/api/usuarios/crear-admin", {
      token: superToken,
      body: {
        name: "Cajero Uno",
        email: "cajero@test.local",
        password: "password123",
        password_confirmation: "password123",
        imagen: "user-icon-3.png",
        rol: "cajero",
      },
    });
    assert.equal(createdCajero.status, 201);
    cajeroUser = createdCajero.data.user;

    const loginCajero = await apiJson("POST", "/api/login", {
      body: { email: "cajero@test.local", password: "password123" },
    });
    assert.equal(loginCajero.status, 201);
    cajeroToken = loginCajero.data.token;

    // Rutas protegidas sin token deben devolver 401
    for (const pathCheck of [
      "/api/productos",
      "/api/paquetes",
      "/api/ventas",
      "/api/haciendas",
      "/api/backup/download",
      "/api/proveedores",
      "/api/pedidos",
    ]) {
      const res = await apiJson("GET", pathCheck);
      assert.equal(res.status, 401, `Esperaba 401 sin token en ${pathCheck}`);
    }

    // Cajero bloqueado de rutas admin/superAdmin (403)
    const cajeroHacienda = await apiJson("GET", "/api/haciendas", { token: cajeroToken });
    assert.equal(cajeroHacienda.status, 403);

    const cajeroBrandingWrite = await apiJson("PUT", "/api/branding", {
      token: cajeroToken,
      body: { store_name: "Hackeada" },
    });
    assert.equal(cajeroBrandingWrite.status, 403);

    // Cajero puede actualizar su propio avatar pero NO escalar su rol
    const selfAvatar = await apiJson("PUT", `/api/actualizar?id=${cajeroUser.id}`, {
      token: cajeroToken,
      body: { imagen: "user-icon-7.png" },
    });
    assert.equal(selfAvatar.status, 200);
    assert.equal(selfAvatar.data.user.imagen, "user-icon-7.png");

    const selfEscalate = await apiJson("PUT", `/api/actualizar?id=${cajeroUser.id}`, {
      token: cajeroToken,
      body: { imagen: "user-icon-8.png", rol: "superAdmin" },
    });
    assert.equal(selfEscalate.status, 403);

    // Logout revoca el token inmediatamente
    const tempLogin = await apiJson("POST", "/api/login", {
      body: { email: "cajero@test.local", password: "password123" },
    });
    const tempToken = tempLogin.data.token;
    const logoutRes = await apiJson("POST", "/api/logout", { token: tempToken });
    assert.equal(logoutRes.status, 200);

    const afterLogout = await apiJson("GET", "/api/dashboard", { token: tempToken });
    assert.equal(afterLogout.status, 401);
  });

  it("3. Branding CRUD público/privado, subida de logo y restablecimiento", async () => {
    // Lectura pública sin token
    const pub = await apiJson("GET", "/api/branding");
    assert.equal(pub.status, 200);
    assert.equal(pub.data.branding.store_name, "Vendra");
    assert.equal(pub.data.branding.theme_mode, "dark");

    // Validación de color inválido (422)
    const badColor = await apiJson("PUT", "/api/branding", {
      token: superToken,
      body: { accent_color: "not-a-color" },
    });
    assert.equal(badColor.status, 422);

    // Actualización válida
    const updated = await apiJson("PUT", "/api/branding", {
      token: superToken,
      body: {
        server_name: "Caja Central Norte",
        store_name: "Papeleria Norte",
        short_name: "PapNorte",
        theme_mode: "light",
        theme_preset: "ocean",
        accent_color: "#0284c7",
        currency_code: "usd",
        currency_symbol: "US$",
        currency_locale: "en-US",
        tax_id: "PNO010101AAA",
        receipt_footer: "Gracias por su compra",
      },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.branding.currency_code, "USD");
    assert.equal(updated.data.branding.theme_mode, "light");

    // Subir logo PNG mínimo
    const pngBytes = Buffer.from(
      "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082",
      "hex"
    );
    const fd = new FormData();
    fd.append("slot", "logo");
    fd.append("file", new Blob([pngBytes], { type: "image/png" }), "mi-logo.png");
    const uploadRes = await fetch(`${baseUrl}/api/branding/asset`, {
      method: "POST",
      headers: { Authorization: `Bearer ${superToken}` },
      body: fd,
    });
    assert.equal(uploadRes.status, 200);
    const uploadData = await uploadRes.json();
    assert.ok(uploadData.branding.logo_path.startsWith("images/branding/logo_"));

    // Verificar que el logo se sirve estáticamente
    const staticRes = await fetch(`${baseUrl}/${uploadData.branding.logo_path}`);
    assert.equal(staticRes.status, 200);

    // Eliminar logo y restablecer valores
    const delAsset = await apiJson("DELETE", "/api/branding/asset?slot=logo", {
      token: superToken,
    });
    assert.equal(delAsset.status, 200);
    assert.equal(delAsset.data.branding.logo_path, null);

    const resetRes = await apiJson("POST", "/api/branding/reset", { token: superToken });
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.data.branding.store_name, "Vendra");
    assert.equal(resetRes.data.branding.theme_preset, "dracula");
    assert.equal(resetRes.data.branding.accent_color, "#06b6d4");
  });

  it("4. Productos CRUD, _method=PUT, exportación XLSX e importación XLSX/CSV", async () => {
    const p1 = await apiJson("POST", "/api/productos", {
      token: adminToken,
      body: {
        nombre: "Cuaderno Profesional",
        descripcion: "100 hojas cuadro chico",
        cantidad: 20,
        unidad_medida: "Pza",
        categoria: "Papeleria",
        precio_compra: 18.5,
        precio_venta: 32.0,
        marca: "Norma",
        proveedor: "Distribuidor A",
      },
    });
    assert.equal(p1.status, 200);
    assert.ok(p1.data.codigo_barra);
    productoIdA = p1.data.id;

    const p2 = await apiJson("POST", "/api/productos", {
      token: adminToken,
      body: {
        nombre: "Pluma Gel Azul",
        cantidad: 15,
        unidad_medida: "Pza",
        categoria: "Escritura",
        codigo_barra: "750100000001",
        precio_compra: 5.0,
        precio_venta: 12.0,
      },
    });
    assert.equal(p2.status, 200);
    productoIdB = p2.data.id;

    // Actualización con POST + _method=PUT (compatibilidad frontend)
    const p1Upd = await apiJson("POST", `/api/productos/${productoIdA}`, {
      token: adminToken,
      body: {
        _method: "PUT",
        nombre: "Cuaderno Profesional",
        cantidad: 25,
        unidad_medida: "Pza",
        categoria: "Papeleria",
        precio_compra: 18.5,
        precio_venta: 35.0,
      },
    });
    assert.equal(p1Upd.status, 200);
    assert.equal(p1Upd.data.cantidad, 25);

    // Plantilla y exportación XLSX
    const templateRes = await fetch(`${baseUrl}/api/productos/plantilla`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(templateRes.status, 200);
    const tplBuf = Buffer.from(await templateRes.arrayBuffer());
    assert.ok(readZipBuffer(tplBuf).has("xl/worksheets/sheet1.xml"));

    const exportRes = await fetch(`${baseUrl}/api/productos/exportar?categoria=Escritura`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(exportRes.status, 200);
    const exportBuf = Buffer.from(await exportRes.arrayBuffer());

    // Re-importar CSV actualizando stock de Pluma Gel Azul y agregando un producto nuevo
    const csvContent =
      "Nombre;Descripcion;Cantidad;Unidad Medida;Categoria;Codigo Barra;Precio Compra;Precio Venta;Marca;Proveedor\n" +
      "Pluma Gel Azul;Nueva desc;30;Pza;Escritura;750100000001;6.00;14.00;BIC;Dist\n" +
      "Borrador Blanco;Suave;12;Pza;Papeleria;750100000002;3.00;8.00;Pelikan;Dist\n";

    const importFd = new FormData();
    importFd.append("file", new Blob([csvContent], { type: "text/csv" }), "catalogo.csv");
    const importRes = await fetch(`${baseUrl}/api/productos/importar`, {
      method: "POST",
      headers: { Authorization: `Bearer ${superToken}` },
      body: importFd,
    });
    assert.equal(importRes.status, 200);
    const importData = await importRes.json();
    assert.match(importData.message, /1 productos nuevos, 1 actualizados/);
    assert.equal(importData.warnings.length, 1);

    // También verificar que el XLSX exportado se puede parsear sin error
    const reimportFd = new FormData();
    reimportFd.append(
      "file",
      new Blob([exportBuf], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      "export.xlsx"
    );
    const reimportRes = await fetch(`${baseUrl}/api/productos/importar`, {
      method: "POST",
      headers: { Authorization: `Bearer ${superToken}` },
      body: reimportFd,
    });
    assert.equal(reimportRes.status, 200);
  });

  it("5. Paquetes con FormData en corchetes y Ventas con descuento/restauración transaccional", async () => {
    const fd = new FormData();
    fd.append("nombre", "Kit Escolar");
    fd.append("descripcion", "Cuaderno + 2 plumas");
    fd.append("precio", "50");
    fd.append("activo", "1");
    fd.append("productos[0][id]", String(productoIdA));
    fd.append("productos[0][cantidad]", "1");
    fd.append("productos[1][id]", String(productoIdB));
    fd.append("productos[1][cantidad]", "2");

    const pkgRes = await fetch(`${baseUrl}/api/paquetes`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: fd,
    });
    assert.equal(pkgRes.status, 201);
    const pkg = await pkgRes.json();
    paqueteId = pkg.id;
    assert.equal(pkg.productos.length, 2);
    assert.equal(pkg.productos[0].nombre, "Cuaderno Profesional");

    const disp = await apiJson("GET", `/api/paquetes/${paqueteId}/disponibilidad`, {
      token: cajeroToken,
    });
    assert.equal(disp.status, 200);
    assert.equal(disp.data.disponible, true);

    // Capturar stock antes de vender
    const beforeA = (await apiJson("GET", `/api/productos/${productoIdA}`, { token: cajeroToken })).data.cantidad;
    const beforeB = (await apiJson("GET", `/api/productos/${productoIdB}`, { token: cajeroToken })).data.cantidad;

    // Registrar venta pagada como cajero: 2 productos A + 1 paquete (1 A + 2 B) => -3 A, -2 B
    const sale = await apiJson("POST", "/api/ventas", {
      token: cajeroToken,
      body: {
        timeOfStart: "2026-12-15 10:00:00",
        timeOfFinish: "2026-12-15 10:01:00",
        statusVenta: "pagada",
        tipoVenta: "efectivo",
        Productos: [{ id: productoIdA, cantidad: 2, precio: 35 }],
        Paquetes: [{ id: paqueteId, cantidad: 1 }],
      },
    });
    assert.equal(sale.status, 201);
    assert.equal(sale.data.success, true);
    assert.match(sale.data.folio, /^\d{6}-\d{2}-\d{5}$/);
    ventaId = sale.data.venta.idVenta;

    const afterA = (await apiJson("GET", `/api/productos/${productoIdA}`, { token: cajeroToken })).data.cantidad;
    const afterB = (await apiJson("GET", `/api/productos/${productoIdB}`, { token: cajeroToken })).data.cantidad;
    assert.equal(afterA, beforeA - 3);
    assert.equal(afterB, beforeB - 2);

    // mis-ventas devuelve la venta del cajero
    const misVentas = await apiJson("GET", "/api/ventas/mis-ventas", { token: cajeroToken });
    assert.equal(misVentas.status, 200);
    assert.equal(misVentas.data.data.length, 1);

    // Cancelar venta restaura el stock exactamente
    const cancel = await apiJson("PUT", `/api/ventas/${ventaId}`, {
      token: adminToken,
      body: { action: "cancelar" },
    });
    assert.equal(cancel.status, 200);
    assert.equal(cancel.data.venta.statusVenta, "cancelada");

    const restoredA = (await apiJson("GET", `/api/productos/${productoIdA}`, { token: cajeroToken })).data.cantidad;
    const restoredB = (await apiJson("GET", `/api/productos/${productoIdB}`, { token: cajeroToken })).data.cantidad;
    assert.equal(restoredA, beforeA);
    assert.equal(restoredB, beforeB);
  });

  it("6. Proveedores, máquina de estados de Pedidos y paginación per_page en Hacienda", async () => {
    // Proveedor sin contacto falla con 422
    const badProv = await apiJson("POST", "/api/proveedores", {
      token: adminToken,
      body: { nombre: "Sin Contacto", direccion: "Calle 1" },
    });
    assert.equal(badProv.status, 422);

    const prov = await apiJson("POST", "/api/proveedores", {
      token: adminToken,
      body: {
        nombre: "Papelera Central",
        direccion: "Av. Reforma 100",
        mail: "ventas@papelera.local",
      },
    });
    assert.equal(prov.status, 201);
    proveedorId = prov.data.proveedor.id;

    // Crear pedido pendiente -> enviado -> recibido (incrementa stock)
    const beforeStock = (await apiJson("GET", `/api/productos/${productoIdA}`, { token: adminToken })).data.cantidad;
    const ped = await apiJson("POST", "/api/pedidos", {
      token: adminToken,
      body: {
        idProveedor: proveedorId,
        tipoContacto: "Mail",
        productos: [{ idProducto: productoIdA, cantidad: 10 }],
      },
    });
    assert.equal(ped.status, 201);
    const pedidoId = ped.data.pedido.id;

    // No se puede borrar proveedor con pedido activo (409)
    const delProvBlocked = await apiJson("DELETE", `/api/proveedores/${proveedorId}`, {
      token: adminToken,
    });
    assert.equal(delProvBlocked.status, 409);

    const enviado = await apiJson("PUT", `/api/pedidos/${pedidoId}`, {
      token: adminToken,
      body: { statusPedido: "enviado" },
    });
    assert.equal(enviado.status, 200);
    assert.ok(enviado.data.pedido.fechaPedido);

    const recibido = await apiJson("PUT", `/api/pedidos/${pedidoId}`, {
      token: adminToken,
      body: {
        statusPedido: "recibido",
        productos: [{ idProducto: productoIdA, cantidad: 8 }],
      },
    });
    assert.equal(recibido.status, 200);
    assert.ok(recibido.data.pedido.fechaRecibido);

    const afterStock = (await apiJson("GET", `/api/productos/${productoIdA}`, { token: adminToken })).data.cantidad;
    assert.equal(afterStock, beforeStock + 8);

    // Pedido recibido es inmutable (409)
    const immutable = await apiJson("PUT", `/api/pedidos/${pedidoId}`, {
      token: adminToken,
      body: { statusPedido: "cancelado" },
    });
    assert.equal(immutable.status, 409);

    // Hacienda: crear 20 registros y confirmar que ?per_page=200 los devuelve todos
    for (let i = 1; i <= 20; i++) {
      const h = await apiJson("POST", "/api/haciendas", {
        token: superToken,
        body: {
          rfc: "XAXX010101000",
          periodo_mes: ((i - 1) % 12) + 1,
          periodo_anio: 2025 + Math.floor((i - 1) / 12),
          gasto_agua: 100,
          gasto_luz: 200,
          gasto_internet: 300,
          gasto_gas: 50,
          gasto_gasolina: 400,
          gasto_coche_mantenimiento: 0,
          gasto_renta: 5000,
          gasto_papeleria: 150,
          salario_por_empleado: 8000,
          cuotas_imss: 1200,
        },
      });
      assert.equal(h.status, 200);
    }

    const hac200 = await apiJson("GET", "/api/haciendas?per_page=200", { token: superToken });
    assert.equal(hac200.status, 200);
    assert.equal(hac200.data.data.length, 20);
    assert.equal(hac200.data.meta.per_page, 200);
  });

  it("7. Descarga y restauración atómica de respaldo (.backup) y rechazo de archivos inválidos", async () => {
    // Descargar respaldo válido
    const dlRes = await fetch(`${baseUrl}/api/backup/download`, {
      headers: { Authorization: `Bearer ${superToken}` },
    });
    assert.equal(dlRes.status, 200);
    const backupBuf = Buffer.from(await dlRes.arrayBuffer());
    const entries = readZipBuffer(backupBuf);
    assert.ok(entries.has("database.sqlite"));

    // Modificar nombre de tienda después del respaldo
    await apiJson("PUT", "/api/branding", {
      token: superToken,
      body: { store_name: "Cambio Temporal Post Backup" },
    });
    const changed = await apiJson("GET", "/api/branding");
    assert.equal(changed.data.branding.store_name, "Cambio Temporal Post Backup");

    // Rechazar respaldo ZIP inválido sin database.sqlite (422)
    const invalidZip = createZipBuffer([{ name: "nota.txt", data: "hola" }]);
    const badFd = new FormData();
    badFd.append("backup_file", new Blob([invalidZip]), "malo.backup");
    const badRestore = await fetch(`${baseUrl}/api/backup/restore`, {
      method: "POST",
      headers: { Authorization: `Bearer ${superToken}` },
      body: badFd,
    });
    assert.equal(badRestore.status, 422);

    // Restaurar respaldo bueno y confirmar reversión de estado
    const goodFd = new FormData();
    goodFd.append("backup_file", new Blob([backupBuf]), "respaldo.backup");
    const goodRestore = await fetch(`${baseUrl}/api/backup/restore`, {
      method: "POST",
      headers: { Authorization: `Bearer ${superToken}` },
      body: goodFd,
    });
    assert.equal(goodRestore.status, 200);

    const restored = await apiJson("GET", "/api/branding");
    assert.equal(restored.data.branding.store_name, "Vendra");
    assert.equal(superUser.rol, "superAdmin");
  });
});
