# 🚀 PayOS Quick Start Guide

## Bước 1: Cấu hình môi trường

Thêm credentials PayOS vào file `backend/.env`:

```env
PAYOS_CLIENT_ID=your_client_id_here
PAYOS_API_KEY=your_api_key_here
PAYOS_CHECKSUM_KEY=your_checksum_key_here
```

## Bước 2: Khởi động server

```bash
# Terminal 1 - Backend
cd backend
npm run dev

# Terminal 2 - Frontend
cd frontend
npm start
```

## Bước 3: Kiểm tra PayOS đã được kích hoạt

Mở browser và truy cập:
```
http://localhost:5000/api/payment/methods
```

Kết quả mong đợi:
```json
{
  "success": true,
  "data": [
    {
      "id": "momo",
      "name": "MoMo",
      "description": "Thanh toán qua ví điện tử MoMo",
      "icon": "💰",
      "enabled": true
    },
    {
      "id": "payos",
      "name": "PayOS",
      "description": "Thanh toán qua QR Code (PayOS)",
      "icon": "📱",
      "enabled": true  ← Phải là true
    }
  ]
}
```

## Bước 4: Test thanh toán

1. Mở frontend: `http://localhost:3000`
2. Thêm sản phẩm vào giỏ hàng
3. Vào trang checkout
4. Chọn phương thức thanh toán **PayOS**
5. Nhập thông tin giao hàng
6. Click "Đặt hàng"
7. Sẽ được chuyển đến trang PayOS với QR code
8. Quét mã QR hoặc thanh toán qua app banking

## Bước 5: Kiểm tra logs

Trong console backend, bạn sẽ thấy:

```
🚀 PayOSPayment initialized successfully
- Client ID: abcdef...
=== PayOS Payment Creation ===
Order ID: ORD_123456
Order Code: 789012
Amount: 100000
...
```

## ⚠️ Lưu ý quan trọng

### Webhook URL (cho production)

PayOS cần webhook URL public để gửi thông báo thanh toán. Trong môi trường local:

1. Sử dụng **ngrok** để expose local server:
```bash
ngrok http 5000
```

2. Copy URL ngrok (ví dụ: `https://abc123.ngrok.io`)

3. Cấu hình webhook trong PayOS Dashboard:
```
Webhook URL: https://abc123.ngrok.io/api/webhooks/payos
```

### Test trong môi trường local

Nếu không có ngrok, bạn vẫn có thể test nhưng webhook sẽ không hoạt động:
- Return URL (redirect) vẫn hoạt động bình thường
- Order status sẽ được cập nhật khi user quay lại từ PayOS

## 🎯 Các endpoint quan trọng

```
GET  /api/payment/methods          - Danh sách phương thức thanh toán
POST /api/payment/create           - Tạo link thanh toán
GET  /api/payment/status/:orderId  - Kiểm tra trạng thái đơn hàng
POST /api/webhooks/payos           - Webhook từ PayOS
GET  /api/webhooks/payos           - Return URL từ PayOS
```

## 🐛 Troubleshooting

### PayOS không xuất hiện trong danh sách

```bash
# Check backend logs
# Phải thấy: "🚀 PayOSPayment initialized successfully"
# Nếu thấy: "⚠️ Missing PayOS environment variables"
# → Kiểm tra lại file .env
```

### Lỗi khi tạo payment

```bash
# Check console logs để xem error details
# Common errors:
# - "PayOS is not enabled" → Thiếu credentials
# - "Invalid amount" → Amount phải là số nguyên > 0
# - "Missing orderCode" → Lỗi generate orderCode
```

## ✅ Checklist

- [ ] Đã thêm credentials vào `.env`
- [ ] Backend khởi động thành công
- [ ] PayOS enabled = true trong `/api/payment/methods`
- [ ] Frontend hiển thị option PayOS
- [ ] Có thể tạo payment link thành công
- [ ] Redirect đến trang PayOS hoạt động
- [ ] Return URL redirect về frontend

## 📚 Tài liệu chi tiết

Xem file `PAYOS_INTEGRATION.md` để biết thêm chi tiết về:
- Kiến trúc hệ thống
- API endpoints
- Security & authentication
- Advanced configuration

