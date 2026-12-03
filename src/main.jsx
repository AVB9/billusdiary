// src/main.jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import './index.css';
import './components/components.css';
import './designsys.css';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { ToastProvider } from '@ui/Toast';
import { initGlassSupport } from '@/utils/glassSupport';

// Run synchronous 3-layer glass capability detection before first paint
initGlassSupport();

const billuTheme = createTheme({
    palette: {
        mode: 'dark',
        primary: { main: '#ff3b3b' },
        background: { default: '#0a0a0a', paper: '#1a1a1a' },
        text: { primary: '#ffffff', secondary: '#888888' },
    },
    shape: { borderRadius: 20 },
    typography: { fontFamily: "'Nova Flat', sans-serif" },
    components: {
        MuiCssBaseline: {
            styleOverrides: {
                body: {
                    backgroundColor: 'var(--color-bg)',
                    color: 'var(--color-text)',
                    fontFamily: 'var(--font-main)',
                },
            },
        },
    },
});

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <ThemeProvider theme={billuTheme}>
            <CssBaseline />
            <BrowserRouter>
                <ToastProvider>
                    <App />
                </ToastProvider>
            </BrowserRouter>
        </ThemeProvider>
    </React.StrictMode>
);

// Register PWA Service Worker in production builds
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
}
