import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Landing from './pages/Landing';
import { LoadingScreen } from './components/UI/LoadingScreen';

const CampusPage = lazy(() => import('./pages/Campus'));

function CampusRouteWrapper() {
  return (
    <>
      <Suspense fallback={<div className="w-screen h-screen bg-[#071B3A]" />}>
        <CampusPage />
      </Suspense>
      <LoadingScreen />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/campus" element={<CampusRouteWrapper />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
