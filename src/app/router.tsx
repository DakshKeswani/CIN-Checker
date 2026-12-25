import { createBrowserRouter } from 'react-router';
import { AppShell } from './AppShell';
import { LandingPage } from '@/features/landing/LandingPage';
import { InputPage } from '@/features/input/InputPage';
import { ImportPage } from '@/features/import/ImportPage';
import { ProcessingPage } from '@/features/processing/ProcessingPage';
import { ResultsPage } from '@/features/results/ResultsPage';
import { ExplorerPage } from '@/features/explorer/ExplorerPage';
import { MethodologyPage } from '@/features/methodology/MethodologyPage';

export const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <AppShell />,
      children: [
        { index: true, element: <LandingPage /> },
        { path: 'input', element: <InputPage /> },
        { path: 'import', element: <ImportPage /> },
        { path: 'processing', element: <ProcessingPage /> },
        { path: 'results', element: <ResultsPage /> },
        { path: 'explorer', element: <ExplorerPage /> },
        { path: 'methodology', element: <MethodologyPage /> },
      ],
    },
  ],
  {
    basename: import.meta.env.BASE_URL,
  },
);
