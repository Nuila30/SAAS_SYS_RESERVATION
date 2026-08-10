import { jsx as _jsx } from "react/jsx-runtime";
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { AppProviders } from '@/app/providers/AppProviders';
import { router } from '@/app/router';
import '@/shared/styles/global.css';
import '@/shared/styles/print.css';
const root = document.getElementById('root');
if (!root)
    throw new Error('No se encontró el elemento #root.');
createRoot(root).render(_jsx(StrictMode, { children: _jsx(AppProviders, { children: _jsx(RouterProvider, { router: router }) }) }));
