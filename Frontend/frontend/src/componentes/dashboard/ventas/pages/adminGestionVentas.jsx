import React from "react";
import DashboardLayout from "../../layout/DashboardLayout";
import GestionVentas from "../gestion/gestionVentas";

/**
 * Página de administración, resumen financiero y reanudación de ventas.
 */
const AdminGestionVentas = () => (
  <DashboardLayout>
    <GestionVentas />
  </DashboardLayout>
);

export default AdminGestionVentas;
