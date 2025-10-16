import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { apiService } from '../services/api';
import Loading from '../components/Loading';

function PayOSPaymentPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  
  const [paymentData, setPaymentData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(null);
  const [countdown, setCountdown] = useState(300); // 5 phút
  
  const orderId = searchParams.get('orderId');
  const orderCode = searchParams.get('orderCode');

  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [redirectCountdown, setRedirectCountdown] = useState(3);

  // Hàm kiểm tra trạng thái thanh toán
  const checkPaymentStatus = useCallback(async () => {
    if (!orderId) return;
    
    try {
      setChecking(true);
      const response = await apiService.getPaymentStatus(orderId);
      
      if (response.data.status === 'completed') {
        // Thanh toán thành công - hiển thị success và redirect về trang chủ
        setPaymentSuccess(true);
      } else if (response.data.status === 'failed') {
        // Thanh toán thất bại
        navigate(`/payment/result?status=failed&orderId=${orderId}`);
      } else if (response.data.status === 'cancelled') {
        // Thanh toán bị hủy
        navigate(`/payment/result?status=cancelled&orderId=${orderId}`);
      }
    } catch (error) {
      console.debug('Payment status check:', error.message);
    } finally {
      setChecking(false);
    }
  }, [orderId, navigate]);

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

  // Load payment data
  useEffect(() => {
    const loadPaymentData = async () => {
      if (!orderId) {
        setError('Không tìm thấy thông tin đơn hàng');
        setLoading(false);
        return;
      }

      try {
        // Lấy dữ liệu PayOS từ localStorage
        const savedPaymentData = localStorage.getItem('payos_payment_data');
        let payosData = null;
        
        if (savedPaymentData) {
          try {
            payosData = JSON.parse(savedPaymentData);
            // Xóa sau khi lấy xong
            localStorage.removeItem('payos_payment_data');
          } catch (e) {
            console.error('Error parsing payment data:', e);
          }
        }

        // Lấy thông tin order từ API
        const response = await apiService.getPaymentStatus(orderId);
        
        // Merge với dữ liệu PayOS
        const mergedData = {
          ...response.data,
          paymentInfo: {
            ...response.data.paymentInfo,
            qrCode: payosData?.qrCode || response.data.paymentInfo?.qrCode,
            accountNumber: payosData?.accountNumber || response.data.paymentInfo?.accountNumber,
            accountName: payosData?.accountName || response.data.paymentInfo?.accountName,
            bin: payosData?.bin || response.data.paymentInfo?.bin,
            orderCode: payosData?.orderCode || response.data.paymentInfo?.orderCode,
            checkoutUrl: payosData?.checkoutUrl || response.data.paymentInfo?.checkoutUrl
          }
        };
        
        console.log('DEBUG - PayOS Data from localStorage:', payosData);
        console.log('DEBUG - Response data:', response.data);
        console.log('DEBUG - Merged Data:', mergedData);
        console.log('DEBUG - QR Code available:', !!mergedData.paymentInfo?.qrCode);
        console.log('DEBUG - QR Code value:', mergedData.paymentInfo?.qrCode);
        
        setPaymentData(mergedData);
        setLoading(false);
      } catch (error) {
        console.error('Error loading payment data:', error);
        setError('Không thể tải thông tin thanh toán');
        setLoading(false);
      }
    };

    loadPaymentData();
  }, [orderId]);

  // Auto check payment status mỗi 3 giây
  useEffect(() => {
    if (!orderId || loading) return;

    const interval = setInterval(() => {
      checkPaymentStatus();
    }, 3000); // Kiểm tra mỗi 3 giây

    return () => clearInterval(interval);
  }, [orderId, loading, checkPaymentStatus]);

  // Countdown timer
  useEffect(() => {
    if (loading || countdown <= 0) return;

    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          // Hết thời gian - chuyển về trang kết quả
          navigate(`/payment/result?status=cancelled&orderId=${orderId}&message=Payment timeout`);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [loading, countdown, orderId, navigate]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleCancel = () => {
    navigate(`/payment/result?status=cancelled&orderId=${orderId}&message=User cancelled payment`);
  };

  if (loading) {
    return <Loading text="Đang tải thông tin thanh toán..." />;
  }

  if (paymentSuccess) {
    return (
      <div className="card">
        <div style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ 
            fontSize: '100px', 
            marginBottom: '24px',
            animation: 'bounce 0.6s ease-in-out'
          }}>✅</div>
          <h1 style={{ color: 'var(--success)', marginBottom: '16px', fontSize: '32px' }}>
            Thanh toán thành công!
          </h1>
          <p className="text-muted" style={{ fontSize: '18px', marginBottom: '32px' }}>
            Cảm ơn bạn đã mua hàng. Đơn hàng của bạn đang được xử lý.
          </p>
          <div style={{
            padding: '20px',
            background: 'var(--success-bg)',
            borderRadius: '12px',
            border: '2px solid var(--success)',
            marginBottom: '32px',
            maxWidth: '500px',
            margin: '0 auto 32px'
          }}>
            <p style={{ fontSize: '16px', margin: 0 }}>
              Tự động chuyển về trang chủ sau{' '}
              <strong style={{ fontSize: '28px', color: 'var(--success)' }}>
                {redirectCountdown}
              </strong>
              {' '}giây
            </p>
          </div>
          <button 
            className="btn" 
            onClick={() => navigate('/')}
            style={{ minWidth: '250px', fontSize: '16px', padding: '14px 32px' }}
          >
            🏠 Về trang chủ ngay
          </button>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card text-center">
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>❌</div>
        <h2 style={{ color: 'var(--error)' }}>Lỗi</h2>
        <p className="text-muted">{error}</p>
        <button className="btn mt-3" onClick={() => navigate('/')}>
          Về trang chủ
        </button>
      </div>
    );
  }

  return (
    <div className="card">
      <div style={{ textAlign: 'center', marginBottom: '24px' }}>
        <h2>Thanh toán qua PayOS</h2>
        <p className="text-muted">Vui lòng quét mã QR hoặc chuyển khoản để hoàn tất thanh toán</p>
      </div>

      {/* QR Code Section */}
      <div className="payment-grid" style={{ 
        display: 'grid', 
        gridTemplateColumns: '1fr 1fr', 
        gap: '24px',
        marginBottom: '24px'
      }}>
        {/* Left: QR Code */}
        <div className="card" style={{ textAlign: 'center' }}>
          <h3 style={{ marginBottom: '16px' }}>Quét mã QR</h3>
          
          {paymentData?.paymentInfo?.qrCode ? (
            <div>
              <div style={{ 
                display: 'inline-block',
                padding: '16px',
                background: 'white',
                borderRadius: '8px',
                border: '2px solid var(--border)'
              }}>
                {/* QR Code từ PayOS đã là URL hình ảnh hoàn chỉnh */}
                <img 
                  src={paymentData.paymentInfo.qrCode}
                  alt="QR Code PayOS"
                  style={{ 
                    width: '256px',
                    height: '256px',
                    display: 'block',
                    objectFit: 'contain'
                  }}
                  onError={(e) => {
                    console.error('QR Code load failed:', e);
                    e.target.onerror = null; // Tránh infinite loop
                    e.target.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="256" height="256"%3E%3Crect fill="%23f0f0f0" width="256" height="256"/%3E%3Ctext x="50%25" y="50%25" dominant-baseline="middle" text-anchor="middle" font-family="Arial" font-size="16" fill="%23999"%3EKhông thể tải QR%3C/text%3E%3C/svg%3E';
                  }}
                />
              </div>
              <p className="text-muted" style={{ fontSize: '14px', marginTop: '12px' }}>
                Sử dụng app ngân hàng để quét mã QR
              </p>
              {paymentData?.paymentInfo?.checkoutUrl && (
                <a 
                  href={paymentData.paymentInfo.checkoutUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="btn ghost mt-2"
                  style={{ fontSize: '14px' }}
                >
                  Hoặc mở link thanh toán
                </a>
              )}
            </div>
          ) : (
            <div style={{ 
              padding: '40px 20px', 
              background: 'var(--warning-bg)', 
              borderRadius: '8px',
              textAlign: 'center',
              border: '2px dashed var(--warning)'
            }}>
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>⚠️</div>
              <h4 style={{ marginBottom: '12px', color: 'var(--warning)' }}>
                Mã QR không khả dụng
              </h4>
              <p className="text-muted" style={{ marginBottom: '20px', fontSize: '14px' }}>
                Vui lòng sử dụng link thanh toán bên dưới hoặc chuyển khoản thủ công
              </p>
              {paymentData?.paymentInfo?.checkoutUrl && (
                <a 
                  href={paymentData.paymentInfo.checkoutUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="btn"
                  style={{ display: 'inline-block' }}
                >
                  🔗 Mở trang thanh toán PayOS
                </a>
              )}
            </div>
          )}
        </div>

        {/* Right: Payment Info */}
        <div className="card">
          <h3 style={{ marginBottom: '16px' }}>Thông tin thanh toán</h3>
          
          <div style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            gap: '12px' 
          }}>
            <div className="flex justify-between">
              <strong>Số tiền:</strong>
              <span style={{ fontSize: '20px', color: 'var(--primary)', fontWeight: 'bold' }}>
                {paymentData?.total?.toLocaleString()} VND
              </span>
            </div>

            <div className="flex justify-between">
              <strong>Mã đơn hàng:</strong>
              <span style={{ fontFamily: 'monospace', fontSize: '14px' }}>
                {orderId}
              </span>
            </div>

            {orderCode && (
              <div className="flex justify-between">
                <strong>Mã PayOS:</strong>
                <span style={{ fontFamily: 'monospace', fontSize: '14px' }}>
                  {orderCode}
                </span>
              </div>
            )}

            <div style={{ 
              borderTop: '1px solid var(--border)', 
              paddingTop: '12px',
              marginTop: '8px'
            }}>
              <strong>Ngân hàng:</strong>
              <div style={{ 
                marginTop: '8px', 
                padding: '12px', 
                background: 'var(--bg-secondary)', 
                borderRadius: '6px' 
              }}>
                {paymentData?.paymentInfo?.accountNumber && (
                  <>
                    <div className="flex justify-between mb-2">
                      <span className="text-muted">Số tài khoản:</span>
                      <strong style={{ fontFamily: 'monospace' }}>
                        {paymentData.paymentInfo.accountNumber}
                      </strong>
                    </div>
                    <div className="flex justify-between mb-2">
                      <span className="text-muted">Tên tài khoản:</span>
                      <strong>{paymentData.paymentInfo.accountName}</strong>
                    </div>
                    {paymentData.paymentInfo.bin && (
                      <div className="flex justify-between">
                        <span className="text-muted">Ngân hàng:</span>
                        <strong>{paymentData.paymentInfo.bin}</strong>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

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
      </div>

      {/* Status indicator */}
      <div style={{ 
        textAlign: 'center', 
        padding: '16px', 
        background: checking ? 'var(--primary-bg)' : 'var(--bg-secondary)', 
        borderRadius: '8px',
        marginBottom: '16px'
      }}>
        {checking ? (
          <div className="flex justify-center align-center gap-2">
            <div className="loading" style={{ width: '16px', height: '16px' }}></div>
            <span>Đang kiểm tra trạng thái thanh toán...</span>
          </div>
        ) : (
          <div>
            <span>🔄 Tự động kiểm tra trạng thái thanh toán mỗi 3 giây</span>
          </div>
        )}
      </div>

      {/* Instructions */}
      <div className="card" style={{ background: 'var(--info-bg)', border: '1px solid var(--info)' }}>
        <h4 style={{ marginBottom: '12px' }}>📌 Hướng dẫn thanh toán</h4>
        <ol style={{ 
          paddingLeft: '20px', 
          margin: 0, 
          fontSize: '14px',
          lineHeight: '1.8'
        }}>
          <li>Mở app ngân hàng trên điện thoại</li>
          <li>Chọn chức năng quét mã QR</li>
          <li>Quét mã QR bên trên hoặc chuyển khoản theo thông tin tài khoản</li>
          <li>Xác nhận thanh toán</li>
          <li>Hệ thống sẽ tự động cập nhật khi thanh toán thành công</li>
        </ol>
      </div>

      {/* Cancel button */}
      <div style={{ textAlign: 'center', marginTop: '24px' }}>
        <button className="btn ghost" onClick={handleCancel}>
          Hủy thanh toán
        </button>
      </div>
    </div>
  );
}

export default PayOSPaymentPage;

