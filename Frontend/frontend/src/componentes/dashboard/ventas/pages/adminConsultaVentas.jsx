import React from "react";
import DashboardLayout from "../../layout/DashboardLayout";
import ConsultaVentas from "../consulta/ConsultaVentas";

/**
 * Página de consulta del historial personal de ventas del cajero.
 */
const AdminConsultaVentas = () => (
  <DashboardLayout>
    <ConsultaVentas />
  </DashboardLayout>
);

export default AdminConsultaVentas;
