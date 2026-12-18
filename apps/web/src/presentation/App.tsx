import { BrowserRouter } from "react-router";
import { AppProviders } from "@/presentation/providers/AppProviders";
import { AppRoutes } from "@/presentation/routes/AppRoutes";

export function App() {
  return (
    <BrowserRouter>
      <AppProviders>
        <AppRoutes />
      </AppProviders>
    </BrowserRouter>
  );
}
