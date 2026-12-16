import React from "react";
import DashboardLayout from "../../layout/DashboardLayout";
import RegistroVentas from "../registro/registroVentas";

/**
 * Página del punto de venta para registrar cobros y generar tickets PDF.
 */
const AdminRegistroVentas = () => (
  <DashboardLayout>
    <RegistroVentas />
  </DashboardLayout>
);

export default AdminRegistroVentas;
