# 📱 Tích hợp PayOS - Thanh toán QR Code

## 📋 Tổng quan

PayOS đã được tích hợp vào hệ thống thanh toán để hỗ trợ thanh toán qua QR Code, cùng với phương thức thanh toán MoMo hiện có.

## 🔧 Cấu hình

### 1. Thêm biến môi trường PayOS

Thêm các biến sau vào file `.env` trong thư mục `backend/`:

```env
# PayOS Configuration
PAYOS_CLIENT_ID=your_client_id_here
PAYOS_API_KEY=your_api_key_here
PAYOS_CHECKSUM_KEY=your_checksum_key_here
```

### 2. Lấy thông tin xác thực PayOS

1. Đăng ký tài khoản tại [PayOS](https://payos.vn/)
2. Đăng nhập vào Dashboard
3. Tạo hoặc chọn cửa hàng
4. Vào phần **Cài đặt** → **API Keys**
5. Sao chép:
   - Client ID
   - API Key
   - Checksum Key

### 3. Cài đặt package

Package `@payos/node` đã được cài đặt tự động. Nếu cần cài lại:

```bash
cd backend
npm install @payos/node
```

## 🎯 Tính năng

### ✅ Đã triển khai

- **Tạo link thanh toán QR**: Tạo mã QR để khách hàng quét và thanh toán
- **Webhook handler**: Xử lý callback từ PayOS khi thanh toán thành công/thất bại
- **Return URL handler**: Xử lý khi người dùng quay lại từ trang thanh toán
- **Xác thực chữ ký**: Verify webhook data để đảm bảo tính bảo mật
- **Multi-payment support**: Hỗ trợ cả MoMo và PayOS trong cùng một hệ thống

## 🔄 Luồng thanh toán PayOS

```
1. User chọn PayOS làm phương thức thanh toán
2. Backend tạo payment link với PayOS API
3. User được chuyển đến trang PayOS
4. User quét mã QR hoặc chọn ngân hàng để thanh toán
5. PayOS gửi webhook về backend khi thanh toán hoàn tất
6. User được chuyển về trang kết quả thanh toán
```

## 📡 API Endpoints

### Payment Routes

```javascript
// Tạo thanh toán
POST /api/payment/create
Body: {
  orderId: "ORD_123",
  paymentMethod: "payos",
  orderInfo: "Thanh toán đơn hàng"
}

// Lấy danh sách phương thức thanh toán
GET /api/payment/methods
Response: {
  success: true,
  data: [
    { id: 'momo', name: 'MoMo', ... },
    { id: 'payos', name: 'PayOS', ... }
  ]
}
```

### Webhook Routes

```javascript
// PayOS Webhook (POST)
POST /api/webhooks/payos
// Nhận thông báo từ PayOS về trạng thái giao dịch

// PayOS Return URL (GET)
GET /api/webhooks/payos
// Xử lý khi user quay lại từ trang PayOS
```

## 🏗️ Cấu trúc Code

### Backend Services

```
backend/src/services/
├── MoMoPayment.js      # Service xử lý MoMo
└── PayOSPayment.js     # Service xử lý PayOS (MỚI)
```

### Key Methods - PayOSPayment.js

```javascript
// Kiểm tra PayOS có được kích hoạt
isEnabled()

// Tạo link thanh toán
createPayment(orderInfo)

// Lấy thông tin payment link
getPaymentLinkInformation(orderCode)

// Xác thực webhook từ PayOS
verifyWebhook(webhookData)

// Hủy payment link
cancelPaymentLink(orderCode, reason)
```

## 🔐 Bảo mật

### Webhook Verification

PayOS SDK tự động xác thực chữ ký webhook sử dụng CHECKSUM_KEY:

```javascript
const verification = payosPayment.verifyWebhook(webhookData);
if (!verification.isValid) {
  // Từ chối webhook không hợp lệ
}
```

### Order Code Mapping

PayOS sử dụng `orderCode` (6 số) khác với `orderId` của hệ thống. 
Backend lưu mapping trong `paymentInfo`:

```javascript
{
  id: "ORD_123456",
  paymentInfo: {
    method: "payos",
    orderCode: 123456  // PayOS order code
  }
}
```

## 🧪 Testing

### Test PayOS Integration

1. Đảm bảo đã cấu hình đúng credentials trong `.env`
2. Khởi động backend: `npm run dev`
3. Truy cập frontend và tạo đơn hàng
4. Chọn phương thức thanh toán "PayOS"
5. Quét mã QR hoặc thanh toán qua app
6. Kiểm tra webhook logs trong console

### Debug Mode

Service PayOSPayment có logging chi tiết. Check console để xem:
- Payment creation requests
- API responses
- Webhook verification results
- Errors và stack traces

## 🚨 Troubleshooting

### PayOS không hiển thị trong danh sách phương thức thanh toán

**Nguyên nhân**: Thiếu hoặc sai credentials
**Giải pháp**: 
1. Kiểm tra file `.env` có đầy đủ 3 biến: PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY
2. Restart backend server
3. Check console logs: `PayOSPayment initialized successfully`

### Lỗi "PayOS is not enabled"

**Nguyên nhân**: Service không khởi tạo được do thiếu credentials
**Giải pháp**: Xem lại phần cấu hình và đảm bảo credentials hợp lệ

### Webhook không nhận được

**Nguyên nhân**: URL webhook không accessible từ internet
**Giải pháp**:
1. Sử dụng ngrok hoặc công cụ tương tự để expose local server
2. Cập nhật webhook URL trong PayOS dashboard
3. Test webhook bằng Postman

### Order not found trong webhook

**Nguyên nhân**: Không tìm thấy order với orderCode
**Giải pháp**: 
1. Check console logs để xem orderCode được tạo
2. Đảm bảo orderCode được lưu vào paymentInfo khi tạo payment
3. Verify webhook data structure

## 📊 So sánh MoMo vs PayOS

| Feature | MoMo | PayOS |
|---------|------|-------|
| **Phương thức** | eWallet | QR Code / Chuyển khoản |
| **Redirect URL** | `redirectUrl` | `returnUrl` + `cancelUrl` |
| **Order ID** | `orderId` (string) | `orderCode` (6-digit number) |
| **Webhook Format** | Query params | JSON body |
| **Success Code** | `resultCode: 0` | `code: '00'` |
| **Signature** | HMAC-SHA256 manual | SDK auto-verify |

## 📝 Notes

- PayOS orderCode phải là số nguyên dương tối đa 6 chữ số
- Mỗi orderCode phải unique
- Payment link có thời hạn (default: 5 phút)
- Webhook cần xác thực signature trước khi xử lý
- Return URL nhận parameters qua query string
- Hỗ trợ cả thanh toán thành công, thất bại và hủy

## 🔗 Tài liệu tham khảo

- [PayOS Documentation](https://payos.vn/docs/)
- [PayOS Node.js SDK](https://github.com/payOSHQ/payos-node)
- MoMo Integration: Xem `PAYMENT_README.md`

## 📞 Hỗ trợ

Nếu gặp vấn đề, vui lòng:
1. Check console logs để xem error details
2. Verify credentials trong `.env`
3. Test với PayOS sandbox environment trước
4. Liên hệ PayOS support nếu vấn đề liên quan đến API

