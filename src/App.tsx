import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"
import { Toaster } from "@/components/ui/toaster"
import { PlaceholderPage } from "@/pages/placeholder"
import { SignUp } from "@/pages/SignUp"
import { Login } from "@/pages/Login"
import { AwaitingApproval } from "@/pages/AwaitingApproval"

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/awaiting-approval" element={<AwaitingApproval />} />
        <Route path="/dashboard" element={<PlaceholderPage name="Dashboard" />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
      <Toaster />
    </BrowserRouter>
  )
}
