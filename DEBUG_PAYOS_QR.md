# Hướng dẫn Debug PayOS QR Code

## Vấn đề đã khắc phục:
1. ✅ Sửa frontend để hiển thị QR code trực tiếp từ PayOS API
2. ✅ Cải thiện backend để lấy đầy đủ thông tin từ PayOS response
3. ✅ Thêm logging chi tiết để debug
4. ✅ Cải thiện UI khi QR code không khả dụng

## Cách kiểm tra:

### 1. Kiểm tra Backend Logs
Khi tạo payment, xem logs trong terminal backend:
```
=== PayOS API Response ===
Response: { ... }
Response Keys: [...]
=== Extracted PayOS Data ===
Checkout URL: ...
QR Code: Available/Not available
Account Number: ...
Account Name: ...
BIN: ...
```

### 2. Kiểm tra Frontend Console
Mở DevTools (F12) và xem console khi vào trang thanh toán:
```
DEBUG - PayOS Data from localStorage: {...}
DEBUG - Response data: {...}
DEBUG - Merged Data: {...}
DEBUG - QR Code available: true/false
DEBUG - QR Code value: ...
```

### 3. Kiểm tra Network Tab
- Vào tab Network trong DevTools
- Tìm request đến `/api/payment/create`
- Xem response có chứa:
  - `qrCode`: URL của QR code image
  - `accountNumber`: Số tài khoản
  - `accountName`: Tên tài khoản
  - `bin`: Mã ngân hàng
  - `checkoutUrl`: URL checkout

## Các trường hợp có thể xảy ra:

### Trường hợp 1: QR Code có sẵn
- PayOS API trả về field `qrCode` với URL hình ảnh
- Frontend hiển thị QR code trực tiếp
- ✅ Người dùng có thể quét QR

### Trường hợp 2: QR Code không có sẵn
- PayOS API không trả về `qrCode` hoặc trả về `null`
- Frontend hiển thị thông báo "Mã QR không khả dụng"
- Người dùng có thể:
  - Click "Mở trang thanh toán PayOS" để thanh toán trực tiếp
  - Chuyển khoản thủ công theo thông tin tài khoản

### Trường hợp 3: Lỗi load QR Code
- QR Code URL không hợp lệ hoặc không load được
- Frontend hiển thị placeholder "Không thể tải QR"
- Người dùng vẫn có link checkout để thanh toán

## Lỗi thường gặp:

### 1. QR Code trả về null
**Nguyên nhân:** 
- PayOS API có thể không hỗ trợ QR code cho một số loại giao dịch
- Thông tin cấu hình PayOS chưa đầy đủ

**Giải pháp:**
- Kiểm tra environment variables: `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`
- Sử dụng checkoutUrl làm fallback

### 2. CORS Error khi load QR image
**Nguyên nhân:** 
- PayOS server không cho phép load hình ảnh từ domain khác

**Giải pháp:**
- Đã thêm `crossOrigin="anonymous"` (nếu cần)
- Sử dụng proxy hoặc download QR code về backend

### 3. QR Code bị lỗi định dạng
**Nguyên nhân:** 
- URL QR code không đúng định dạng

**Giải pháp:**
- Đã thêm fallback image khi load error
- Hiển thị nút "Mở trang thanh toán" thay thế

## Testing:

### Test 1: Tạo đơn hàng mới với PayOS
```bash
# Trong frontend directory
npm start

# Trong backend directory  
npm start

# Truy cập http://localhost:3000
# Thêm sản phẩm vào giỏ
# Chọn PayOS làm phương thức thanh toán
# Kiểm tra QR code có hiển thị không
```

### Test 2: Kiểm tra Response từ PayOS
```bash
# Xem logs trong terminal backend
# Tìm dòng "=== PayOS API Response ==="
# Kiểm tra có field qrCode không
```

### Test 3: Kiểm tra localStorage
```javascript
// Trong DevTools Console
console.log(localStorage.getItem('payos_payment_data'))
```

## Nếu vẫn không hiển thị QR:

1. **Kiểm tra PayOS Dashboard:**
   - Đăng nhập vào PayOS Dashboard
   - Kiểm tra API credentials có đúng không
   - Xem có transaction nào được tạo không

2. **Test với Postman:**
   ```
   POST http://localhost:5000/api/payment/create
   Body: {
     "orderId": "test-order-id",
     "paymentMethod": "payos",
     "orderInfo": "Test payment"
   }
   ```
   Xem response có `qrCode` field không

3. **Kiểm tra PayOS SDK version:**
   ```bash
   cd backend
   npm list @payos/node
   ```
   Cần version mới nhất để có đầy đủ tính năng

## Liên hệ hỗ trợ:
- PayOS Documentation: https://payos.vn/docs
- PayOS Support: support@payos.vn

## Ghi chú:
- PayOS có thể có giới hạn về số lượng QR code có thể tạo
- Một số loại tài khoản PayOS có thể không hỗ trợ QR code
- Luôn cung cấp phương án thanh toán thay thế (checkoutUrl)
