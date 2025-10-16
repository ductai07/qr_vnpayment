import React, { useState, useEffect } from 'react';
import { apiService } from '../services/api';
import { useNavigate } from 'react-router-dom';
import Loading from './Loading';

function PayOSQRPayment({ orderData, onSuccess, onError }) {
  const [loading, setLoading] = useState(false);
  const [paymentData, setPaymentData] = useState(null);
  const [orderId, setOrderId] = useState(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [error, setError] = useState(null);
  const [countdown, setCountdown] = useState(300); // 5 phút
  const navigate = useNavigate();

  // State cho success message
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [redirectCountdown, setRedirectCountdown] = useState(3);

  // Kiểm tra trạng thái thanh toán định kỳ
  useEffect(() => {
    if (!orderId || !paymentData) return;

    const checkInterval = setInterval(async () => {
      try {
        setCheckingStatus(true);
        const response = await apiService.getPaymentStatus(orderId);
        
        if (response.data.status === 'completed') {
          clearInterval(checkInterval);
          setPaymentSuccess(true);
          if (onSuccess) {
            onSuccess(orderId);
          }
        } else if (response.data.status === 'failed' || response.data.status === 'cancelled') {
          clearInterval(checkInterval);
          if (onError) {
            onError('Payment failed or cancelled');
          }
        }
      } catch (err) {
        // Chỉ log error, không set error state để tránh gây phiền
        console.debug('Payment status check:', err.message);
      } finally {
        setCheckingStatus(false);
      }
    }, 5000); // Check mỗi 5 giây (tăng từ 3s để giảm tải)

    return () => clearInterval(checkInterval);
  }, [orderId, paymentData, navigate, onSuccess, onError]);

  // Countdown và redirect về trang chủ khi thanh toán thành công
  useEffect(() => {
    if (!paymentSuccess) return;

    const countdownInterval = setInterval(() => {
      setRedirectCountdown(prev => {
        if (prev <= 1) {
          clearInterval(countdownInterval);
          navigate('/'); // Redirect về trang chủ
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(countdownInterval);
  }, [paymentSuccess, navigate]);

  // Countdown timer
  useEffect(() => {
    if (!paymentData || countdown <= 0) return;

    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          // Hết thời gian
          setError('Hết thời gian thanh toán. Vui lòng thử lại.');
          if (onError) {
            onError('Payment timeout');
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [paymentData, countdown, onError]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleCreatePayment = async () => {
    if (!orderData) {
      setError('Thiếu thông tin đơn hàng');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // 1. Tạo order
      const orderResponse = await apiService.createOrder(orderData);
      
      if (!orderResponse.success) {
        throw new Error(orderResponse.error || 'Không thể tạo đơn hàng');
      }

      const newOrderId = orderResponse.data.id;
      setOrderId(newOrderId);

      // 2. Tạo payment link với PayOS
      const paymentResponse = await apiService.createPayment(newOrderId, 'payos');

      if (!paymentResponse.success) {
        throw new Error(paymentResponse.error || 'Không thể tạo link thanh toán');
      }

      // 3. Lưu thông tin payment
      const payosData = {
        orderId: newOrderId,
        orderCode: paymentResponse.data.orderCode,
        amount: paymentResponse.data.amount,
        checkoutUrl: paymentResponse.data.checkoutUrl || paymentResponse.data.payUrl
      };

      console.log('=== PayOS Payment Created ===');
      console.log('Order ID:', newOrderId);
      console.log('Order Code:', paymentResponse.data.orderCode);
      console.log('Checkout URL:', payosData.checkoutUrl);
      console.log('Amount:', payosData.amount);
      console.log('===========================');
      
      setPaymentData(payosData);

    } catch (err) {
      console.error('Error creating payment:', err);
      setError(err.message || 'Có lỗi xảy ra khi tạo thanh toán');
      if (onError) {
        onError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRetry = () => {
    setError(null);
    setPaymentData(null);
    setOrderId(null);
    setCountdown(300);
  };

  const handleOpenCheckout = () => {
    if (paymentData?.checkoutUrl) {
      window.open(paymentData.checkoutUrl, '_blank');
    }
  };

  // Hiển thị success message
  if (paymentSuccess) {
    return (
      <div className="card">
        <div style={{ textAlign: 'center', padding: '40px 20px' }}>
          <div style={{ 
            fontSize: '80px', 
            marginBottom: '24px',
            animation: 'bounce 0.6s ease-in-out'
          }}>✅</div>
          <h2 style={{ color: 'var(--success)', marginBottom: '16px' }}>
            Thanh toán thành công!
          </h2>
          <p className="text-muted" style={{ fontSize: '16px', marginBottom: '24px' }}>
            Cảm ơn bạn đã mua hàng. Đơn hàng của bạn đang được xử lý.
          </p>
          <div style={{
            padding: '16px',
            background: 'var(--success-bg)',
            borderRadius: '8px',
            border: '1px solid var(--success)',
            marginBottom: '24px'
          }}>
            <p style={{ fontSize: '14px', margin: 0 }}>
              Tự động chuyển về trang chủ sau <strong style={{ fontSize: '20px', color: 'var(--success)' }}>{redirectCountdown}</strong> giây
            </p>
          </div>
          <button 
            className="btn" 
            onClick={() => navigate('/')}
            style={{ minWidth: '200px' }}
          >
            Về trang chủ ngay
          </button>
        </div>
      </div>
    );
  }

  // Hiển thị error
  if (error) {
    return (
      <div className="card">
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>⚠️</div>
          <h3 style={{ color: 'var(--error)', marginBottom: '12px' }}>Lỗi thanh toán</h3>
          <p className="text-muted" style={{ marginBottom: '20px' }}>{error}</p>
          <button className="btn" onClick={handleRetry}>
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  // Hiển thị QR code và thông tin thanh toán
  if (paymentData) {
    return (
      <div className="card">
        <h3 style={{ textAlign: 'center', marginBottom: '24px' }}>
          Thanh toán qua PayOS
        </h3>

        {/* Thông tin thanh toán */}
        <div className="card" style={{ 
          textAlign: 'center',
          marginBottom: '24px',
          padding: '40px 20px'
        }}>
          <div style={{ fontSize: '64px', marginBottom: '16px' }}>💳</div>
          <h4 style={{ marginBottom: '12px' }}>Thanh toán PayOS</h4>
          <p className="text-muted" style={{ fontSize: '14px', marginBottom: '24px' }}>
            Nhấn nút bên dưới để mở trang thanh toán an toàn
          </p>
          {paymentData.checkoutUrl && (
            <button 
              className="btn"
              onClick={handleOpenCheckout}
              style={{ width: '100%', maxWidth: '400px', fontSize: '16px', padding: '14px 24px' }}
            >
              🔗 Mở trang thanh toán PayOS
            </button>
          )}
        </div>

        {/* Chi tiết đơn hàng */}
        <div className="card" style={{ marginBottom: '24px' }}>
          <h4 style={{ marginBottom: '16px' }}>Chi tiết đơn hàng</h4>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="flex justify-between">
              <strong>Số tiền:</strong>
              <span style={{ fontSize: '20px', color: 'var(--primary)', fontWeight: 'bold' }}>
                {paymentData.amount?.toLocaleString()} VND
              </span>
            </div>

            {paymentData.orderCode && (
              <div className="flex justify-between">
                <strong>Mã đơn hàng:</strong>
                <span style={{ fontFamily: 'monospace', fontSize: '14px' }}>
                  {paymentData.orderCode}
                </span>
              </div>
            )}

            <div style={{ 
              marginTop: '12px', 
              padding: '12px', 
              background: 'var(--warning-bg)',
              border: '1px solid var(--warning)',
              borderRadius: '6px'
            }}>
              <div className="flex justify-between align-center">
                <span>⏰ Thời gian còn lại:</span>
                <strong style={{ fontSize: '18px', color: 'var(--warning)' }}>
                  {formatTime(countdown)}
                </strong>
              </div>
            </div>
          </div>
        </div>

        {/* Status indicator */}
        {checkingStatus && (
          <div style={{ 
            textAlign: 'center', 
            padding: '16px', 
            background: 'var(--primary-bg)', 
            borderRadius: '8px',
            marginBottom: '16px'
          }}>
            <div className="flex justify-center align-center gap-2">
              <div className="loading" style={{ width: '16px', height: '16px' }}></div>
              <span>Đang kiểm tra trạng thái thanh toán...</span>
            </div>
          </div>
        )}

        {/* Instructions */}
        <div className="card" style={{ background: 'var(--info-bg)', border: '1px solid var(--info)' }}>
          <h4 style={{ marginBottom: '12px' }}>📌 Hướng dẫn thanh toán</h4>
          <ol style={{ 
            paddingLeft: '20px', 
            margin: 0, 
            fontSize: '14px',
            lineHeight: '1.8'
          }}>
            <li>Nhấn nút "Mở trang thanh toán PayOS" ở trên</li>
            <li>Chọn phương thức thanh toán (QR Code hoặc chuyển khoản)</li>
            <li>Quét mã QR bằng app ngân hàng hoặc nhập thông tin chuyển khoản</li>
            <li>Xác nhận thanh toán</li>
            <li>Hệ thống sẽ tự động cập nhật khi thanh toán thành công</li>
          </ol>
        </div>

        {/* Action buttons */}
        <div style={{ 
          display: 'flex', 
          gap: '12px', 
          justifyContent: 'center',
          marginTop: '24px' 
        }}>
          <button className="btn ghost" onClick={handleRetry}>
            Hủy thanh toán
          </button>
        </div>
      </div>
    );
  }

  // Màn hình mặc định - nút tạo thanh toán
  return (
    <div className="card">
      <div style={{ textAlign: 'center', padding: '40px 20px' }}>
        {loading ? (
          <Loading text="Đang tạo link thanh toán..." />
        ) : (
          <>
            <div style={{ fontSize: '64px', marginBottom: '16px' }}>💳</div>
            <h3 style={{ marginBottom: '12px' }}>Thanh toán qua PayOS</h3>
            <p className="text-muted" style={{ marginBottom: '24px', fontSize: '14px' }}>
              Thanh toán nhanh chóng và an toàn qua cổng PayOS
            </p>
            <button className="btn" onClick={handleCreatePayment}>
              Tạo link thanh toán
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default PayOSQRPayment;
