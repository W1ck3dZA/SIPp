import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { ApiFailure } from './lib/api';
import { watchBrowserChrome } from './ui/theme';
import './ui/app.css';
import './ui/admin.css';
import './ui/tables.css';
import './portal.css';

// Retrying a 4xx never helps; network blips get two more tries.
const retry = (count: number, err: unknown) =>
  !(err instanceof ApiFailure && err.status < 500) && count < 2;
const client = new QueryClient({
  defaultOptions: { queries: { retry, refetchOnWindowFocus: true } },
});

watchBrowserChrome();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
