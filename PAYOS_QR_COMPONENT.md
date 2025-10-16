# PayOS QR Payment Component - Hướng dẫn tích hợp

## 📋 Tổng quan

Component `PayOSQRPayment` đã được tích hợp vào project vnpayment, cho phép khách hàng thanh toán bằng cách quét mã QR hoặc chuyển khoản ngân hàng.

## 🎯 Tính năng

### 1. **Hiển thị mã QR thanh toán**
- Tạo mã QR tự động từ PayOS API
- Hiển thị QR code có thể quét bằng app ngân hàng
- Fallback sang link thanh toán nếu QR không khả dụng

### 2. **Thông tin thanh toán chi tiết**
- Số tiền thanh toán
- Mã đơn hàng
- Thông tin tài khoản ngân hàng (số TK, tên TK, ngân hàng)
- Countdown timer (5 phút)

### 3. **Kiểm tra trạng thái tự động**
- Tự động check payment status mỗi 3 giây
- Redirect tự động khi thanh toán thành công
- Xử lý timeout và error

### 4. **UI/UX được cải thiện**
- Responsive design
- Loading states
- Error handling với retry
- Hướng dẫn chi tiết cho người dùng

## 📁 Files được thêm/sửa đổi

### 1. **Component mới**
```
frontend/src/components/PayOSQRPayment.js
```
Component chính xử lý toàn bộ flow thanh toán QR.

### 2. **Page được cập nhật**
```
frontend/src/pages/CheckoutPage.js
```
- Thêm tab chuyển đổi giữa "Thanh toán thông thường" và "Thanh toán QR"
- Kiểm tra địa chỉ đã đầy đủ trước khi cho phép thanh toán
- Tích hợp PayOSQRPayment component

### 3. **Backend đã được cải thiện**
```
backend/src/services/PayOSPayment.js
```
- Cải thiện logging
- Extract đúng dữ liệu từ PayOS API response
- Xử lý error tốt hơn

## 🚀 Cách sử dụng

### Bước 1: Import component
```javascript
import PayOSQRPayment from '../components/PayOSQRPayment';
```

### Bước 2: Sử dụng component
```javascript
<PayOSQRPayment
  orderData={{
    customer: {
      name: 'Tên khách hàng',
      phone: '0123456789',
      address: 'Địa chỉ giao hàng'
    },
    items: [
      {
        id: 'product-id',
        qty: 1
      }
    ],
    paymentMethod: 'payos',
    shippingAddress: 'Địa chỉ',
    totalAmount: 100000
  }}
  onSuccess={(orderId) => {
    console.log('Payment success:', orderId);
    // Xử lý sau khi thanh toán thành công
  }}
  onError={(error) => {
    console.error('Payment error:', error);
    // Xử lý lỗi
  }}
/>
```

## 🔧 Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `orderData` | Object | Yes | Thông tin đơn hàng cần thanh toán |
| `onSuccess` | Function | No | Callback khi thanh toán thành công |
| `onError` | Function | No | Callback khi có lỗi |

### OrderData Structure
```javascript
{
  customer: {
    name: string,      // Tên khách hàng
    phone: string,     // Số điện thoại
    address: string    // Địa chỉ
  },
  items: [{
    id: string,        // ID sản phẩm
    qty: number        // Số lượng
  }],
  paymentMethod: 'payos',
  shippingAddress: string,
  totalAmount: number   // Tổng tiền (VND)
}
```

## 📱 Flow hoạt động

```
1. User điền thông tin địa chỉ
   ↓
2. User chọn tab "Thanh toán QR"
   ↓
3. User click "Tạo mã thanh toán"
   ↓
4. Component tạo order → Tạo payment link → Hiển thị QR
   ↓
5. User quét QR và thanh toán
   ↓
6. Hệ thống auto-check status mỗi 3s
   ↓
7. Redirect đến trang success khi thanh toán thành công
```

## 🎨 UI States

### 1. **Initial State** - Chưa tạo payment
```
- Icon 💳
- Button "Tạo mã thanh toán"
- Mô tả ngắn gọn
```

### 2. **Loading State** - Đang tạo payment
```
- Loading spinner
- Text "Đang tạo link thanh toán..."
```

### 3. **QR Display State** - Hiển thị QR
```
- QR Code (nếu có)
- Thông tin thanh toán (số tiền, mã đơn hàng)
- Thông tin tài khoản ngân hàng
- Countdown timer
- Status checking indicator
- Hướng dẫn thanh toán
```

### 4. **Error State** - Có lỗi
```
- Icon ⚠️
- Error message
- Button "Thử lại"
```

