import React, { useState } from 'react';

/**
 * Component hiển thị QR Code với fallback handling
 * @param {string} qrUrl - URL của QR code image
 * @param {string} fallbackUrl - URL để tạo QR nếu qrUrl không load được
 * @param {number} size - Kích thước QR (default: 256)
 */
function QRCodeDisplay({ qrUrl, fallbackUrl, size = 256 }) {
  const [imageError, setImageError] = useState(false);
  const [currentUrl, setCurrentUrl] = useState(qrUrl);

  const handleImageError = () => {
    console.error('QR Code load failed:', currentUrl);
    
    // Nếu đang dùng URL gốc và có fallback, thử fallback
    if (currentUrl === qrUrl && fallbackUrl) {
      console.log('Trying fallback URL...');
      const fallbackQR = `https://quickchart.io/qr?text=${encodeURIComponent(fallbackUrl)}&size=${size}&margin=2`;
      setCurrentUrl(fallbackQR);
      setImageError(false);
    } else {
      // Không còn fallback, hiển thị error
      setImageError(true);
    }
  };

  if (imageError) {
    return (
      <div style={{
        width: `${size}px`,
        height: `${size}px`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#f0f0f0',
        borderRadius: '8px',
        flexDirection: 'column',
        padding: '20px',
        textAlign: 'center'
      }}>
        <div style={{ fontSize: '48px', marginBottom: '12px' }}>⚠️</div>
        <div style={{ fontSize: '14px', color: '#666', fontWeight: '500' }}>
          Không thể tải mã QR
        </div>
        <div style={{ fontSize: '12px', color: '#999', marginTop: '8px' }}>
          Vui lòng sử dụng link thanh toán
        </div>
      </div>
    );
  }

  return (
    <div style={{
      display: 'inline-block',
      padding: '16px',
      background: 'white',
      borderRadius: '8px',
      border: '2px solid var(--border)',
      position: 'relative'
    }}>
      <img
        src={currentUrl}
        alt="QR Code thanh toán"
        style={{
          width: `${size}px`,
          height: `${size}px`,
          display: 'block',
          objectFit: 'contain'
        }}
        crossOrigin="anonymous"
        onLoad={() => {
          console.log('✅ QR Code loaded:', currentUrl);
        }}
        onError={handleImageError}
      />
      
      {/* Loading overlay khi đang load */}
      <div style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(255, 255, 255, 0.9)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        opacity: 0,
        transition: 'opacity 0.3s'
      }}
      className="qr-loading">
        <div className="loading" style={{ width: '32px', height: '32px' }}></div>
      </div>
    </div>
  );
}

export default QRCodeDisplay;
