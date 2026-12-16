import React from "react";
import DashboardLayout from "../../layout/DashboardLayout";
import UserCrud from "../components/userCrud";

/**
 * Página de administración de cuentas de usuario y roles.
 */
const UserAdmin = () => (
  <DashboardLayout>
    <UserCrud />
  </DashboardLayout>
);

export default UserAdmin;
