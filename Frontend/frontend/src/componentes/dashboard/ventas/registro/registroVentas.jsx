import React, { useEffect, useState, useRef } from "react";
import axios from "axios";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { getApiBaseUrl } from "../../../../config";
import { useLanguage } from "../../../../LanguageContext";
import { useFeedback } from "../../../../context/feedbackStore";
import {
  fetchProductos,
  fetchPaquetesActivos,
  invalidateVentas,
} from "../../../../cache";
import "../styles/ventas.css";
import "../styles/ticket_venta.css";
import { quitarAcentos } from "../gestion/ventasConstants";
import PosCatalogGrid from "./PosCatalogGrid";
import PosTicketCart from "./PosTicketCart";
import PosPrintableTicket from "./PosPrintableTicket";

const formatearFechaLaravel = (fechaObj) => {
  const pad = (n) => String(n).padStart(2, "0");
  return `${fechaObj.getFullYear()}-${pad(fechaObj.getMonth() + 1)}-${pad(fechaObj.getDate())} ${pad(fechaObj.getHours())}:${pad(fechaObj.getMinutes())}:${pad(fechaObj.getSeconds())}`;
};

/**
 * Terminal de punto de venta (POS) para buscar productos/paquetes, armar el carrito y cobrar ventas.
 */
