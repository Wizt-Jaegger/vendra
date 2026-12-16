import React from "react";
import DashboardLayout from "../../layout/DashboardLayout";
import GestionarProducto from "../catalog/gestionProducto";

/**
 * Página del catálogo y administración de productos.
 */
const ProductosAdmin = () => (
    <DashboardLayout>
        <GestionarProducto />
    </DashboardLayout>
);

export default ProductosAdmin;
