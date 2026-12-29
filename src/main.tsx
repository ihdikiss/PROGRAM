import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import AdminPage from './components/AdminPage.tsx';
import './index.css';

function isAdminPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '');
  return normalized === '/admin';
}

function RootRouter() {
  const [adminMode, setAdminMode] = useState<boolean>(() =>
    isAdminPath(window.location.pathname)
  );

  useEffect(() => {
    const handlePopState = () => {
      setAdminMode(isAdminPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  if (adminMode) {
    return (
      <AdminPage
        onNavigateHome={() => {
          window.history.pushState({}, '', '/');
          setAdminMode(false);
        }}
      />
    );
  }

  return <App />;
}

createRoot(document.getElementById('root')!).render(<RootRouter />);
