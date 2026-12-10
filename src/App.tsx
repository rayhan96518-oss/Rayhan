import React from 'react';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { WhatsAppFloatingButton } from './components/WhatsAppFloatingButton';
import { AppProvider, useApp } from './context/AppContext';
import { AboutPage } from './pages/AboutPage';
import { AdminPage } from './pages/AdminPage';
import { ContactPage } from './pages/ContactPage';
import { FlatDetailsPage } from './pages/FlatDetailsPage';
import { FlatsPage } from './pages/FlatsPage';
import { HomePage } from './pages/HomePage';
import { ProjectDetailsPage } from './pages/ProjectDetailsPage';
import { ProjectsPage } from './pages/ProjectsPage';

function AppRouter() {
  const { currentPath } = useApp();
  const path = currentPath.split('?')[0].replace(/\/+$/, '') || '/';

  if (path === '/admin') {
    return <AdminPage />;
  }

  let page: React.ReactNode;
  if (path === '/') {
    page = <HomePage />;
  } else if (path === '/projects') {
    page = <ProjectsPage />;
  } else if (path.startsWith('/projects/')) {
    const slug = decodeURIComponent(path.slice('/projects/'.length));
    page = <ProjectDetailsPage slug={slug} />;
  } else if (path === '/flats') {
    page = <FlatsPage />;
  } else if (path.startsWith('/flats/')) {
    const slug = decodeURIComponent(path.slice('/flats/'.length));
    page = <FlatDetailsPage slug={slug} />;
  } else if (path === '/about') {
    page = <AboutPage />;
  } else if (path === '/contact') {
    page = <ContactPage />;
  } else {
    page = <HomePage />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#0B192C]">
      <Navbar />
      <main className="flex-1">{page}</main>
      <Footer />
      <WhatsAppFloatingButton />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}
