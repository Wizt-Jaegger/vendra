import React from "react";
import AdminHeader from "../../layout/AdminHeader";
import AdminSidebar from "../../layout/AdminSidebar";
import BrandingManager from "../components/BrandingManager";

/**
 * Página del panel administrativo para gestionar la marca, tema, moneda y datos de recibos de la tienda.
 *
 * @returns {JSX.Element}
 */
const AdminBrandingPage = () => {
  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "var(--bg-app)" }}>
      <AdminHeader />
      <AdminSidebar />
      <div
        className="dashboard-content"
        style={{
          marginLeft: "280px",
          marginTop: "60px",
          flex: 1,
          minWidth: 0,
        }}
      >
        <BrandingManager />
      </div>
    </div>
  );
};

export default AdminBrandingPage;
