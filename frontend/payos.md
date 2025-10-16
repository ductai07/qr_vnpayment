import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, AlertCircle, ExternalLink } from "lucide-react";
import axios from "axios";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { useNavigate } from "react-router-dom";

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const PayOSQRPayment = ({ orderData }) => {
  const [loading, setLoading] = useState(false);
  const [paymentData, setPaymentData] = useState(null);
  const [orderId, setOrderId] = useState(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [statusCheckInterval, setStatusCheckInterval] = useState(null);
  const [error, setError] = useState(null);
  const [isCheckingAvailability, setIsCheckingAvailability] = useState(true);
  const { toast } = useToast();
  const navigate = useNavigate();

  // Kiểm tra PayOS có sẵn sàng không
  useEffect(() => {
    const checkPayOSStatus = async () => {
      setIsCheckingAvailability(true);
      try {
        const response = await axios.get(API_URL.replace('/api', '/status'));
        setIsCheckingAvailability(false);
      } catch (err) {
        console.error("Không thể kết nối đến máy chủ thanh toán:", err);
        setError({
          title: "Không thể kết nối đến máy chủ thanh toán",
          message: "Vui lòng thử lại sau hoặc liên hệ bộ phận hỗ trợ."
        });
        setIsCheckingAvailability(false);
      }
    };
    
    checkPayOSStatus();
    
    // Cleanup interval khi component unmount
    return () => {
      if (statusCheckInterval) {
        clearInterval(statusCheckInterval);
      }
    };
  }, []);

  // Tạo đơn hàng và lấy link thanh toán
  const handleCreateOrder = async () => {
    setLoading(true);
    setError(null);
    
    try {

      if (!orderData || !orderData.totalAmount || orderData.totalAmount <= 0) {
        throw new Error("Dữ liệu đơn hàng không hợp lệ: thiếu thông tin hoặc số tiền không hợp lệ");
      }
      
      // Tạo đơn hàng
      const createOrderResponse = await axios.post(
        `${API_URL}/shop/order/create`,
        orderData
      );
      
      if (!createOrderResponse.data.success) {
        throw new Error(createOrderResponse.data.message || "Không thể tạo đơn hàng");
      }
      
      const newOrderId = createOrderResponse.data.orderId;
      setOrderId(newOrderId);
      
      // Tạo link thanh toán
      try {
        const paymentResponse = await axios.post(
          `${API_URL}/shop/payment/create-payment`,
          { 
            orderId: newOrderId,
            amount: orderData.totalAmount,
            description: `DH-${newOrderId.substring(0, 6)}`
          }
        );
        
        if (!paymentResponse.data.success) {
          throw new Error(paymentResponse.data.message || "Không thể tạo link thanh toán");
        }
        
        if (!paymentResponse.data.data || !paymentResponse.data.data.checkoutUrl) {
          throw new Error("Máy chủ không trả về link thanh toán");
        }
        
        setPaymentData(paymentResponse.data.data);
        
  
        const intervalId = setInterval(() => checkPaymentStatus(newOrderId, paymentResponse.data.data.paymentLinkId), 5000);
        setStatusCheckInterval(intervalId);
        
        toast({
          title: "Đã tạo link thanh toán",
          description: "Vui lòng nhấn nút để chuyển đến trang thanh toán",
        });
      } catch (paymentError) {
        console.error("Chi tiết lỗi tạo link thanh toán:", paymentError);
        setError({
          title: "Lỗi tạo link thanh toán",
          message: paymentError.response?.data?.message || paymentError.message
        });
      }
    } catch (error) {
      console.error("Lỗi khi tạo đơn hàng:", error);
      setError({
        title: "Lỗi thanh toán",
        message: error.message || "Có lỗi xảy ra khi tạo đơn hàng"
      });
    } finally {
      setLoading(false);
    }
  };
  
  // Kiểm tra trạng thái thanh toán
  const checkPaymentStatus = async (currentOrderId, paymentLinkId) => {
    if (!currentOrderId || !paymentLinkId || checkingStatus) return;
    
    setCheckingStatus(true);
    
    try {
      const response = await axios.get(
        `${API_URL}/shop/payment/check-status/${paymentLinkId}`
      );
      
      if (response.data.success && response.data.data && response.data.data.isPaid) {
        // Thanh toán thành công
        clearInterval(statusCheckInterval);
        
        toast({
          title: "Thanh toán thành công!",
          description: "Cảm ơn bạn đã mua hàng. Đơn hàng của bạn đã được xác nhận.",
        });
        
        // Chuyển hướng đến trang thành công
        setTimeout(() => {
          navigate(`/shop/payment-success?orderId=${currentOrderId}`);
        }, 1500);
      }
    } catch (error) {
      console.error("Lỗi khi kiểm tra trạng thái thanh toán:", error);
    } finally {
      setCheckingStatus(false);
    }
  };


  const handleRetry = () => {
    setError(null);
    setPaymentData(null);
    setOrderId(null);
    

    if (statusCheckInterval) {
      clearInterval(statusCheckInterval);
      setStatusCheckInterval(null);
    }
  };


  if (isCheckingAvailability) {
    return (
      <Card className="w-full mb-6">
        <CardContent className="pt-6">
          <div className="flex flex-col items-center justify-center p-6">
            <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
            <p className="text-center text-gray-600">
              Đang khởi tạo hệ thống thanh toán...
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }


  if (error) {
    return (
      <Card className="w-full mb-6">
        <CardContent className="pt-6">
          <Alert variant="destructive" className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>{error.title}</AlertTitle>
            <AlertDescription>
              {error.message}
            </AlertDescription>
          </Alert>
          
          <Button onClick={handleRetry} variant="outline" className="w-full mt-4">
            <AlertCircle className="h-4 w-4 mr-2" />
            Thử lại
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Hiển thị link thanh toán khi đã được tạo
  if (paymentData && paymentData.checkoutUrl) {
    return (
      <Card className="w-full mb-6">
        <CardHeader>
          <CardTitle className="text-center">Thanh toán đơn hàng</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center">
            <p className="text-sm text-gray-600 text-center mb-6">
              Nhấn vào nút bên dưới để chuyển đến trang thanh toán an toàn
            </p>
            
            <Button
              onClick={() => window.open(paymentData.checkoutUrl, '_blank')}
              className="w-full"
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              Mở trang thanh toán
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Màn hình mặc định hiển thị nút tạo thanh toán
  return (
    <Card className="w-full mb-6">
      <CardHeader>
        <CardTitle>Thanh toán đơn hàng</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center justify-center p-6">
          {loading ? (
            <>
              <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
              <p className="text-center text-gray-600">
                Đang tạo liên kết thanh toán, vui lòng đợi...
              </p>
            </>
          ) : (
            <>
              <ExternalLink className="h-16 w-16 text-primary mb-4" />
              <h3 className="text-lg font-semibold mb-2">Thanh toán trực tuyến</h3>
              <p className="text-sm text-gray-600 text-center mb-6">
                Thanh toán nhanh chóng và an toàn thông qua cổng thanh toán của chúng tôi
              </p>
              <Button onClick={handleCreateOrder} className="w-full">
                <ExternalLink className="h-4 w-4 mr-2" />
                Tiếp tục thanh toán
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default PayOSQRPayment;
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { CheckCircle, ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";
import { useToast } from "@/components/ui/use-toast";
import confetti from 'canvas-confetti';
import axios from "axios";
import Cookies from "js-cookie";

function PaymentSuccessPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const [hasShownToast, setHasShownToast] = useState(false);
  const [orderId, setOrderId] = useState(null);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {

    if (!hasShownToast) {
      toast({
        title: "Thanh toán thành công!",
        description: "Đơn hàng của bạn đang được xử lý",
        variant: "success",
      });
      setHasShownToast(true);

      // Hiệu ứng confetti
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });
    }

    // Lấy orderId từ localStorage hoặc từ query params
    const searchParams = new URLSearchParams(location.search);
    const orderIdFromParams = searchParams.get('orderId');
    const orderIdFromStorage = sessionStorage.getItem("currentOrderId");
    
    // Lấy orderId từ một trong hai nguồn, ưu tiên query params
    const finalOrderId = orderIdFromParams || 
                          (orderIdFromStorage ? JSON.parse(orderIdFromStorage) : null);
    
    if (finalOrderId) {
      setOrderId(finalOrderId);
      // Cập nhật trạng thái thanh toán
      updatePaymentStatus(finalOrderId);
    }

    // Xóa orderId khỏi session storage
    sessionStorage.removeItem("currentOrderId");
  }, [toast, hasShownToast, location.search]);

  // Hàm cập nhật trạng thái thanh toán
  const updatePaymentStatus = async (orderId) => {
    if (!orderId || isUpdating) return;
    
    setIsUpdating(true);
    try {
      const token = Cookies.get("token");
      await axios.put(
        `http://localhost:5000/api/shop/orders/update-payment/${orderId}`,
        { paymentStatus: "completed" },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );
      console.log("Cập nhật trạng thái thanh toán thành công!");
    } catch (error) {
      console.error("Lỗi khi cập nhật trạng thái thanh toán:", error);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-16 flex items-center justify-center min-h-[60vh]">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        <Card className="border-2 border-green-100 shadow-lg">
          <CardHeader className="bg-gradient-to-r from-green-50 to-green-100 pb-6 pt-8 text-center">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ 
                type: "spring", 
                stiffness: 200, 
                damping: 10,
                delay: 0.2
              }}
              className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-green-100"
            >
              <CheckCircle className="h-10 w-10 text-green-600" />
            </motion.div>
            <CardTitle className="text-3xl font-bold text-green-800">Thanh toán thành công!</CardTitle>
          </CardHeader>
          <CardContent className="pt-6 pb-8 text-center">
            <p className="mb-6 text-gray-600">
              Cảm ơn bạn đã đặt hàng. Đơn hàng của bạn đã được xác nhận và đang được xử lý.
            </p>
            
            <div className="bg-gray-50 p-4 rounded-lg mb-6">
              <p className="text-sm text-gray-500">Chúng tôi sẽ liên hệ với bạn khi đơn hàng được chuẩn bị xong.</p>
              {orderId && (
                <p className="text-sm font-medium text-primary mt-2">Mã đơn hàng: {orderId}</p>
              )}
            </div>
            
            <div className="flex flex-col gap-3 mt-8">
              <Button 
                onClick={() => navigate("/shop/account")}
                className="bg-primary hover:bg-primary/90 text-white"
              >
                <ShoppingBag className="mr-2 h-4 w-4" />
                Xem đơn hàng của tôi
              </Button>
              
              <Button 
                onClick={() => navigate("/shop/listing")}
                variant="outline"
                className="border-primary text-primary hover:bg-primary/10"
              >
                Tiếp tục mua sắm
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}

export default PaymentSuccessPage;
