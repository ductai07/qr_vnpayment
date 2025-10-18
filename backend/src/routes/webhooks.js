const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const Product = require('../models/Product');
const MoMoPayment = require('../services/MoMoPayment');
const PayOSPayment = require('../services/PayOSPayment');
const crypto = require('crypto');
const qs = require('qs');

// Initialize payment services
const momoPayment = new MoMoPayment();
const payosPayment = new PayOSPayment();

// Function to sort object keys (for general use)
function sortObject(obj) {
  const sorted = {};
  const keys = Object.keys(obj).sort();
  keys.forEach(key => {
    sorted[key] = obj[key];
  });
  return sorted;
}

// POST /api/webhooks/momo - MoMo payment return/IPN
router.post('/momo', async (req, res) => {
  try {
    console.log('MoMo webhook received:', req.body);
    
    const verification = momoPayment.verifyCallback(req.body);
    
    if (!verification.isValid) {
      console.error('Invalid MoMo signature');
      return res.status(200).json({
        resultCode: 97,
        message: 'Invalid signature'
      });
    }
    
    const order = Order.getOrderById(verification.orderId);
    if (!order) {
      console.error('Order not found:', verification.orderId);
      return res.status(200).json({
        resultCode: 1,
        message: 'Order not found'
      });
    }
    
    if (verification.isSuccess) {
      // Payment successful
      Order.updateOrderStatus(verification.orderId, 'completed', {
        ...order.paymentInfo,
        transactionId: verification.transactionId,
        completedAt: new Date().toISOString(),
        verified: true,
        payType: verification.payType
      });
      
      // Update product stock
      order.items.forEach(item => {
        Product.updateStock(item.id, item.qty);
      });
      
      console.log('MoMo payment completed for order:', verification.orderId);
    } else {
      // Payment failed
      Order.updateOrderStatus(verification.orderId, 'failed', {
        ...order.paymentInfo,
        failedAt: new Date().toISOString(),
        verified: true,
        resultCode: verification.resultCode,
        message: verification.message
      });
      
      console.log('MoMo payment failed for order:', verification.orderId);
    }
    
    res.status(200).json({
      resultCode: 0,
      message: 'success'
    });
    
  } catch (error) {
    console.error('MoMo webhook error:', error);
    res.status(200).json({
      resultCode: 99,
      message: 'Internal server error'
    });
  }
});

// GET /api/webhooks/momo - MoMo return URL (for redirect)
router.get('/momo', async (req, res) => {
  try {
    console.log('MoMo return URL received:', req.query);
    console.log('MoMo query params:', {
      resultCode: req.query.resultCode,
      orderId: req.query.orderId,
      message: req.query.message,
      transId: req.query.transId
    });
    
    const verification = momoPayment.verifyCallback(req.query);
    
    if (!verification.isValid) {
      console.error('Invalid MoMo signature on return');
      return res.redirect(`${process.env.FRONTEND_URL}/payment/result?status=error&message=Invalid signature`);
    }
    
    const orderId = verification.orderId;
    const resultCode = parseInt(verification.resultCode);
    
    if (verification.isSuccess) {
      // resultCode = 0: Thanh toán thành công
      console.log('MoMo payment successful for order:', orderId, '- ResultCode:', resultCode);
      
      // Cập nhật trạng thái đơn hàng
      const order = Order.updateOrderStatus(orderId, 'completed', {
        method: 'momo',
        transactionId: verification.transactionId,
        paidAt: new Date().toISOString(),
        resultCode: verification.resultCode,
        message: verification.message
      });
      
      if (order) {
        console.log('Order status updated to completed:', orderId);
      }
      
      res.redirect(`${process.env.FRONTEND_URL}/payment/result?status=success&orderId=${orderId}`);
    } else if (resultCode === 8000 || resultCode === 9000) {
      // resultCode 8000: Đang xử lý
      // resultCode 9000: Đang chờ xác nhận
      console.log('MoMo payment is processing for order:', orderId, '- ResultCode:', resultCode, 'Message:', verification.message);
      
      // Giữ trạng thái pending
      Order.updateOrderStatus(orderId, 'pending', {
        method: 'momo',
        transactionId: verification.transactionId,
        resultCode: verification.resultCode,
        message: verification.message,
        updatedAt: new Date().toISOString()
      });
      
      res.redirect(`${process.env.FRONTEND_URL}/payment/result?status=failed&orderId=${orderId}&message=Đang xử lý thanh toán`);
    } else {
      // Các trường hợp khác: 3000, 6000, 7000, etc. → failed
      console.log('MoMo payment failed for order:', orderId, '- ResultCode:', resultCode, 'Message:', verification.message);
      
      // Cập nhật trạng thái thất bại
      Order.updateOrderStatus(orderId, 'failed', {
        method: 'momo',
        transactionId: verification.transactionId,
        failedAt: new Date().toISOString(),
        resultCode: verification.resultCode,
        message: verification.message,
        reason: momoPayment.getResultMessage(resultCode)
      });
      
      res.redirect(`${process.env.FRONTEND_URL}/payment/result?status=failed&orderId=${orderId}&message=${encodeURIComponent(verification.message)}`);
    }
    
  } catch (error) {
    console.error('MoMo return URL error:', error);
    res.redirect(`${process.env.FRONTEND_URL}/payment/result?status=error&message=Internal server error`);
  }
});

