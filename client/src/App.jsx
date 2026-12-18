import { useAuth } from './context/AuthContext';
import AuthPage from './components/AuthPage';
import Dashboard from './components/Dashboard';

export default function App() {
  const { user, checking } = useAuth();

  if (checking) return <p className="empty">Loading…</p>;
  if (!user) return <AuthPage />;
  // key: a different user gets a fresh dashboard (no leftover state)
  return <Dashboard key={user.id} />;
}
