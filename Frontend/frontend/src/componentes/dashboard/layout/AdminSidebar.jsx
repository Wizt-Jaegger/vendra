import React, { useState, useEffect } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useLanguage } from "../../../LanguageContext";
import {
    Album,
    ShoppingCart,
    ScanBarcode,
    HandCoins,
    DatabaseBackup,
    ChartNoAxesCombined,
    Truck,
    ChartBar,
    Laptop,
    Plus,
    List,
    UserCircleIcon,
    ChevronDown,
    Boxes,
    Palette,
} from "lucide-react";
import { APP_IDENTITY } from "../../../config/appIdentity";
import { getUserIconUrl, handleImageFallback } from "../../../utils/assets";
import "./sidebar.css";
import SidebarProfileModal from "./SidebarProfileModal";

const PRODUCTOS_ROUTES = [
    "/registro-productos",
    "/gestion-productos",
    "/gestion-paquetes",
    "/gestion-inventario",
];

const VENTAS_ROUTES = [
    "/registro-ventas",
    "/gestion-ventas",
    "/consulta-ventas",
];

/**
 * Lee y parsea de forma segura el usuario autenticado almacenado en localStorage.
 *
 * @param {object} fallback - Objeto de respaldo si no existe sesión válida.
 * @returns {object}
 */
const readStoredUser = (fallback) => {
    try {
        const userData = localStorage.getItem("user");
        return userData ? JSON.parse(userData) : fallback;
    } catch {
        return fallback;
    }
};

/**
 * Calcula la clase CSS de un enlace lateral resaltando la ruta activa.
 *
 * @param {{ isActive: boolean }} params
 * @returns {string}
 */
const getNavItemClass = ({ isActive }) =>
    `lila-sidebar-menu-item${isActive ? " active" : ""}`;

/**
 * Barra lateral de navegación SPA del panel administrativo con acceso filtrado por rol.
 *
 * @returns {JSX.Element}
 */
