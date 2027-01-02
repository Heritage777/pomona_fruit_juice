import { useEffect, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import './CartDrawer.css';

// Dynamic API base URL for local development vs production (Render)
const API_URL = import.meta.env.VITE_API_URL || '';
const SCHEDULE_MAX_ATTEMPTS = 3;

function formatDeliveryDate(slot) {
  const date = new Date(`${slot.deliveryDate}T12:00:00`);
  return `${slot.deliveryDay}, ${date.toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  })}`;
}

function CartDrawer({ isOpen, onClose, cartItems = [], onUpdateQuantity, onRemoveItem }) {
  const [step, setStep] = useState('cart'); // 'cart' -> 'form' -> 'success'
  const [formData, setFormData] = useState({
    customerName: '',
    whatsappNumber: '',
    deliveryAddress: '',
    deliveryDate: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [deliverySlots, setDeliverySlots] = useState([]);
  const [scheduleError, setScheduleError] = useState('');
  const [hasLoadedDeliverySchedule, setHasLoadedDeliverySchedule] = useState(false);
  const [scheduleRetryCount, setScheduleRetryCount] = useState(0);
  const [wasRescheduled, setWasRescheduled] = useState(false);
  const ticketRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();

    const loadDeliverySchedule = async () => {
      await Promise.resolve();
      if (controller.signal.aborted) return;
      setHasLoadedDeliverySchedule(false);
      setScheduleError('');

      let lastError;

      for (let attempt = 0; attempt < SCHEDULE_MAX_ATTEMPTS; attempt += 1) {
        try {
          const response = await fetch(`${API_URL}/api/storefront/schedule`, {
            signal: controller.signal
          });
          if (!response.ok) throw new Error('Could not load delivery dates.');

          const data = await response.json();
          if (!data.success || !Array.isArray(data.slots)) {
            throw new Error(data.message || 'Could not load delivery dates.');
          }

          setDeliverySlots(data.slots);
          setFormData(current => ({
            ...current,
            deliveryDate: data.slots.some(slot => slot.deliveryDate === current.deliveryDate)
              ? current.deliveryDate
              : data.slots[0]?.deliveryDate || ''
          }));
          setHasLoadedDeliverySchedule(true);
          return;
        } catch (error) {
          if (controller.signal.aborted) return;
          lastError = error;
          if (attempt < SCHEDULE_MAX_ATTEMPTS - 1) {
            await new Promise(resolve => setTimeout(resolve, 750 * (attempt + 1)));
          }
        }
      }

      console.error('Failed to load preorder schedule:', lastError);
      setScheduleError(lastError instanceof Error
        ? lastError.message
        : 'Could not load delivery dates.');
      setDeliverySlots([]);
      setHasLoadedDeliverySchedule(true);
    };

    loadDeliverySchedule();
    return () => controller.abort();
  }, [isOpen, scheduleRetryCount]);

  const retryDeliverySchedule = () => {
    setHasLoadedDeliverySchedule(false);
    setScheduleRetryCount(count => count + 1);
  };

  const selectedDeliverySlot = deliverySlots.find(
    slot => slot.deliveryDate === formData.deliveryDate
  ) || deliverySlots[0];

  const getItemPrice = (item) => Number.isFinite(Number(item.price))
    ? Number(item.price)
    : parseInt(String(item.price).replace(/[^\d]/g, ''), 10) || 0;
  const itemsSubtotal = cartItems.reduce(
    (sum, item) => sum + getItemPrice(item) * item.quantity,
    0
  );
  const bottleQuantity = cartItems
    .filter(item => item.category === 'Sips' || item.category === 'Blends')
    .reduce((sum, item) => sum + item.quantity, 0);
  const everydayDiscount = Math.min(Math.floor(bottleQuantity / 3) * 500, itemsSubtotal);
  const totalQuantity = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const bulkRate = totalQuantity >= 100 ? 0.10 : totalQuantity >= 50 ? 0.07 : totalQuantity >= 20 ? 0.05 : 0;
  const bulkDiscount = Math.min(Math.round(itemsSubtotal * bulkRate), itemsSubtotal - everydayDiscount);
  const subtotal = itemsSubtotal - everydayDiscount - bulkDiscount;

  const formatNaira = (amount) => '₦' + amount.toLocaleString();

  // Handle form field changes
  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // Submit Order to Backend & Generate Ticket
  const handleOrderSubmit = async (e) => {
    e.preventDefault();
    if (!formData.customerName || !formData.whatsappNumber || !formData.deliveryAddress || !formData.deliveryDate) {
      setErrorMessage('Please fill in all delivery details.');
      return;
    }

    setErrorMessage('');
    setIsSubmitting(true);

    try {
      // 1. Send order data to Node.js backend using dynamic API URL
      const response = await fetch(`${API_URL}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          items: cartItems.map(item => ({ id: item.id, quantity: item.quantity }))
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to submit order');
      }
      setFormData(current => ({ ...current, deliveryDate: data.order.deliveryDate }));
      setWasRescheduled(data.rescheduled);
      await new Promise(resolve => window.requestAnimationFrame(resolve));

      // 2. Generate and download the Ticket Image with TBD delivery
      if (ticketRef.current) {
        const canvas = await html2canvas(ticketRef.current, {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff'
        });

        const imageURL = canvas.toDataURL('image/png');
        const downloadLink = document.createElement('a');
        downloadLink.href = imageURL;
        downloadLink.download = `Pomona-Order-Ticket-${Date.now()}.png`;
        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);
      }

      // 3. Move to success view
      setStep('success');
    } catch (error) {
      console.error('Order submission error:', error);
      setErrorMessage(error.message || 'Could not connect to server. Make sure your backend is running.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="cart-overlay" onClick={onClose}>
      <div className="cart-drawer" onClick={(e) => e.stopPropagation()}>
        
        {/* Header */}
        <div className="cart-header">
          <h2>
            {step === 'cart' && 'Your Cart & Order Ticket'}
            {step === 'form' && 'Delivery Information'}
            {step === 'success' && 'Order Successful! 🎉'}
          </h2>
          <button className="close-btn" onClick={onClose}>&times;</button>
        </div>

        {/* STEP 1: CART ITEMS & SUMMARY */}
        {step === 'cart' && (
          <div className="cart-body">
            {cartItems.length === 0 ? (
              <div className="empty-cart">
                <p>Your cart is empty.</p>
                <span>Add some fresh juice to get started!</span>
              </div>
            ) : (
              <div className="cart-items-list">
                {cartItems.map((item) => (
                  <div className="cart-item" key={item.id}>
                    <img src={item.image} alt={item.name} className="cart-item-img" />
                    <div className="cart-item-details">
                      <h4>{item.name}{item.size ? ` (${item.size})` : ''}</h4>
                      <span className="cart-item-price">{formatNaira(getItemPrice(item))}</span>
                    </div>
                    <div className="cart-item-controls">
                      <button onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}>-</button>
                      <span>{item.quantity}</span>
                      <button onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}>+</button>
                    </div>
                    <button className="remove-item-btn" onClick={() => onRemoveItem(item.id)}>&times;</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* STEP 2: DELIVERY DETAILS FORM */}
        {step === 'form' && (
          <div className="cart-body">
            <form onSubmit={handleOrderSubmit} className="order-form">
              <p className="form-instruction">Orders are preorder-only. Tuesday delivery orders close Monday at 12pm, and Saturday delivery orders close Friday at 12pm. When a round closes, preorders open immediately for the next delivery round. A full production round is moved to the next available delivery date.</p>
              
              {errorMessage && <div className="form-error-msg">{errorMessage}</div>}
              {scheduleError && (
                <div className="form-error-msg schedule-error-msg" role="alert">
                  <span>{scheduleError}</span>
                  <button
                    type="button"
                    className="schedule-retry-btn"
                    onClick={retryDeliverySchedule}
                    disabled={!hasLoadedDeliverySchedule}
                  >
                    Try again
                  </button>
                </div>
              )}

              <div className="form-group">
                <label>Full Name</label>
                <input 
                  type="text" 
                  name="customerName" 
                  placeholder="e.g., Tolu Adebayo" 
                  value={formData.customerName} 
                  onChange={handleInputChange} 
                  required 
                />
              </div>

              <div className="form-group">
                <label>WhatsApp Phone Number</label>
                <input 
                  type="tel" 
                  name="whatsappNumber" 
                  placeholder="e.g., 08012345678" 
                  value={formData.whatsappNumber} 
                  onChange={handleInputChange} 
                  required 
                />
              </div>

              <div className="form-group">
                <label>Delivery Address</label>
                <textarea 
                  name="deliveryAddress" 
                  placeholder="Enter your street address & landmark" 
                  value={formData.deliveryAddress} 
                  onChange={handleInputChange} 
                  rows="3"
                  required 
                />
              </div>

              <div className="form-group">
                <label htmlFor="deliveryDate">Available Delivery Date</label>
                <select
                  id="deliveryDate"
                  name="deliveryDate" 
                  value={formData.deliveryDate} 
                  onChange={handleInputChange} 
                  required 
                  disabled={!deliverySlots.length || !hasLoadedDeliverySchedule}
                >
                  <option value="">Select a delivery date</option>
                  {deliverySlots.map(slot => (
                    <option key={slot.deliveryDate} value={slot.deliveryDate}>
                      {formatDeliveryDate(slot)}
                    </option>
                  ))}
                </select>
                {!hasLoadedDeliverySchedule && <small>Loading available delivery dates…</small>}
                {hasLoadedDeliverySchedule && !deliverySlots.length && !scheduleError && (
                  <small>No delivery dates are available right now. Please try again shortly.</small>
                )}
                {selectedDeliverySlot && hasLoadedDeliverySchedule && (
                  <small className="delivery-window-note">
                    Current delivery round: <strong>{formatDeliveryDate(selectedDeliverySlot)}</strong>. You can place your order now to be included in this delivery round.
                  </small>
                )}
              </div>

              <div className="form-actions-inline">
                <button type="button" className="back-btn" onClick={() => setStep('cart')}>Back to Cart</button>
                <button type="submit" className="whatsapp-ticket-btn" disabled={isSubmitting || !hasLoadedDeliverySchedule || !formData.deliveryDate || !deliverySlots.length}>
                  {isSubmitting ? 'Submitting Order...' : 'Generate Order Ticket'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* STEP 3: SUCCESS SCREEN */}
        {step === 'success' && (
          <div className="cart-body success-body">
            <div className="success-icon-box">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#25d366" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                <polyline points="22 4 12 14.01 9 11.01"></polyline>
              </svg>
            </div>
            <h3>Order Successfully Generated!</h3>
            <p className="success-notice">
              Your ticket has been saved to your gallery/downloads. {wasRescheduled ? 'Your selected production round was full, so your order has been moved to the next delivery date. ' : ''}Your delivery is scheduled for <strong>{formData.deliveryDate}</strong>. Delivery fees are usually between ₦500 and ₦3,500, depending on location. Our team will message you on WhatsApp (<strong>{formData.whatsappNumber}</strong>) with your final delivery quote and payment details.
            </p>
            <button className="whatsapp-ticket-btn" onClick={() => { setStep('cart'); onClose(); }}>
              Done & Close
            </button>
          </div>
        )}

        {/* FOOTER ACTION FOR CART STEP */}
        {step === 'cart' && cartItems.length > 0 && (
          <div className="cart-footer">
            <div className="cart-summary">
              <div className="summary-row">
                <span>Items Subtotal</span>
                <span>{formatNaira(itemsSubtotal)}</span>
              </div>
              {everydayDiscount > 0 && <div className="summary-row discount-row"><span>Everyday offer</span><span>-{formatNaira(everydayDiscount)}</span></div>}
              {bulkDiscount > 0 && <div className="summary-row discount-row"><span>Bulk offer ({bulkRate * 100}%)</span><span>-{formatNaira(bulkDiscount)}</span></div>}
              <div className="summary-row">
                <span>Products Total</span>
                <span>{formatNaira(subtotal)}</span>
              </div>
              <div className="summary-row">
                <span>Delivery Fee</span>
                <span className="tbd-text">Usually ₦500–₦3,500, depending on location</span>
              </div>
              <div className="summary-row total-row">
                <span>Total Due</span>
                <span>To be confirmed</span>
              </div>
            </div>

            <button className="whatsapp-ticket-btn" onClick={() => setStep('form')}>
              <span>Proceed to Checkout</span>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12"></line>
                <polyline points="12 5 19 12 12 19"></polyline>
              </svg>
            </button>
          </div>
        )}

      </div>

      {/* Hidden Styled Ticket Capture Area (Reflects Delivery: To be decided) */}
      <div className="ticket-export-container" style={{ position: 'fixed', left: '-9999px', top: '0', zIndex: -1 }}>
        <div ref={ticketRef} className="downloadable-ticket-card">
          
          <div className="ticket-brand-header">
            <h3>POMONA JUICE</h3>
            <span>PENDING ORDER TICKET</span>
          </div>

          <div className="ticket-meta-info">
            <p><strong>Customer:</strong> {formData.customerName || 'Guest'}</p>
            <p><strong>Date:</strong> {formData.deliveryDate || new Date().toLocaleDateString()}</p>
          </div>

          <div className="ticket-divider-line"></div>

          <div className="ticket-items-preview">
            {cartItems.map((item, idx) => (
              <div key={idx} className="ticket-item-row">
                <span className="ticket-item-name">{item.quantity}x {item.name}{item.size ? ` (${item.size})` : ''}</span>
                <span className="ticket-item-price">
                  {formatNaira(getItemPrice(item) * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="ticket-divider-line"></div>

          <div className="ticket-calc-row">
            <span>Items Subtotal</span>
            <span>{formatNaira(itemsSubtotal)}</span>
          </div>
          {everydayDiscount > 0 && <div className="ticket-calc-row"><span>Everyday Offer</span><span>-{formatNaira(everydayDiscount)}</span></div>}
          {bulkDiscount > 0 && <div className="ticket-calc-row"><span>Bulk Offer ({bulkRate * 100}%)</span><span>-{formatNaira(bulkDiscount)}</span></div>}
          <div className="ticket-calc-row"><span>Discounted Subtotal</span><span>{formatNaira(subtotal)}</span></div>
          <div className="ticket-calc-row">
            <span>Delivery Fee</span>
            <span style={{ color: '#e67e22', fontWeight: 700 }}>To be decided (TBD)</span>
          </div>
          <div className="ticket-calc-row total">
            <span>Total Amount</span>
            <span style={{ color: '#e67e22' }}>To be confirmed</span>
          </div>

          <div className="ticket-footer-note">
            <p><strong>Delivery Address:</strong> {formData.deliveryAddress || 'Pending location'}</p>
            <p style={{ marginTop: '6px' }}><em>Delivery fees are usually between ₦500 and ₦3,500 depending on location. Our team will message your WhatsApp with your final delivery quote.</em></p>
            <p className="footer-tag">cool people drink pomona...</p>
          </div>

        </div>
      </div>

    </div>
  );
}

export default CartDrawer;