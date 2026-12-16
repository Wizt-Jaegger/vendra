import React from "react";
import DashboardLayout from "../../layout/DashboardLayout";
import GestionPaquetes from "../components/GestionPaquetes";

/**
 * Página de administración de paquetes y combos de productos.
 */
const AdminPaquetes = () => (
  <DashboardLayout>
    <GestionPaquetes />
  </DashboardLayout>
);

export default AdminPaquetes;
