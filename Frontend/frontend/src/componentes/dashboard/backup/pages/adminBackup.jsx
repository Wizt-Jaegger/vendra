import React from "react";
import DashboardLayout from "../../layout/DashboardLayout";
import Backup from "../components/backupManager";

/**
 * Página de generación y restauración de respaldos del sistema.
 */
const AdminBackup = () => (
  <DashboardLayout wrapperClassName="container-scroller" bodyClassName="container-fluid page-body-wrapper">
    <Backup />
  </DashboardLayout>
);

export default AdminBackup;
