import React from 'react';
import { ArrowUpIcon, ArrowDownIcon } from 'lucide-react';

const styles = {
  mainPanel: {
    marginLeft: '280px', 
    marginTop: '80px',
    padding: '20px',
    minHeight: 'calc(100vh - 80px)',
    backgroundColor: 'rgba(0,0,0,0)',
  },
  contentWrapper: {
    maxWidth: '1200px',
    margin: '0 auto',
  },
  card: {
    background: 'white',
    borderRadius: '8px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
    marginBottom: '20px',
  },
  cardHeader: {
    padding: '20px',
    borderBottom: '1px solid #eee',
  },
  cardTitle: {
    fontSize: '24px',
    fontWeight: 'bold',
    color: '#333',
    margin: 0,
  },
  cardContent: {
    padding: '20px',
  },
  metricContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  metricValue: {
    fontSize: '32px',
    fontWeight: 'bold',
    color: '#333',
    margin: 0,
  },
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '4px 8px',
    borderRadius: '12px',
    fontSize: '14px',
    marginLeft: '8px',
  },
  badgePositive: {
    backgroundColor: '#dff0d8',
    color: '#3c763d',
  },
  badgeNegative: {
    backgroundColor: '#f2dede',
    color: '#a94442',
  },
  progress: {
    height: '4px',
    backgroundColor: '#eee',
    borderRadius: '2px',
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#4CAF50',
    transition: 'width 0.3s ease',
  },
  transactionRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '15px',
    backgroundColor: '#f8f9fa',
    borderRadius: '8px',
    marginTop: '15px',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
  },
  tableHead: {
    backgroundColor: '#f8f9fa',
    borderTop: '1px solid #ddd',
    borderBottom: '1px solid #ddd',
  },
  tableCell: {
    padding: '12px',
    textAlign: 'left',
    borderBottom: '1px solid #eee',
  },
  checkboxLabel: {
    cursor: 'pointer',
  },
};

// Card component for metrics display
const MetricCard = ({ value, label, percentage, isPositive }) => (
  <div style={styles.card}>
    <div style={styles.cardContent}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <h2 style={styles.metricValue}>{value}</h2>
          <div
            style={{
              ...styles.badge,
              ...(isPositive ? styles.badgePositive : styles.badgeNegative),
            }}
          >
            {isPositive ? (
              <ArrowUpIcon color={isPositive ? '#3c763d' : '#a94442'} size={16} />
            ) : (
              <ArrowDownIcon color={isPositive ? '#3c763d' : '#a94442'} size={16} />
            )}
            {percentage}%
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          {isPositive ? (
            <ArrowUpIcon color="#3c763d" size={24} />
          ) : (
            <ArrowDownIcon color="#a94442" size={24} />
          )}
        </div>
      </div>
      <h6 style={{ color: '#666', marginTop: '10px' }}>{label}</h6>
    </div>
  </div>
);

// Transaction history component
const TransactionHistory = () => (
  <div style={styles.card}>
    <div style={styles.cardHeader}>
      <h3 style={styles.cardTitle}>Historial de Transacciones</h3>
    </div>
    <div style={styles.cardContent}>
      {/* Aquí iría tu gráfico de transacciones */}
      <div style={styles.transactionRow}>
        <div>
          <h6 style={{ margin: '0 0 5px 0' }}>Transferencia a PayPal</h6>
          <p style={{ color: '#666', margin: 0 }}>07 Ene 2019, 09:12 AM</p>
        </div>
        <div>
          <h6 style={{ margin: 0, fontWeight: 'bold' }}>$236</h6>
        </div>
      </div>
    </div>
  </div>
);

// Order status table component
const OrderStatusTable = () => (
  <div style={styles.card}>
    <div style={styles.cardHeader}>
      <h3 style={styles.cardTitle}>Estado de Pedidos</h3>
    </div>
    <div style={styles.cardContent}>
      <table style={styles.table}>
        <thead style={styles.tableHead}>
          <tr>
            <th style={styles.tableCell}>
              <label style={styles.checkboxLabel}>
                <input type="checkbox" style={{ marginRight: '8px' }} />
              </label>
            </th>
            <th style={styles.tableCell}>Nombre del Cliente</th>
            <th style={styles.tableCell}>N° de Pedido</th>
            <th style={styles.tableCell}>Costo del Producto</th>
            <th style={styles.tableCell}>Proyecto</th>
            <th style={styles.tableCell}>Modo de Pago</th>
            <th style={styles.tableCell}>Fecha de Inicio</th>
            <th style={styles.tableCell}>Estado de Pago</th>
          </tr>
        </thead>
        <tbody>
          {/* Filas de la tabla aquí */}
        </tbody>
      </table>
    </div>
  </div>
);

// Main AdminBody component
const AdminBody = () => {
  return (
    <main style={styles.mainPanel}>
      <div style={styles.contentWrapper}>
        {/* Sección de Métricas */}
        <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 300px' }}>
            <MetricCard
              value="$12.34"
              label="Crecimiento Potencial"
              percentage={3.5}
              isPositive={true}
            />
          </div>
          {/* Otros componentes MetricCard */}
        </div>
        {/* Sección de Historial de Transacciones */}
        <div style={{ marginTop: '20px' }}>
          <div style={{ flex: '1 1 400px' }}>
            <TransactionHistory />
          </div>
          {/* Otros componentes */}
        </div>
        {/* Sección de Estado de Pedidos */}
        <div style={{ marginTop: '20px' }}>
          <div style={{ width: '100%' }}>
            <OrderStatusTable />
          </div>
        </div>
      </div>
    </main>
  );
};

export default AdminBody;