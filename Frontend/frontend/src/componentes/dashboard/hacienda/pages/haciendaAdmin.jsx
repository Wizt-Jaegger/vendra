import React from "react";
import DashboardLayout from "../../layout/DashboardLayout";
import Hacienda from "../components/hacienda";

/**
 * Página del módulo fiscal SAT y cálculo mensual de ISR e IVA.
 */
const HaciendaAdmin = () => (
  <DashboardLayout>
    <Hacienda />
  </DashboardLayout>
);

export default HaciendaAdmin;
