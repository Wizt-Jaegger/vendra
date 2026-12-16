import React from "react";
import DashboardLayout from "../../layout/DashboardLayout";
import Proveedores from "../components/Proveedores";

/**
 * Página del directorio y administración de proveedores.
 */
const AdminProveedores = () => (
  <DashboardLayout wrapperClassName="container-scroller" bodyClassName="container-fluid page-body-wrapper">
    <Proveedores />
  </DashboardLayout>
);

export default AdminProveedores;
