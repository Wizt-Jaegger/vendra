import React from "react";
import DashboardLayout from "./DashboardLayout";
import Pedidos from "../pedidos/components/Pedidos";

/**
 * Página principal del panel de control que muestra la gestión de pedidos.
 *
 * @returns {JSX.Element}
 */
const Dashboard = () => {
    return (
        <DashboardLayout
            wrapperClassName="container-scroller"
            bodyClassName="container-fluid page-body-wrapper"
        >
            <Pedidos />
        </DashboardLayout>
    );
};

export default Dashboard;
