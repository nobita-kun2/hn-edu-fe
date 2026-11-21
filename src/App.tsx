import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { ToastProvider } from "./contexts/ToastContext";
import { ConfirmProvider } from "./contexts/ConfirmContext";
import { SessionExpiredModal } from "./contexts/SessionExpiredModal";
import { AppRoutes } from "./routes/AppRoutes";
import { useTheme } from "./hooks/useTheme";
import { RouteAccessibility } from "./components/common/RouteAccessibility";

function App() {
  useTheme();

  return (
    <BrowserRouter>
      <RouteAccessibility />
      <AuthProvider>
        <ToastProvider>
          <ConfirmProvider>
            <AppRoutes />
            <SessionExpiredModal />
          </ConfirmProvider>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
