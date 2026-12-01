import { Navigate, Route, Routes } from 'react-router-dom'
import { CustomerLayout } from './modules/customer/components/CustomerLayout'
import { Checkout } from './modules/customer/pages/Checkout'
import { CheckoutReturn } from './modules/customer/pages/CheckoutReturn'
import { CustomerHome } from './modules/customer/pages/CustomerHome'
import { DeliveryReceipt } from './modules/customer/pages/DeliveryReceipt'
import { DeliveryRequest } from './modules/customer/pages/DeliveryRequest'
import { AdminScheduling } from './modules/scheduling/pages/AdminScheduling'

function App() {
  return (
    <Routes>
      <Route element={<CustomerLayout />}>
        <Route path="/" element={<CustomerHome />} />
        <Route path="/request" element={<DeliveryRequest />} />
        <Route path="/request/review" element={<DeliveryReceipt />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/checkout/return" element={<CheckoutReturn />} />
      </Route>
      <Route path="/admin/scheduling" element={<AdminScheduling />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
