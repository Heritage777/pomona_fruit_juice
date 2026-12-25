
// server.js

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const nodemailer = require('nodemailer');
const crypto = require('crypto');
require('dotenv').config();

const Order = require('./models/Order');
const Subscriber = require('./models/Subscriber');
const StoreSettings = require('./models/StoreSettings');
const ProductionRound = require('./models/ProductionRound');
const Expense = require('./models/Expense');

const app = express();
const PORT = process.env.PORT || 5000;
const ADMIN_SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSCODE || 'iyaalaje1';
const EXPENSE_CATEGORIES = [
  'Transport',
  'Utilities',
  'Marketing',
  'Rent',
  'Equipment & maintenance',
  'Fees & charges',
  'Other'
];
const RECOGNIZED_SALE_STATUSES = ['Paid & Confirmed', 'Delivered'];
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || 'YOUR_TELEGRAM_BOT_TOKEN';
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID || 'YOUR_TELEGRAM_CHAT_ID';
const telegramNotificationsEnabled =
  TELEGRAM_BOT_TOKEN !== 'YOUR_TELEGRAM_BOT_TOKEN' &&
  TELEGRAM_CHAT_ID !== 'YOUR_TELEGRAM_CHAT_ID';

if (!telegramNotificationsEnabled) {
  console.info('Telegram order notifications are disabled; configure TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID to enable them.');
}

function createAdminToken() {
  const expiresAt = Date.now() + 12 * 60 * 60 * 1000;
  const signature = crypto.createHmac('sha256', ADMIN_SESSION_SECRET).update(String(expiresAt)).digest('hex');
  return `${expiresAt}.${signature}`;
}

function requireAdmin(req, res, next) {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  const tokenParts = String(token || '').split('.');
  const [expiresAt, suppliedSignature] = tokenParts;
  const expectedSignature = crypto.createHmac('sha256', ADMIN_SESSION_SECRET).update(expiresAt || '').digest('hex');
  const validSignature = tokenParts.length === 2 &&
    /^[a-f\d]{64}$/i.test(suppliedSignature || '') &&
    crypto.timingSafeEqual(Buffer.from(suppliedSignature, 'hex'), Buffer.from(expectedSignature, 'hex'));
  if (!validSignature || !Number.isFinite(Number(expiresAt)) || Number(expiresAt) <= Date.now()) {
    return res.status(401).json({ success: false, message: 'Admin session expired. Please log in again.' });
  }
  return next();
}

// ------------------------------------
// MIDDLEWARE
// ------------------------------------

app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'https://pomona-fruit-juice.onrender.com'
  ],
  credentials: true
}));

app.use(express.json());

const PRODUCTS = [
  { id: 'pinemelon-35cl', name: 'Pinemelon', category: 'Sips', size: '35cl', price: 2500, description: 'Fresh pineapple and watermelon.' },
  { id: 'pinemelon-50cl', name: 'Pinemelon', category: 'Sips', size: '50cl', price: 3000, description: 'Fresh pineapple and watermelon.' },
  { id: 'tangy-blend-35cl', name: 'Tangy Blend', category: 'Sips', size: '35cl', price: 2500, description: 'Pineapple, cucumber and a dash of ginger.' },
  { id: 'tangy-blend-50cl', name: 'Tangy Blend', category: 'Sips', size: '50cl', price: 3000, description: 'Pineapple, cucumber and a dash of ginger.' },
  { id: 'tropical-glow-35cl', name: 'Tropical Glow', category: 'Sips', size: '35cl', price: 3000, description: 'Pineapple, carrots and a dash of ginger.' },
  { id: 'tropical-glow-50cl', name: 'Tropical Glow', category: 'Sips', size: '50cl', price: 3500, description: 'Pineapple, carrots and a dash of ginger.' },
  { id: 'melon-smoothie', name: 'Melon Smoothie', category: 'Blends', size: '35cl', price: 3500, description: 'Watermelon, banana and yogurt.' },
  { id: 'pine-smoothie', name: 'Pine Smoothie', category: 'Blends', size: '35cl', price: 4000, description: 'Pineapple and coconut.' },
  { id: 'basic-fruit-cup', name: 'Basic Fruit Cup', category: 'Bites', size: '', price: 1500, description: 'Pineapple, watermelon and cucumber.' },
  { id: 'assorted-fruit-cup', name: 'Assorted Fruit Cup', category: 'Bites', size: '', price: 2000, description: 'Pineapple, watermelon, cucumber, apples and grapes.' },
  { id: 'basic-fruit-bowl', name: 'Basic Fruit Bowl', category: 'Bites', size: '', price: 3000, description: 'Pineapple, watermelon and cucumber.' },
  { id: 'assorted-fruit-bowl', name: 'Assorted Fruit Bowl', category: 'Bites', size: '', price: 4000, description: 'Pineapple, watermelon, cucumber, apples and grapes.' }
];

