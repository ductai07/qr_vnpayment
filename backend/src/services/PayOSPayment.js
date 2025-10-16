// PayOS SDK exports PayOS class as a named export
const { PayOS } = require('@payos/node');

class PayOSPayment {
  constructor() {
    // Validate required environment variables
    if (!process.env.PAYOS_CLIENT_ID || !process.env.PAYOS_API_KEY || !process.env.PAYOS_CHECKSUM_KEY) {
      console.warn('⚠️ Missing PayOS environment variables. PayOS payment will be disabled.');
      this.enabled = false;
      return;
    }

    try {
      // Initialize PayOS client
      // Note: PayOS constructor takes (clientId, apiKey, checksumKey)
      this.payOSClient = new PayOS(
        process.env.PAYOS_CLIENT_ID,
        process.env.PAYOS_API_KEY,
        process.env.PAYOS_CHECKSUM_KEY
      );
      this.enabled = true;
      this.enableLog = true;

      console.log('🚀 PayOSPayment initialized successfully');
      console.log('- Client ID:', process.env.PAYOS_CLIENT_ID.substring(0, 6) + '...');
    } catch (error) {
      console.error('❌ Failed to initialize PayOS:', error.message);
      console.error('Error details:', error);
      this.enabled = false;
    }
  }

  /**
   * Kiểm tra PayOS có được kích hoạt hay không
   */
  isEnabled() {
    return this.enabled;
  }

  /**
   * Tạo link thanh toán PayOS
   * @param {Object} orderInfo - Thông tin đơn hàng
   * @returns {Object} - Kết quả tạo link thanh toán
   */
  async createPayment(orderInfo) {
    try {
      if (!this.enabled) {
        throw new Error('PayOS is not enabled. Please check environment variables.');
      }

      const {
        orderId,
        amount,
        orderInfo: description,
        returnUrl,
        cancelUrl
      } = orderInfo;

      // Validate input parameters
      if (!orderId || !amount || !description) {
        throw new Error('Missing required payment parameters: orderId, amount, orderInfo');
      }

      // Validate amount
      if (!Number.isInteger(amount) || amount <= 0) {
        throw new Error('Invalid amount: must be a positive integer');
      }

      // Tạo order code (6 số cuối của timestamp)
      const orderCode = Number(String(new Date().getTime()).slice(-6));

      // Prepare payment data theo format PayOS
      const paymentData = {
        orderCode: orderCode,
        amount: amount,
        description: description,
        returnUrl: returnUrl || `${process.env.FRONTEND_URL}/payment/result`,
        cancelUrl: cancelUrl || `${process.env.FRONTEND_URL}/payment/result`
      };

      // Debug logging
      if (this.enableLog) {
        console.log('=== PayOS Payment Creation ===');
        console.log('Order ID:', orderId);
        console.log('Order Code:', orderCode);
        console.log('Amount:', amount);
        console.log('Description:', description);
        console.log('Payment Data:', JSON.stringify(paymentData, null, 2));
        console.log('==============================');
      }

      // Gọi PayOS API để tạo payment link
      // PayOS SDK sử dụng paymentRequests.create() thay vì createPaymentLink()
      const paymentLinkResponse = await this.payOSClient.paymentRequests.create(paymentData);

      if (this.enableLog) {
        console.log('=== PayOS API Response ===');
        console.log('Response:', JSON.stringify(paymentLinkResponse, null, 2));
        console.log('Response Keys:', Object.keys(paymentLinkResponse));
        console.log('==========================');
      }

      // Check if request was successful
      if (paymentLinkResponse && paymentLinkResponse.checkoutUrl) {
        // PayOS response structure - lấy từ root level
        const checkoutUrl = paymentLinkResponse.checkoutUrl;
        const qrCode = paymentLinkResponse.qrCode;
        const bin = paymentLinkResponse.bin;
        const accountNumber = paymentLinkResponse.accountNumber;
        const accountName = paymentLinkResponse.accountName;
        
        if (this.enableLog) {
          console.log('=== Extracted PayOS Data ===');
          console.log('Checkout URL:', checkoutUrl);
          console.log('Account Number:', accountNumber || 'N/A');
          console.log('Account Name:', accountName || 'N/A');
          console.log('BIN:', bin || 'N/A');
          console.log('============================');
        }
        
        return {
          success: true,
          payUrl: checkoutUrl,
          data: {
            orderId: orderId,
            orderCode: orderCode,
            amount: amount,
            checkoutUrl: checkoutUrl,
            bin: bin || null,
            accountNumber: accountNumber || null,
            accountName: accountName || null
          }
        };
      } else {
        throw new Error('PayOS API did not return a valid checkout URL');
      }

    } catch (error) {
      console.error('❌ PayOS Payment Creation Error:', error.message);
      
      if (error.response) {
        console.error('Response Status:', error.response.status);
        console.error('Response Data:', error.response.data);
      }
      
      // Return a more user-friendly error
      const friendlyError = this.getFriendlyError(error);
      throw new Error(friendlyError);
    }
  }

