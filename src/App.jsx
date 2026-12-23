import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Landing from './pages/Landing';

const CampusPage = lazy(() => import('./pages/Campus'));

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="w-screen h-screen bg-[#0B2A5B]" />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/campus" element={<CampusPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
