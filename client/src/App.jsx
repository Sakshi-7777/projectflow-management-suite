import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { Workspace } from './pages/Workspace.jsx';

function Router() {
  const { user, booting } = useAuth();

  if (booting) return <div className="boot">ProjectFlow</div>;
  return user ? <Workspace /> : <AuthPage />;
}

export function App() {
  return (
    <AuthProvider>
      <Router />
    </AuthProvider>
  );
}