// POST /api/webhooks/payos - PayOS webhook (IPN)
router.post('/payos', async (req, res) => {
  try {
    console.log('PayOS webhook received:', req.body);
    
    const verification = payosPayment.verifyWebhook(req.body);
    
    if (!verification.isValid) {
      console.error('Invalid PayOS webhook signature');
      return res.status(200).json({
        error: -1,
        message: 'Invalid signature',
        data: null
      });
    }
    
    // Tìm order theo orderCode (PayOS trả về orderCode)
    // Cần tìm order có chứa orderCode này trong paymentInfo
    const allOrders = Order.getAllOrders();
    const order = allOrders.find(o => 
      o.paymentInfo && o.paymentInfo.orderCode === verification.orderCode
    );
    
    if (!order) {
      console.error('Order not found for orderCode:', verification.orderCode);
      return res.status(200).json({
        error: -1,
        message: 'Order not found',
        data: null
      });
    }
    
    if (verification.isSuccess) {
      // Payment successful
      Order.updateOrderStatus(order.id, 'completed', {
        ...order.paymentInfo,
        orderCode: verification.orderCode,
        transactionDateTime: verification.transactionDateTime,
        completedAt: new Date().toISOString(),
        verified: true,
        code: verification.code,
        reference: verification.reference
      });
      
      // Update product stock
      order.items.forEach(item => {
        Product.updateStock(item.id, item.qty);
      });
      
      console.log('PayOS payment completed for order:', order.id);
    } else {
      // Payment failed
      Order.updateOrderStatus(order.id, 'failed', {
        ...order.paymentInfo,
        orderCode: verification.orderCode,
        failedAt: new Date().toISOString(),
        verified: true,
        code: verification.code,
        desc: verification.desc
      });
      
      console.log('PayOS payment failed for order:', order.id);
    }
    
    res.status(200).json({
      error: 0,
      message: 'success',
      data: null
    });
    
  } catch (error) {
    console.error('PayOS webhook error:', error);
    res.status(200).json({
      error: -1,
      message: 'Internal server error',
      data: null
    });
  }
});

// GET /api/webhooks/payos - PayOS return URL (for redirect)
router.get('/payos', async (req, res) => {
  try {
    console.log('PayOS return URL received:', req.query);
    console.log('PayOS query params:', {
      code: req.query.code,
      id: req.query.id,
      cancel: req.query.cancel,
      status: req.query.status,
      orderCode: req.query.orderCode
    });
    
    const { code, id, cancel, status, orderCode } = req.query;
    
    // Tìm order theo orderCode
    const allOrders = Order.getAllOrders();
    const order = allOrders.find(o => 
      o.paymentInfo && o.paymentInfo.orderCode === Number(orderCode)
    );
    
    if (!order) {
      console.error('Order not found for orderCode:', orderCode);
      return res.redirect(`${process.env.FRONTEND_URL}/payment/result?status=error&message=Order not found`);
    }
    
    // IMPORTANT: Check for cancellation FIRST before checking success
    // PayOS trả về cancel=true hoặc status=CANCELLED khi user hủy thanh toán
    if (cancel === 'true' || status === 'CANCELLED') {
      console.log('PayOS payment cancelled for order:', order.id, '- Cancel:', cancel, 'Status:', status);
      
      Order.updateOrderStatus(order.id, 'failed', {
        ...order.paymentInfo,
        orderCode: orderCode,
        cancelledAt: new Date().toISOString(),
        code: code,
        status: status,
        reason: 'Payment cancelled by user'
      });
      
      res.redirect(`${process.env.FRONTEND_URL}/payment/result?status=cancelled&orderId=${order.id}&message=Payment cancelled`);
    } else if (code === '00' || status === 'PAID') {
      // Check if payment was successful based on status
      console.log('PayOS payment successful for order:', order.id, '- Code:', code, 'Status:', status);
      
      // Update order status
      Order.updateOrderStatus(order.id, 'completed', {
        ...order.paymentInfo,
        orderCode: orderCode,
        method: 'payos',
        paidAt: new Date().toISOString(),
        code: code,
        status: status,
        paymentLinkId: id
      });
      
      res.redirect(`${process.env.FRONTEND_URL}/payment/result?status=success&orderId=${order.id}`);
    } else {
      console.log('PayOS payment failed for order:', order.id, '- Code:', code, 'Status:', status);
      res.redirect(`${process.env.FRONTEND_URL}/payment/result?status=failed&orderId=${order.id}&message=${status || 'Payment failed'}`);
    }
    
  } catch (error) {
    console.error('PayOS return URL error:', error);
    res.redirect(`${process.env.FRONTEND_URL}/payment/result?status=error&message=Internal server error`);
  }
});

module.exports = router;