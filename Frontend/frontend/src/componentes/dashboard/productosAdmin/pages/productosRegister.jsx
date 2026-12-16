import React from "react";
import DashboardLayout from "../../layout/DashboardLayout";
import RegistrarProducto from "../register/registroProducto";

/**
 * Página del asistente para registrar un nuevo producto.
 */
const ProductosRegister = () => (
    <DashboardLayout>
        <RegistrarProducto />
    </DashboardLayout>
);

export default ProductosRegister;
