import { AuthProvider } from './context/AuthProvider'
import { LanguageProvider } from './context/LanguageProvider'
import { NotificationProvider } from './context/NotificationProvider'
import AppRoutes from './routes/AppRoutes'

function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <NotificationProvider>
          <AppRoutes />
        </NotificationProvider>
      </LanguageProvider>
    </AuthProvider>
  )
}

export default App
