import { useState, useEffect, useRef, useCallback } from 'react';
import html2canvas from 'html2canvas';
import './AdminDashboard.css';

const API_URL = import.meta.env.VITE_API_URL || '';
const EXPENSE_CATEGORIES = [
  'Transport',
  'Utilities',
  'Marketing',
  'Rent',
  'Equipment & maintenance',
  'Fees & charges',
  'Other'
];

const adminAuthorization = () => ({
  Authorization: `Bearer ${localStorage.getItem('pomona_admin_token') || ''}`
});

const getLocalDate = () => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
};

const getExpenseFormDate = (month) => {
  const today = getLocalDate();
  return today.startsWith(month) ? today : `${month}-01`;
};

function AdminDashboard() {
  const [isAuthenticated, setIsAuthenticated] = useState(
    () => Boolean(localStorage.getItem('pomona_admin_token'))
  );
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState('');

  const [orders, setOrders] = useState([]);
  const [subscribers, setSubscribers] = useState([]);
  const [storeSettings, setStoreSettings] = useState({ maxOrdersPerRound: 50, products: [] });
  const [adminSchedule, setAdminSchedule] = useState([]);
  const [productionRounds, setProductionRounds] = useState([]);
  const [productionCosts, setProductionCosts] = useState({});
  const [productionError, setProductionError] = useState('');
  const [expenses, setExpenses] = useState([]);
  const [reportMonth, setReportMonth] = useState(() => getLocalDate().slice(0, 7));
  const [expenseForm, setExpenseForm] = useState(() => ({
    expenseDate: getExpenseFormDate(getLocalDate().slice(0, 7)),
    category: EXPENSE_CATEGORIES[0],
    description: '',
    amount: ''
  }));
  const [editingExpenseId, setEditingExpenseId] = useState(null);
  const [expenseError, setExpenseError] = useState('');
  const [expenseNotice, setExpenseNotice] = useState('');
  const [loadingExpenses, setLoadingExpenses] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingProductId, setSavingProductId] = useState(null);
  const [savingExpense, setSavingExpense] = useState(false);
  const [activeTab, setActiveTab] = useState('orders');
  const [loading, setLoading] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [deliveryFeeInput, setDeliveryFeeInput] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const finalTicketRef = useRef(null);

  // ------------------------------------
  // ADMIN LOGIN
  // ------------------------------------

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');

    try {
      const res = await fetch(`${API_URL}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode })
      });

      const data = await res.json();

      if (res.ok && data.success && data.token) {
        setIsAuthenticated(true);
        localStorage.setItem('pomona_admin_token', data.token);
      } else {
        setAuthError(data.message || 'Incorrect passcode. Access denied.');
      }
    } catch (err) {
      console.error('Login error:', err);
      setAuthError('Server error. Make sure backend is running.');
    }
  };

  // ------------------------------------
  // CHECK SAVED LOGIN
  // ------------------------------------

  // ------------------------------------
  // FETCH ORDERS
  // ------------------------------------

  const fetchOrders = useCallback(async () => {
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/admin/orders`, {
        headers: adminAuthorization()
      });
      const data = await res.json();

      if (data.success) {
        setOrders(data.orders);
      }
    } catch (err) {
      console.error('Failed to fetch orders:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // ------------------------------------
  // DELETE ORDER
  // ------------------------------------

  const handleDeleteOrder = async (orderId) => {
    const confirmed = window.confirm(
      'Are you sure you want to permanently delete this order? This action cannot be undone.'
    );

    if (!confirmed) return;

    setDeletingId(orderId);

    try {
      const res = await fetch(`${API_URL}/api/admin/orders/${orderId}`, {
        method: 'DELETE',
        headers: adminAuthorization()
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to delete order.');
      }

      setOrders(currentOrders =>
        currentOrders.filter(order => order._id !== orderId)
      );

      if (selectedOrder?._id === orderId) {
        setSelectedOrder(null);
      }

      alert('Order deleted successfully.');

    } catch (err) {
      console.error('Error deleting order:', err);
      alert(err.message || 'Could not delete the order. Please try again.');
    } finally {
      setDeletingId(null);
    }
  };

  // ------------------------------------
  // FETCH SUBSCRIBERS
  // ------------------------------------

  const fetchSubscribers = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/admin/subscribers`, {
        headers: adminAuthorization()
      });
      const data = await res.json();

      if (data.success) {
        setSubscribers(data.subscribers);
      }
    } catch (err) {
      console.error('Failed to fetch subscribers:', err);
    }
  }, []);

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/admin/settings`, {
        headers: adminAuthorization()
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to load settings.');
      setStoreSettings({ maxOrdersPerRound: data.maxOrdersPerRound, products: data.products });
    } catch (err) {
      console.error('Failed to fetch store settings:', err);
    }
  }, []);

  const fetchAdminSchedule = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/admin/schedule`, {
        headers: adminAuthorization()
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to load delivery capacity.');
      setAdminSchedule(data.slots);
    } catch (err) {
      console.error('Failed to fetch delivery capacity:', err);
    }
  }, []);

  const fetchProductionRounds = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/admin/production-rounds`, {
        headers: adminAuthorization()
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to load production records.');
      setProductionRounds(data.rounds);
      setProductionCosts(Object.fromEntries(
        data.rounds.map(round => [round.deliveryDate, String(round.productionCost)])
      ));
      setProductionError('');
    } catch (err) {
      console.error('Failed to fetch production records:', err);
      setProductionRounds([]);
      setProductionCosts({});
      setProductionError(err.message || 'Could not load production records.');
    }
  }, []);

  const fetchExpenses = useCallback(async (month = reportMonth) => {
    setLoadingExpenses(true);
    setExpenseError('');
    try {
      const res = await fetch(`${API_URL}/api/admin/expenses?month=${month}`, {
        headers: adminAuthorization()
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to load expense records.');
      setExpenses(data.expenses);
      setExpenseError('');
    } catch (err) {
      console.error('Failed to fetch expense records:', err);
      setExpenses([]);
      setExpenseError(err.message || 'Could not load expense records.');
    } finally {
      setLoadingExpenses(false);
    }
  }, [reportMonth]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const timeoutId = window.setTimeout(() => {
      fetchOrders();
      fetchSubscribers();
      fetchSettings();
      fetchAdminSchedule();
      fetchProductionRounds();
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [isAuthenticated, fetchOrders, fetchSubscribers, fetchSettings, fetchAdminSchedule, fetchProductionRounds]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const timeoutId = window.setTimeout(fetchExpenses, 0);
    return () => window.clearTimeout(timeoutId);
  }, [isAuthenticated, fetchExpenses]);

  const saveStoreSettings = async () => {
    setSavingSettings(true);
    try {
      const res = await fetch(`${API_URL}/api/admin/settings`, {
        method: 'PATCH',
        headers: { ...adminAuthorization(), 'Content-Type': 'application/json' },
        body: JSON.stringify(storeSettings)
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to save settings.');
      setStoreSettings({ maxOrdersPerRound: data.maxOrdersPerRound, products: data.products });
      alert('Store settings saved.');
    } catch (err) {
      console.error('Failed to save store settings:', err);
      alert(err.message || 'Could not save store settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const saveProductAvailability = async (productId, available) => {
    setSavingProductId(productId);
    try {
      const res = await fetch(`${API_URL}/api/admin/products/${encodeURIComponent(productId)}/availability`, {
        method: 'PATCH',
        headers: { ...adminAuthorization(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ available })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to update product availability.');
      setStoreSettings(current => ({
        ...current,
        products: current.products.map(product => product.id === productId ? data.product : product)
      }));
    } catch (err) {
      console.error('Failed to update product availability:', err);
      alert(err.message || 'Could not update product availability.');
    } finally {
      setSavingProductId(null);
    }
  };

  const resetExpenseForm = (month = reportMonth) => {
    setExpenseForm({
      expenseDate: getExpenseFormDate(month),
      category: EXPENSE_CATEGORIES[0],
      description: '',
      amount: ''
    });
    setEditingExpenseId(null);
  };

  const saveExpense = async (event) => {
    event.preventDefault();
    setSavingExpense(true);
    setExpenseError('');
    setExpenseNotice('');
    const isEditing = Boolean(editingExpenseId);
    const expenseMonth = expenseForm.expenseDate.slice(0, 7);

    try {
      const res = await fetch(
        `${API_URL}/api/admin/expenses${isEditing ? `/${editingExpenseId}` : ''}`,
        {
          method: isEditing ? 'PATCH' : 'POST',
          headers: { ...adminAuthorization(), 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...expenseForm, amount: Number(expenseForm.amount) })
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to save expense record.');
      setReportMonth(expenseMonth);
      resetExpenseForm(expenseMonth);
      setExpenseNotice(isEditing ? 'Expense updated.' : 'Expense added to the logbook.');
      await fetchExpenses(expenseMonth);
    } catch (err) {
      console.error('Failed to save expense record:', err);
      setExpenseError(err.message || 'Could not save expense record.');
    } finally {
      setSavingExpense(false);
    }
  };

  const editExpense = (expense) => {
    setEditingExpenseId(expense._id);
    setExpenseForm({
      expenseDate: expense.expenseDate,
      category: expense.category,
      description: expense.description,
      amount: String(expense.amount)
    });
    setExpenseError('');
    setExpenseNotice('');
  };

  const deleteExpense = async (expenseId) => {
    if (!window.confirm('Delete this expense record?')) return;
    setExpenseError('');
    setExpenseNotice('');
    try {
      const res = await fetch(`${API_URL}/api/admin/expenses/${expenseId}`, {
        method: 'DELETE',
        headers: adminAuthorization()
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to delete expense record.');
      if (editingExpenseId === expenseId) resetExpenseForm();
      setExpenseNotice('Expense deleted.');
      await fetchExpenses();
    } catch (err) {
      console.error('Failed to delete expense record:', err);
      setExpenseError(err.message || 'Could not delete expense record.');
    }
  };

  const handleReportMonthChange = (month) => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return;
    setReportMonth(month);
    setLoadingExpenses(true);
    setExpenses([]);
    setExpenseError('');
    if (!editingExpenseId) {
      setExpenseForm(current => ({
        ...current,
        expenseDate: current.expenseDate.startsWith(month) ? current.expenseDate : `${month}-01`
      }));
    }
  };

  const saveProductionCost = async (deliveryDate) => {
    try {
      const res = await fetch(`${API_URL}/api/admin/production-rounds/${deliveryDate}/cost`, {
        method: 'PUT',
        headers: { ...adminAuthorization(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ productionCost: Number(productionCosts[deliveryDate]) })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to save production cost.');
      await fetchProductionRounds();
      alert(`Production cost saved for ${deliveryDate}.`);
    } catch (err) {
      console.error('Failed to save production cost:', err);
      alert(err.message || 'Could not save production cost.');
    }
  };

  const formatNaira = (amount) =>
    '₦' + Number(amount).toLocaleString();

  // ------------------------------------
  // FORMAT WHATSAPP NUMBER
  // ------------------------------------

  const getWhatsAppNumber = (phone) => {
    let number = String(phone || '').replace(/\D/g, '');

    if (number.startsWith('0')) {
      number = '234' + number.slice(1);
    }

    return number;
  };

  // ------------------------------------
  // UPDATE DELIVERY FEE
  // ------------------------------------

  const handleUpdateDeliveryFee = async (orderId) => {
    if (!deliveryFeeInput || isNaN(deliveryFeeInput)) {
      alert('Please enter a valid numeric delivery fee.');
      return;
    }

    const order = orders.find(o => o._id === orderId);

    if (!order) {
      alert('Order not found.');
      return;
    }

    setUpdatingId(orderId);

    const subtotal = Number(order.subtotal);
    const deliveryFeeNum = parseInt(deliveryFeeInput, 10);
    const totalAmountNum = subtotal + deliveryFeeNum;

    try {
      const res = await fetch(
        `${API_URL}/api/admin/orders/${orderId}/delivery-quote`,
        {
          method: 'PATCH',
          headers: { ...adminAuthorization(), 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deliveryFee: formatNaira(deliveryFeeNum),
            totalAmount: formatNaira(totalAmountNum)
          })
        }
      );

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to update delivery fee.');
      }

      setOrders(currentOrders =>
        currentOrders.map(o => o._id === orderId ? data.order : o)
      );

      setSelectedOrder(data.order);
      setDeliveryFeeInput('');

      alert('Delivery fee added & order quote updated successfully!');

    } catch (err) {
      console.error('Error updating order:', err);
      alert(err.message || 'Could not update the delivery fee.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleUpdateOrderStatus = async (orderId, status) => {
    setUpdatingStatusId(orderId);
    try {
      const res = await fetch(`${API_URL}/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { ...adminAuthorization(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to update order status.');
      setOrders(currentOrders => currentOrders.map(order => order._id === orderId ? data.order : order));
      if (selectedOrder?._id === orderId) setSelectedOrder(data.order);
    } catch (err) {
      console.error('Failed to update order status:', err);
      alert(err.message || 'Could not update order status.');
    } finally {
      setUpdatingStatusId(null);
    }
  };

  // ------------------------------------
  // SEND WHATSAPP QUOTE
  // ------------------------------------

  const handleSendWhatsAppQuote = async (order) => {
    setSelectedOrder(order);

    setTimeout(async () => {
      if (!finalTicketRef.current) return;

      try {
        const canvas = await html2canvas(finalTicketRef.current, {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff'
        });

        const imageURL = canvas.toDataURL('image/png');
        const downloadLink = document.createElement('a');

        downloadLink.href = imageURL;
        downloadLink.download =
          `Pomona-Final-Invoice-${order.customerName}.png`;

        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);

        const message =
          `Hello, ${order.customerName}! Here is your official Pomona Juice final order ticket and delivery quote. Please find the ticket image attached above!`;

        const encodedMessage = encodeURIComponent(message);
        const cleanPhone = getWhatsAppNumber(order.whatsappNumber);

        window.open(
          `https://wa.me/${cleanPhone}?text=${encodedMessage}`,
          '_blank'
        );

      } catch (err) {
        console.error('Error generating final ticket image:', err);
        alert('Could not generate the final ticket. Please try again.');
      }
    }, 400);
  };

  // ------------------------------------
  // LOGIN SCREEN
  // ------------------------------------

  if (!isAuthenticated) {
    return (
      <div className="admin-login-overlay">
        <div className="admin-login-card">
          <h2>Pomona Admin Portal</h2>
          <p>Enter your secret passcode to access order management.</p>

          <form onSubmit={handleLogin}>
            <input
              type="password"
              placeholder="Enter Admin Passcode"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              required
            />

            {authError && (
              <span className="error-text">{authError}</span>
            )}

            <button type="submit" className="admin-login-btn">
              Access Dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ------------------------------------
  // MAIN DASHBOARD
  // ------------------------------------

  return (
    <div className="admin-dashboard">

      <header className="admin-header">
        <div className="admin-brand">
          <h1>Pomona Admin Dashboard</h1>
          <span>Manage customer orders & newsletter subscribers</span>
        </div>

        <button
          className="logout-btn"
          onClick={() => {
            setIsAuthenticated(false);
            localStorage.removeItem('pomona_admin_token');
          }}
        >
          Lock Dashboard
        </button>
      </header>

      <div className="admin-content">

        {/* ADMIN TABS */}

        <div
          className="admin-tabs"
          style={{
            display: 'flex',
            gap: '12px',
            marginBottom: '24px'
          }}
        >
          <button
            style={{
              padding: '10px 20px',
              borderRadius: '8px',
              cursor: 'pointer',
              background: activeTab === 'orders'
                ? '#7c5cfc'
                : 'var(--bg-card, #ede6ff)',
              color: activeTab === 'orders'
                ? '#fff'
                : 'var(--text-primary, #3e3259)',
              border: '1px solid var(--border-color)',
              fontWeight: 'bold'
            }}
            onClick={() => {
              setActiveTab('orders');
              fetchOrders();
            }}
          >
            📦 Orders ({orders.length})
          </button>

          <button
            type="button"
            className="admin-tab"
            style={{ background: activeTab === 'records' ? '#7c5cfc' : 'var(--bg-card, #ede6ff)', color: activeTab === 'records' ? '#fff' : 'var(--text-primary, #3e3259)' }}
            onClick={() => { setActiveTab('records'); fetchProductionRounds(); }}
          >
            📊 Sales &amp; Production
          </button>

          <button
            type="button"
            className="admin-tab"
            style={{ background: activeTab === 'settings' ? '#7c5cfc' : 'var(--bg-card, #ede6ff)', color: activeTab === 'settings' ? '#fff' : 'var(--text-primary, #3e3259)' }}
            onClick={() => { setActiveTab('settings'); fetchSettings(); fetchAdminSchedule(); }}
          >
            ⚙️ Store Settings
          </button>

          <button
            style={{
              padding: '10px 20px',
              borderRadius: '8px',
              cursor: 'pointer',
              background: activeTab === 'subscribers'
                ? '#7c5cfc'
                : 'var(--bg-card, #ede6ff)',
              color: activeTab === 'subscribers'
                ? '#fff'
                : 'var(--text-primary, #3e3259)',
              border: '1px solid var(--border-color)',
              fontWeight: 'bold'
            }}
            onClick={() => {
              setActiveTab('subscribers');
              fetchSubscribers();
            }}
          >
            ✉️ Newsletter Subscribers ({subscribers.length})
          </button>
        </div>

        {/* SUBSCRIBERS TAB */}

        {activeTab === 'subscribers' ? (

          <div
            className="subscribers-table-card"
            style={{
              background: 'var(--bg-card)',
              padding: '24px',
              borderRadius: '16px',
              border: '1px solid var(--border-color)'
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '16px'
              }}
            >
              <h3 style={{ margin: 0 }}>
                Newsletter Subscribers List
              </h3>

              <button
                className="refresh-btn"
                onClick={fetchSubscribers}
              >
                🔄 Refresh List
              </button>
            </div>

            {subscribers.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)' }}>
                No subscribers signed up yet.
              </p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    borderCollapse: 'collapse'
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        borderBottom: '2px solid var(--border-color)',
                        color: 'var(--text-primary)'
                      }}
                    >
                      <th style={{ padding: '12px' }}>#</th>
                      <th style={{ padding: '12px' }}>Email Address</th>
                      <th style={{ padding: '12px' }}>Date Subscribed</th>
                    </tr>
                  </thead>

                  <tbody>
                    {subscribers.map((sub, idx) => (
                      <tr
                        key={sub._id}
                        style={{
                          borderBottom: '1px solid var(--border-color)',
                          color: 'var(--text-secondary)'
                        }}
                      >
                        <td style={{ padding: '12px' }}>{idx + 1}</td>

                        <td
                          style={{
                            padding: '12px',
                            fontWeight: 'bold',
                            color: 'var(--text-primary)'
                          }}
                        >
                          {sub.email}
                        </td>

                        <td style={{ padding: '12px' }}>
                          {new Date(sub.subscribedAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        ) : activeTab === 'settings' ? (
          <section className="admin-settings-panel">
            <div className="orders-toolbar">
              <div>
                <h2>Store Settings</h2>
                <p>Control the maximum orders accepted in each Tuesday or Saturday production round.</p>
              </div>
              <button className="refresh-btn" onClick={saveStoreSettings} disabled={savingSettings || Boolean(savingProductId)}>
                {savingSettings ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
            <label className="production-limit-setting">
              Maximum orders per production round
              <input
                type="number"
                min="1"
                max="10000"
                step="1"
                value={storeSettings.maxOrdersPerRound}
                onChange={event => setStoreSettings(current => ({
                  ...current,
                  maxOrdersPerRound: Number(event.target.value)
                }))}
              />
            </label>
            <div className="availability-group">
              <h4>Open delivery round capacity</h4>
              {adminSchedule.length ? adminSchedule.map(slot => (
                <div className="availability-row" key={slot.deliveryDate}>
                  <span>{slot.deliveryDay}, {slot.deliveryDate}</span>
                  <strong>{slot.ordersRemaining} orders remaining of {slot.capacity}</strong>
                </div>
              )) : <p>No preorder window is currently open.</p>}
            </div>
            <h3>Product availability</h3>
            <p className="availability-help">Availability changes save immediately and stay in effect until changed here.</p>
            {['Sips', 'Blends', 'Bites'].map(category => (
              <div className="availability-group" key={category}>
                <h4>{category}</h4>
                {storeSettings.products.filter(product => product.category === category).map(product => (
                  <label className="availability-row" key={product.id}>
                    <span>{product.name} {product.size}</span>
                    <span>
                      <input
                        type="checkbox"
                        checked={product.available}
                        disabled={savingSettings || Boolean(savingProductId)}
                        onChange={event => saveProductAvailability(product.id, event.target.checked)}
                      />
                      {savingProductId === product.id
                        ? 'Saving...'
                        : product.available ? 'Available' : 'Out of stock'}
                    </span>
                  </label>
                ))}
              </div>
            ))}
          </section>
        ) : activeTab === 'records' ? (
          <section className="admin-records-panel monthly-report">
            <div className="orders-toolbar">
              <div>
                <h2>Monthly Sales &amp; Cost Logbook</h2>
                <p>Report period: {reportMonth}. Mark orders Paid &amp; Confirmed or Delivered to count their product subtotal (delivery fees excluded) as revenue.</p>
              </div>
              <div className="report-toolbar-actions">
                <label className="report-month-picker">
                  Month
                  <input type="month" value={reportMonth} onChange={event => handleReportMonthChange(event.target.value)} />
                </label>
                <button type="button" className="refresh-btn print-report-btn" onClick={() => window.print()}>
                  Print / Save report
                </button>
              </div>
            </div>
            {(() => {
              const monthRounds = productionRounds.filter(round => round.deliveryDate.startsWith(reportMonth));
              const monthlySales = monthRounds.reduce((sum, round) => sum + Number(round.sales || 0), 0);
              const monthlyProductionCosts = monthRounds.reduce((sum, round) => sum + Number(round.productionCost || 0), 0);
              const monthlyOtherCosts = expenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
              const monthlyOrders = monthRounds.reduce((sum, round) => sum + Number(round.orderCount || 0), 0);
              const monthlySalesOrders = monthRounds.reduce((sum, round) => sum + Number(round.salesOrderCount || 0), 0);
              const roundsMissingCost = monthRounds.filter(round => Number(round.productionCost || 0) <= 0).length;
              const totalCosts = monthlyProductionCosts + monthlyOtherCosts;
              const profitIsComplete = !productionError && !expenseError && !loadingExpenses && roundsMissingCost === 0;
              return (
                <>
                  {productionError && <p className="expense-message expense-error" role="alert">{productionError}</p>}
                  <div className="report-metrics">
                    <div><span>Website orders</span><strong>{monthlyOrders}</strong></div>
                    <div><span>Paid orders</span><strong>{monthlySalesOrders}</strong></div>
                    <div><span>Sales revenue</span><strong>{formatNaira(monthlySales)}</strong></div>
                    <div><span>Production costs</span><strong>{formatNaira(monthlyProductionCosts)}</strong></div>
                    <div><span>Other costs</span><strong>{loadingExpenses ? 'Loading...' : expenseError ? '—' : formatNaira(monthlyOtherCosts)}</strong></div>
                    <div className="profit-metric"><span>Profit after recorded costs</span><strong>{profitIsComplete ? formatNaira(monthlySales - totalCosts) : 'Incomplete'}</strong></div>
                  </div>
                  {roundsMissingCost > 0 && (
                    <p className="missing-production-cost-note" role="status">
                      Add production costs for {roundsMissingCost} round{roundsMissingCost === 1 ? '' : 's'} to complete this month&apos;s profit calculation.
                    </p>
                  )}
                  <h3>Production rounds</h3>
                  {!monthRounds.length ? <p>No production rounds recorded for this month.</p> : (
                    <div className="production-round-list">
                      {monthRounds.map(round => (
                        <div className="production-round-row" key={round.deliveryDate}>
                          <div>
                            <strong>{round.deliveryDate}</strong>
                            <span>{round.orderCount} orders · {round.salesOrderCount} paid · Sales {formatNaira(round.sales)}</span>
                          </div>
                          <label>
                            Production cost
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={productionCosts[round.deliveryDate] ?? round.productionCost}
                              onChange={event => setProductionCosts(current => ({
                                ...current,
                                [round.deliveryDate]: event.target.value
                              }))}
                            />
                          </label>
                          <button className="refresh-btn" onClick={() => saveProductionCost(round.deliveryDate)}>
                            Save cost
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="expense-logbook">
                    <div className="expense-logbook-heading">
                      <div>
                        <h3>Other costs &amp; expenses</h3>
                        <p>Record costs by the date they were incurred. Production costs belong in their delivery round above.</p>
                      </div>
                      <strong>{loadingExpenses ? 'Loading...' : expenseError ? '—' : formatNaira(monthlyOtherCosts)}</strong>
                    </div>

                    <form className="expense-entry-form" onSubmit={saveExpense}>
                      <label>
                        Date
                        <input
                          type="date"
                          required
                          value={expenseForm.expenseDate}
                          onChange={event => setExpenseForm(current => ({ ...current, expenseDate: event.target.value }))}
                        />
                      </label>
                      <label>
                        Category
                        <select
                          value={expenseForm.category}
                          onChange={event => setExpenseForm(current => ({ ...current, category: event.target.value }))}
                        >
                          {EXPENSE_CATEGORIES.map(category => <option key={category} value={category}>{category}</option>)}
                        </select>
                      </label>
                      <label className="expense-description-field">
                        Description
                        <input
                          type="text"
                          required
                          maxLength="200"
                          value={expenseForm.description}
                          onChange={event => setExpenseForm(current => ({ ...current, description: event.target.value }))}
                          placeholder="e.g. Fruit purchase for Saturday production"
                        />
                      </label>
                      <label>
                        Amount (₦)
                        <input
                          type="number"
                          required
                          min="1"
                          step="1"
                          value={expenseForm.amount}
                          onChange={event => setExpenseForm(current => ({ ...current, amount: event.target.value }))}
                          placeholder="0"
                        />
                      </label>
                      <div className="expense-form-actions">
                        <button type="submit" className="refresh-btn" disabled={savingExpense}>
                          {savingExpense ? 'Saving...' : editingExpenseId ? 'Update expense' : 'Add expense'}
                        </button>
                        {editingExpenseId && (
                          <button type="button" className="expense-cancel-btn" onClick={resetExpenseForm}>
                            Cancel edit
                          </button>
                        )}
                      </div>
                    </form>
                    {expenseError && <p className="expense-message expense-error" role="alert">{expenseError}</p>}
                    {expenseNotice && <p className="expense-message" role="status">{expenseNotice}</p>}

                    <div className="expense-log-list">
                      {loadingExpenses ? (
                        <p className="empty-expense-log">Loading expense records...</p>
                      ) : expenses.length ? expenses.map(expense => (
                        <div className="expense-log-row" key={expense._id}>
                          <div className="expense-log-details">
                            <strong>{expense.description}</strong>
                            <span>{expense.expenseDate} · {expense.category}</span>
                          </div>
                          <strong className="expense-amount">{formatNaira(expense.amount)}</strong>
                          <div className="expense-row-actions">
                            <button type="button" onClick={() => editExpense(expense)}>Edit</button>
                            <button type="button" onClick={() => deleteExpense(expense._id)}>Delete</button>
                          </div>
                        </div>
                      )) : (
                        <p className="empty-expense-log">
                          {expenseError ? 'Expense records could not be loaded.' : `No other costs recorded for ${reportMonth}.`}
                        </p>
                      )}
                    </div>
                  </div>
                </>
              );
            })()}
          </section>
        ) : (

          /* ORDERS TAB */

          <div>
            <div className="orders-toolbar">
              <h2>Incoming Orders ({orders.length})</h2>

              <button
                className="refresh-btn"
                onClick={fetchOrders}
              >
                🔄 Refresh Orders
              </button>
            </div>

            {loading ? (
              <p className="loading-text">
                Loading orders from database...
              </p>
            ) : orders.length === 0 ? (
              <div className="no-orders-box">
                <p>
                  No orders received yet. Waiting for customer submissions!
                </p>
              </div>
            ) : (

              <div className="orders-grid">

                {orders.map((order) => (

                  <div className="order-card" key={order._id}>

                    <div className="order-card-header">
                      <span className="customer-name">
                        {order.customerName}
                      </span>

                      <span
                        className={`status-badge ${
                          (order.status || 'Pending')
                            .toLowerCase()
                            .replace(/\s+/g, '-')
                        }`}
                      >
                        {order.status || 'Pending'}
                      </span>
                    </div>

                    {/* CUSTOMER DETAILS */}

                    <div className="order-meta-details">

                      <p>
                        <strong>WhatsApp:</strong>{' '}

                        <a
                          href={`https://wa.me/${getWhatsAppNumber(order.whatsappNumber)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            color: '#25D366',
                            fontWeight: 'bold',
                            textDecoration: 'none'
                          }}
                        >
                          {order.whatsappNumber}
                        </a>
                      </p>

                      <p>
                        <strong>Address:</strong> {order.deliveryAddress}
                      </p>

                      <p>
                        <strong>Delivery Date:</strong> {order.deliveryDate}
                      </p>

                      <p>
                        <strong>Date Placed:</strong>{' '}
                        {new Date(order.createdAt).toLocaleString()}
                      </p>

                      <a
                        href={`https://wa.me/${getWhatsAppNumber(order.whatsappNumber)}?text=${encodeURIComponent(
                          `Hello ${order.customerName}, thank you for placing an order with Pomona Juice! We have received your order and will contact you shortly regarding your delivery.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="whatsapp-send-quote-btn"
                        style={{
                          display: 'inline-block',
                          marginTop: '10px',
                          padding: '10px 16px',
                          backgroundColor: '#25D366',
                          color: '#ffffff',
                          borderRadius: '8px',
                          textDecoration: 'none',
                          fontWeight: 'bold',
                          textAlign: 'center'
                        }}
                      >
                        Message Customer on WhatsApp
                      </a>

                    </div>

                    {/* ITEMS ORDERED */}

                    <div className="order-items-summary">
                      <h4>Items Ordered:</h4>

                      <ul>
                        {(order.items || []).map((it, idx) => (
                          <li key={idx}>
                            {it.quantity}x {it.name}{it.size ? ` (${it.size})` : ''} ({it.price})
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* PRICING */}

                    <div className="pricing-box">

                      <div className="price-row">
                        <span>Items subtotal:</span>
                        <span>{formatNaira(order.itemsSubtotal ?? order.subtotal)}</span>
                      </div>

                      {order.discounts?.everyday > 0 && <div className="price-row"><span>Everyday offer:</span><span>-{formatNaira(order.discounts.everyday)}</span></div>}
                      {order.discounts?.bulk > 0 && <div className="price-row"><span>Bulk offer:</span><span>-{formatNaira(order.discounts.bulk)}</span></div>}

                      <div className="price-row">
                        <span>Discounted subtotal:</span>
                        <span>{formatNaira(order.subtotal)}</span>
                      </div>

                      <div className="price-row">
                        <span>Delivery Fee:</span>

                        <strong
                          style={{
                            color: order.deliveryFee === 'TBD'
                              ? '#e67e22'
                              : '#7c5cfc'
                          }}
                        >
                          {order.deliveryFee}
                        </strong>
                      </div>

                      <div className="price-row total">
                        <span>Total:</span>
                        <span>{order.totalAmount}</span>
                      </div>

                    </div>

                    {/* ADMIN ACTIONS */}

                    <div className="admin-action-box">
                      <label className="order-status-control">
                        Order status
                        <select
                          value={order.status}
                          disabled={updatingStatusId === order._id || order.status === 'Cancelled'}
                          onChange={event => handleUpdateOrderStatus(order._id, event.target.value)}
                        >
                          {order.status === 'Cancelled' && <option value="Cancelled">Cancelled</option>}
                          <option value="Pending Delivery Quote">Pending Delivery Quote</option>
                          <option value="Quote Sent">Quote Sent</option>
                          <option value="Paid & Confirmed">Paid &amp; Confirmed</option>
                          <option value="Delivered">Delivered</option>
                        </select>
                        {updatingStatusId === order._id && <span>Saving status...</span>}
                      </label>

                      {order.deliveryFee === 'TBD' ? (

                        <div className="quote-input-group">

                          <input
                            type="number"
                            placeholder="Enter delivery fee (e.g. 2000)"
                            value={deliveryFeeInput}
                            onChange={(e) =>
                              setDeliveryFeeInput(e.target.value)
                            }
                          />

                          <button
                            onClick={() =>
                              handleUpdateDeliveryFee(order._id)
                            }
                            disabled={updatingId === order._id}
                          >
                            {updatingId === order._id
                              ? 'Saving...'
                              : 'Set Fee & Save'}
                          </button>

                        </div>

                      ) : (

                        <button
                          className="whatsapp-send-quote-btn"
                          onClick={() => handleSendWhatsAppQuote(order)}
                        >
                          Download Final Ticket & Message WhatsApp
                        </button>

                      )}

                      {/* DELETE BUTTON */}

                      <button
                        type="button"
                        onClick={() => handleDeleteOrder(order._id)}
                        disabled={deletingId === order._id}
                        style={{
                          display: 'block',
                          width: '100%',
                          marginTop: '14px',
                          padding: '11px 16px',
                          backgroundColor:
                            deletingId === order._id ? '#9ca3af' : '#dc2626',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '8px',
                          fontWeight: '700',
                          cursor:
                            deletingId === order._id
                              ? 'not-allowed'
                              : 'pointer',
                          opacity: deletingId === order._id ? 0.75 : 1
                        }}
                      >
                        {deletingId === order._id
                          ? 'Deleting Order...'
                          : '🗑 Delete Order'}
                      </button>

                    </div>

                  </div>

                ))}

              </div>
            )}
          </div>
        )}

      </div>

      {/* HIDDEN FINAL TICKET */}

      {selectedOrder && (

        <div
          style={{
            position: 'fixed',
            left: '-9999px',
            top: '0',
            zIndex: -1
          }}
        >

          <div
            ref={finalTicketRef}
            className="downloadable-ticket-card"
          >

            <div className="ticket-brand-header">
              <h3>POMONA JUICE</h3>
              <span>FINAL CONFIRMED INVOICE</span>
            </div>

            <div className="ticket-meta-info">
              <p>
                <strong>Customer:</strong> {selectedOrder.customerName}
              </p>

              <p>
                <strong>Date:</strong> {selectedOrder.deliveryDate}
              </p>
            </div>

            <div className="ticket-divider-line"></div>

            <div className="ticket-items-preview">

              {selectedOrder.items.map((item, idx) => (

                <div key={idx} className="ticket-item-row">

                  <span className="ticket-item-name">
                    {item.quantity}x {item.name}{item.size ? ` (${item.size})` : ''}
                  </span>

                  <span className="ticket-item-price">
                    {formatNaira(
                      (parseInt(
                        String(item.price).replace(/[^\d]/g, ''),
                        10
                      ) || 0) * item.quantity
                    )}
                  </span>

                </div>

              ))}

            </div>

            <div className="ticket-divider-line"></div>

            <div className="ticket-calc-row">
              <span>Subtotal</span>
              <span>{formatNaira(selectedOrder.subtotal)}</span>
            </div>

            <div className="ticket-calc-row">
              <span>Delivery Fee</span>
              <span>{selectedOrder.deliveryFee}</span>
            </div>

            <div className="ticket-calc-row total">
              <span>Total Amount</span>

              <span style={{ color: '#7c5cfc' }}>
                {selectedOrder.totalAmount}
              </span>
            </div>

            <div className="ticket-footer-note">
              <p>
                <strong>Bank Transfer:</strong> Moniepoint MFB / 6938507276
              </p>

              <p>
                <strong>Account Name:</strong> Khairah Motunrayo Folorunso
              </p>

              <p className="footer-tag">
                cool people drink pomona...
              </p>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default AdminDashboard;