/**
 * Normaliza el texto eliminando acentos y convirtiendo a minúsculas para búsquedas flexibles.
 */
export function quitarAcentos(texto) {
    if (!texto) return "";
    return String(texto)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
}

/**
 * Computes inventory cost, total units, and potential profit before IVA.
 */
export function calcularResumenInventario(productos) {
    const costoTotalInventario = productos.reduce(
        (total, p) => total + ((parseFloat(p.precio_compra) || 0) * (parseInt(p.cantidad, 10) || 0)),
        0
    );
    const ventaTotalPotencial = productos.reduce(
        (total, p) => total + ((parseFloat(p.precio_venta) || 0) * (parseInt(p.cantidad, 10) || 0)),
        0
    );
    const gananciaBruta = ventaTotalPotencial - costoTotalInventario;
    const gananciaSinIva = gananciaBruta / 1.16;
    const cantidadTotalProductos = productos.reduce(
        (total, p) => total + (parseInt(p.cantidad, 10) || 0),
        0
    );

    return {
        costoTotalInventario,
        ventaTotalPotencial,
        gananciaBruta,
        gananciaSinIva,
        cantidadTotalProductos,
    };
}

/**
 * Filters products by search query, category, supplier, and stock threshold.
 */
export function filtrarProductos(productos, { filtroNombre, filtroCategoria, filtroProveedor, filtroStock }) {
    let filtrados = [...productos];

    if (filtroNombre) {
        const inputLimpio = quitarAcentos(filtroNombre).trim().replace(/\s+/g, " ");
        const tokens = inputLimpio.split(" ");
        filtrados = filtrados.filter((p) => {
            const textoProducto = quitarAcentos(
                `${p.nombre} ${p.codigo_barra || ""} ${p.categoria || ""} ${p.marca || ""}`
            );
            return tokens.every((token) => textoProducto.includes(token));
        });
    }

    if (filtroCategoria) {
        filtrados = filtrados.filter((p) => p.categoria === filtroCategoria);
    }
    if (filtroProveedor) {
        filtrados = filtrados.filter((p) => p.proveedor === filtroProveedor);
    }

    if (filtroStock) {
        filtrados = filtrados.filter((p) => {
            const stock = parseInt(p.cantidad, 10);
            if (filtroStock === "agotados") return stock === 0;
            if (filtroStock === "por_agotarse") return stock > 0 && stock <= 5;
            if (filtroStock === "disponibles") return stock > 5;
            return true;
        });
    }

    return filtrados;
}