const RegistroVentas = () => {
  const { dict, t } = useLanguage();
  const { notify, confirm } = useFeedback();
  const r = dict.ventas.registro;
  const cm = dict.common;

  const [inventario, setInventario] = useState([]);
  const [paquetes, setPaquetes] = useState([]);
  const [carrito, setCarrito] = useState([]);
  const [carritoPaquetes, setCarritoPaquetes] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [timeOfStart, setTimeOfStart] = useState(null);
  const [cajeroInfo, setCajeroInfo] = useState({ name: cm.unknown, id: "0", role: cm.roles.cajero });
  const [loading, setLoading] = useState(false);
  const [tipoVenta, setTipoVenta] = useState("efectivo");
  const [ticketToPrint, setTicketToPrint] = useState(null);

  const ticketRef = useRef(null);

  const cargarInventario = async ({ force = false } = {}) => {
    try {
      const lista = await fetchProductos({ force });
      setInventario(lista);
    } catch (error) {
      console.error("Error al cargar inventario:", error);
    }
  };

  const cargarPaquetes = async ({ force = false } = {}) => {
    try {
      const lista = await fetchPaquetesActivos({ force });
      setPaquetes(lista);
    } catch (error) {
      console.error("Error al cargar paquetes:", error);
    }
  };

  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (userData) {
      const user = JSON.parse(userData);
      setCajeroInfo({ name: user.name, id: user.id, role: user.role || user.rol || "Cajero" });
    }
    cargarInventario();
    cargarPaquetes();
  }, []);

  const isCartEmpty = carrito.length === 0 && carritoPaquetes.length === 0;
  const ensureStart = () => {
    if (isCartEmpty) setTimeOfStart(formatearFechaLaravel(new Date()));
  };

  const agregarAlCarrito = (producto) => {
    if (producto.cantidad <= 0) {
      notify(t("ventas.registro.outOfStockAlert", { name: producto.nombre }), "warning");
      return;
    }
    ensureStart();
    setCarrito((prev) => {
      const existe = prev.find((i) => i.id === producto.id);
      if (existe) {
        if (existe.cantidad >= producto.cantidad) {
          notify(t("ventas.registro.onlyAvailableAlert", { count: producto.cantidad }), "warning");
          return prev;
        }
        return prev.map((i) => (i.id === producto.id ? { ...i, cantidad: i.cantidad + 1 } : i));
      }
      return [...prev, { ...producto, cantidad: 1 }];
    });
  };

  const agregarPaqueteAlCarrito = async (paquete) => {
    try {
      const res = await axios.get(`${getApiBaseUrl()}/paquetes/${paquete.id}/disponibilidad`);
      if (!res.data.disponible) {
        const faltantes = res.data.items
          .filter((i) => !i.stock_suficiente)
          .map((i) => t("ventas.registro.packageInsufficientItem", { name: i.nombre, req: i.requerida, avail: i.disponible }))
          .join("\n");
        notify(t("ventas.registro.packageInsufficientTitle", { details: faltantes }), "warning");
        return;
      }
    } catch {
      // Continuar si el endpoint no responde
    }

    ensureStart();
    setCarritoPaquetes((prev) => {
      const existe = prev.find((i) => i.id === paquete.id);
      if (existe) return prev.map((i) => (i.id === paquete.id ? { ...i, cantidad: i.cantidad + 1 } : i));
      return [...prev, { ...paquete, cantidad: 1 }];
    });
  };

  const modificarCantidad = (id, delta) => {
    setCarrito((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const orig = inventario.find((p) => p.id === id);
        const nueva = item.cantidad + delta;
        if (orig && nueva > orig.cantidad) {
          notify(r.maxStockAlert, "warning");
          return item;
        }
        return { ...item, cantidad: nueva > 0 ? nueva : 1 };
      })
    );
  };

  const modificarCantidadPaquete = (id, delta) => {
    setCarritoPaquetes((prev) =>
      prev.map((item) => (item.id === id ? { ...item, cantidad: Math.max(1, item.cantidad + delta) } : item))
    );
  };

  const resetCartState = () => {
    setCarrito([]);
    setCarritoPaquetes([]);
    setTimeOfStart(null);
    setBusqueda("");
  };

  let productosMostrados = [];
  if (!busqueda) {
    productosMostrados = inventario.filter((p) => p.cantidad > 0);
  } else {
    const tokens = quitarAcentos(busqueda).trim().split(/\s+/).filter(Boolean);
    productosMostrados = inventario
      .filter((p) => {
        const texto = quitarAcentos(`${p.nombre} ${p.codigo_barra ?? ""} ${p.categoria ?? ""} ${p.marca ?? ""}`);
        return tokens.every((tk) => texto.split(" ").some((w) => w.includes(tk)));
      })
      .sort((a, b) => quitarAcentos(a.nombre).localeCompare(quitarAcentos(b.nombre)));
  }

  const paquetesMostrados = paquetes.filter((p) => {
    if (!busqueda) return true;
    const query = busqueda.trim();
    const queryAcentos = quitarAcentos(query);
    if (quitarAcentos(p.nombre).includes(queryAcentos)) return true;
    return (p.productos || []).some((item) => {
      const det = inventario.find((inv) => inv.id == item.id);
      return det && (String(det.codigo_barra).trim() === query || quitarAcentos(det.nombre).includes(queryAcentos));
    });
  });

  const manejarSubmitCodigo = (e) => {
    e.preventDefault();
    const query = busqueda.trim();
    if (!query) return;
    let encontrado = inventario.find((p) => String(p.codigo_barra).trim() === query);
    if (!encontrado) {
      const q = quitarAcentos(query);
      encontrado = inventario.find((p) => quitarAcentos(p.nombre) === q);
    }
    if (!encontrado && productosMostrados.length === 1) encontrado = productosMostrados[0];
    if (encontrado) {
      agregarAlCarrito(encontrado);
      setBusqueda("");
    } else if (productosMostrados.length > 1) {
      notify(r.multipleMatchesAlert, "info");
    } else {
      notify(r.notFoundAlert, "warning");
    }
  };

  const calcularTotal = () =>
    carrito.reduce((s, i) => s + i.precio_venta * i.cantidad, 0) +
    carritoPaquetes.reduce((s, i) => s + parseFloat(i.precio) * i.cantidad, 0);

  useEffect(() => {
    if (ticketToPrint && ticketRef.current) {
      setTimeout(async () => {
        try {
          const canvas = await html2canvas(ticketRef.current, { scale: 2, useCORS: true, backgroundColor: "#FFFFFF" });
          const pdf = new jsPDF("p", "mm", [80, 270]);
          const pdfWidth = pdf.internal.pageSize.getWidth();
          const imgProps = pdf.getImageProperties(canvas.toDataURL("image/png"));
          pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, pdfWidth, (imgProps.height * pdfWidth) / imgProps.width);
          pdf.save(`Ticket_${ticketToPrint.folio}.pdf`);
          notify(r.paidAlert, "success");
          resetCartState();
          setTicketToPrint(null);
          cargarInventario({ force: true });
          cargarPaquetes({ force: true });
        } catch (err) {
          console.error("Error generando PDF:", err);
          notify(r.pdfErrorAlert, "error");
        } finally {
          setLoading(false);
        }
      }, 500);
    }
  }, [ticketToPrint]); // eslint-disable-line react-hooks/exhaustive-deps

  const procesarVenta = async (estadoVenta) => {
    if (isCartEmpty) {
      notify(r.emptyCartAlert, "warning");
      return;
    }
    const token = localStorage.getItem("token");
    if (!token) {
      notify(r.noSessionAlert, "error");
      return;
    }

    setLoading(true);
    const payload = {
      timeOfStart,
      timeOfFinish: estadoVenta === "pagada" ? formatearFechaLaravel(new Date()) : null,
      statusVenta: estadoVenta,
      tipoVenta,
      Productos: carrito.map((i) => ({ id: i.id, cantidad: i.cantidad, precio: i.precio_venta })),
      Paquetes: carritoPaquetes.map((i) => ({ id: i.id, cantidad: i.cantidad, precio: parseFloat(i.precio) })),
    };

    try {
      const res = await axios.post(`${getApiBaseUrl()}/ventas`, payload, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json" },
      });
      invalidateVentas();
      if (estadoVenta === "pagada") {
        const total = calcularTotal();
        setTicketToPrint({
          items: [...carrito],
          itemsPaquetes: [...carritoPaquetes],
          folio: res.data.folio,
          fecha: res.data.venta?.created_at || formatearFechaLaravel(new Date()),
          cajeroName: cajeroInfo.name,
          tipoVenta,
          totalConIva: total,
          subtotal: total / 1.16,
          iva: total - total / 1.16,
        });
      } else {
        notify(r.pausedAlert, "info");
        resetCartState();
        cargarInventario({ force: true });
        cargarPaquetes({ force: true });
        setLoading(false);
      }
    } catch (error) {
      console.error("Error al procesar la venta:", error);
      notify(r.processErrorPrefix + (error.response?.data?.error || cm.connectionError), "error");
      setLoading(false);
    }
  };

  return (
    <div className="pos-dashboard-container">
      <div className="pos-wrapper">
        <PosPrintableTicket ticketRef={ticketRef} ticketToPrint={ticketToPrint} />
        <PosCatalogGrid
          busqueda={busqueda}
          onBusquedaChange={setBusqueda}
          onSubmitCodigo={manejarSubmitCodigo}
          paquetesMostrados={paquetesMostrados}
          productosMostrados={productosMostrados}
          onAgregarPaquete={agregarPaqueteAlCarrito}
          onAgregarProducto={agregarAlCarrito}
        />
        <PosTicketCart
          cajeroName={cajeroInfo.name}
          tipoVenta={tipoVenta}
          onSelectTipoVenta={setTipoVenta}
          carrito={carrito}
          carritoPaquetes={carritoPaquetes}
          isCartEmpty={isCartEmpty}
          loading={loading}
          total={calcularTotal()}
          onModificarCantidad={modificarCantidad}
          onQuitarProducto={(id) => {
            setCarrito((prev) => {
              const nuevo = prev.filter((i) => i.id !== id);
              if (nuevo.length === 0 && carritoPaquetes.length === 0) setTimeOfStart(null);
              return nuevo;
            });
          }}
          onModificarCantidadPaquete={modificarCantidadPaquete}
          onQuitarPaquete={(id) => {
            setCarritoPaquetes((prev) => {
              const nuevo = prev.filter((i) => i.id !== id);
              if (nuevo.length === 0 && carrito.length === 0) setTimeOfStart(null);
              return nuevo;
            });
          }}
          onCancelarLocal={async () => {
            const confirmed = await confirm({ message: r.cancelConfirm, destructive: true });
            if (confirmed) resetCartState();
          }}
          onProcesarVenta={procesarVenta}
        />
      </div>
    </div>
  );
};

export default RegistroVentas;
