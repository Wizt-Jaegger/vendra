import React from "react";
import DashboardLayout from "../../dashboard/layout/DashboardLayout";
import UserEdit from "../components/crudEditarUsuario";

/**
 * Página para editar el nombre, correo y rol de un usuario seleccionado.
 */
const EditarUsuario = () => (
  <DashboardLayout>
    <UserEdit />
  </DashboardLayout>
);

export default EditarUsuario;