## 🎯 Xử lý các trường hợp đặc biệt

### 1. **QR Code không có sẵn**
Component sẽ hiển thị:
- Thông báo "Mã QR không khả dụng"
- Nút "Mở trang thanh toán" để redirect sang checkout URL của PayOS

### 2. **Timeout (5 phút)**
- Countdown về 0
- Hiển thị error "Hết thời gian thanh toán"
- Cho phép retry

### 3. **Network Error**
- Catch error và hiển thị message
- Button retry để thử lại

### 4. **Payment Failed/Cancelled**
- Auto-detect từ payment status
- Trigger onError callback

## 🔍 Debug & Logging

Component có extensive logging để debug:

```javascript
// Console logs:
- "PayOS Payment Data:" - Dữ liệu payment được tạo
- "Error checking payment status:" - Lỗi khi check status
- "Error creating payment:" - Lỗi khi tạo payment
- "QR Code load failed" - Lỗi load QR image
```

## 📊 Backend Requirements

Backend cần cung cấp các API endpoints:

### 1. Create Order
```
POST /api/orders
Body: orderData
Response: { success: true, data: { id: 'order-id', ... } }
```

### 2. Create Payment
```
POST /api/payment/create
Body: { orderId, paymentMethod: 'payos' }
Response: {
  success: true,
  data: {
    orderCode: string,
    amount: number,
    qrCode: string (URL),
    accountNumber: string,
    accountName: string,
    bin: string,
    checkoutUrl: string
  }
}
```

### 3. Check Payment Status
```
GET /api/payment/status/:orderId
Response: {
  success: true,
  data: {
    status: 'pending' | 'completed' | 'failed' | 'cancelled',
    ...
  }
}
```

## 🎨 Styling

Component sử dụng CSS variables có sẵn trong project:
- `--primary`: Primary color
- `--error`: Error color
- `--warning`: Warning color
- `--bg-secondary`: Secondary background
- `--border`: Border color
- `--primary-bg`: Primary background (lighter)
- `--warning-bg`: Warning background
- `--info-bg`: Info background

## ⚙️ Configuration

### Environment Variables (Backend)
```env
PAYOS_CLIENT_ID=your_client_id
PAYOS_API_KEY=your_api_key
PAYOS_CHECKSUM_KEY=your_checksum_key
```

## 🔄 Integration với CheckoutPage

CheckoutPage được cập nhật với:

1. **Tab Navigation**
   - Tab 1: Thanh toán thông thường (MoMo, etc.)
   - Tab 2: Thanh toán QR (PayOS)

2. **Address Validation**
   - Kiểm tra địa chỉ đã đầy đủ
   - Chỉ hiển thị payment tabs khi địa chỉ valid

3. **Conditional Rendering**
   - Hiển thị PayOSQRPayment chỉ khi user chọn tab QR
   - Pass orderData từ form vào component

## 🐛 Troubleshooting

### QR Code không hiển thị?
1. Check console logs cho errors
2. Verify PayOS API credentials
3. Check network tab - xem response từ `/api/payment/create`
4. Đảm bảo `qrCode` field có trong response

### Payment status không update?
1. Verify webhook đã được setup đúng
2. Check backend logs
3. Verify interval đang chạy (mỗi 3s)

### Timeout quá nhanh?
- Điều chỉnh countdown initial value (hiện tại: 300s = 5 phút)
```javascript
const [countdown, setCountdown] = useState(300); // Thay đổi số này
```

## 📚 Tham khảo

- PayOS Documentation: https://payos.vn/docs
- Debug Guide: `DEBUG_PAYOS_QR.md`
- Payment Integration: `PAYOS_INTEGRATION.md`

## ✅ Checklist triển khai

- [x] Tạo component PayOSQRPayment.js
- [x] Cập nhật CheckoutPage.js
- [x] Thêm tab navigation
- [x] Implement address validation
- [x] Add payment status checking
- [x] Add countdown timer
- [x] Handle errors gracefully
- [x] Add retry functionality
- [x] Responsive design
- [x] Add user instructions
- [ ] Test thanh toán thực tế
- [ ] Setup PayOS webhook
- [ ] Deploy to production

## 🎉 Kết luận

Component PayOSQRPayment giờ đã được tích hợp đầy đủ vào vnpayment project! 

Khách hàng có thể:
- Chọn thanh toán QR tại checkout
- Quét mã QR để thanh toán nhanh
- Hoặc sử dụng link checkout nếu QR không khả dụng
- Tự động được redirect khi thanh toán thành công
