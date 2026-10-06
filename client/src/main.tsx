import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App, ErrorBoundary } from './App';
import { diagnostic } from './api';
import './style.css';

diagnostic('startup', 'success');
createRoot(document.getElementById('root')!, {
  // React's default caught-error logger can expose supplied content in Error messages.
  onCaughtError: () => {},
  onUncaughtError: () => diagnostic('render', 'failure'),
}).render(<ErrorBoundary><BrowserRouter basename="/rook/client"><App /></BrowserRouter></ErrorBoundary>);
