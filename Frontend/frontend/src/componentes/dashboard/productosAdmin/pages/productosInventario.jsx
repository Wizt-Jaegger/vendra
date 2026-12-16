import React from "react";
import DashboardLayout from "../../layout/DashboardLayout";
import GestionInventario from "../inventory/GestionInventario";

/**
 * Página de gestión de inventario, importación/exportación Excel y conteo por escáner.
 */
const ProductosInventario = () => (
    <DashboardLayout>
        <GestionInventario />
    </DashboardLayout>
);

export default ProductosInventario;