const AdminSidebar = () => {
    const { dict } = useLanguage();
    const location = useLocation();
    const s = dict.layout.sidebar;
    const fallbackUser = { name: dict.common.unknown, rol: dict.common.roles.none };

    const [user, setUser] = useState(() => readStoredUser(fallbackUser));
    const [showEditProfileModal, setShowEditProfileModal] = useState(false);
    const [showProductosDropdown, setShowProductosDropdown] = useState(() =>
        PRODUCTOS_ROUTES.includes(location.pathname)
    );
    const [showVentasDropdown, setShowVentasDropdown] = useState(() =>
        VENTAS_ROUTES.includes(location.pathname)
    );

    useEffect(() => {
        if (PRODUCTOS_ROUTES.includes(location.pathname)) {
            setShowProductosDropdown(true);
        }
        if (VENTAS_ROUTES.includes(location.pathname)) {
            setShowVentasDropdown(true);
        }
    }, [location.pathname]);

    useEffect(() => {
        const syncUser = (event) => {
            if (event?.detail) {
                setUser(event.detail);
                return;
            }
            setUser(readStoredUser(fallbackUser));
        };

        window.addEventListener(APP_IDENTITY.userUpdatedEvent, syncUser);
        window.addEventListener("storage", syncUser);
        return () => {
            window.removeEventListener(APP_IDENTITY.userUpdatedEvent, syncUser);
            window.removeEventListener("storage", syncUser);
        };
    }, [dict.common.unknown, dict.common.roles.none]); // eslint-disable-line react-hooks/exhaustive-deps

    return (
        <>
            <div className="lila-sidebar-container">
                <div className="lila-sidebar-nav">
                    <li className="lila-sidebar-profile">
                        <div className="lila-sidebar-profile-desc">
                            <div className="lila-sidebar-profile-pic">
                                <div className="lila-sidebar-count-indicator">
                                    <img
                                        src={getUserIconUrl(user.imagen)}
                                        alt="profile"
                                        className="lila-sidebar-profile-image"
                                        onClick={() => setShowEditProfileModal(true)}
                                        onError={(e) =>
                                            handleImageFallback(e, getUserIconUrl("user-icon-1.png"))
                                        }
                                    />
                                    <span className="lila-sidebar-count"></span>
                                </div>
                            </div>

                            <div className="lila-sidebar-profile-name">
                                <h5 className="lila-sidebar-profile-title">{user.name}</h5>
                                <span className="lila-sidebar-profile-status">
                                    {dict.common.roles[user.rol] || user.rol}
                                </span>
                            </div>
                        </div>
                    </li>

                    <li className="lila-sidebar-nav-category">
                        <span>{s.sectionTitle}</span>
                    </li>

                    {user.rol === "superAdmin" && (
                        <li className="lila-sidebar-menu-item-wrapper">
                            <NavLink to="/gestion-usuarios" className={getNavItemClass}>
                                <div className="lila-sidebar-menu-icon"><UserCircleIcon size={20} /></div>
                                <span className="lila-sidebar-menu-title">{s.users}</span>
                            </NavLink>
                        </li>
                    )}

                    {user.rol === "cajero" && (
                        <li>
                            <div
                                className="lila-sidebar-menu-item"
                                onClick={() => setShowVentasDropdown(!showVentasDropdown)}
                            >
                                <div className="lila-sidebar-menu-icon"><ScanBarcode size={20} /></div>
                                <span className="lila-sidebar-menu-title">{s.sales}</span>
                                <div className={`lila-sidebar-caret ${showVentasDropdown ? "open" : ""}`}>
                                    <ChevronDown size={18} />
                                </div>
                            </div>
                            <div className={`lila-sidebar-submenu ${showVentasDropdown ? "open" : ""}`}>
                                <div className="lila-sidebar-submenu-item">
                                    <NavLink to="/registro-ventas" className={getNavItemClass}>
                                        <div className="lila-sidebar-menu-icon"><ShoppingCart size={18} /></div>
                                        <span className="lila-sidebar-menu-title">{s.registerSale}</span>
                                    </NavLink>
                                </div>
                                <div className="lila-sidebar-submenu-item">
                                    <NavLink to="/consulta-ventas" className={getNavItemClass}>
                                        <div className="lila-sidebar-menu-icon"><Album size={18} /></div>
                                        <span className="lila-sidebar-menu-title">{s.mySales}</span>
                                    </NavLink>
                                </div>
                            </div>
                        </li>
                    )}

                    <li className="lila-sidebar-menu-item-wrapper">
                        <NavLink to="/reportes" className={getNavItemClass}>
                            <div className="lila-sidebar-menu-icon"><ChartNoAxesCombined size={20} /></div>
                            <span className="lila-sidebar-menu-title">{s.analytics}</span>
                        </NavLink>
                    </li>

                    {["admin", "superAdmin"].includes(user.rol) && (
                        <li className="lila-sidebar-menu-item-wrapper">
                            <NavLink to="/dashboard" className={getNavItemClass}>
                                <div className="lila-sidebar-menu-icon"><ChartBar size={20} /></div>
                                <span className="lila-sidebar-menu-title">{s.orders}</span>
                            </NavLink>
                        </li>
                    )}

                    {["admin", "superAdmin"].includes(user.rol) && (
                        <li>
                            <div
                                className="lila-sidebar-menu-item"
                                onClick={() => setShowProductosDropdown(!showProductosDropdown)}
                            >
                                <div className="lila-sidebar-menu-icon"><Laptop size={20} /></div>
                                <span className="lila-sidebar-menu-title">{s.products}</span>
                                <div className={`lila-sidebar-caret ${showProductosDropdown ? "open" : ""}`}>
                                    <ChevronDown size={18} />
                                </div>
                            </div>
                            <div className={`lila-sidebar-submenu ${showProductosDropdown ? "open" : ""}`}>
                                <div className="lila-sidebar-submenu-item">
                                    <NavLink to="/registro-productos" className={getNavItemClass}>
                                        <div className="lila-sidebar-menu-icon"><Plus size={18} /></div>
                                        <span className="lila-sidebar-menu-title">{s.addProduct}</span>
                                    </NavLink>
                                </div>

                                <div className="lila-sidebar-submenu-item">
                                    <NavLink to="/gestion-productos" className={getNavItemClass}>
                                        <div className="lila-sidebar-menu-icon"><List size={18} /></div>
                                        <span className="lila-sidebar-menu-title">{s.showProducts}</span>
                                    </NavLink>
                                </div>

                                <div className="lila-sidebar-submenu-item">
                                    <NavLink to="/gestion-paquetes" className={getNavItemClass}>
                                        <div className="lila-sidebar-menu-icon"><List size={18} /></div>
                                        <span className="lila-sidebar-menu-title">{s.managePackages}</span>
                                    </NavLink>
                                </div>

                                <div className="lila-sidebar-submenu-item">
                                    <NavLink to="/gestion-inventario" className={getNavItemClass}>
                                        <div className="lila-sidebar-menu-icon"><Boxes size={18} /></div>
                                        <span className="lila-sidebar-menu-title">{s.manageInventory}</span>
                                    </NavLink>
                                </div>
                            </div>
                        </li>
                    )}

                    {["admin", "superAdmin"].includes(user.rol) && (
                        <li>
                            <div
                                className="lila-sidebar-menu-item"
                                onClick={() => setShowVentasDropdown(!showVentasDropdown)}
                            >
                                <div className="lila-sidebar-menu-icon"><ScanBarcode size={20} /></div>
                                <span className="lila-sidebar-menu-title">{s.sales}</span>
                                <div className={`lila-sidebar-caret ${showVentasDropdown ? "open" : ""}`}>
                                    <ChevronDown size={18} />
                                </div>
                            </div>
                            <div className={`lila-sidebar-submenu ${showVentasDropdown ? "open" : ""}`}>
                                <div className="lila-sidebar-submenu-item">
                                    <NavLink to="/registro-ventas" className={getNavItemClass}>
                                        <div className="lila-sidebar-menu-icon"><ShoppingCart size={18} /></div>
                                        <span className="lila-sidebar-menu-title">{s.registerSale}</span>
                                    </NavLink>
                                </div>
                                <div className="lila-sidebar-submenu-item">
                                    <NavLink to="/gestion-ventas" className={getNavItemClass}>
                                        <div className="lila-sidebar-menu-icon"><List size={18} /></div>
                                        <span className="lila-sidebar-menu-title">{s.manageSales}</span>
                                    </NavLink>
                                </div>
                                <div className="lila-sidebar-submenu-item">
                                    <NavLink to="/consulta-ventas" className={getNavItemClass}>
                                        <div className="lila-sidebar-menu-icon"><Album size={18} /></div>
                                        <span className="lila-sidebar-menu-title">{s.mySales}</span>
                                    </NavLink>
                                </div>
                            </div>
                        </li>
                    )}

                    {["admin", "superAdmin"].includes(user.rol) && (
                        <li className="lila-sidebar-menu-item-wrapper">
                            <NavLink to="/proveedores" className={getNavItemClass}>
                                <div className="lila-sidebar-menu-icon"><Truck size={20} /></div>
                                <span className="lila-sidebar-menu-title">{s.suppliers}</span>
                            </NavLink>
                        </li>
                    )}

                    {["superAdmin"].includes(user.rol) && (
                        <li className="lila-sidebar-menu-item-wrapper">
                            <NavLink to="/hacienda" className={getNavItemClass}>
                                <div className="lila-sidebar-menu-icon"><HandCoins size={20} /></div>
                                <span className="lila-sidebar-menu-title">{s.taxes}</span>
                            </NavLink>
                        </li>
                    )}

                    {["superAdmin"].includes(user.rol) && (
                        <li className="lila-sidebar-menu-item-wrapper">
                            <NavLink to="/respaldos" className={getNavItemClass}>
                                <div className="lila-sidebar-menu-icon"><DatabaseBackup size={20} /></div>
                                <span className="lila-sidebar-menu-title">{s.backups}</span>
                            </NavLink>
                        </li>
                    )}

                    {["superAdmin"].includes(user.rol) && (
                        <li className="lila-sidebar-menu-item-wrapper">
                            <NavLink to="/configuracion-marca" className={getNavItemClass}>
                                <div className="lila-sidebar-menu-icon"><Palette size={20} /></div>
                                <span className="lila-sidebar-menu-title">{s.branding}</span>
                            </NavLink>
                        </li>
                    )}
                </div>
            </div>

            <SidebarProfileModal
                visible={showEditProfileModal}
                user={user}
                initialIcon={user.imagen || ""}
                onClose={() => setShowEditProfileModal(false)}
                onUserUpdated={setUser}
            />
        </>
    );
};

export default AdminSidebar;
