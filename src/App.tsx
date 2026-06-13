import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"
import { Toaster } from "@/components/ui/toaster"
import { PlaceholderPage } from "@/pages/placeholder"
import { SignUp } from "@/pages/SignUp"

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<PlaceholderPage name="Log In" />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/awaiting-approval" element={<PlaceholderPage name="Awaiting Approval" />} />
        <Route path="/dashboard" element={<PlaceholderPage name="Dashboard" />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
      <Toaster />
    </BrowserRouter>
  )
}