async function getStoreSettings() {
  let settings = await StoreSettings.findOne({ key: 'store' });
  if (!settings) {
    settings = await StoreSettings.create({
      key: 'store',
      maxOrdersPerRound: 50,
      products: PRODUCTS.map(product => ({ id: product.id, available: true }))
    });
  }
  return settings;
}

function getLagosDateTime(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    minutes: Number(values.hour) * 60 + Number(values.minute)
  };
}

function shiftDate(date, days) {
  const shifted = new Date(`${date}T00:00:00.000Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

function getDayOfWeek(date) {
  return new Date(`${date}T00:00:00.000Z`).getUTCDay();
}

function getOrderWindow(deliveryDate) {
  const day = getDayOfWeek(deliveryDate);
  if (day !== 2 && day !== 6) return null;
  return day === 2
    ? { opens: shiftDate(deliveryDate, -3), closes: shiftDate(deliveryDate, -1) }
    : { opens: shiftDate(deliveryDate, -4), closes: shiftDate(deliveryDate, -1) };
}

function isOrderWindowOpen(deliveryDate, now = getLagosDateTime()) {
  const window = getOrderWindow(deliveryDate);
  if (!window || deliveryDate <= now.date) return false;
  if (now.date < window.opens || now.date > window.closes) return false;
  return now.date !== window.closes || now.minutes < 12 * 60;
}

function getActiveDeliveryDates(now = getLagosDateTime()) {
  const dates = [];
  for (let offset = 1; offset <= 14; offset += 1) {
    const date = shiftDate(now.date, offset);
    if (isOrderWindowOpen(date, now)) dates.push(date);
  }
  return dates;
}

function nextDeliveryDate(date) {
  for (let offset = 1; offset <= 7; offset += 1) {
    const candidate = shiftDate(date, offset);
    if (getDayOfWeek(candidate) === 2 || getDayOfWeek(candidate) === 6) return candidate;
  }
  throw new Error('Could not find the next production delivery date.');
}

async function reserveProductionSlot(requestedDate, capacity) {
  let deliveryDate = requestedDate;
  for (let attempt = 0; attempt < 32; attempt += 1) {
    const existingCount = await Order.countDocuments({
      deliveryDate,
      status: { $ne: 'Cancelled' }
    });
    try {
      await ProductionRound.findOneAndUpdate(
        { deliveryDate },
        { $setOnInsert: { deliveryDate, orderCount: existingCount, productionCost: 0 } },
        { upsert: true, new: true }
      );
    } catch (error) {
      if (error.code !== 11000) throw error;
    }

    const round = await ProductionRound.findOneAndUpdate(
      { deliveryDate, orderCount: { $lt: capacity } },
      { $inc: { orderCount: 1 } },
      { new: true }
    );
    if (round) return deliveryDate;
    deliveryDate = nextDeliveryDate(deliveryDate);
  }
  throw new Error('No production capacity is available for the next delivery dates.');
}

async function releaseProductionSlot(deliveryDate) {
  if (deliveryDate) {
    await ProductionRound.updateOne(
      { deliveryDate, orderCount: { $gt: 0 } },
      { $inc: { orderCount: -1 } }
    );
  }
}

// ------------------------------------
// EMAIL NOTIFICATION CONFIGURATION
// ------------------------------------

const emailTransporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  },
  // Prevent an unresponsive mail connection from
  // remaining open indefinitely.
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 15000
});

// ------------------------------------
// HELPER: SEND NEW ORDER NOTIFICATION
// ------------------------------------

async function sendOrderNotification(order) {
  const itemsList = order.items.map(item => `
    <tr>
      <td style="padding: 8px; border-bottom: 1px solid #eee;">
        ${item.name}
      </td>
      <td style="padding: 8px; border-bottom: 1px solid #eee;">
        ${item.quantity}
      </td>
      <td style="padding: 8px; border-bottom: 1px solid #eee;">
        ${item.price}
      </td>
    </tr>
  `).join('');

  const mailOptions = {
    from: `"Pomona Juice" <${process.env.EMAIL_USER}>`,
    to: process.env.ADMIN_EMAIL,
    subject: `New Pomona Order - ${order.customerName}`,

    html: `
      <div style="
        font-family: Arial, sans-serif;
        max-width: 600px;
        margin: auto;
        color: #333;
        line-height: 1.6;
      ">

        <div style="
          background: #7c5cfc;
          color: white;
          padding: 20px;
          border-radius: 8px 8px 0 0;
        ">
          <h2 style="margin: 0;">Pomona Juice</h2>
          <p style="margin: 5px 0 0;">
            New Order Notification
          </p>
        </div>

        <div style="
          padding: 20px;
          border: 1px solid #eee;
          border-radius: 0 0 8px 8px;
        ">

          <h3>A new order has been received!</h3>

          <p>
            A customer has submitted an order through the Pomona Juice website.
          </p>

          <h3>Customer Details</h3>

          <p>
            <strong>Name:</strong> ${order.customerName}
          </p>

          <p>
            <strong>WhatsApp Number:</strong> ${order.whatsappNumber}
          </p>

          <p>
            <strong>Delivery Address:</strong> ${order.deliveryAddress}
          </p>

          <p>
            <strong>Delivery Date:</strong> ${order.deliveryDate}
          </p>

          <h3>Order Details</h3>

          <table style="
            width: 100%;
            border-collapse: collapse;
            text-align: left;
          ">
            <thead>
              <tr style="background: #f5f2ff;">
                <th style="padding: 8px;">Item</th>
                <th style="padding: 8px;">Quantity</th>
                <th style="padding: 8px;">Price</th>
              </tr>
            </thead>

            <tbody>
              ${itemsList}
            </tbody>
          </table>

          <p>
            <strong>Subtotal:</strong>
            ₦${Number(order.subtotal).toLocaleString()}
          </p>

          <p>
            <strong>Delivery Fee:</strong>
            To be confirmed
          </p>

          <p>
            <strong>Status:</strong>
            ${order.status}
          </p>

          <hr />

          <p>
            Please log in to the Pomona Admin Dashboard to manage this order.
          </p>

        </div>
      </div>
    `
  };

  await emailTransporter.sendMail(mailOptions);
}

// ------------------------------------
// HELPER: SEND EMAIL IN BACKGROUND
// ------------------------------------

function sendOrderNotificationInBackground(order) {
  sendOrderNotification(order)
    .then(() => {
      console.log('✅ New order notification email sent!');
    })
    .catch((emailError) => {
      console.error(
        '❌ Failed to send order notification:',
        emailError
      );
    });
}

async function sendTelegramOrderNotification() {
  const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: TELEGRAM_CHAT_ID,
      text: '📦 You have a new Pomona order. Please check the admin dashboard for order details.'
    }),
    signal: AbortSignal.timeout(10000)
  });
  const result = await response.json();
  if (!response.ok || !result.ok) {
    throw new Error(result.description || `Telegram API returned HTTP ${response.status}.`);
  }
}

function sendTelegramOrderNotificationInBackground() {
  if (!telegramNotificationsEnabled) return;
  sendTelegramOrderNotification()
    .then(() => console.log('New order Telegram notification sent.'))
    .catch(error => console.error('Failed to send Telegram order notification:', error));
}

// ------------------------------------
// 1. CUSTOMER: SUBMIT NEW ORDER
// ------------------------------------

app.get('/api/storefront/config', async (req, res) => {
  try {
    const settings = await getStoreSettings();
    const availability = new Map(settings.products.map(product => [product.id, product.available]));
    return res.status(200).json({
      success: true,
      products: PRODUCTS.map(product => ({
        ...product,
        available: availability.get(product.id) !== false
      }))
    });
  } catch (error) {
    console.error('Error fetching storefront settings:', error);
    return res.status(500).json({ success: false, message: 'Failed to load the product catalog.' });
  }
});

app.get('/api/storefront/schedule', async (req, res) => {
  try {
    const slots = getActiveDeliveryDates().map(deliveryDate => ({
      deliveryDate,
      deliveryDay: getDayOfWeek(deliveryDate) === 2 ? 'Tuesday' : 'Saturday'
    }));
    return res.status(200).json({ success: true, slots });
  } catch (error) {
    console.error('Error fetching delivery schedule:', error);
    return res.status(500).json({ success: false, message: 'Failed to load delivery dates.' });
  }
});

app.post('/api/orders', async (req, res) => {
  let reservedDate;
  try {
    const {
      customerName,
      whatsappNumber,
      deliveryAddress,
      deliveryDate,
      items
    } = req.body;

    if (
      typeof customerName !== 'string' || !customerName.trim() ||
      typeof whatsappNumber !== 'string' || !whatsappNumber.trim() ||
      typeof deliveryAddress !== 'string' || !deliveryAddress.trim() ||
      typeof deliveryDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate) ||
      !Array.isArray(items) ||
      items.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required order details.'
      });
    }

    if (!isOrderWindowOpen(deliveryDate)) {
      return res.status(400).json({
        success: false,
        message: 'That preorder window is closed. Please select an open Tuesday or Saturday delivery date.'
      });
    }

    const settings = await getStoreSettings();
    const availability = new Map(settings.products.map(product => [product.id, product.available]));
    const normalizedItems = [];
    for (const item of items) {
      const product = PRODUCTS.find(candidate => candidate.id === item.id);
      const quantity = Number(item.quantity);
      if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 500) {
        return res.status(400).json({ success: false, message: 'One or more cart items are invalid.' });
      }
      if (availability.get(product.id) === false) {
        return res.status(400).json({
          success: false,
          message: `${product.name}${product.size ? ` (${product.size})` : ''} is currently unavailable.`
        });
      }
      normalizedItems.push({
        id: product.id,
        name: product.name,
        category: product.category,
        size: product.size,
        description: product.description,
        quantity,
        unitPrice: product.price,
        price: `₦${product.price.toLocaleString()}`
      });
    }

    const itemsSubtotal = normalizedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const bottleQuantity = normalizedItems
      .filter(item => item.category === 'Sips' || item.category === 'Blends')
      .reduce((sum, item) => sum + item.quantity, 0);
    const everydayDiscount = Math.min(Math.floor(bottleQuantity / 3) * 500, itemsSubtotal);
    const totalQuantity = normalizedItems.reduce((sum, item) => sum + item.quantity, 0);
    const bulkRate = totalQuantity >= 100 ? 0.10 : totalQuantity >= 50 ? 0.07 : totalQuantity >= 20 ? 0.05 : 0;
    const bulkDiscount = Math.min(Math.round(itemsSubtotal * bulkRate), itemsSubtotal - everydayDiscount);
    const subtotal = itemsSubtotal - everydayDiscount - bulkDiscount;
    reservedDate = await reserveProductionSlot(deliveryDate, settings.maxOrdersPerRound);

    const newOrder = new Order({
      customerName: customerName.trim(),
      whatsappNumber: whatsappNumber.trim(),
      deliveryAddress: deliveryAddress.trim(),
      deliveryDate: reservedDate,
      items: normalizedItems,
      itemsSubtotal,
      discounts: { everyday: everydayDiscount, bulk: bulkDiscount },
      subtotal,
      deliveryFee: 'TBD',
      totalAmount: 'To be confirmed via WhatsApp',
      status: 'Pending Delivery Quote'
    });

    // Save the order to MongoDB first.
    const savedOrder = await newOrder.save();
    reservedDate = null;

    // Start email notification independently.
    // The customer does NOT wait for Gmail.
    sendOrderNotificationInBackground(savedOrder);
    sendTelegramOrderNotificationInBackground();

    // Respond immediately after the order is saved.
    return res.status(201).json({
      success: true,
      message: 'Order submitted successfully! Our team will contact you shortly.',
      order: savedOrder,
      rescheduled: savedOrder.deliveryDate !== deliveryDate
    });

  } catch (error) {
    if (reservedDate) {
      try {
        await releaseProductionSlot(reservedDate);
      } catch (releaseError) {
        console.error('Failed to release reserved production capacity:', releaseError);
      }
    }
    console.error('Error submitting order:', error);

    return res.status(500).json({
      success: false,
      message: error.message || 'Server error placing order.'
    });
  }
});

// ------------------------------------
// 2. ADMIN: FETCH ALL ORDERS
// ------------------------------------

app.use('/api/admin', (req, res, next) => {
  if (req.path === '/login' && req.method === 'POST') return next();
  return requireAdmin(req, res, next);
});

app.get('/api/admin/schedule', async (req, res) => {
  try {
    const settings = await getStoreSettings();
    const slots = await Promise.all(getActiveDeliveryDates().map(async deliveryDate => {
      const round = await ProductionRound.findOne({ deliveryDate });
      const orderCount = round
        ? round.orderCount
        : await Order.countDocuments({ deliveryDate, status: { $ne: 'Cancelled' } });
      return {
        deliveryDate,
        deliveryDay: getDayOfWeek(deliveryDate) === 2 ? 'Tuesday' : 'Saturday',
        orderCount,
        capacity: settings.maxOrdersPerRound,
        ordersRemaining: Math.max(0, settings.maxOrdersPerRound - orderCount)
      };
    }));
    return res.status(200).json({ success: true, slots });
  } catch (error) {
    console.error('Error fetching admin delivery capacity:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve delivery capacity.' });
  }
});

app.get('/api/admin/orders', async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: orders.length,
      orders
    });

  } catch (error) {
    console.error('Error fetching orders:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve orders.'
    });
  }
});



// ------------------------------------
// ADMIN: DELETE AN ORDER
// ------------------------------------

app.delete('/api/admin/orders/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID.'
      });
    }

    const deletedOrder = await Order.findByIdAndDelete(req.params.id);

    if (!deletedOrder) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }
    if (deletedOrder.status !== 'Cancelled') {
      await releaseProductionSlot(deletedOrder.deliveryDate);
    }

    return res.status(200).json({
      success: true,
      message: 'Order deleted successfully!'
    });

  } catch (error) {
    console.error('Error deleting order:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to delete order.'
    });
  }
});

// ------------------------------------
// 3. ADMIN: UPDATE DELIVERY QUOTE
// ------------------------------------

app.patch('/api/admin/orders/:id/delivery-quote', async (req, res) => {
  try {
    const { deliveryFee, totalAmount } = req.body;

    const updatedOrder = await Order.findByIdAndUpdate(
      req.params.id,
      {
        deliveryFee,
        totalAmount,
        status: 'Quote Sent'
      },
      { new: true }
    );

    if (!updatedOrder) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Delivery fee updated successfully!',
      order: updatedOrder
    });

  } catch (error) {
    console.error('Error updating delivery quote:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to update order.'
    });
  }
});

app.get('/api/admin/settings', async (req, res) => {
  try {
    const settings = await getStoreSettings();
    const availability = new Map(settings.products.map(product => [product.id, product.available]));
    return res.status(200).json({
      success: true,
      maxOrdersPerRound: settings.maxOrdersPerRound,
      products: PRODUCTS.map(product => ({
        ...product,
        available: availability.get(product.id) !== false
      }))
    });
  } catch (error) {
    console.error('Error fetching admin settings:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve store settings.' });
  }
});

app.patch('/api/admin/settings', async (req, res) => {
  try {
    const { maxOrdersPerRound, products } = req.body;
    if (!Number.isInteger(maxOrdersPerRound) || maxOrdersPerRound < 1 || maxOrdersPerRound > 10000) {
      return res.status(400).json({
        success: false,
        message: 'The production limit must be a whole number between 1 and 10,000.'
      });
    }
    if (!Array.isArray(products)) {
      return res.status(400).json({ success: false, message: 'Product availability settings are required.' });
    }
    const validIds = new Set(PRODUCTS.map(product => product.id));
    if (products.some(product => !validIds.has(product.id) || typeof product.available !== 'boolean')) {
      return res.status(400).json({ success: false, message: 'Product availability settings are invalid.' });
    }

    const settings = await getStoreSettings();
    settings.maxOrdersPerRound = maxOrdersPerRound;
    settings.products = PRODUCTS.map(product => {
      const submitted = products.find(entry => entry.id === product.id);
      const existing = settings.products.find(entry => entry.id === product.id);
      return { id: product.id, available: submitted ? submitted.available : existing?.available !== false };
    });
    await settings.save();
    return res.status(200).json({
      success: true,
      message: 'Store settings saved.',
      maxOrdersPerRound: settings.maxOrdersPerRound,
      products: PRODUCTS.map(product => ({
        ...product,
        available: settings.products.find(entry => entry.id === product.id)?.available !== false
      }))
    });
  } catch (error) {
    console.error('Error updating admin settings:', error);
    return res.status(500).json({ success: false, message: 'Failed to save store settings.' });
  }
});

app.patch('/api/admin/products/:id/availability', async (req, res) => {
  try {
    const product = PRODUCTS.find(entry => entry.id === req.params.id);
    const available = req.body?.available;
    if (!product || typeof available !== 'boolean') {
      return res.status(400).json({ success: false, message: 'A valid product and availability value are required.' });
    }

    const settings = await getStoreSettings();
    let productSetting = settings.products.find(entry => entry.id === product.id);
    if (!productSetting) {
      settings.products.push({ id: product.id, available });
      productSetting = settings.products[settings.products.length - 1];
    } else {
      productSetting.available = available;
    }
    await settings.save();

    return res.status(200).json({
      success: true,
      product: { ...product, available: productSetting.available }
    });
  } catch (error) {
    console.error('Error updating product availability:', error);
    return res.status(500).json({ success: false, message: 'Failed to update product availability.' });
  }
});

app.get('/api/admin/production-rounds', async (req, res) => {
  try {
    const [rounds, orders] = await Promise.all([
      ProductionRound.find().lean(),
      Order.find({ status: { $ne: 'Cancelled' } }).select('deliveryDate subtotal status').lean()
    ]);
    const roundMap = new Map(rounds.map(round => [round.deliveryDate, round]));
    const dateSet = new Set([...roundMap.keys(), ...orders.map(order => order.deliveryDate)]);
    const result = [...dateSet].sort((left, right) => right.localeCompare(left)).map(deliveryDate => {
      const round = roundMap.get(deliveryDate);
      const dateOrders = orders.filter(order => order.deliveryDate === deliveryDate);
      const salesOrders = dateOrders.filter(order => RECOGNIZED_SALE_STATUSES.includes(order.status));
      return {
        deliveryDate,
        orderCount: round?.orderCount ?? dateOrders.length,
        productionCost: round?.productionCost ?? 0,
        salesOrderCount: salesOrders.length,
        sales: salesOrders.reduce((sum, order) => sum + Number(order.subtotal || 0), 0)
      };
    });
    return res.status(200).json({ success: true, rounds: result });
  } catch (error) {
    console.error('Error fetching production rounds:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve production records.' });
  }
});

function isValidCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

function validateExpensePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const expenseDate = typeof payload.expenseDate === 'string' ? payload.expenseDate : '';
  const category = typeof payload.category === 'string' ? payload.category : '';
  const description = typeof payload.description === 'string' ? payload.description.trim() : '';
  const amount = Number(payload.amount);

  if (
    !isValidCalendarDate(expenseDate) ||
    !EXPENSE_CATEGORIES.includes(category) ||
    !description ||
    description.length > 200 ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    return null;
  }
  return { expenseDate, category, description, amount };
}

app.get('/api/admin/expenses', async (req, res) => {
  try {
    const month = String(req.query.month || '');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return res.status(400).json({ success: false, message: 'Select a valid report month.' });
    }
    const [year, monthNumber] = month.split('-').map(Number);
    const startDate = `${month}-01`;
    const endDate = new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 10);
    const expenses = await Expense.find({
      expenseDate: { $gte: startDate, $lt: endDate }
    }).sort({ expenseDate: -1, createdAt: -1 }).lean();
    return res.status(200).json({ success: true, expenses });
  } catch (error) {
    console.error('Error fetching expense records:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve expense records.' });
  }
});

app.post('/api/admin/expenses', async (req, res) => {
  try {
    const expensePayload = validateExpensePayload(req.body);
    if (!expensePayload) {
      return res.status(400).json({ success: false, message: 'Enter a valid date, category, description, and positive amount.' });
    }
    const expense = await Expense.create(expensePayload);
    return res.status(201).json({ success: true, expense });
  } catch (error) {
    console.error('Error creating expense record:', error);
    return res.status(500).json({ success: false, message: 'Failed to save expense record.' });
  }
});

app.patch('/api/admin/expenses/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid expense record ID.' });
    }
    const expensePayload = validateExpensePayload(req.body);
    if (!expensePayload) {
      return res.status(400).json({ success: false, message: 'Enter a valid date, category, description, and positive amount.' });
    }
    const expense = await Expense.findById(req.params.id);
    if (!expense) {
      return res.status(404).json({ success: false, message: 'Expense record not found.' });
    }
    Object.assign(expense, expensePayload);
    await expense.save();
    return res.status(200).json({ success: true, expense });
  } catch (error) {
    console.error('Error updating expense record:', error);
    return res.status(500).json({ success: false, message: 'Failed to update expense record.' });
  }
});

app.delete('/api/admin/expenses/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid expense record ID.' });
    }
    const expense = await Expense.findById(req.params.id);
    if (!expense) {
      return res.status(404).json({ success: false, message: 'Expense record not found.' });
    }
    await expense.deleteOne();
    return res.status(200).json({ success: true, message: 'Expense record deleted.' });
  } catch (error) {
    console.error('Error deleting expense record:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete expense record.' });
  }
});

app.put('/api/admin/production-rounds/:deliveryDate/cost', async (req, res) => {
  try {
    const { deliveryDate } = req.params;
    const productionCost = Number(req.body.productionCost);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate) ||
      ![2, 6].includes(getDayOfWeek(deliveryDate)) ||
      !Number.isFinite(productionCost) ||
      productionCost < 0
    ) {
      return res.status(400).json({ success: false, message: 'Enter a valid production date and non-negative cost.' });
    }
    const existingOrders = await Order.countDocuments({
      deliveryDate,
      status: { $ne: 'Cancelled' }
    });
    const round = await ProductionRound.findOneAndUpdate(
      { deliveryDate },
      { $set: { productionCost }, $setOnInsert: { orderCount: existingOrders } },
      { new: true, upsert: true, runValidators: true }
    );
    return res.status(200).json({ success: true, round });
  } catch (error) {
    console.error('Error saving production cost:', error);
    return res.status(500).json({ success: false, message: 'Failed to save production cost.' });
  }
});

app.patch('/api/admin/orders/:id/status', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID.' });
    }
    const allowedStatuses = ['Pending Delivery Quote', 'Quote Sent', ...RECOGNIZED_SALE_STATUSES];
    if (!allowedStatuses.includes(req.body?.status)) {
      return res.status(400).json({ success: false, message: 'Select a valid order status.' });
    }
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    if (order.status === 'Cancelled') {
      return res.status(409).json({ success: false, message: 'Cancelled orders cannot be reactivated from this screen.' });
    }
    order.status = req.body.status;
    await order.save();
    return res.status(200).json({ success: true, order });
  } catch (error) {
    console.error('Error updating order status:', error);
    return res.status(500).json({ success: false, message: 'Failed to update order status.' });
  }
});

// ------------------------------------
// 4. ADMIN LOGIN
// ------------------------------------

app.post('/api/admin/login', (req, res) => {
  const { passcode } = req.body;
  const adminSecret = process.env.ADMIN_PASSCODE || 'iyaalaje1';

  if (passcode === adminSecret) {
    return res.status(200).json({
      success: true,
      message: 'Access granted!',
      token: createAdminToken()
    });
  }

  return res.status(401).json({
    success: false,
    message: 'Incorrect passcode. Access denied.'
  });
});

// ------------------------------------
// 5. NEWSLETTER: SUBSCRIBE
// ------------------------------------

app.post('/api/newsletter/subscribe', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email || !email.includes('@')) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existing = await Subscriber.findOne({
      email: normalizedEmail
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'You are already subscribed to our newsletter!'
      });
    }

    const newSubscriber = new Subscriber({
      email: normalizedEmail
    });

    await newSubscriber.save();

    return res.status(201).json({
      success: true,
      message: 'Thank you for subscribing to Pomona!'
    });

  } catch (error) {
    console.error('Newsletter error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error. Please try again later.'
    });
  }
});

// ------------------------------------
// 6. ADMIN: FETCH SUBSCRIBERS
// ------------------------------------

app.get('/api/admin/subscribers', async (req, res) => {
  try {
    const subscribers = await Subscriber.find().sort({
      subscribedAt: -1
    });

    return res.status(200).json({
      success: true,
      subscribers
    });

  } catch (error) {
    console.error('Fetch subscribers error:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve subscribers.'
    });
  }
});

// ------------------------------------
// DATABASE CONNECTION & START SERVER
// ------------------------------------

mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('✅ Connected to MongoDB successfully!');

    app.listen(PORT, () => {
      console.log(
        `🚀 Pomona Backend Server running on http://localhost:${PORT}`
      );
    });
  })
  .catch((error) => {
    console.error('❌ MongoDB Connection Error:', error);
  });
