import React from "react";
import AdminSidebar from "./AdminSidebar";
import AdminHeader from "./AdminHeader";

/**
 * Contenedor principal para las vistas del panel administrativo.
 * Renderiza la barra lateral y el encabezado superior alrededor del contenido.
 *
 * @param {object} props
 * @param {React.ReactNode} props.children - Contenido principal de la página.
 * @param {string} [props.wrapperClassName] - Clase opcional para el contenedor externo.
 * @param {string} [props.bodyClassName] - Clase opcional para el área de contenido.
 * @returns {JSX.Element}
 */
const DashboardLayout = ({ children, wrapperClassName = "", bodyClassName = "" }) => {
    return (
        <div className={wrapperClassName || undefined}>
            <AdminSidebar />
            <div className={bodyClassName || undefined}>
                <AdminHeader />
                {children}
            </div>
        </div>
    );
};

export default DashboardLayout;
