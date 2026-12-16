import { Routes, Route } from "react-router-dom";
import WelcomeScreen from "./componentes/welcome/WelcomeScreen";
import FirstRunWizard from "./componentes/setup/FirstRunWizard";
import ServerDiscoveryScreen from "./componentes/client/ServerDiscoveryScreen";
import Login from "./componentes/login/login";
import Dashboard from "./componentes/dashboard/layout/dashboard";
import EditarUsuario from "./componentes/EditarUsuario/pages/EditarUsuario";
import PrivateRoute from "./componentes/PrivateRoute";
import GestionUsuarios from "./componentes/dashboard/userAdmin/pages/userAdmin";
import RegistrarProductos from "./componentes/dashboard/productosAdmin/pages/productosRegister";
import GestionProductos from "./componentes/dashboard/productosAdmin/pages/productosAdmin";
import GestionInventario from "./componentes/dashboard/productosAdmin/pages/productosInventario";
import RegistroVentas from "./componentes/dashboard/ventas/pages/adminRegistroVentas";
import GestionVentas from "./componentes/dashboard/ventas/pages/adminGestionVentas";
import ConsultaVentas from "./componentes/dashboard/ventas/pages/adminConsultaVentas";
import Reportes from "./componentes/dashboard/Reportes/pages/adminAnalitica";
import GestionProveedores from "./componentes/dashboard/proveedores/pages/AdminProveedores";
import Backup from "./componentes/dashboard/backup/pages/adminBackup";
import Hacienda from "./componentes/dashboard/hacienda/pages/haciendaAdmin";
import Paquetes from "./componentes/dashboard/paquetes/pages/AdminPaquetes";
import AdminBrandingPage from "./componentes/dashboard/branding/pages/adminBranding";

/**
 * Definición central de rutas SPA y control de acceso por rol.
 *
 * @returns {JSX.Element}
 */
const RouterComponent = () => {
  return (
    <Routes>
      <Route path="/" element={<WelcomeScreen />} />
      <Route path="/configuracion-inicial" element={<FirstRunWizard />} />
      <Route path="/conectar-servidor" element={<ServerDiscoveryScreen />} />
      <Route path="/login" element={<Login />} />

      <Route
        path="/dashboard"
        element={
          <PrivateRoute allowedRoles={["admin", "superAdmin", "cajero"]}>
            <Dashboard />
          </PrivateRoute>
        }
      />
      <Route
        path="/reportes"
        element={
          <PrivateRoute allowedRoles={["admin", "superAdmin", "cajero"]}>
            <Reportes />
          </PrivateRoute>
        }
      />
      <Route
        path="/editar/:id"
        element={
          <PrivateRoute allowedRoles={["superAdmin"]}>
            <EditarUsuario />
          </PrivateRoute>
        }
      />
      <Route
        path="/proveedores"
        element={
          <PrivateRoute allowedRoles={["admin", "superAdmin"]}>
            <GestionProveedores />
          </PrivateRoute>
        }
      />
      <Route
        path="/gestion-ventas"
        element={
          <PrivateRoute allowedRoles={["admin", "superAdmin"]}>
            <GestionVentas />
          </PrivateRoute>
        }
      />
      <Route
        path="/registro-ventas"
        element={
          <PrivateRoute allowedRoles={["admin", "superAdmin", "cajero"]}>
            <RegistroVentas />
          </PrivateRoute>
        }
      />
      <Route
        path="/consulta-ventas"
        element={
          <PrivateRoute allowedRoles={["admin", "superAdmin", "cajero"]}>
            <ConsultaVentas />
          </PrivateRoute>
        }
      />
      <Route
        path="/gestion-productos"
        element={
          <PrivateRoute allowedRoles={["admin", "superAdmin"]}>
            <GestionProductos />
          </PrivateRoute>
        }
      />
      <Route
        path="/gestion-inventario"
        element={
          <PrivateRoute allowedRoles={["admin", "superAdmin"]}>
            <GestionInventario />
          </PrivateRoute>
        }
      />
      <Route
        path="/gestion-paquetes"
        element={
          <PrivateRoute allowedRoles={["admin", "superAdmin"]}>
            <Paquetes />
          </PrivateRoute>
        }
      />
      <Route
        path="/registro-productos"
        element={
          <PrivateRoute allowedRoles={["admin", "superAdmin"]}>
            <RegistrarProductos />
          </PrivateRoute>
        }
      />
      <Route
        path="/gestion-usuarios"
        element={
          <PrivateRoute allowedRoles={["superAdmin"]}>
            <GestionUsuarios />
          </PrivateRoute>
        }
      />
      <Route
        path="/respaldos"
        element={
          <PrivateRoute allowedRoles={["superAdmin"]}>
            <Backup />
          </PrivateRoute>
        }
      />
      <Route
        path="/hacienda"
        element={
          <PrivateRoute allowedRoles={["superAdmin"]}>
            <Hacienda />
          </PrivateRoute>
        }
      />
      <Route
        path="/configuracion-marca"
        element={
          <PrivateRoute allowedRoles={["superAdmin"]}>
            <AdminBrandingPage />
          </PrivateRoute>
        }
      />
    </Routes>
  );
};

export default RouterComponent;
