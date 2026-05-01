import React from 'react';
import { createRoot } from 'react-dom/client';
import GoogleAdsAnalyzer from '../google-ads-analyzer.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GoogleAdsAnalyzer />
  </React.StrictMode>
);