  /**
   * Lấy thông tin payment link
   * @param {string} orderCode - Mã đơn hàng PayOS
   * @returns {Object} - Thông tin payment
   */
  async getPaymentLinkInformation(orderCode) {
    try {
      if (!this.enabled) {
        throw new Error('PayOS is not enabled');
      }

      if (!orderCode) {
        throw new Error('Missing orderCode');
      }

      if (this.enableLog) {
        console.log('=== PayOS Get Payment Info ===');
        console.log('Order Code:', orderCode);
        console.log('==============================');
      }

      const paymentInfo = await this.payOSClient.paymentRequests.get(orderCode);

      if (this.enableLog) {
        console.log('=== PayOS Payment Info ===');
        console.log('Status:', paymentInfo.status);
        console.log('Amount:', paymentInfo.amount);
        console.log('==========================');
      }

      return paymentInfo;

    } catch (error) {
      console.error('❌ PayOS Get Payment Info Error:', error.message);
      throw error;
    }
  }

  /**
   * Xác thực webhook từ PayOS
   * @param {Object} webhookData - Data từ PayOS webhook
   * @returns {Object} - Kết quả xác thực
   */
  verifyWebhook(webhookData) {
    try {
      if (!this.enabled) {
        return {
          isValid: false,
          isSuccess: false,
          message: 'PayOS is not enabled'
        };
      }

      if (!webhookData) {
        return {
          isValid: false,
          isSuccess: false,
          message: 'No webhook data provided'
        };
      }

      if (this.enableLog) {
        console.log('=== PayOS Webhook Verification ===');
        console.log('Webhook Data:', JSON.stringify(webhookData, null, 2));
        console.log('===================================');
      }

      // Verify webhook data using PayOS SDK
      const verifiedData = this.payOSClient.webhooks.verify(webhookData);

      if (!verifiedData) {
        return {
          isValid: false,
          isSuccess: false,
          message: 'Invalid webhook signature'
        };
      }

      // Check if payment is successful (code 00 is success)
      const isSuccess = verifiedData.code === '00';

      if (this.enableLog) {
        console.log('=== PayOS Webhook Result ===');
        console.log('Valid:', !!verifiedData);
        console.log('Success:', isSuccess);
        console.log('Order Code:', verifiedData.orderCode);
        console.log('Amount:', verifiedData.amount);
        console.log('============================');
      }

      return {
        isValid: true,
        isSuccess: isSuccess,
        orderCode: verifiedData.orderCode,
        amount: verifiedData.amount,
        description: verifiedData.description,
        transactionDateTime: verifiedData.transactionDateTime,
        reference: verifiedData.reference,
        code: verifiedData.code,
        desc: verifiedData.desc
      };

    } catch (error) {
      console.error('❌ PayOS Webhook Verification Error:', error.message);
      return {
        isValid: false,
        isSuccess: false,
        message: error.message
      };
    }
  }

  /**
   * Hủy payment link
   * @param {string} orderCode - Mã đơn hàng PayOS
   * @param {string} cancellationReason - Lý do hủy
   * @returns {Object} - Kết quả hủy
   */
  async cancelPaymentLink(orderCode, cancellationReason) {
    try {
      if (!this.enabled) {
        throw new Error('PayOS is not enabled');
      }

      if (!orderCode) {
        throw new Error('Missing orderCode');
      }

      if (this.enableLog) {
        console.log('=== PayOS Cancel Payment ===');
        console.log('Order Code:', orderCode);
        console.log('Reason:', cancellationReason);
        console.log('============================');
      }

      const result = await this.payOSClient.paymentRequests.cancel(
        orderCode,
        cancellationReason || 'Customer cancelled payment'
      );

      if (this.enableLog) {
        console.log('=== PayOS Cancel Result ===');
        console.log('Result:', JSON.stringify(result, null, 2));
        console.log('============================');
      }

      return result;

    } catch (error) {
      console.error('❌ PayOS Cancel Payment Error:', error.message);
      throw error;
    }
  }

  /**
   * Get friendly error message
   * @param {Error} error - The error object
   * @returns {string} - Friendly error message
   */
  getFriendlyError(error) {
    if (error.code === 'ECONNABORTED') {
      return 'PayOS API timeout - Vui lòng thử lại sau';
    } else if (error.code === 'ECONNREFUSED') {
      return 'Không thể kết nối đến PayOS API - Vui lòng kiểm tra kết nối mạng';
    } else if (error.code === 'ENOTFOUND') {
      return 'Không tìm thấy PayOS API server - Vui lòng kiểm tra cấu hình';
    } else if (error.response && error.response.data) {
      return error.response.data.message || 'Lỗi từ PayOS API';
    } else {
      return error.message || 'Lỗi không xác định từ PayOS API';
    }
  }
}

module.exports = PayOSPayment;

